"""AI Job endpoints: Music Generation, RVC Conversion, Vocal Separation, Batch, History, Cancel."""

from __future__ import annotations

import hashlib
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Request, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_approved_user, verify_csrf
from app.core.config import get_settings
from app.services.control_plane import enforce_studio_tool_policy
from app.services.studio_navigation import assert_studio_feature_accessible
from app.db.session import get_db
from app.models.all_models import (
    AuditLog,
    ConversionJob,
    GenerationJob,
    OutboxEvent,
    ProcessingEvent,
    SeparationJob,
    SystemSetting,
    UploadedFile,
    User,
    VoiceModel,
    VoiceModelAuthorization,
)
from app.schemas.common import (
    BatchSubmitRequest,
    MusicGenerateRequest,
    RetryRVCBody,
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


@router.post("/music", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(verify_csrf)])
def submit_music_job(
    body: MusicGenerateRequest,
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    # Enforce authoritative feature availability before request-specific consent checks.
    # This prevents disabled/Coming Soon tools from returning misleading validation errors.
    assert_studio_feature_accessible(db, "ai_music_generator", user)
    if not body.copyright_consent_confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Copyright consent is required before generating music.",
        )
    _enforce_tool_enabled(db, "ai-music-generator")
    # Availability is checked before provider selection so Coming Soon remains
    # the authoritative response even when an AI provider is not configured.
    enforce_studio_tool_policy(db, "ai_music_generator")
    execution_mode = _enforce_ai_provider_ready(db, "AI MusicKH Generator")

    # Server-side authorization & capability check (never trust frontend visibility)
    try:
        selection = select_music_engine(
            db,
            requested_slug=body.music_engine,
            instrumental=body.instrumental,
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
            "bpm": body.bpm,
            "guidance_scale": body.guidance_scale,
            "seed": body.seed,
            "provenance": {
                "copyright_consent_confirmed": True,
                "engine_slug": selection.engine.slug,
                "prompt_hash": hashlib.sha256((body.prompt or "").encode("utf-8")).hexdigest(),
                "consent_recorded_at": datetime.now(timezone.utc).isoformat(),
            },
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


PROTECTED_HERITAGE_SLUGS = {"keo-sarath", "pen-ran", "sinn-sisamouth", "in-yeng"}


def _is_protected_heritage_model(vm: VoiceModel) -> bool:
    caps = vm.capabilities_json or {}
    return (
        vm.slug.lower() in PROTECTED_HERITAGE_SLUGS
        or vm.license_type in {"protected_heritage", "non_commercial", "research_only"}
        or bool(caps.get("protected_heritage"))
    )


def _create_rvc_job_impl(
    body: RVCConvertRequest,
    user: User,
    db: Session,
    client_ip: str | None = None,
) -> dict:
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

    ref = None
    if body.reference_file_id:
        ref = db.scalar(
            select(UploadedFile).where(
                UploadedFile.id == body.reference_file_id,
                UploadedFile.user_id == user.id,
                UploadedFile.deleted_at.is_(None),
            )
        )
        if not ref:
            raise HTTPException(status_code=404, detail="Reference voice sample not found or not owned by user.")

        if body.voice_model_id:
            vm = db.scalar(
                select(VoiceModel).where(VoiceModel.id == body.voice_model_id, VoiceModel.is_active.is_(True))
            )
            if not vm:
                raise HTTPException(status_code=404, detail="Authorized voice model not found.")
            if not vm.supports_reference_audio:
                raise HTTPException(status_code=400, detail="Selected voice model does not support reference audio.")
            if _is_protected_heritage_model(vm):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Protected heritage voice models cannot be used in zero-shot reference conversion.",
                )
        else:
            candidates = db.scalars(
                select(VoiceModel)
                .where(VoiceModel.is_active.is_(True), VoiceModel.supports_reference_audio.is_(True))
                .order_by(VoiceModel.created_at)
            ).all()
            vm = next((c for c in candidates if not _is_protected_heritage_model(c)), None)
            if not vm:
                raise HTTPException(
                    status_code=400,
                    detail="No authorized reference-capable voice model is available.",
                )
    else:
        if not body.voice_model_id:
            raise HTTPException(status_code=400, detail="voice_model_id is required when reference_file_id is not provided.")
        vm = db.scalar(select(VoiceModel).where(VoiceModel.id == body.voice_model_id, VoiceModel.is_active.is_(True)))
        if not vm:
            raise HTTPException(status_code=404, detail="Authorized voice model not found.")
        caps = vm.capabilities_json or {}
        engine = str(caps.get("engine") or vm.model_type or "rvc_v2").strip().lower()
        if engine in {"soulx", "soulx-svc", "soulx_svc", "soulx-singer-svc"}:
            raise HTTPException(status_code=400, detail="SoulX-Singer-SVC requires an authorized reference voice file.")

    is_protected = _is_protected_heritage_model(vm)
    caps = vm.capabilities_json or {}
    model_allows_commercial = (
        bool(caps.get("commercial_use_allowed", vm.license_type in {"authorized_original", "commercial_licensed"}))
        and not is_protected
    )
    if body.commercial_use_requested and not model_allows_commercial:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Selected voice model is not licensed for commercial distribution.",
        )

    cost = 8
    try:
        debit_credits(db, user.id, cost, "job_debit", f"RVC Voice Conversion ({vm.name})")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail=str(exc))

    copyright_governance = {
        "recreation_mode": "classic_cover",
        "voice_license_type": vm.license_type,
        "is_protected_heritage_model": is_protected,
        "voice_authorization_confirmed": True,
        "original_audio_rights_confirmed": bool(body.original_audio_rights_confirmed or body.consent_confirmed),
        "commercial_use_requested": body.commercial_use_requested,
        "commercial_export_allowed": bool(body.commercial_use_requested and model_allows_commercial),
        "copyright_review_status": "commercial_licensed" if (body.commercial_use_requested and model_allows_commercial) else "approved_for_private",
    }

    job = ConversionJob(
        user_id=user.id,
        project_id=body.project_id,
        idempotency_key=idem_key,
        source_file_id=src.id,
        reference_file_id=ref.id if ref else None,
        voice_model_id=vm.id,
        pitch_shift=body.pitch_shift,
        index_rate=body.index_rate,
        protect_ratio=body.protect_ratio,
        f0_method=body.f0_method,
        settings_json={"copyright_governance": copyright_governance, "full_song_remix": body.full_song_remix},
        voice_authorization_confirmed=True,
        original_audio_rights_confirmed=bool(body.original_audio_rights_confirmed or body.consent_confirmed),
        status="queued",
        progress=0,
        credits_cost=cost,
    )
    db.add(job)
    db.flush()

    db.add(
        VoiceModelAuthorization(
            user_id=user.id,
            voice_model_id=vm.id,
            conversion_job_id=job.id,
            authorization_type="reference_conditioned" if ref else vm.license_type,
            voice_rights_confirmed=True,
            source_audio_rights_confirmed=bool(body.original_audio_rights_confirmed or body.consent_confirmed),
            attestation_text="User confirmed voice model/reference authorization and source audio rights via /jobs/rvc.",
            ip_address=client_ip,
        )
    )
    db.add(
        ProcessingEvent(
            conversion_job_id=job.id,
            stage="queued",
            progress=0,
            message="Conversion job queued.",
            metadata_json={"has_reference": bool(ref), "voice_model": vm.slug},
        )
    )
    db.add(
        AuditLog(
            actor_user_id=user.id,
            action="jobs.rvc.create",
            target_type="conversion_job",
            target_id=str(job.id),
            ip_address=client_ip,
            details_json={
                "voice_model": vm.slug,
                "has_reference": bool(ref),
                "commercial_use_requested": body.commercial_use_requested,
                "credits": cost,
            },
        )
    )

    q_res = _enqueue_committed_job(
        db,
        job,
        queue_name="rvc",
        func_path="apps.workers.worker_runner.run_rvc_conversion_job",
        payload={"job_id": str(job.id), "user_id": str(user.id), "reference_file_id": str(ref.id) if ref else None, "full_song_remix": body.full_song_remix},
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


@router.post("/rvc", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(verify_csrf)])
def submit_rvc_job(
    body: RVCConvertRequest,
    request: Request,
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else None
    return _create_rvc_job_impl(body, user=user, db=db, client_ip=client_ip)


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
                res = _create_rvc_job_impl(req, user=user, db=db)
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


import time as _time

_IDLE_HISTORY_CACHE_TTL_SECONDS = 5.0
_IDLE_HISTORY_CACHE_MAX = 256
_idle_history_cache: dict[tuple[str, int], tuple[float, dict]] = {}
_ACTIVE_JOB_STATUSES = frozenset({"queued", "processing", "running", "pending"})


@router.get("/history")
def job_history(
    limit: int = 50,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cache_key = (str(user.id), int(limit))
    now = _time.monotonic()
    cached = _idle_history_cache.get(cache_key)
    if cached and (now - cached[0]) < _IDLE_HISTORY_CACHE_TTL_SECONDS:
        return cached[1]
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
    payload = {"items": items[:limit]}
    has_active = any((item.get("status") or "").lower() in _ACTIVE_JOB_STATUSES for item in payload["items"])
    if has_active:
        _idle_history_cache.pop(cache_key, None)
    else:
        if len(_idle_history_cache) >= _IDLE_HISTORY_CACHE_MAX:
            oldest_key = next(iter(_idle_history_cache), None)
            if oldest_key is not None:
                _idle_history_cache.pop(oldest_key, None)
        _idle_history_cache[cache_key] = (_time.monotonic(), payload)
    return payload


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
    request: Request,
    body: Optional[RetryRVCBody] = Body(default=None),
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
            genre=settings_json.get("genre"),
            duration_seconds=job.duration_seconds,
            bpm=settings_json.get("bpm"),
            guidance_scale=settings_json.get("guidance_scale", 7.5),
            seed=settings_json.get("seed"),
            project_id=job.project_id,
            copyright_consent_confirmed=bool(body and body.copyright_consent_confirmed),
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

    if not (body and body.consent_confirmed and body.original_audio_rights_confirmed):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fresh consent and original audio rights confirmation are required to retry an RVC job.",
        )

    req = RVCConvertRequest(
        source_file_id=job.source_file_id,
        voice_model_id=job.voice_model_id,
        reference_file_id=job.reference_file_id,
        pitch_shift=job.pitch_shift,
        index_rate=job.index_rate,
        protect_ratio=job.protect_ratio,
        f0_method=job.f0_method,
        consent_confirmed=body.consent_confirmed,
        original_audio_rights_confirmed=body.original_audio_rights_confirmed,
        project_id=job.project_id,
    )
    client_ip = request.client.host if request.client else None
    return {"retried_from": str(job.id), **_create_rvc_job_impl(req, user=user, db=db, client_ip=client_ip)}
