"""Full-Song Singing Voice Conversion API (upload analysis, authorized models, pipeline jobs, retry, cancel, abuse report)."""

from __future__ import annotations

import hashlib
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

ROOT_DIR = Path(__file__).resolve().parents[4]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.api.v1.deps import get_current_user, require_approved_user, verify_csrf
from app.core.config import get_settings
from app.core.security import validate_upload_file
from app.db.session import get_db
from app.models.all_models import (
    AbuseReport,
    AuditLog,
    ConversionJob,
    GeneratedFile,
    ProcessingEvent,
    UploadedFile,
    TakedownRequest,
    User,
    VoiceModel,
    VoiceModelAuthorization,
)
from app.services.credits import debit_credits, refund_or_grant_credits
from app.services.control_plane import enforce_studio_tool_policy
from app.services.gpu_manager import resolve_gpu_runtime
from app.services.queue import JobQueueService
from app.services.storage import get_storage_adapter
from apps.workers.audio.processor import (
    analyze_audio_quality,
    extract_waveform_peaks,
    probe_audio,
    safe_temp_workspace,
)

router = APIRouter(prefix="/song-conversion", tags=["Full-Song Voice Conversion"])


def _require_voice_conversion_services(db: Session, settings) -> Dict[str, Any]:
    """Require a configured remote inference worker before accepting a paid conversion job."""
    runtime = resolve_gpu_runtime(settings, db=db)
    if not runtime.get("use_remote") or not runtime.get("worker_url"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Real RVC/Demucs inference is not configured. Configure a live Vast.ai or RunPod GPU worker in Admin > Integrations.",
        )
    return runtime


async def _read_upload_limited(file: UploadFile, max_bytes: int) -> bytes:
    """Read uploads in bounded chunks, rejecting oversized content before buffering it all."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(min(1024 * 1024, max_bytes - total + 1))
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
            )
        chunks.append(chunk)
    return b"".join(chunks)


def _enqueue_committed_conversion(db: Session, job: ConversionJob, idempotency_key: str, refund_reason: str) -> dict:
    """Make the job visible in PostgreSQL before RQ can start processing it."""
    db.commit()
    result = JobQueueService().enqueue_job(
        "rvc",
        "apps.workers.worker_runner.run_full_song_conversion_job",
        str(job.id),
        {"job_id": str(job.id), "user_id": str(job.user_id)},
        idempotency_key,
    )
    if not result.get("enqueued") and not result.get("duplicate"):
        db.refresh(job)
        job.status = "failed"
        job.stage = "failed"
        job.error_message = "Queue dispatch failed; inspect server-side queue diagnostics."
        job.completed_at = datetime.now(timezone.utc)
        refund_or_grant_credits(
            db, job.user_id, job.credits_cost, "job_refund", refund_reason, str(job.id)
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Job queue is temporarily unavailable. Credits have been refunded.",
        )
    return result


DEFAULT_MODEL_CAPABILITIES: Dict[str, Any] = {
    "pitch_shift": True,
    "f0_methods": ["rmvpe", "crepe", "harvest"],
    "index_rate": True,
    "protect_ratio": True,
    "voice_similarity": True,
    "conversion_quality": ["standard", "high"],
    "preserve_timing": True,
    "chunk_size": False,
    "crossfade": False,
    "feature_retrieval": True,
}


class ArrangementConfig(BaseModel):
    drum_mode: str = Field(default="auto", pattern="^(auto|off|on)$")
    drums_style: str = Field(default="modern_kit", max_length=64)
    bass_style: str = Field(default="warm_sub", max_length=64)
    chord_progression: str = Field(default="auto_original", max_length=80)
    harmony_texture: str = Field(default="layered_pads", max_length=64)
    structure: str = Field(default="intro_verse_chorus_outro", max_length=80)
    dynamics: str = Field(default="dynamic_build", max_length=64)


class FullSongConversionCreateRequest(BaseModel):
    source_file_id: uuid.UUID
    voice_model_id: uuid.UUID
    reference_file_id: Optional[uuid.UUID] = None
    reference_master_file_id: Optional[uuid.UUID] = None
    project_id: Optional[uuid.UUID] = None
    recreation_mode: str = Field(
        default="classic_cover",
        pattern="^(authorized_melody_recreation|original_composition|classic_cover)$",
    )
    instrumental_mode: str = Field(
        default="original",
        pattern="^(original|ai_original)$",
    )
    style_prompt: Optional[str] = Field(default=None, max_length=600)
    vocal_reverb: str = Field(default="auto", pattern="^(auto|off|studio|lush_hall)$")
    vocal_mix_balance: str = Field(default="auto", pattern="^(auto|blend|balanced|lead)$")
    vocal_autotune: str = Field(default="off", pattern="^(auto|off|natural|strong)$")
    arrangement_mode: str = Field(default="auto", pattern="^(auto|custom|original)$")
    output_mode: str = Field(
        default="final_mix",
        pattern="^(final_mix|converted_vocals|original_instrumental|generated_instrumental|stems_zip)$",
    )
    visibility: str = Field(default="private", pattern="^(private|public)$")
    genre: str = Field(default="auto", max_length=64)
    mood: str = Field(default="auto", max_length=64)
    bpm: Optional[int] = Field(default=None, ge=50, le=200)
    instruments: list[str] = Field(default_factory=list, max_length=12)
    arrangement: ArrangementConfig = Field(default_factory=ArrangementConfig)
    pitch_shift: int = Field(default=0, ge=-24, le=24)
    f0_method: str = Field(default="rmvpe", pattern="^(rmvpe|crepe|pm|harvest)$")
    index_rate: float = Field(default=0.40, ge=0.0, le=1.0)
    protect_ratio: float = Field(default=0.35, ge=0.0, le=0.5)
    rms_mix_rate: float = Field(default=0.25, ge=0.0, le=1.0)
    voice_similarity: float = Field(default=0.80, ge=0.0, le=1.0)
    conversion_quality: str = Field(default="high", pattern="^(standard|high)$")
    preserve_timing: bool = True
    voice_authorization_confirmed: bool = False
    original_audio_rights_confirmed: bool = False
    melody_rights_confirmed: bool = False
    recording_rights_confirmed: Optional[bool] = None
    composition_rights_confirmed: Optional[bool] = None
    lyrics_rights_confirmed: Optional[bool] = None
    commercial_use_requested: bool = False
    reference_master_rights_confirmed: bool = False
    idempotency_key: Optional[str] = Field(default=None, max_length=128)


class VisibilityUpdateRequest(BaseModel):
    visibility: str = Field(pattern="^(private|public)$")


class AbuseReportRequest(BaseModel):
    target_job_id: Optional[uuid.UUID] = None
    target_voice_model_id: Optional[uuid.UUID] = None
    reason: str = Field(min_length=3, max_length=120)
    details: str = Field(min_length=5, max_length=2000)


def _signed_url_for_generated(db: Session, storage, file_id: Optional[uuid.UUID]) -> Optional[Dict[str, Any]]:
    if not file_id:
        return None
    rec = db.get(GeneratedFile, file_id)
    if not rec or rec.deleted_at is not None:
        return None
    return {
        "id": str(rec.id),
        "filename": rec.filename,
        "duration_seconds": rec.duration_seconds,
        "size_bytes": rec.size_bytes,
        "waveform_peaks": rec.waveform_peaks,
        "url": storage.create_signed_download_url(rec.storage_key, filename=rec.filename),
    }


def _serialize_job(db: Session, storage, job: ConversionJob) -> Dict[str, Any]:
    src = db.get(UploadedFile, job.source_file_id)
    vm = db.get(VoiceModel, job.voice_model_id)
    events = db.scalars(
        select(ProcessingEvent)
        .where(ProcessingEvent.conversion_job_id == job.id)
        .order_by(ProcessingEvent.created_at)
    ).all()

    src_url = (
        storage.create_signed_download_url(src.storage_key, filename=src.original_filename)
        if src and src.deleted_at is None
        else None
    )

    settings_json = job.settings_json or {}
    gen_inst_id_raw = settings_json.get("generated_instrumental_file_id")
    final_wav_id_raw = settings_json.get("final_mix_wav_file_id")
    gen_inst_id = uuid.UUID(str(gen_inst_id_raw)) if gen_inst_id_raw else None
    final_wav_id = uuid.UUID(str(final_wav_id_raw)) if final_wav_id_raw else None

    return {
        "id": str(job.id),
        "source_filename": src.original_filename if src else "source_audio",
        "source_duration_seconds": src.duration_seconds if src else None,
        "voice_model_name": vm.name if vm else "Authorized Model",
        "voice_model_type": vm.model_type if vm else "rvc_v2",
        "recreation_mode": settings_json.get("recreation_mode", "classic_cover"),
        "status": job.status,
        "stage": job.stage,
        "progress": job.progress,
        "output_mode": job.output_mode,
        "visibility": job.visibility,
        "retry_count": job.retry_count,
        "credits_cost": job.credits_cost,
        "settings": settings_json,
        "copyright_governance": settings_json.get("copyright_governance"),
        "copyright_status": settings_json.get("copyright_status", "pending_review"),
        "copyright_screening": settings_json.get("copyright_screening", {"flags": []}),
        "rights_certificate_url": f"/api/v1/song-conversion/jobs/{job.id}/rights-certificate",
        "provenance": settings_json.get("provenance"),
        "melody_analysis": settings_json.get("melody_analysis"),
        "mastering_report": settings_json.get("mastering_report"),
        "error_message": job.error_message,
        "created_at": job.created_at.isoformat(),
        "started_at": job.started_at.isoformat() if job.started_at else None,
        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
        "audio": {
            "original_song": {"filename": src.original_filename, "url": src_url} if src and src_url else None,
            "original_vocals": _signed_url_for_generated(db, storage, job.original_vocals_file_id),
            "original_instrumental": _signed_url_for_generated(db, storage, job.original_instrumental_file_id),
            "converted_vocals": _signed_url_for_generated(db, storage, job.converted_vocals_file_id),
            "generated_instrumental": _signed_url_for_generated(db, storage, gen_inst_id),
            "final_mix": _signed_url_for_generated(db, storage, job.output_file_id),
            "final_mix_wav": _signed_url_for_generated(db, storage, final_wav_id),
            "stems_zip": _signed_url_for_generated(db, storage, job.stems_zip_file_id),
        },
        "events": [
            {
                "id": str(ev.id),
                "stage": ev.stage,
                "progress": ev.progress,
                "message": ev.message,
                "created_at": ev.created_at.isoformat(),
            }
            for ev in events
        ],
    }


@router.get("/models")
def list_song_conversion_models(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    gpu_rt = resolve_gpu_runtime(settings, db=db)
    all_models = db.scalars(select(VoiceModel).order_by(VoiceModel.name)).all()
    visible_models = []
    for m in all_models:
        if m.is_active:
            status_val = "active"
        elif str((m.capabilities_json or {}).get("availability_status") or "").strip().lower() == "maintenance":
            status_val = "maintenance"
        else:
            continue
        visible_models.append((m, status_val))
    return {
        "runtime_mode": "remote_nvidia_gpu" if (gpu_rt["use_remote"] and gpu_rt["worker_url"]) else "mock_local_cpu",
        "supports_gpu_inference": bool(gpu_rt["use_remote"] and gpu_rt["worker_url"]),
        "items": [
            {
                "id": str(m.id),
                "name": m.name,
                "slug": m.slug,
                "description": m.description,
                "owner_name": m.owner_name,
                "model_type": m.model_type,
                "language": m.language,
                "license_type": m.license_type,
                "supports_reference_audio": m.supports_reference_audio,
                "min_reference_seconds": m.min_reference_seconds,
                "max_reference_seconds": m.max_reference_seconds,
                "capabilities": m.capabilities_json or DEFAULT_MODEL_CAPABILITIES,
                "availability_status": status_val,
            }
            for m, status_val in visible_models
        ],
    }


@router.post("/analyze-upload", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
async def analyze_and_upload_audio(
    file: UploadFile = File(...),
    role: str = Form(default="song"),
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    """Upload MP3/WAV/FLAC source song or voice reference, extract real metadata, waveform & quality checks."""
    if role not in ("song", "reference"):
        raise HTTPException(status_code=400, detail="Role must be 'song' or 'reference'.")

    settings = get_settings()
    data = await file.read()
    try:
        safe_name = validate_upload_file(
            filename=file.filename or "audio.wav",
            content_type=file.content_type or "",
            data=data,
            kind="audio",
            max_bytes=settings.max_upload_bytes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    max_dur = 120 if role == "reference" else settings.MAX_AUDIO_DURATION_SECONDS
    storage = get_storage_adapter(settings, db=db)
    storage_key = f"uploads/{user.id}/song_conversion_{role}/{uuid.uuid4().hex}_{safe_name}"
    with safe_temp_workspace("kh_analyze_") as tmp:
        tmp_path = tmp / safe_name
        tmp_path.write_bytes(data)
        try:
            meta = probe_audio(tmp_path, max_duration_seconds=max_dur)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

        # Run quality analysis, waveform extraction, and object storage upload in parallel
        # so song uploads respond 2-3x faster without skipping any real audio validation.
        from concurrent.futures import ThreadPoolExecutor

        with ThreadPoolExecutor(max_workers=3) as pool:
            fut_quality = pool.submit(
                analyze_audio_quality,
                tmp_path,
                is_reference=(role == "reference"),
                min_reference_seconds=15.0,
                max_reference_seconds=60.0,
            )
            fut_peaks = pool.submit(extract_waveform_peaks, tmp_path, 64)
            fut_put = pool.submit(
                storage.put_bytes,
                storage_key,
                data,
                file.content_type or "audio/mpeg",
            )
            quality = fut_quality.result()
            peaks = fut_peaks.result()
            fut_put.result()

    record = UploadedFile(
        user_id=user.id,
        original_filename=safe_name,
        storage_key=storage_key,
        mime_type=file.content_type or "audio/mpeg",
        size_bytes=len(data),
        duration_seconds=meta.duration_seconds,
        kind="audio",
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    preview_url = storage.create_signed_download_url(storage_key, filename=safe_name)
    return {
        "id": str(record.id),
        "role": role,
        "filename": record.original_filename,
        "size_bytes": record.size_bytes,
        "duration_seconds": meta.duration_seconds,
        "sample_rate": meta.sample_rate,
        "channels": meta.channels,
        "codec_name": meta.codec_name,
        "waveform_peaks": peaks,
        "preview_url": preview_url,
        "quality": {
            "rms_db": quality.rms_db,
            "silence_ratio": quality.silence_ratio,
            "snr_db": quality.snr_db,
            "is_acceptable": quality.is_acceptable,
            "warnings": quality.warnings,
        },
    }


@router.post("/jobs", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(verify_csrf)])
def create_full_song_conversion_job(
    body: FullSongConversionCreateRequest,
    request: Request,
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    enforce_studio_tool_policy(db, "voice_conversion")
    _require_voice_conversion_services(db, settings)

    if not body.voice_authorization_confirmed:
        raise HTTPException(
            status_code=400,
            detail="Explicit voice authorization confirmation is required before conversion.",
        )
    granular_rights_provided = any(
        value is not None
        for value in (
            body.recording_rights_confirmed,
            body.composition_rights_confirmed,
            body.lyrics_rights_confirmed,
        )
    )
    if granular_rights_provided:
        if not all((
            body.recording_rights_confirmed,
            body.composition_rights_confirmed,
            body.lyrics_rights_confirmed,
        )):
            raise HTTPException(
                status_code=400,
                detail="Recording, composition, and lyrics rights confirmation are all required before conversion.",
            )
    elif not body.original_audio_rights_confirmed:
        raise HTTPException(
            status_code=400,
            detail="Original source audio rights confirmation is required before conversion.",
        )
    if body.recreation_mode == "authorized_melody_recreation" and not body.melody_rights_confirmed:
        raise HTTPException(
            status_code=400,
            detail="Melody rights confirmation is required for Authorized Melody Recreation mode. Use Original Composition mode if you do not hold melody rights.",
        )
    if body.reference_master_file_id and not body.reference_master_rights_confirmed:
        raise HTTPException(
            status_code=400,
            detail="Reference mastering requires explicit rights confirmation for the reference audio.",
        )

    idem_key = body.idempotency_key or f"fullsong:{user.id}:{uuid.uuid4()}"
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
        raise HTTPException(status_code=404, detail="Uploaded source song not found or not owned by user.")

    storage = get_storage_adapter(settings, db=db)
    try:
        source_sha256 = hashlib.sha256(storage.get_bytes(src.storage_key)).hexdigest()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to verify source-audio integrity for rights provenance. Please retry after storage is available.",
        ) from exc

    vm = db.scalar(
        select(VoiceModel).where(VoiceModel.id == body.voice_model_id, VoiceModel.is_active.is_(True))
    )
    if not vm:
        raise HTTPException(status_code=404, detail="Authorized voice model not found.")

    try:
        actioned_takedown = db.scalar(
            select(TakedownRequest).where(
                TakedownRequest.target_voice_model_id == vm.id,
                TakedownRequest.status == "actioned",
            ).limit(1)
        )
    except Exception:
        db.rollback()
        actioned_takedown = None
    if actioned_takedown:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This voice model is blocked by an actioned copyright takedown and cannot be used for conversion.",
        )

    capabilities = vm.capabilities_json or {}
    screening_flags: list[str] = []
    source_name_lower = src.original_filename.lower()
    if any(marker in source_name_lower for marker in ("official audio", "official video", "official music", "hit song")):
        screening_flags.append("official_release_label")
    if not capabilities.get("rights_evidence_ref"):
        screening_flags.append("voice_model_evidence_unverified")
    copyright_status = "pending_review" if screening_flags else "review_required"
    rights_attestation = {
        "voice_authorization_confirmed": True,
        "recording_rights_confirmed": (
            body.recording_rights_confirmed
            if body.recording_rights_confirmed is not None
            else body.original_audio_rights_confirmed
        ),
        "composition_rights_confirmed": (
            body.composition_rights_confirmed
            if body.composition_rights_confirmed is not None
            else body.original_audio_rights_confirmed
        ),
        "lyrics_rights_confirmed": (
            body.lyrics_rights_confirmed
            if body.lyrics_rights_confirmed is not None
            else body.original_audio_rights_confirmed
        ),
    }
    conversion_engine = str(capabilities.get("engine") or vm.model_type or "rvc_v2").strip().lower()
    if conversion_engine in {"soulx", "soulx-svc", "soulx_svc", "soulx-singer-svc"} and not body.reference_file_id:
        raise HTTPException(status_code=400, detail="SoulX-Singer-SVC requires an authorized 15–60 second reference voice.")

    # Copyright & licensing governance: protected heritage models & commercial permission tracking
    protected_heritage_slugs = {"keo-sarath", "pen-ran", "sinn-sisamouth", "in-yeng"}
    is_protected_heritage = (
        vm.slug.lower() in protected_heritage_slugs
        or vm.license_type in {"protected_heritage", "non_commercial", "research_only"}
        or bool(capabilities.get("protected_heritage"))
    )
    model_allows_commercial = bool(capabilities.get("commercial_use_allowed", vm.license_type in {"authorized_original", "commercial_licensed"})) and not is_protected_heritage

    if body.commercial_use_requested and (not model_allows_commercial or (body.recreation_mode == "authorized_melody_recreation" and not body.melody_rights_confirmed)):
        copyright_review_status = "review_required"
        commercial_export_allowed = False
    elif body.commercial_use_requested and model_allows_commercial:
        copyright_review_status = "commercial_licensed"
        commercial_export_allowed = True
    else:
        copyright_review_status = "approved_for_private"
        commercial_export_allowed = False

    ref = None
    if body.reference_file_id:
        if not vm.supports_reference_audio:
            raise HTTPException(status_code=400, detail="Selected voice model does not support reference audio.")
        ref = db.scalar(
            select(UploadedFile).where(
                UploadedFile.id == body.reference_file_id,
                UploadedFile.user_id == user.id,
                UploadedFile.deleted_at.is_(None),
            )
        )
        if not ref:
            raise HTTPException(status_code=404, detail="Reference voice file not found or not owned by user.")

    ref_master = None
    if body.reference_master_file_id:
        ref_master = db.scalar(
            select(UploadedFile).where(
                UploadedFile.id == body.reference_master_file_id,
                UploadedFile.user_id == user.id,
                UploadedFile.deleted_at.is_(None),
            )
        )
        if not ref_master:
            raise HTTPException(status_code=404, detail="Reference mastering file not found or not owned by user.")

    cost = 12 if body.output_mode == "stems_zip" else 8
    try:
        debit_credits(db, user.id, cost, "job_debit", f"Full-Song Singing Voice Conversion ({vm.name})")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail=str(exc))

    copyright_governance = {
        "recreation_mode": body.recreation_mode,
        "voice_license_type": vm.license_type,
        "is_protected_heritage_model": is_protected_heritage,
        "voice_authorization_confirmed": True,
        "original_audio_rights_confirmed": True,
        "melody_rights_confirmed": body.melody_rights_confirmed,
        "commercial_use_requested": body.commercial_use_requested,
        "commercial_export_allowed": commercial_export_allowed,
        "copyright_review_status": copyright_review_status,
        "copyright_status": copyright_status,
        "source_sha256": source_sha256,
        "rights_attestation": rights_attestation,
        "source_audio_metadata": {
            "source_file_id": str(src.id),
            "filename": src.original_filename,
            "duration_seconds": src.duration_seconds,
        },
        "legal_notice": (
            "Changing an arrangement or reducing audio similarity does not by itself grant copyright clearance. "
            "Commercial distribution requires valid rights to the underlying composition, melody, and voice."
        ),
    }

    job_settings = {
        "recreation_mode": body.recreation_mode,
        "instrumental_mode": body.instrumental_mode,
        "style_prompt": (body.style_prompt or "").strip() or None,
        "vocal_reverb": body.vocal_reverb,
        "vocal_mix_balance": body.vocal_mix_balance,
        "vocal_autotune": body.vocal_autotune,
        "arrangement_mode": body.arrangement_mode,
        "genre": body.genre,
        "mood": body.mood,
        "bpm": body.bpm,
        "instruments": body.instruments,
        "arrangement": body.arrangement.model_dump(),
        "pitch_shift": body.pitch_shift,
        "f0_method": body.f0_method,
        "index_rate": body.index_rate,
        "protect_ratio": body.protect_ratio,
        "rms_mix_rate": body.rms_mix_rate,
        "voice_similarity": body.voice_similarity,
        "conversion_quality": body.conversion_quality,
        "preserve_timing": body.preserve_timing,
        "output_mode": body.output_mode,
        "full_song_remix": body.output_mode in ("final_mix", "stems_zip"),
        "reference_master_file_id": str(ref_master.id) if ref_master else None,
        "reference_master_rights_confirmed": body.reference_master_rights_confirmed,
        "copyright_governance": copyright_governance,
        "copyright_status": copyright_status,
        "copyright_screening": {
            "flags": screening_flags,
            "screened_at": datetime.now(timezone.utc).isoformat(),
        },
        "source_audio_sha256": source_sha256,
        "rights_attestation": rights_attestation,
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
        stage="queued",
        output_mode=body.output_mode,
        visibility=body.visibility,
        settings_json=job_settings,
        voice_authorization_confirmed=True,
        original_audio_rights_confirmed=True,
        status="queued",
        progress=5,
        credits_cost=cost,
    )
    db.add(job)
    db.flush()

    client_ip = request.client.host if request.client else None
    db.add(
        VoiceModelAuthorization(
            user_id=user.id,
            voice_model_id=vm.id,
            conversion_job_id=job.id,
            authorization_type="reference_conditioned" if ref else vm.license_type,
            voice_rights_confirmed=True,
            source_audio_rights_confirmed=True,
            attestation_text=(
                "User explicitly confirmed legal authorization to use the target voice model/reference "
                "and confirmed rights to process the uploaded source song."
            ),
            ip_address=client_ip,
        )
    )
    db.add(
        ProcessingEvent(
            conversion_job_id=job.id,
            stage="queued",
            progress=5,
            message="Job queued for full-song singing voice conversion.",
            metadata_json={"output_mode": body.output_mode, "has_reference": bool(ref)},
        )
    )
    db.add(
        AuditLog(
            actor_user_id=user.id,
            action="song_conversion.create",
            target_type="conversion_job",
            target_id=str(job.id),
            ip_address=client_ip,
            details_json={
                "voice_model": vm.slug,
                "output_mode": body.output_mode,
                "recreation_mode": body.recreation_mode,
                "copyright_review_status": copyright_review_status,
                "copyright_status": copyright_status,
                "source_sha256": source_sha256,
                "commercial_export_allowed": commercial_export_allowed,
                "credits": cost,
            },
        )
    )

    q_res = _enqueue_committed_conversion(
        db, job, idem_key, "Refund for full-song conversion dispatch failure"
    )
    return {
        "job_id": str(job.id),
        "status": job.status,
        "stage": job.stage,
        "recreation_mode": body.recreation_mode,
        "copyright_review_status": copyright_review_status,
        "commercial_export_allowed": commercial_export_allowed,
        "credits_cost": cost,
        "queue": q_res,
    }


@router.get("/jobs")
def list_full_song_conversion_jobs(
    limit: int = 20,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    storage = get_storage_adapter(db=db)
    jobs = db.scalars(
        select(ConversionJob)
        .where(ConversionJob.user_id == user.id)
        .order_by(desc(ConversionJob.created_at))
        .limit(min(100, max(1, limit * 2)))
    ).all()
    visible = [j for j in jobs if not (j.settings_json or {}).get("hidden_from_feed")][: min(50, max(1, limit))]
    return {"items": [_serialize_job(db, storage, j) for j in visible]}


@router.delete("/jobs", dependencies=[Depends(verify_csrf)])
def clear_finished_song_conversion_jobs(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Clear completed, failed, and cancelled tracks from the user's Generated Tracks feed."""
    jobs = db.scalars(
        select(ConversionJob).where(
            ConversionJob.user_id == user.id,
            ConversionJob.status.in_(("completed", "failed", "cancelled")),
        )
    ).all()
    cleared = 0
    for j in jobs:
        cfg = dict(j.settings_json or {})
        if not cfg.get("hidden_from_feed"):
            cfg["hidden_from_feed"] = True
            cfg["hidden_at"] = datetime.now(timezone.utc).isoformat()
            j.settings_json = cfg
            cleared += 1
    db.commit()
    return {"cleared": cleared, "status": "ok"}


@router.delete("/jobs/{job_id}", dependencies=[Depends(verify_csrf)])
def clear_single_song_conversion_job(
    job_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Clear a single finished/failed/cancelled track from the user's Generated Tracks feed."""
    job = db.scalar(select(ConversionJob).where(ConversionJob.id == job_id, ConversionJob.user_id == user.id))
    if not job:
        raise HTTPException(status_code=404, detail="Conversion job not found.")
    if job.status in ("queued", "processing"):
        raise HTTPException(status_code=400, detail="Cancel the running job before clearing it.")
    cfg = dict(job.settings_json or {})
    cfg["hidden_from_feed"] = True
    cfg["hidden_at"] = datetime.now(timezone.utc).isoformat()
    job.settings_json = cfg
    db.commit()
    return {"cleared": True, "job_id": str(job.id)}


@router.get("/jobs/{job_id}")
def get_full_song_conversion_job(
    job_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.scalar(select(ConversionJob).where(ConversionJob.id == job_id, ConversionJob.user_id == user.id))
    if not job:
        raise HTTPException(status_code=404, detail="Conversion job not found.")
    return _serialize_job(db, get_storage_adapter(db=db), job)


@router.get("/jobs/{job_id}/rights-certificate")
def get_song_conversion_rights_certificate(
    job_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.scalar(
        select(ConversionJob).where(
            ConversionJob.id == job_id,
            ConversionJob.user_id == user.id,
        )
    )
    if not job:
        raise HTTPException(status_code=404, detail="Conversion job not found.")
    source = db.get(UploadedFile, job.source_file_id)
    model = db.get(VoiceModel, job.voice_model_id)
    settings_json = job.settings_json or {}
    capabilities = (model.capabilities_json or {}) if model else {}
    governance = settings_json.get("copyright_governance") or {}
    return {
        "job_id": str(job.id),
        "copyright_status": settings_json.get("copyright_status", "pending_review"),
        "is_copyright_free_certified": False,
        "source_audio": {
            "file_id": str(source.id) if source else None,
            "filename": source.original_filename if source else None,
            "sha256": settings_json.get("source_audio_sha256"),
        },
        "voice_model": {
            "id": str(model.id) if model else None,
            "name": model.name if model else None,
            "model_version": capabilities.get("model_version"),
            "rights_evidence_ref": capabilities.get("rights_evidence_ref"),
        },
        "attestation": settings_json.get("rights_attestation") or {},
        "screening": settings_json.get("copyright_screening") or {"flags": []},
        "disclaimer": (
            "This rights record documents user attestations and technical provenance only; "
            "it does not certify that the source recording, composition, lyrics, or voice is copyright-free."
        ),
    }


@router.post("/jobs/{job_id}/cancel", dependencies=[Depends(verify_csrf)])
def cancel_song_conversion_job(
    job_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.scalar(select(ConversionJob).where(ConversionJob.id == job_id, ConversionJob.user_id == user.id))
    if not job:
        raise HTTPException(status_code=404, detail="Conversion job not found.")
    if job.status in ("completed", "failed", "cancelled"):
        return {"message": f"Job already in terminal state: {job.status}", "status": job.status}

    JobQueueService().cancel_job("rvc", str(job.id))
    job.status = "cancelled"
    job.stage = "cancelled"
    job.completed_at = datetime.now(timezone.utc)
    db.add(
        ProcessingEvent(
            conversion_job_id=job.id,
            stage="cancelled",
            progress=job.progress,
            message="Job cancelled by user. Credits refunded.",
            metadata_json={},
        )
    )
    refund_or_grant_credits(
        db, user.id, job.credits_cost, "job_refund", "Refund for cancelled song conversion", str(job.id)
    )
    db.commit()
    return {"message": "Conversion job cancelled and credits refunded.", "job_id": str(job.id)}


@router.post("/jobs/{job_id}/retry", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(verify_csrf)])
def retry_song_conversion_job(
    job_id: uuid.UUID,
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    job = db.scalar(select(ConversionJob).where(ConversionJob.id == job_id, ConversionJob.user_id == user.id))
    if not job:
        raise HTTPException(status_code=404, detail="Conversion job not found.")
    if job.status not in ("failed", "cancelled"):
        raise HTTPException(status_code=400, detail="Only failed or cancelled jobs can be retried.")

    try:
        debit_credits(db, user.id, job.credits_cost, "job_debit", f"Retry Full-Song Conversion ({job.id})")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail=str(exc))

    job.status = "queued"
    job.stage = "queued"
    job.progress = 5
    job.error_message = None
    job.started_at = None
    job.completed_at = None
    job.retry_count = (job.retry_count or 0) + 1
    retry_idem = f"retry:{job.id}:{job.retry_count}:{uuid.uuid4().hex[:8]}"

    db.add(
        ProcessingEvent(
            conversion_job_id=job.id,
            stage="queued",
            progress=5,
            message=f"Retry #{job.retry_count} queued.",
            metadata_json={"retry_count": job.retry_count},
        )
    )
    q_res = _enqueue_committed_conversion(
        db, job, retry_idem, "Refund for full-song conversion retry dispatch failure"
    )
    return {"job_id": str(job.id), "status": job.status, "retry_count": job.retry_count, "queue": q_res}


@router.patch("/jobs/{job_id}/visibility", dependencies=[Depends(verify_csrf)])
def update_job_visibility(
    job_id: uuid.UUID,
    body: VisibilityUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.scalar(select(ConversionJob).where(ConversionJob.id == job_id, ConversionJob.user_id == user.id))
    if not job:
        raise HTTPException(status_code=404, detail="Conversion job not found.")
    job.visibility = body.visibility
    db.commit()
    return {"job_id": str(job.id), "visibility": job.visibility}


@router.post("/abuse-report", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def submit_abuse_report(
    body: AbuseReportRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = AbuseReport(
        reporter_user_id=user.id,
        target_job_id=body.target_job_id,
        target_voice_model_id=body.target_voice_model_id,
        reason=body.reason.strip(),
        details=body.details.strip(),
        status="open",
    )
    db.add(report)
    db.add(
        AuditLog(
            actor_user_id=user.id,
            action="song_conversion.abuse_report",
            target_type="abuse_report",
            target_id=str(report.id),
            ip_address=request.client.host if request.client else None,
            details_json={"reason": body.reason.strip()},
        )
    )
    db.commit()
    db.refresh(report)
    return {"id": str(report.id), "status": report.status, "message": "Abuse report recorded for review."}


class AdminGeminiLyricsRequest(BaseModel):
    system_prompt: str = Field(..., min_length=10, max_length=2000)
    user_prompt: str = Field(..., min_length=5, max_length=2000)


@router.post("/lyrics/generate")
def generate_lyrics_from_admin_vault(
    payload: AdminGeminiLyricsRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    import httpx
    from sqlalchemy import select
    from app.models.ai_agent_models import AiProvider, AiProviderSecret
    from app.services.secret_vault import decrypt_secret

    prov = db.scalar(
        select(AiProvider).where(
            AiProvider.provider_kind == "google_gemini",
            AiProvider.is_enabled.is_(True),
        )
    )
    if not prov:
        raise HTTPException(status_code=503, detail="Google Gemini provider is not enabled in Admin.")
    secret = db.scalar(select(AiProviderSecret).where(AiProviderSecret.provider_id == prov.id))
    if not secret:
        raise HTTPException(status_code=503, detail="Google Gemini API key is not configured in Admin.")

    api_key = decrypt_secret(secret.ciphertext_b64, secret.nonce_b64, secret.key_version)
    model_id = (prov.default_model_id or "gemini-2.5-flash").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent?key={api_key}"
    resp = httpx.post(
        url,
        json={
            "contents": [{"parts": [{"text": f"{payload.system_prompt}\n\n{payload.user_prompt}"}]}],
            "generationConfig": {"temperature": 0.85, "maxOutputTokens": 1800},
        },
        timeout=20.0,
    )
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail=f"Gemini API error ({resp.status_code})")
    data = resp.json()
    text = (
        (data.get("candidates") or [{}])[0]
        .get("content", {})
        .get("parts", [{}])[0]
        .get("text", "")
        .strip()
    )
    if not text:
        raise HTTPException(status_code=502, detail="Empty response from Gemini")
    return {"lyrics": text, "provider": "gemini-admin", "model": model_id}
