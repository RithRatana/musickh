"""AI Job endpoints: Music Generation, RVC Conversion, Vocal Separation, Batch, History, Cancel."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_approved_user, verify_csrf
from app.core.config import get_settings
from app.services.control_plane import enforce_studio_tool_policy
from app.services.studio_navigation import assert_studio_feature_accessible
from app.db.session import get_db
from app.models.all_models import (
    ConversionJob,
    GenerationJob,
    OutboxEvent,
    SeparationJob,
    SystemSetting,
    UploadedFile,
    User,
    VoiceModel,
)
from app.schemas.common import (
    BatchSubmitRequest,
    MusicGenerateRequest,
    RVCConvertRequest,
    SeparationRequest,
)
from app.services.credits import debit_credits, refund_or_grant_credits
from app.services.gpu_manager import resolve_gpu_runtime
from app.services.music_engine_router import EngineRoutingError, select_music_engine
from app.services.queue import JobQueueService

router = APIRouter(prefix="/jobs", tags=["Jobs"])


def _queue() -> JobQueueService:
    return JobQueueService()


def _enqueue_committed_job(
    db: Session, job, *, queue_name: str, func_path: str, payload: dict,
    idempotency_key: str, refund_description: str,
) -> dict:
    """Persist the job and dispatch intent atomically; Redis delivery is asynchronous."""
    event = OutboxEvent(
        event_key=f"{queue_name}:{job.id}", queue_name=queue_name,
        func_path=func_path, job_id=str(job.id), payload_json=payload,
        status="pending", attempts=0, available_at=datetime.now(timezone.utc),
    )
    db.add(event)
    db.commit()
    # Best-effort fast path; the worker poller recovers an event if the API exits.
    try:
        from app.services.outbox import dispatch_outbox_event
        result = dispatch_outbox_event(str(event.id))
    except Exception:
        result = {"dispatched": False, "deferred": True}
    return {"enqueued": True, "outbox_event_id": str(event.id), "dispatch": result}


def _enforce_tool_enabled(db: Session, tool_slug: str) -> None:
    maint = db.scalar(select(SystemSetting).where(SystemSetting.key == "maintenance_mode"))
    if maint and isinstance(maint.value_json, dict) and maint.value_json.get("enabled"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=maint.value_json.get("message") or "Platform is currently in maintenance mode.",
        )
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"tool_config:{tool_slug}"))
    if row and isinstance(row.value_json, dict) and row.value_json.get("enabled") is False:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=row.value_json.get("maintenance_message") or f"Tool '{tool_slug}' is temporarily disabled by administrator.",
        )


def _enforce_ai_provider_ready(db: Session, service_name: str) -> str:
    settings = get_settings()
    gpu_rt = resolve_gpu_runtime(settings, db=db)
    if gpu_rt["use_remote"] and gpu_rt["worker_url"]:
        return "remote_gpu"
    err = settings.check_ai_provider_available(service_name)
    if err:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=err)
    return settings.ai_execution_mode


def _enforce_music_inference_ready() -> str:
    """Music generation uses its own ACE-Step 1.5 service, not the RVC/Demucs worker."""
    settings = get_settings()
    if settings.is_production and settings.AI_MOCK_MODE:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI_MOCK_MODE must be disabled in Production.",
        )
    if settings.ACE_STEP_API_URL.strip():
        if settings.is_production:
            api_url = settings.ACE_STEP_API_URL.strip().lower()
            api_key = settings.ACE_STEP_API_KEY or ""
            if not api_url.startswith("https://") or "example.com" in api_url:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="ACE-Step API must use a configured HTTPS endpoint in Production.",
                )
            if len(api_key) < 24 or "__SET_" in api_key or "change_me" in api_key.lower():
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="ACE-Step API authentication is not securely configured.",
                )
        return "remote_ace_step"
    if not settings.is_production and settings.AI_MOCK_MODE:
        return "mock_dev"
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Real music generation is unavailable: configure the dedicated ACE_STEP_API_URL and ACE_STEP_API_KEY service.",
    )


@router.post("/music", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(verify_csrf)])
def submit_music_job(
    body: MusicGenerateRequest,
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    _enforce_tool_enabled(db, "ai-music-generator")
    # Availability is checked before provider selection so Coming Soon remains
    # the authoritative response even when an AI provider is not configured.
    enforce_studio_tool_policy(db, "ai_music_generator")
    execution_mode = _enforce_music_inference_ready()

    # Server-side authorization & capability check (never trust frontend visibility)
    try:
        selection = select_music_engine(
            db,
            requested_slug=body.music_engine,
            instrumental=body.instrumental,
            language=body.vocal_language.lower(),
            duration_seconds=body.duration_seconds,
        )
    except EngineRoutingError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    # The current worker runner has a verified ACE-Step adapter only. Refuse
    # provider selections it cannot execute rather than silently using ACE-Step.
    if selection.engine.engine_kind != "ace_step_local":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Selected music engine '{selection.engine.slug}' is not yet supported by the active worker runtime.",
        )

    idem_key = body.idempotency_key or f"music:{user.id}:{uuid.uuid4()}"
    existing = db.scalar(select(GenerationJob).where(GenerationJob.idempotency_key == idem_key))
    if existing:
        if existing.user_id != user.id:
            raise HTTPException(status_code=409, detail="Idempotency key conflict.")
        return {"job_id": str(existing.id), "status": existing.status, "duplicate": True}

    assert_studio_feature_accessible(
        db,
        "instrumental_generator" if body.instrumental else "ai_music_generator",
        user,
    )
    tool_policy = enforce_studio_tool_policy(db, "ai_music_generator")
    base_cost = int(tool_policy.get("credit_cost", 10))
    cost = base_cost if body.duration_seconds <= 60 else base_cost * 2
    try:
        debit_credits(db, user.id, cost, "job_debit", f"AI Music Generation ({body.duration_seconds}s)")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail=str(exc))

    job = GenerationJob(
        user_id=user.id,
        project_id=body.project_id,
        idempotency_key=idem_key,
        engine_name=selection.engine.slug,
        prompt=body.prompt,
        negative_prompt=body.negative_prompt,
        duration_seconds=body.duration_seconds,
        settings_json={
            "title": body.title or body.prompt[:60],
            "genre": body.genre,
            "lyrics": body.lyrics,
            "vocal_language": body.vocal_language.lower(),
            "instrumental": body.instrumental,
            "bpm": body.bpm,
            "guidance_scale": body.guidance_scale,
            "seed": body.seed,
        },
        status="queued",
        progress=0,
        credits_cost=cost,
    )
    db.add(job)
    db.flush()

    q_res = _enqueue_committed_job(
        db,
        job,
        queue_name="music",
        func_path="apps.workers.worker_runner.run_music_generation_job",
        payload={"job_id": str(job.id), "user_id": str(user.id)},
        idempotency_key=idem_key,
        refund_description="Refund for music job dispatch failure",
    )
    return {
        "job_id": str(job.id),
        "status": job.status,
        "credits_cost": cost,
        "execution_mode": execution_mode,
        "queue": q_res,
    }


@router.post("/rvc", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(verify_csrf)])
def submit_rvc_job(
    body: RVCConvertRequest,
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    _enforce_tool_enabled(db, "song-voice-converter")
    enforce_studio_tool_policy(db, "voice_conversion")
    execution_mode = _enforce_ai_provider_ready(db, "RVC Voice Converter")
    idem_key = body.idempotency_key or f"rvc:{user.id}:{uuid.uuid4()}"
    existing = db.scalar(select(ConversionJob).where(ConversionJob.idempotency_key == idem_key))
    if existing:
        if existing.user_id != user.id:
            raise HTTPException(status_code=409, detail="Idempotency key conflict.")
        return {"job_id": str(existing.id), "status": existing.status, "duplicate": True}

    src = db.scalar(
        select(UploadedFile).where(
            UploadedFile.id == body.source_file_id,
            UploadedFile.user_id == user.id,
            UploadedFile.deleted_at.is_(None),
        )
    )
    if not src:
        raise HTTPException(status_code=404, detail="Source audio file not found.")

    if not body.consent_confirmed:
        raise HTTPException(status_code=400, detail="Production artist authorization consent is required.")
    if body.reference_file_id:
        ref = db.scalar(select(UploadedFile).where(UploadedFile.id == body.reference_file_id, UploadedFile.user_id == user.id, UploadedFile.deleted_at.is_(None)))
        if not ref:
            raise HTTPException(status_code=404, detail="Reference voice sample not found.")
        vm = db.scalar(select(VoiceModel).where(VoiceModel.is_active.is_(True)))
    else:
        vm = db.scalar(select(VoiceModel).where(VoiceModel.id == body.voice_model_id, VoiceModel.is_active.is_(True)))
    if not vm:
        raise HTTPException(status_code=404, detail="Authorized voice model not found.")

    cost = 8
    try:
        debit_credits(db, user.id, cost, "job_debit", f"RVC Voice Conversion ({vm.name})")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail=str(exc))

    job = ConversionJob(
        user_id=user.id,
        project_id=body.project_id,
        idempotency_key=idem_key,
        source_file_id=src.id,
        voice_model_id=vm.id,
        pitch_shift=body.pitch_shift,
        index_rate=body.index_rate,
        protect_ratio=body.protect_ratio,
        f0_method=body.f0_method,
        status="queued",
        progress=0,
        credits_cost=cost,
    )
    db.add(job)
    db.flush()

    q_res = _enqueue_committed_job(
        db,
        job,
        queue_name="rvc",
        func_path="apps.workers.worker_runner.run_rvc_conversion_job",
        payload={"job_id": str(job.id), "user_id": str(user.id), "reference_file_id": str(body.reference_file_id) if body.reference_file_id else None, "full_song_remix": body.full_song_remix},
        idempotency_key=idem_key,
        refund_description="Refund for RVC job dispatch failure",
    )
    return {
        "job_id": str(job.id),
        "status": job.status,
        "credits_cost": cost,
        "execution_mode": execution_mode,
        "queue": q_res,
    }


@router.post("/separation", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(verify_csrf)])
def submit_separation_job(
    body: SeparationRequest,
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    enforce_studio_tool_policy(db, "vocal_separation")
    _enforce_tool_enabled(db, "vocal-separator")
    execution_mode = _enforce_ai_provider_ready(db, "Demucs/UVR Vocal Separator")
    idem_key = body.idempotency_key or f"sep:{user.id}:{uuid.uuid4()}"
    existing = db.scalar(select(SeparationJob).where(SeparationJob.idempotency_key == idem_key))
    if existing:
        if existing.user_id != user.id:
            raise HTTPException(status_code=409, detail="Idempotency key conflict.")
        return {"job_id": str(existing.id), "status": existing.status, "duplicate": True}

    src = db.scalar(
        select(UploadedFile).where(
            UploadedFile.id == body.source_file_id,
            UploadedFile.user_id == user.id,
            UploadedFile.deleted_at.is_(None),
        )
    )
    if not src:
        raise HTTPException(status_code=404, detail="Source audio file not found.")

    cost = 6
    try:
        debit_credits(db, user.id, cost, "job_debit", f"Vocal Separation ({body.engine_name})")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail=str(exc))

    job = SeparationJob(
        user_id=user.id,
        project_id=body.project_id,
        idempotency_key=idem_key,
        source_file_id=src.id,
        engine_name=body.engine_name,
        stems_mode=body.stems_mode,
        status="queued",
        progress=0,
        credits_cost=cost,
    )
    db.add(job)
    db.flush()

    q_res = _enqueue_committed_job(
        db,
        job,
        queue_name="separation",
        func_path="apps.workers.worker_runner.run_separation_job",
        payload={"job_id": str(job.id), "user_id": str(user.id)},
        idempotency_key=idem_key,
        refund_description="Refund for separation job dispatch failure",
    )
    return {
        "job_id": str(job.id),
        "status": job.status,
        "credits_cost": cost,
        "execution_mode": execution_mode,
        "queue": q_res,
    }


@router.post("/batch", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(verify_csrf)])
def submit_batch(body: BatchSubmitRequest, user: User = Depends(require_approved_user), db: Session = Depends(get_db)):
    batch_id = f"batch_{uuid.uuid4().hex[:12]}"
    created = []
    errors = []
    for idx, item in enumerate(body.items):
        try:
            if item.job_type == "music":
                req = MusicGenerateRequest(**{**item.params, "project_id": item.params.get("project_id") or body.project_id})
                res = submit_music_job(req, user=user, db=db)
                job = db.get(GenerationJob, uuid.UUID(res["job_id"]))
                if job:
                    job.batch_id = batch_id
                created.append({"index": idx, "job_type": "music", **res})
            elif item.job_type == "rvc":
                req = RVCConvertRequest(**{**item.params, "project_id": item.params.get("project_id") or body.project_id})
                res = submit_rvc_job(req, user=user, db=db)
                job = db.get(ConversionJob, uuid.UUID(res["job_id"]))
                if job:
                    job.batch_id = batch_id
                created.append({"index": idx, "job_type": "rvc", **res})
            elif item.job_type == "separation":
                req = SeparationRequest(**{**item.params, "project_id": item.params.get("project_id") or body.project_id})
                res = submit_separation_job(req, user=user, db=db)
                job = db.get(SeparationJob, uuid.UUID(res["job_id"]))
                if job:
                    job.batch_id = batch_id
                created.append({"index": idx, "job_type": "separation", **res})
        except HTTPException as exc:
            errors.append({"index": idx, "job_type": item.job_type, "status_code": exc.status_code, "detail": exc.detail})
        except Exception as exc:
            errors.append({"index": idx, "job_type": item.job_type, "status_code": 400, "detail": str(exc)})
    db.commit()
    if not created and errors:
        first_status = errors[0].get("status_code", 400)
        raise HTTPException(
            status_code=first_status if first_status in (400, 402, 503) else 400,
            detail=errors[0]["detail"],
        )
    return {
        "batch_id": batch_id,
        "count": len(created),
        "succeeded": len(created),
        "failed": len(errors),
        "jobs": created,
        "errors": errors,
    }


@router.get("/history")
def job_history(
    limit: int = 50,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    gen_jobs = db.scalars(
        select(GenerationJob)
        .where(GenerationJob.user_id == user.id)
        .order_by(desc(GenerationJob.created_at))
        .limit(limit)
    ).all()
    conv_jobs = db.scalars(
        select(ConversionJob)
        .where(ConversionJob.user_id == user.id)
        .order_by(desc(ConversionJob.created_at))
        .limit(limit)
    ).all()
    sep_jobs = db.scalars(
        select(SeparationJob)
        .where(SeparationJob.user_id == user.id)
        .order_by(desc(SeparationJob.created_at))
        .limit(limit)
    ).all()

    items = []
    for j in gen_jobs:
        items.append(
            {
                "id": str(j.id),
                "job_type": "music",
                "title": (j.settings_json or {}).get("title") or j.prompt[:60],
                "engine": j.engine_name,
                "status": j.status,
                "progress": j.progress,
                "credits_cost": j.credits_cost,
                "output_file_id": str(j.output_file_id) if j.output_file_id else None,
                "batch_id": j.batch_id,
                "error_message": j.error_message,
                "created_at": j.created_at.isoformat(),
                "completed_at": j.completed_at.isoformat() if j.completed_at else None,
            }
        )
    for j in conv_jobs:
        items.append(
            {
                "id": str(j.id),
                "job_type": "rvc",
                "title": f"RVC Conversion ({j.f0_method}, pitch {j.pitch_shift:+d})",
                "engine": "rvc",
                "status": j.status,
                "progress": j.progress,
                "credits_cost": j.credits_cost,
                "output_file_id": str(j.output_file_id) if j.output_file_id else None,
                "batch_id": j.batch_id,
                "error_message": j.error_message,
                "created_at": j.created_at.isoformat(),
                "completed_at": j.completed_at.isoformat() if j.completed_at else None,
            }
        )
    for j in sep_jobs:
        items.append(
            {
                "id": str(j.id),
                "job_type": "separation",
                "title": f"Vocal Separation ({j.stems_mode})",
                "engine": j.engine_name,
                "status": j.status,
                "progress": j.progress,
                "credits_cost": j.credits_cost,
                "vocals_file_id": str(j.vocals_file_id) if j.vocals_file_id else None,
                "instrumental_file_id": str(j.instrumental_file_id) if j.instrumental_file_id else None,
                "batch_id": j.batch_id,
                "error_message": j.error_message,
                "created_at": j.created_at.isoformat(),
                "completed_at": j.completed_at.isoformat() if j.completed_at else None,
            }
        )

    items.sort(key=lambda x: x["created_at"], reverse=True)
    return {"items": items[:limit]}


@router.post("/{job_type}/{job_id}/cancel", dependencies=[Depends(verify_csrf)])
def cancel_job(
    job_type: str,
    job_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    model_map = {"music": GenerationJob, "rvc": ConversionJob, "separation": SeparationJob}
    model = model_map.get(job_type)
    if not model:
        raise HTTPException(status_code=400, detail="Invalid job type.")
    job = db.scalar(select(model).where(model.id == job_id, model.user_id == user.id))
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    if job.status in ("completed", "failed", "cancelled"):
        return {"message": f"Job already in terminal state: {job.status}"}

    _queue().cancel_job(job_type, str(job.id))
    job.status = "cancelled"
    job.completed_at = datetime.now(timezone.utc)
    refund_or_grant_credits(db, user.id, job.credits_cost, "job_refund", f"Refund for cancelled {job_type} job", str(job.id))
    db.commit()
    return {"message": "Job cancelled and credits refunded.", "job_id": str(job.id)}


@router.post("/{job_type}/{job_id}/retry", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(verify_csrf)])
def retry_job(
    job_type: str,
    job_id: uuid.UUID,
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    model_map = {"music": GenerationJob, "rvc": ConversionJob, "separation": SeparationJob}
    model = model_map.get(job_type)
    if not model:
        raise HTTPException(status_code=400, detail="Invalid job type.")
    job = db.scalar(select(model).where(model.id == job_id, model.user_id == user.id))
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    if job.status not in ("failed", "cancelled"):
        raise HTTPException(status_code=400, detail="Only failed or cancelled jobs can be retried.")

    if job_type == "music":
        settings_json = job.settings_json or {}
        req = MusicGenerateRequest(
            title=settings_json.get("title"),
            prompt=job.prompt,
            negative_prompt=job.negative_prompt,
            lyrics=settings_json.get("lyrics"),
            vocal_language=settings_json.get("vocal_language", "km"),
            genre=settings_json.get("genre"),
            duration_seconds=job.duration_seconds,
            bpm=settings_json.get("bpm"),
            guidance_scale=settings_json.get("guidance_scale", 7.5),
            seed=settings_json.get("seed"),
            project_id=job.project_id,
        )
        res = submit_music_job(req, user=user, db=db)
        new_job = db.get(GenerationJob, uuid.UUID(res["job_id"]))
        if new_job and job.batch_id:
            new_job.batch_id = job.batch_id
            db.commit()
        return {"retried_from": str(job.id), **res}

    if job_type == "separation":
        req = SeparationRequest(
            source_file_id=job.source_file_id,
            engine_name=job.engine_name,
            stems_mode=job.stems_mode,
            project_id=job.project_id,
        )
        res = submit_separation_job(req, user=user, db=db)
        new_job = db.get(SeparationJob, uuid.UUID(res["job_id"]))
        if new_job and job.batch_id:
            new_job.batch_id = job.batch_id
            db.commit()
        return {"retried_from": str(job.id), **res}

    req = RVCConvertRequest(
        source_file_id=job.source_file_id,
        voice_model_id=job.voice_model_id,
        pitch_shift=job.pitch_shift,
        index_rate=job.index_rate,
        protect_ratio=job.protect_ratio,
        f0_method=job.f0_method,
        consent_confirmed=True,
        project_id=job.project_id,
    )
    return {"retried_from": str(job.id), **submit_rvc_job(req, user=user, db=db)}
