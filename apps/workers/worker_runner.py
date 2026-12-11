"""
RQ Worker Entrypoint for KH MUSIC AI VOICE.
Executes queued jobs:
  1. Checks cancellation flag
  2. Ensures GPU worker ready (or uses Mock mode if AI_MOCK_MODE=true)
  3. Runs engine adapter inside safe_temp_workspace
  4. Uploads output to LocalStorage or Cloudflare R2
  5. Updates DB status, creates Song / GeneratedFile / Notification
  6. Refunds credits and pushes to DLQ on failure
"""

from __future__ import annotations

import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import update

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(ROOT_DIR / "apps" / "api"))

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models.all_models import (
    AudioStem,
    ConversionJob,
    GeneratedFile,
    GenerationJob,
    Notification,
    ProcessingEvent,
    SeparationJob,
    Song,
    UploadedFile,
    VoiceModel,
)
from app.services.credits import refund_or_grant_credits
from app.services.gpu_manager import get_gpu_manager, resolve_gpu_runtime
from app.services.queue import JobQueueService
from app.services.storage import get_storage_adapter
from apps.workers.audio.processor import (
    analyze_audio_quality,
    extract_waveform_peaks,
    mix_and_normalize_song,
    normalize_audio_to_wav,
    package_stems_zip,
    probe_audio,
    safe_temp_workspace,
)
from apps.workers.music.ace_step_adapter import ACEStepRemoteAdapter, MockMusicAdapter
from apps.workers.rvc.rvc_adapter import MockRVCAdapter, RVCRemoteAdapter, mix_vocals_and_instrumental
from apps.workers.separation.demucs_adapter import DemucsRemoteAdapter, MockSeparationAdapter
from apps.workers.soulx.soulx_adapter import SoulXRemoteAdapter


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)

def _claim_job(db, model, job_id: str, progress: int = 10):
    """Atomically transition queued -> processing; duplicate RQ deliveries do no work."""
    result = db.execute(
        update(model)
        .where(model.id == uuid.UUID(job_id), model.status == "queued")
        .values(status="processing", progress=progress, started_at=_utcnow())
    )
    if result.rowcount != 1:
        db.rollback()
        return None
    db.commit()
    return db.get(model, uuid.UUID(job_id))


def _voice_conversion_engine(voice_model: VoiceModel) -> str:
    capabilities = voice_model.capabilities_json or {}
    declared = capabilities.get("engine") or capabilities.get("runtime")
    if declared:
        return str(declared).strip().lower()
    return str(voice_model.model_type or "rvc_v2").strip().lower()


def run_music_generation_job(job_id: str, payload: dict) -> dict:
    settings = get_settings()
    queue = JobQueueService()
    db = SessionLocal()
    storage = get_storage_adapter(settings, db=db)
    try:
        if queue.is_cancelled(job_id):
            return {"status": "cancelled"}
        job = _claim_job(db, GenerationJob, job_id, progress=15)
        if not job:
            return {"status": "duplicate_or_not_queued"}

        if settings.ACE_STEP_API_URL.strip():
            if settings.is_production:
                api_url = settings.ACE_STEP_API_URL.strip().lower()
                api_key = settings.ACE_STEP_API_KEY or ""
                if settings.AI_MOCK_MODE:
                    raise RuntimeError("AI_MOCK_MODE must be disabled in Production.")
                if (
                    not api_url.startswith("https://")
                    or "example.com" in api_url
                    or len(api_key) < 24
                    or "__SET_" in api_key
                    or "change_me" in api_key.lower()
                ):
                    raise RuntimeError("ACE-Step production endpoint or API credentials are not securely configured.")
            adapter = ACEStepRemoteAdapter(
                settings.ACE_STEP_API_URL,
                settings.ACE_STEP_API_KEY,
                model_id=settings.ACE_STEP_MODEL_ID,
                thinking=settings.ACE_STEP_THINKING,
                poll_interval_seconds=settings.ACE_STEP_POLL_INTERVAL_SECONDS,
                generation_timeout_seconds=settings.ACE_STEP_GENERATION_TIMEOUT_SECONDS,
            )
        elif not settings.is_production and settings.AI_MOCK_MODE:
            adapter = MockMusicAdapter()
        else:
            raise RuntimeError(
                "Real music inference is not configured. Set ACE_STEP_API_URL and ACE_STEP_API_KEY; "
                "synthetic music fallback is disabled outside explicit development mock mode."
            )

        with safe_temp_workspace("music_") as tmp:
            job.progress = 45
            db.commit()
            result = adapter.generate(
                prompt=job.prompt,
                negative_prompt=job.negative_prompt,
                duration_seconds=job.duration_seconds,
                settings_json=job.settings_json or {},
                output_dir=tmp,
            )
            wav_for_peaks = tmp / "mock_music.wav"
            peaks = extract_waveform_peaks(wav_for_peaks if wav_for_peaks.exists() else result.output_path)

            storage_key = f"generated/{job.user_id}/music/{job.id}/{result.output_path.name}"
            storage.put_file(storage_key, result.output_path, result.mime_type)

            gen_file = GeneratedFile(
                user_id=job.user_id,
                storage_key=storage_key,
                filename=result.output_path.name,
                mime_type=result.mime_type,
                size_bytes=result.output_path.stat().st_size,
                duration_seconds=result.duration_seconds,
                waveform_peaks=peaks,
                file_role="master",
            )
            db.add(gen_file)
            db.flush()

            song = Song(
                user_id=job.user_id,
                project_id=job.project_id,
                title=(job.settings_json or {}).get("title") or job.prompt[:60],
                prompt=job.prompt,
                genre=(job.settings_json or {}).get("genre"),
                source_type="music_gen",
                audio_file_id=gen_file.id,
                duration_seconds=result.duration_seconds,
            )
            db.add(song)
            db.flush()

            job.output_file_id = gen_file.id
            job.song_id = song.id
            job.status = "completed"
            job.progress = 100
            job.completed_at = _utcnow()
            db.add(
                Notification(
                    user_id=job.user_id,
                    title="Music Generation Complete",
                    message=f"'{song.title}' is ready in your library.",
                    category="success",
                    link_url="/library",
                )
            )
            db.commit()
            return {"status": "completed", "song_id": str(song.id)}
    except Exception as exc:
        db.rollback()
        job = db.get(GenerationJob, uuid.UUID(job_id))
        if job and job.status not in ("completed", "cancelled"):
            job.status = "failed"
            job.error_message = str(exc)[:500]
            job.completed_at = _utcnow()
            refund_or_grant_credits(db, job.user_id, job.credits_cost, "job_refund", "Refund for failed music job", str(job.id))
            db.commit()
        queue.push_dead_letter(job_id, "music", str(exc), payload)
        raise
    finally:
        db.close()


def run_rvc_conversion_job(job_id: str, payload: dict) -> dict:
    settings = get_settings()
    queue = JobQueueService()
    db = SessionLocal()
    storage = get_storage_adapter(settings, db=db)
    try:
        if queue.is_cancelled(job_id):
            return {"status": "cancelled"}
        job = _claim_job(db, ConversionJob, job_id, progress=20)
        if not job:
            return {"status": "duplicate_or_not_queued"}

        src_file = db.get(UploadedFile, job.source_file_id)
        voice_model = db.get(VoiceModel, job.voice_model_id)
        if not src_file or not voice_model:
            raise ValueError("Missing source file or voice model.")

        gpu_rt = resolve_gpu_runtime(settings, db=db)
        gpu_status = get_gpu_manager(settings, db=db).ensure_worker_ready()
        if not gpu_rt["use_remote"]:
            provider_err = settings.check_ai_provider_available("RVC Voice Conversion")
            if provider_err:
                raise RuntimeError(provider_err)

        worker_url = gpu_status.worker_url or gpu_rt["worker_url"]
        use_remote = bool(gpu_rt["use_remote"] and worker_url)
        worker_secret = gpu_rt["shared_secret"]
        engine = _voice_conversion_engine(voice_model)
        if engine in {"soulx", "soulx-svc", "soulx_svc", "soulx-singer-svc"}:
            if not payload.get("reference_file_id"):
                raise ValueError("SoulX-Singer-SVC requires an authorized reference voice file.")
            adapter = SoulXRemoteAdapter(worker_url, worker_secret)
        else:
            adapter = (
                RVCRemoteAdapter(worker_url, worker_secret)
                if use_remote
                else MockRVCAdapter()
            )

        sep_adapter = (
            DemucsRemoteAdapter(worker_url, worker_secret)
            if use_remote
            else MockSeparationAdapter()
        )
        ref_id = payload.get("reference_file_id")
        full_remix = payload.get("full_song_remix", True)

        with safe_temp_workspace("rvc_") as tmp:
            local_src = storage.download_to_path(src_file.storage_key, tmp / src_file.original_filename)
            meta = probe_audio(local_src, settings.MAX_AUDIO_DURATION_SECONDS)

            ref_local = None
            if ref_id:
                ref_rec = db.get(UploadedFile, uuid.UUID(ref_id))
                if ref_rec:
                    ref_local = storage.download_to_path(ref_rec.storage_key, tmp / f"ref_{ref_rec.original_filename}")

            vocal_input = local_src
            inst_path = None
            if full_remix:
                job.progress = 35
                db.commit()
                sep_res = sep_adapter.separate(local_src, "demucs_htdemucs", "2stems", tmp)
                vocal_input = sep_res.vocals_path
                inst_path = sep_res.instrumental_path

            job.progress = 65
            db.commit()
            res = adapter.convert(
                source_path=vocal_input,
                model_path=voice_model.model_path,
                index_path=voice_model.index_path,
                pitch_shift=job.pitch_shift,
                index_rate=job.index_rate,
                protect_ratio=job.protect_ratio,
                f0_method=job.f0_method,
                output_dir=tmp,
                reference_path=ref_local,
            )
            if full_remix and inst_path and inst_path.exists():
                final_mix = tmp / f"full_remix_{res.output_path.stem}.mp3"
                mix_vocals_and_instrumental(res.output_path, inst_path, final_mix)
                res.output_path = final_mix
            storage_key = f"generated/{job.user_id}/rvc/{job.id}/{res.output_path.name}"
            storage.put_file(storage_key, res.output_path, res.mime_type)
            gen_file = GeneratedFile(
                user_id=job.user_id,
                storage_key=storage_key,
                filename=res.output_path.name,
                mime_type=res.mime_type,
                size_bytes=res.output_path.stat().st_size,
                duration_seconds=meta.duration_seconds,
                waveform_peaks=extract_waveform_peaks(res.output_path),
                file_role="rvc",
            )
            db.add(gen_file)
            db.flush()
            db.add(
                Song(
                    user_id=job.user_id,
                    project_id=job.project_id,
                    title=f"{voice_model.name} - {src_file.original_filename}",
                    source_type="rvc",
                    audio_file_id=gen_file.id,
                    duration_seconds=meta.duration_seconds,
                )
            )
            job.output_file_id = gen_file.id
            job.status = "completed"
            job.progress = 100
            job.completed_at = _utcnow()
            db.commit()
            return {"status": "completed", "output_file_id": str(gen_file.id)}
    except Exception as exc:
        db.rollback()
        job = db.get(ConversionJob, uuid.UUID(job_id))
        if job and job.status not in ("completed", "cancelled"):
            job.status = "failed"
            job.error_message = str(exc)[:500]
            job.completed_at = _utcnow()
            refund_or_grant_credits(db, job.user_id, job.credits_cost, "job_refund", "Refund for failed RVC job", str(job.id))
            db.commit()
        queue.push_dead_letter(job_id, "rvc", str(exc), payload)
        raise
    finally:
        db.close()


def run_separation_job(job_id: str, payload: dict) -> dict:
    settings = get_settings()
    queue = JobQueueService()
    db = SessionLocal()
    storage = get_storage_adapter(settings, db=db)
    try:
        if queue.is_cancelled(job_id):
            return {"status": "cancelled"}
        job = _claim_job(db, SeparationJob, job_id, progress=20)
        if not job:
            return {"status": "duplicate_or_not_queued"}

        src_file = db.get(UploadedFile, job.source_file_id)
        if not src_file:
            raise ValueError("Source file not found.")

        gpu_rt = resolve_gpu_runtime(settings, db=db)
        gpu_status = get_gpu_manager(settings, db=db).ensure_worker_ready()
        worker_url = gpu_status.worker_url or gpu_rt["worker_url"]
        if not gpu_rt["use_remote"]:
            provider_err = settings.check_ai_provider_available("Demucs/UVR Vocal Separation")
            if provider_err:
                raise RuntimeError(provider_err)

        adapter = (
            DemucsRemoteAdapter(worker_url, gpu_rt["shared_secret"])
            if gpu_rt["use_remote"] and worker_url
            else MockSeparationAdapter()
        )

        with safe_temp_workspace("sep_") as tmp:
            local_src = storage.download_to_path(src_file.storage_key, tmp / src_file.original_filename)
            meta = probe_audio(local_src, settings.MAX_AUDIO_DURATION_SECONDS)
            res = adapter.separate(local_src, job.engine_name, job.stems_mode, tmp)

            v_key = f"generated/{job.user_id}/separation/{job.id}/{res.vocals_path.name}"
            i_key = f"generated/{job.user_id}/separation/{job.id}/{res.instrumental_path.name}"
            storage.put_file(v_key, res.vocals_path, res.mime_type)
            storage.put_file(i_key, res.instrumental_path, res.mime_type)

            v_file = GeneratedFile(
                user_id=job.user_id,
                storage_key=v_key,
                filename=res.vocals_path.name,
                mime_type=res.mime_type,
                size_bytes=res.vocals_path.stat().st_size,
                duration_seconds=meta.duration_seconds,
                file_role="vocals",
            )
            i_file = GeneratedFile(
                user_id=job.user_id,
                storage_key=i_key,
                filename=res.instrumental_path.name,
                mime_type=res.mime_type,
                size_bytes=res.instrumental_path.stat().st_size,
                duration_seconds=meta.duration_seconds,
                file_role="instrumental",
            )
            db.add_all([v_file, i_file])
            db.flush()

            job.vocals_file_id = v_file.id
            job.instrumental_file_id = i_file.id
            job.status = "completed"
            job.progress = 100
            job.completed_at = _utcnow()
            db.commit()
            return {"status": "completed"}
    except Exception as exc:
        db.rollback()
        job = db.get(SeparationJob, uuid.UUID(job_id))
        if job and job.status not in ("completed", "cancelled"):
            job.status = "failed"
            job.error_message = str(exc)[:500]
            job.completed_at = _utcnow()
            refund_or_grant_credits(db, job.user_id, job.credits_cost, "job_refund", "Refund for failed separation job", str(job.id))
            db.commit()
        queue.push_dead_letter(job_id, "separation", str(exc), payload)
        raise
    finally:
        db.close()


def _record_stage(db, job: ConversionJob, stage: str, progress: int, message: str, meta: dict | None = None) -> None:
    job.stage = stage
    job.progress = progress
    db.add(
        ProcessingEvent(
            conversion_job_id=job.id,
            stage=stage,
            progress=progress,
            message=message,
            metadata_json=meta or {},
        )
    )
    db.commit()


def run_full_song_conversion_job(job_id: str, payload: dict) -> dict:
    """9-stage Full-Song Singing Voice Conversion pipeline with real stage events, stems & ZIP export."""
    settings = get_settings()
    db = SessionLocal()
    queue = JobQueueService()
    storage = get_storage_adapter(settings, db=db)
    try:
        gpu_rt = resolve_gpu_runtime(settings, db=db)
        if not gpu_rt["use_remote"] or not gpu_rt["worker_url"]:
            raise RuntimeError(
                "AI Song Cover requires real Demucs and RVC inference; configure a live Vast.ai or RunPod GPU worker in Admin > Integrations."
            )
        if queue.is_cancelled(job_id):
            return {"status": "cancelled"}
        job = _claim_job(db, ConversionJob, job_id, progress=10)
        if not job:
            return {"status": "duplicate_or_not_queued"}

        src_file = db.get(UploadedFile, job.source_file_id)
        voice_model = db.get(VoiceModel, job.voice_model_id)
        if not src_file or not voice_model:
            raise ValueError("Missing source audio file or authorized voice model.")

        _record_stage(db, job, "analyzing_audio", 12, "Decoding and normalizing source song audio.")

        gpu_status = get_gpu_manager(settings, db=db).ensure_worker_ready()

        worker_url = gpu_status.worker_url or gpu_rt["worker_url"]
        worker_secret = gpu_rt["shared_secret"]
        engine = _voice_conversion_engine(voice_model)
        if engine in {"soulx", "soulx-svc", "soulx_svc", "soulx-singer-svc"}:
            if not job.reference_file_id:
                raise ValueError("SoulX-Singer-SVC requires an authorized reference voice file.")
            rvc_adapter = SoulXRemoteAdapter(worker_url, worker_secret)
        else:
            rvc_adapter = RVCRemoteAdapter(worker_url, worker_secret)
        sep_adapter = DemucsRemoteAdapter(worker_url, worker_secret)

        with safe_temp_workspace("fullsong_") as tmp:
            local_src = storage.download_to_path(src_file.storage_key, tmp / src_file.original_filename)
            meta = probe_audio(local_src, settings.MAX_AUDIO_DURATION_SECONDS)
            normalized_wav = normalize_audio_to_wav(local_src, tmp / "normalized_source.wav")

            if queue.is_cancelled(job_id):
                return {"status": "cancelled"}

            # Stage 2: Vocal & Instrumental Separation
            _record_stage(db, job, "separating_vocals", 28, "Separating vocals and instrumental stems.")
            sep_res = sep_adapter.separate(normalized_wav, "demucs_htdemucs", "2stems", tmp)

            def _store_stem(role: str, path: Path, mime: str) -> GeneratedFile:
                key = f"generated/{job.user_id}/song_conversion/{job.id}/{role}_{path.name}"
                storage.put_file(key, path, mime)
                gf = GeneratedFile(
                    user_id=job.user_id,
                    storage_key=key,
                    filename=f"{role}_{path.name}",
                    mime_type=mime,
                    size_bytes=path.stat().st_size,
                    duration_seconds=meta.duration_seconds,
                    waveform_peaks=extract_waveform_peaks(path) if mime.startswith("audio/") else None,
                    file_role=role,
                )
                db.add(gf)
                db.flush()
                db.add(
                    AudioStem(
                        conversion_job_id=job.id,
                        user_id=job.user_id,
                        stem_role=role,
                        generated_file_id=gf.id,
                        duration_seconds=meta.duration_seconds,
                    )
                )
                return gf

            orig_vocals_gf = _store_stem("original_vocals", sep_res.vocals_path, sep_res.mime_type)
            orig_inst_gf = _store_stem("original_instrumental", sep_res.instrumental_path, sep_res.mime_type)
            job.original_vocals_file_id = orig_vocals_gf.id
            job.original_instrumental_file_id = orig_inst_gf.id
            db.commit()

            if queue.is_cancelled(job_id):
                return {"status": "cancelled"}

            # Stage 3: Extract Vocal & Reference Features
            _record_stage(db, job, "extracting_features", 46, "Analyzing vocal pitch contour and reference features.")
            ref_local = None
            if job.reference_file_id:
                ref_rec = db.get(UploadedFile, job.reference_file_id)
                if ref_rec:
                    ref_local = storage.download_to_path(ref_rec.storage_key, tmp / f"ref_{ref_rec.original_filename}")
                    analyze_audio_quality(ref_local, is_reference=True)

            if queue.is_cancelled(job_id):
                return {"status": "cancelled"}

            # Stage 4: Singing Voice Conversion
            _record_stage(
                db,
                job,
                "converting_voice",
                66,
                f"Applying authorized voice conversion ({voice_model.name}, {job.f0_method}).",
                {"engine": engine, "engine_mock": settings.AI_MOCK_MODE},
            )
            conv_res = rvc_adapter.convert(
                source_path=sep_res.vocals_path,
                model_path=voice_model.model_path,
                index_path=voice_model.index_path,
                pitch_shift=job.pitch_shift,
                index_rate=job.index_rate,
                protect_ratio=job.protect_ratio,
                f0_method=job.f0_method,
                output_dir=tmp,
                reference_path=ref_local,
            )
            conv_vocals_gf = _store_stem("converted_vocals", conv_res.output_path, conv_res.mime_type)
            job.converted_vocals_file_id = conv_vocals_gf.id
            db.commit()

            if queue.is_cancelled(job_id):
                return {"status": "cancelled"}

            # Stage 5: Mix & Normalize Converted Vocals with Original Instrumental
            _record_stage(db, job, "mixing_audio", 82, "Aligning converted vocals with original instrumental and normalizing.")
            mixed_mp3 = tmp / f"mixed_{Path(src_file.original_filename).stem}.mp3"
            mix_and_normalize_song(conv_res.output_path, sep_res.instrumental_path, mixed_mp3)
            final_mix_gf = _store_stem("final_mix", mixed_mp3, "audio/mpeg")
            job.output_file_id = final_mix_gf.id
            db.commit()

            # Stage 6: Finalize & Package Stems ZIP
            _record_stage(db, job, "finalizing", 94, "Packaging stems archive and saving to your library.")
            zip_path = tmp / f"stems_{Path(src_file.original_filename).stem}.zip"
            package_stems_zip(
                {
                    "final_mixed_song.mp3": mixed_mp3,
                    "converted_vocals.mp3": conv_res.output_path,
                    "original_vocals.mp3": sep_res.vocals_path,
                    "original_instrumental.mp3": sep_res.instrumental_path,
                },
                zip_path,
            )
            stems_zip_gf = _store_stem("stems_zip", zip_path, "application/zip")
            job.stems_zip_file_id = stems_zip_gf.id

            primary_audio_id = final_mix_gf.id
            if job.output_mode == "converted_vocals":
                primary_audio_id = conv_vocals_gf.id
            elif job.output_mode == "original_instrumental":
                primary_audio_id = orig_inst_gf.id

            db.add(
                Song(
                    user_id=job.user_id,
                    project_id=job.project_id,
                    title=f"{voice_model.name} - {Path(src_file.original_filename).stem}",
                    genre="Voice Conversion",
                    source_type="rvc",
                    audio_file_id=primary_audio_id,
                    duration_seconds=meta.duration_seconds,
                )
            )
            db.add(
                Notification(
                    user_id=job.user_id,
                    title="Full-Song Voice Conversion Complete",
                    message=f"'{Path(src_file.original_filename).stem}' converted with {voice_model.name}.",
                    category="success",
                    link_url="/dashboard/song-conversion",
                )
            )
            job.status = "completed"
            job.completed_at = _utcnow()
            _record_stage(db, job, "completed", 100, "Full-song singing voice conversion completed.")
            return {
                "status": "completed",
                "output_file_id": str(final_mix_gf.id),
                "engine_used": conv_res.engine_used,
            }
    except Exception as exc:
        db.rollback()
        job = db.get(ConversionJob, uuid.UUID(job_id))
        if job and job.status not in ("completed", "cancelled"):
            job.status = "failed"
            job.stage = "failed"
            job.error_message = str(exc)[:500]
            job.completed_at = _utcnow()
            db.add(
                ProcessingEvent(
                    conversion_job_id=job.id,
                    stage="failed",
                    progress=job.progress,
                    message=f"Conversion failed: {str(exc)[:300]}",
                    metadata_json={},
                )
            )
            refund_or_grant_credits(
                db, job.user_id, job.credits_cost, "job_refund", "Refund for failed full-song conversion", str(job.id)
            )
            db.commit()
        queue.push_dead_letter(job_id, "rvc", str(exc), payload)
        raise
    finally:
        db.close()


def _idle_gpu_watchdog() -> None:
    import time
    while True:
        time.sleep(60)
        try:
            cfg = get_settings()
            get_gpu_manager(cfg).shutdown_if_idle()
        except Exception:
            pass


if __name__ == "__main__":
    import threading
    import redis
    from rq import Worker

    cfg = get_settings()
    threading.Thread(target=_idle_gpu_watchdog, daemon=True).start()
    if cfg.OUTBOX_DISPATCH_ENABLED:
        from app.services.outbox import run_outbox_dispatcher
        threading.Thread(target=run_outbox_dispatcher, daemon=True, name="outbox-dispatcher").start()
    conn = redis.Redis.from_url(cfg.REDIS_URL)
    worker = Worker(["music", "rvc", "separation", "audio"], connection=conn)
    worker.work(with_scheduler=True)
