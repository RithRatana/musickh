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

import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import update

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(ROOT_DIR / "apps" / "api"))

from app.core.config import get_settings
from app.db.session import SessionLocal, engine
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
    analyze_percussion_presence,
    blend_clean_and_rvc_vocals,
    detect_possible_vocal_bleed,
    enhance_converted_vocal,
    evaluate_mix_quality,
    evaluate_vocal_quality,
    extract_melody_and_tempo,
    extract_waveform_peaks,
    ensure_audible_percussion,
    master_instrumental_track,
    measure_audio_metrics,
    measure_vocal_instrumental_alignment,
    measure_vocal_profile,
    mix_and_master_song,
    mix_and_normalize_song,
    normalize_audio_to_wav,
    package_stems_zip,
    prepare_vocal_for_conversion,
    probe_audio,
    resolve_vocal_processing_profile,
    safe_temp_workspace,
    transcode_to_mp3,
    validate_mastered_audio,
)
from apps.workers.audio.quality_assurance import build_structured_quality_report
from apps.workers.music.ace_step_adapter import (
    ACEStepRemoteAdapter,
    MockMusicAdapter,
    build_instrumental_prompt,
    is_vocal_reference_conditioning_ready,
    merge_instrumental_style_prompt,
    resolve_auto_arrangement,
)
from apps.workers.rvc.rvc_adapter import MockRVCAdapter, RVCRemoteAdapter, mix_vocals_and_instrumental
from apps.workers.separation.demucs_adapter import (
    BSRoFormerRemoteAdapter,
    DemucsRemoteAdapter,
    MockSeparationAdapter,
)
from apps.workers.soulx.soulx_adapter import SoulXRemoteAdapter


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _new_worker_db():
    engine.dispose()
    return SessionLocal()


def _safe_rollback(db):
    try:
        db.rollback()
        return db
    except Exception:
        try:
            db.close()
        except Exception:
            pass
        return _new_worker_db()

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
    db = _new_worker_db()
    storage = get_storage_adapter(settings, db=db)
    try:
        if queue.is_cancelled(job_id):
            return {"status": "cancelled"}
        job = _claim_job(db, GenerationJob, job_id, progress=15)
        if not job:
            return {"status": "duplicate_or_not_queued"}

        gpu_rt = resolve_gpu_runtime(settings, db=db)
        gpu_mgr = get_gpu_manager(settings, db=db)
        gpu_status = gpu_mgr.ensure_worker_ready()
        worker_url = gpu_status.worker_url or gpu_rt["worker_url"]

        if not gpu_rt["use_remote"]:
            provider_err = settings.check_ai_provider_available("ACE-Step")
            if provider_err:
                raise RuntimeError(provider_err)

        adapter = (
            ACEStepRemoteAdapter(worker_url, gpu_rt["shared_secret"])
            if gpu_rt["use_remote"] and worker_url
            else MockMusicAdapter()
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
            if result.output_path.suffix.lower() == ".wav" and result.engine_used != "ace-step-mock-cpu":
                job.progress = 80
                db.commit()
                mastered_wav = tmp / "mastered_instrumental.wav"
                mastered_mp3 = tmp / "mastered_instrumental.mp3"
                master_instrumental_track(
                    result.output_path,
                    mastered_wav,
                    mastered_mp3,
                    genre=str((job.settings_json or {}).get("genre") or ""),
                    bitrate="320k",
                )
                result.output_path = mastered_mp3 if mastered_mp3.is_file() else mastered_wav
                result.mime_type = "audio/mpeg" if mastered_mp3.is_file() else "audio/wav"
            wav_for_peaks = tmp / "mastered_instrumental.wav"
            if not wav_for_peaks.exists():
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
        db = _safe_rollback(db)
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
    db = _new_worker_db()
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
            if use_remote:
                adapter = RVCRemoteAdapter(worker_url, worker_secret)
            elif settings.APP_ENV.strip().lower() == "development" and settings.AI_MOCK_MODE:
                adapter = MockRVCAdapter()
            else:
                raise RuntimeError(
                    "Real RVC inference is unavailable: configure a live GPU worker and disable AI_MOCK_MODE."
                )

        bs_roformer_ready = bool(((gpu_status.details or {}).get("ready") or {}).get("checks", {}).get("bs_roformer_ready", False))
        sep_adapter = (
            (BSRoFormerRemoteAdapter(worker_url, worker_secret) if bs_roformer_ready else DemucsRemoteAdapter(worker_url, worker_secret))
            if use_remote
            else MockSeparationAdapter()
        )
        sep_engine = "bs_roformer" if (use_remote and bs_roformer_ready) else "demucs_htdemucs"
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
                sep_res = sep_adapter.separate(local_src, sep_engine, "2stems", tmp)
                vocal_input = sep_res.vocals_path
                inst_path = sep_res.instrumental_path

            vocal_qual = analyze_audio_quality(vocal_input, is_reference=False)
            conditioned_vocal = prepare_vocal_for_conversion(
                vocal_input,
                tmp / "conditioned_rvc_vocal.wav",
                snr_db=vocal_qual.snr_db,
            )

            job.progress = 65
            db.commit()
            res = adapter.convert(
                source_path=conditioned_vocal,
                model_path=voice_model.model_path,
                index_path=voice_model.index_path,
                pitch_shift=job.pitch_shift,
                index_rate=min(float(job.index_rate), 0.50),
                protect_ratio=min(0.50, max(float(job.protect_ratio), 0.38)),
                f0_method=job.f0_method or "rmvpe",
                output_dir=tmp,
                reference_path=ref_local,
                rms_mix_rate=0.40,
            )
            if not res.output_path.is_file() or res.output_path.stat().st_size == 0:
                raise RuntimeError("RVC worker returned an empty or missing converted vocal file.")

            enhanced_wav = enhance_converted_vocal(res.output_path, tmp / "enhanced_rvc_vocal.wav")
            if not enhanced_wav.is_file() or enhanced_wav.stat().st_size == 0:
                raise RuntimeError("Vocal enhancement returned an empty or missing audio file.")

            if full_remix:
                # Full-remix requests must never silently degrade to vocal-only output.
                if inst_path is None or not inst_path.is_file() or inst_path.stat().st_size == 0:
                    raise RuntimeError(
                        "Full remix requires a valid separated instrumental stem; refusing vocal-only export."
                    )
                instrumental_quality = analyze_audio_quality(inst_path, is_reference=False)
                if not instrumental_quality.is_acceptable:
                    raise RuntimeError(
                        "Separated instrumental is silent or unusable; refusing vocal-only export "
                        f"(warnings={','.join(instrumental_quality.warnings)})."
                    )
                final_wav = tmp / f"full_remix_{res.output_path.stem}.wav"
                final_mix = tmp / f"full_remix_{res.output_path.stem}.mp3"
                mix_and_master_song(enhanced_wav, inst_path, final_wav, final_mix, bitrate="320k")
                if not final_mix.is_file() or final_mix.stat().st_size == 0:
                    raise RuntimeError("Vocal + instrumental mastering did not produce a valid final mix.")
                res.output_path = final_mix
                res.mime_type = "audio/mpeg"
            else:
                res.output_path = enhanced_wav
                res.mime_type = "audio/wav"

            # Apply the same structured DSP QA contract to standard RVC and full-remix jobs.
            job_settings = dict(job.settings_json or {})
            try:
                job_settings["qa_report"] = build_structured_quality_report(
                    source_path=local_src,
                    vocal_orig_path=vocal_input,
                    vocal_conv_path=enhanced_wav,
                    instrumental_path=inst_path if full_remix else None,
                    final_mix_path=final_wav if full_remix else enhanced_wav,
                    processing_config={
                        "workflow": "standard_rvc_conversion",
                        "full_remix": bool(full_remix),
                        "human_listening_approved": False,
                    },
                    model_provider_used={
                        "voice_model": voice_model.name,
                        "voice_engine": res.engine_used,
                        "separation_engine": sep_engine if full_remix else None,
                    },
                    melody_summary={},
                )
            except Exception as qa_exc:
                job_settings["qa_report"] = {
                    "validation_status": "WARN",
                    "processing_errors": [f"qa_report_error: {type(qa_exc).__name__}"],
                    "validation_scope": "qa_execution_failed_not_approved",
                }
            job.settings_json = job_settings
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
        db = _safe_rollback(db)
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
    db = _new_worker_db()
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
        db = _safe_rollback(db)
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
    db = _new_worker_db()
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
        bs_roformer_ready = bool(((gpu_status.details or {}).get("ready") or {}).get("checks", {}).get("bs_roformer_ready", False))
        # Readiness is the preflight; the adapter retries with Demucs if BS-RoFormer fails at inference time.
        sep_adapter = BSRoFormerRemoteAdapter(worker_url, worker_secret) if bs_roformer_ready else DemucsRemoteAdapter(worker_url, worker_secret)
        sep_engine = "bs_roformer" if bs_roformer_ready else "demucs_htdemucs"
        music_adapter = ACEStepRemoteAdapter(worker_url, worker_secret)
        job_settings = dict(job.settings_json or {})
        recreation_mode = str(job_settings.get("recreation_mode") or "original_composition")

        with safe_temp_workspace("fullsong_") as tmp:
            local_src = storage.download_to_path(src_file.storage_key, tmp / src_file.original_filename)
            meta = probe_audio(local_src, settings.MAX_AUDIO_DURATION_SECONDS)
            normalized_wav = normalize_audio_to_wav(local_src, tmp / "normalized_source.wav")
            try:
                job_settings["source_audio_metrics"] = measure_audio_metrics(normalized_wav)
            except Exception:
                pass

            if queue.is_cancelled(job_id):
                return {"status": "cancelled"}

            # Stage 2: Vocal & Instrumental Separation (BS-RoFormer if ready, else Demucs directly)
            _record_stage(db, job, "separating_vocals", 24, f"Separating vocals and instrumental stems ({sep_engine}).")
            sep_res = sep_adapter.separate(normalized_wav, sep_engine, "2stems", tmp)

            def _store_stem(role: str, path: Path, mime: str) -> GeneratedFile:
                key = f"generated/{job.user_id}/song_conversion/{job.id}/{uuid.uuid4().hex[:8]}_{role}_{path.name}"
                storage.put_file(key, path, mime)
                gf = GeneratedFile(
                    user_id=job.user_id,
                    storage_key=key,
                    filename=f"{role}_{path.name}",
                    mime_type=mime,
                    size_bytes=path.stat().st_size,
                    duration_seconds=meta.duration_seconds,
                    waveform_peaks=extract_waveform_peaks(path) if (mime.startswith("audio/") and role == "final_mix") else None,
                    file_role=role[:32],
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

            # Stage 3: Extract Vocal & Melody Features (Pitch, Note Events, Tempo, Key)
            _record_stage(db, job, "extracting_features", 38, "Analyzing vocal pitch contour, tempo, and reference features.")
            melody_report = extract_melody_and_tempo(sep_res.vocals_path, instrumental_path=sep_res.instrumental_path)
            note_names = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")

            def _sample_songwide(items: list, limit: int) -> list:
                values = list(items or [])
                if len(values) <= limit:
                    return values
                return [values[round(i * (len(values) - 1) / (limit - 1))] for i in range(limit)]

            # Keep notes/chords/phrases distributed across the whole song, not only its intro.
            melody_events = _sample_songwide(melody_report.note_events, 48)
            vocal_melody_guide = "; ".join(
                f"{note_names[int(event['midi_note']) % 12]}{int(event['midi_note']) // 12 - 1}"
                f"@{float(event['start_sec']):.2f}-{float(event['end_sec']):.2f}s"
                for event in melody_events
                if isinstance(event, dict) and event.get("midi_note") is not None
            )
            chord_events = _sample_songwide(melody_report.chord_progression, 24)
            chord_progression_guide = "; ".join(
                f"{str(event.get('chord') or event.get('name') or 'unknown')}@{float(event.get('start_sec') or 0.0):.1f}s"
                for event in chord_events if isinstance(event, dict)
            )
            phrase_times = _sample_songwide(melody_report.phrase_boundaries_sec, 24)
            phrase_timing_guide = ", ".join(f"{float(t):.2f}s" for t in phrase_times)
            melody_summary = {
                "estimated_bpm": melody_report.estimated_bpm,
                "estimated_key": melody_report.estimated_key,
                "voiced_ratio": melody_report.voiced_ratio,
                "pitch_range_hz": list(melody_report.pitch_range_hz),
                "note_count": melody_report.note_count,
                "beat_count": len(melody_report.beat_times_sec),
                "downbeat_count": len(melody_report.downbeat_times_sec),
                "chord_count": len(melody_report.chord_progression),
                "phrase_count": len(melody_report.phrase_boundaries_sec),
                "vocal_melody_guide": vocal_melody_guide,
                "chord_progression_guide": chord_progression_guide,
                "phrase_timing_guide": phrase_timing_guide,
                "alignment_status": melody_report.alignment_status,
                "mode": recreation_mode,
            }
            ref_local = None
            if job.reference_file_id:
                ref_rec = db.get(UploadedFile, job.reference_file_id)
                if ref_rec:
                    ref_local = storage.download_to_path(ref_rec.storage_key, tmp / f"ref_{ref_rec.original_filename}")
                    analyze_audio_quality(ref_local, is_reference=True)

            if queue.is_cancelled(job_id):
                return {"status": "cancelled"}

            # Stage 4 + 5: Voice Conversion (RVC) + vocal-melody-conditioned backing generation
            _record_stage(
                db,
                job,
                "converting_voice",
                54,
                f"Running voice conversion ({voice_model.name}) & original instrumental generation in parallel.",
                {"engine": engine, "engine_mock": settings.AI_MOCK_MODE},
            )
            vocal_src_quality = analyze_audio_quality(sep_res.vocals_path, is_reference=False)
            vocal_measurement = measure_vocal_profile(
                sep_res.vocals_path,
                voice_model_meta={"name": voice_model.name, "capabilities_json": voice_model.capabilities_json},
                requested_pitch_shift=int(job.pitch_shift or 0),
            )
            effective_pitch_shift = int(vocal_measurement["effective_pitch_shift"])
            job_settings["vocal_measurement"] = vocal_measurement
            conditioned_vocal_wav = prepare_vocal_for_conversion(
                sep_res.vocals_path,
                tmp / "conditioned_vocals.wav",
                snr_db=vocal_src_quality.snr_db,
            )
            generated_inst_path: Path | None = None
            generated_inst_gf: GeneratedFile | None = None
            inst_engine_used = "original_instrumental"
            effective_genre = str(job_settings.get("genre") or "auto")
            instrumental_mode = str(job_settings.get("instrumental_mode") or "original").strip().lower()
            custom_style_prompt = str(job_settings.get("style_prompt") or "").strip()
            gpu_checks = ((gpu_status.details or {}).get("ready") or {}).get("checks", {})
            ace_step_ready = bool(gpu_checks.get("ace_step_ready", False))
            if not gpu_checks:
                refreshed_status = get_gpu_manager(settings, db=db).health_check(lightweight=False)
                gpu_checks = ((refreshed_status.details or {}).get("ready") or {}).get("checks", {})
                ace_step_ready = bool(gpu_checks.get("ace_step_ready", False))
            vocal_reference_conditioning_ready = is_vocal_reference_conditioning_ready(gpu_checks)
            try:
                # 0.40 = 40% original harmonic/tempo soul + 60% newly synthesized AI arrangement (copyright-safe)
                default_template_str = 0.22 if recreation_mode == "original_composition" else 0.40
                instrumental_template_strength = float(
                    job_settings.get("instrumental_template_strength")
                    or job_settings.get("instrumental_reference_strength")
                    or default_template_str
                )
            except (TypeError, ValueError):
                instrumental_template_strength = 0.22 if recreation_mode == "original_composition" else 0.40
            instrumental_template_strength = max(0.18, min(instrumental_template_strength, 0.45))
            arrangement_mode = str(job_settings.get("arrangement_mode") or "auto").strip().lower()
            requested_inst_gen = (
                False
                if arrangement_mode == "original"
                else (
                    instrumental_mode == "ai_original"
                    or recreation_mode in ("authorized_melody_recreation", "original_composition", "classic_cover")
                )
            )
            if requested_inst_gen and not ace_step_ready:
                raise RuntimeError("ACE-Step is not ready; refusing to silently substitute the original instrumental for the requested AI arrangement.")
            run_inst_gen = requested_inst_gen and ace_step_ready
            resolved_arr: dict | None = None
            inst_res = None

            if run_inst_gen or effective_genre.strip().lower() == "auto":
                arr_candidate = resolve_auto_arrangement(
                    arrangement_mode=str(job_settings.get("arrangement_mode") or "auto"),
                    genre=job_settings.get("genre"),
                    mood=job_settings.get("mood"),
                    bpm=job_settings.get("bpm"),
                    instruments=job_settings.get("instruments"),
                    arrangement=job_settings.get("arrangement"),
                    melody_summary=melody_summary,
                )
                if run_inst_gen:
                    resolved_arr = arr_candidate
                effective_genre = arr_candidate["genre"]

            vocal_profile = resolve_vocal_processing_profile(
                pitch_range_hz=melody_report.pitch_range_hz,
                snr_db=vocal_src_quality.snr_db,
                voice_model_meta={"name": voice_model.name, "capabilities_json": voice_model.capabilities_json},
                genre=effective_genre,
                pitch_shift=effective_pitch_shift,
                requested_index_rate=float(job.index_rate),
                requested_protect_ratio=float(job.protect_ratio),
                requested_rms_mix_rate=float(job_settings["rms_mix_rate"]) if "rms_mix_rate" in job_settings else None,
                requested_reverb=str(job_settings.get("vocal_reverb") or "auto"),
                is_high_energy=bool(vocal_measurement.get("has_belting")),
            )

            conv_kwargs: dict = {}
            if isinstance(rvc_adapter, SoulXRemoteAdapter):
                conv_kwargs["n_steps"] = 48 if job_settings.get("conversion_quality", "high") == "high" else 32
                conv_kwargs["auto_shift"] = job.pitch_shift == 0
            else:
                conv_kwargs["rms_mix_rate"] = float(vocal_profile["rvc_rms_mix_rate"])
                conv_kwargs["filter_radius"] = int(vocal_profile.get("rvc_filter_radius", 5))
                req_autotune = str(job_settings.get("vocal_autotune") or "off").strip().lower()
                # Never allow pitch-snapping autotune to buzz/rasp high belting notes
                conv_kwargs["autotune_mode"] = "off" if vocal_profile.get("is_high_energy") else req_autotune
                conv_kwargs["autotune_key"] = str(melody_summary.get("estimated_key") or "")

            def _run_rvc_task():
                job_settings["rvc_assets"] = {
                    "model_name": voice_model.name,
                    "model_path": voice_model.model_path,
                    "index_path": voice_model.index_path or "",
                    "index_rate": float(vocal_profile["rvc_index_rate"]),
                    "protect_ratio": float(vocal_profile["rvc_protect_ratio"]),
                    "filter_radius": int(vocal_profile.get("rvc_filter_radius", 5)),
                    "rms_mix_rate": float(vocal_profile["rvc_rms_mix_rate"]),
                }
                return rvc_adapter.convert(
                    source_path=conditioned_vocal_wav,
                    model_path=voice_model.model_path,
                    index_path=voice_model.index_path,
                    pitch_shift=effective_pitch_shift,
                    index_rate=float(vocal_profile["rvc_index_rate"]),
                    protect_ratio=float(vocal_profile["rvc_protect_ratio"]),
                    f0_method=job.f0_method or "rmvpe",
                    output_dir=tmp,
                    reference_path=ref_local,
                    **conv_kwargs,
                )

            def _run_inst_task(arr_cfg: dict):
                target_bpm = float(arr_cfg["bpm"])
                inst_prompt = build_instrumental_prompt(
                    genre=arr_cfg["genre"],
                    mood=arr_cfg["mood"],
                    bpm=target_bpm,
                    instruments=arr_cfg["instruments"],
                    arrangement=arr_cfg["arrangement"],
                    recreation_mode=recreation_mode,
                    melody_summary=melody_summary,
                )
                inst_prompt = merge_instrumental_style_prompt(inst_prompt, custom_style_prompt)
                conv_quality = str(job_settings.get("conversion_quality") or "high").strip().lower()

                # ACE-Step receives the separated original instrumental as template conditioning.
                # The 0.40 template strength represents the ~40% original harmonic/tempo identity;
                # prompt/text freedom supplies the ~60% new arrangement.
                # Match ACE-Step 1.5 Turbo's configured 12-step default for high quality.
                # Lower-quality mode remains lighter-weight, but never below 8 steps.
                v15_steps = 12 if conv_quality == "high" else 8
                gen_dur = max(5, int(round(meta.duration_seconds)))
                if vocal_reference_conditioning_ready and isinstance(music_adapter, ACEStepRemoteAdapter):
                    raw_cover_steps = os.getenv("ACE_STEP_COVER_STEPS", "").strip()
                    if raw_cover_steps.isdigit():
                        cover_steps = max(12, min(int(raw_cover_steps), 60))
                    else:
                        cover_steps = 20 if conv_quality == "high" else 16
                    return music_adapter.generate_cover(
                        reference_audio_path=sep_res.instrumental_path,
                        prompt=f"{inst_prompt}, instrumental backing only, no lead vocal",
                        duration_seconds=gen_dur,
                        output_dir=tmp,
                        ref_audio_strength=instrumental_template_strength,
                        infer_step=cover_steps,
                        guidance_scale=12.0,
                        bpm=target_bpm,
                        key_scale=str(melody_summary.get("estimated_key") or ""),
                    )
                # Keep the text-only path only when the GPU reports no healthy Audio2Audio
                # cover backend. The report below records which conditioning path actually ran.
                return music_adapter.generate(
                    prompt=inst_prompt,
                    negative_prompt=None,
                    duration_seconds=gen_dur,
                    settings_json={
                        "bpm": target_bpm,
                        "key_scale": melody_summary.get("estimated_key", ""),
                        "genre": arr_cfg["genre"],
                        "mood": arr_cfg["mood"],
                        "instruments": arr_cfg["instruments"],
                        "arrangement": arr_cfg["arrangement"],
                        "recreation_mode": recreation_mode,
                        "instrumental_only": True,
                        "thinking": True,
                        "infer_step": v15_steps,
                        "guidance_scale": 7.0,
                    },
                    output_dir=tmp,
                )


            # Submit RVC and text-conditioned generation concurrently; the shared GPU inference slot serializes model execution.
            if run_inst_gen and resolved_arr is not None:
                if vocal_reference_conditioning_ready and isinstance(music_adapter, ACEStepRemoteAdapter):
                    # RVC and Audio2Audio cover use the same physical GPU. The cover endpoint
                    # has its own semaphore, so running both concurrently can exceed VRAM.
                    conv_res = _run_rvc_task()
                    inst_res = _run_inst_task(resolved_arr)
                else:
                    from concurrent.futures import ThreadPoolExecutor

                    # Text generation and RVC share the GPU worker's standard inference slot.
                    with ThreadPoolExecutor(max_workers=2) as pool:
                        rvc_future = pool.submit(_run_rvc_task)
                        inst_future = pool.submit(_run_inst_task, resolved_arr)
                        conv_res = rvc_future.result()
                        inst_res = inst_future.result()
            else:
                conv_res = _run_rvc_task()
                inst_res = None

            # Run CPU post-processing and diagnostic QA concurrently after GPU inference.
            from concurrent.futures import ThreadPoolExecutor as _PostPool

            mastered_inst_wav = tmp / "mastered_generated_instrumental.wav"
            mastered_inst_mp3 = tmp / "mastered_generated_instrumental.mp3"

            def _prep_vocal():
                raw_blend_ratio = job_settings.get("rvc_blend_ratio")
                try:
                    eff_blend_ratio = float(raw_blend_ratio) if raw_blend_ratio is not None else None
                except (TypeError, ValueError):
                    eff_blend_ratio = None
                blended_wav = tmp / "blended_clean_rvc_vocals.wav"
                vocal_src_for_chain, blend_report = blend_clean_and_rvc_vocals(
                    conditioned_vocal_wav,
                    conv_res.output_path,
                    blended_wav,
                    rvc_ratio=eff_blend_ratio,
                )
                ewav = tmp / "enhanced_converted_vocals.wav"
                emp3 = tmp / "enhanced_converted_vocals.mp3"
                enhance_converted_vocal(vocal_src_for_chain, ewav, emp3, profile=vocal_profile)
                return ewav, emp3, blend_report

            def _prep_inst():
                if run_inst_gen and resolved_arr is not None and inst_res is not None:
                    # Use the generated backing only. The source instrumental is not a melody stem;
                    # blending it back would reintroduce the old arrangement and can mask the vocal.
                    percussion_source = inst_res.output_path
                    fallback_report = {
                        "triggered": False,
                        "initial_ai_percussion_qa": None,
                        "reason": None,
                        "percussion_synthesized_fallback_used": False,
                    }
                    try:
                        percussion_qa = analyze_percussion_presence(percussion_source)
                        fallback_report["initial_ai_percussion_qa"] = percussion_qa
                        if not percussion_qa.get("percussion_detected"):
                            fallback_report["triggered"] = True
                            fallback_report["reason"] = "ai_percussion_bands_not_detected"
                            reinforced = tmp / "percussion_reinforced_generated_instrumental.wav"
                            ensure_audible_percussion(
                                percussion_source,
                                reinforced,
                                bpm=float(resolved_arr["bpm"]),
                            )
                            percussion_source = reinforced
                            fallback_report["percussion_synthesized_fallback_used"] = True
                    except Exception as percussion_exc:
                        fallback_report["triggered"] = True
                        fallback_report["reason"] = f"percussion_qa_error:{type(percussion_exc).__name__}"
                        fallback_report["percussion_synthesized_fallback_used"] = True
                        reinforced = tmp / "percussion_reinforced_generated_instrumental.wav"
                        ensure_audible_percussion(
                            percussion_source,
                            reinforced,
                            bpm=float(resolved_arr["bpm"]),
                        )
                        percussion_source = reinforced
                    master_instrumental_track(
                        percussion_source,
                        mastered_inst_wav,
                        mastered_inst_mp3,
                        genre=resolved_arr["genre"],
                        bitrate="256k",
                    )
                    return True, fallback_report
                return False, {
                    "triggered": False,
                    "initial_ai_percussion_qa": None,
                    "reason": "instrumental_generation_not_run",
                    "percussion_synthesized_fallback_used": False,
                }

            def _check_instrumental_bleed():
                report: dict = {
                    "status": "not_run",
                    "possible_vocal_bleed": None,
                    "analysis_method": "time_aligned_harmonic_spectral_similarity_heuristic",
                }
                if run_inst_gen and inst_res is not None and Path(inst_res.output_path).is_file():
                    try:
                        return detect_possible_vocal_bleed(
                            sep_res.vocals_path,
                            Path(inst_res.output_path),
                        )
                    except Exception as bleed_exc:
                        report.update({
                            "status": "unavailable",
                            "error_type": type(bleed_exc).__name__,
                        })
                return report

            with _PostPool(max_workers=3) as ppool:
                vfut = ppool.submit(_prep_vocal)
                ifut = ppool.submit(_prep_inst)
                bfut = ppool.submit(_check_instrumental_bleed)
                enhanced_vocal_wav, enhanced_vocal_mp3, vocal_blend_report = vfut.result()
                inst_mastered_ok, percussion_fallback_report = ifut.result()
                instrumental_bleed_report = bfut.result()

            job_settings["vocal_blend_report"] = vocal_blend_report
            conv_res.output_path = enhanced_vocal_wav
            try:
                vocal_qc = evaluate_vocal_quality(sep_res.vocals_path, enhanced_vocal_wav)
                job_settings["vocal_quality_report"] = {
                    **vars(vocal_qc),
                    "validation_status": "PASS" if vocal_qc.passed else "WARN",
                    "engine": "objective_dsp_vocal_qc",
                    "validation_scope": "objective_metrics_not_human_listening",
                    "warning": None if vocal_qc.passed else "objective_vocal_quality_threshold_not_met",
                }
            except Exception as vocal_qc_exc:
                # Never publish a hard-coded PASS when vocal QC could not execute.
                job_settings["vocal_quality_report"] = {
                    "passed": False,
                    "validation_status": "WARN",
                    "engine": "objective_dsp_vocal_qc",
                    "error": type(vocal_qc_exc).__name__,
                }
            conv_vocals_gf = _store_stem("converted_vocals", enhanced_vocal_mp3, "audio/mpeg")
            job.converted_vocals_file_id = conv_vocals_gf.id

            if inst_mastered_ok and resolved_arr is not None and inst_res is not None:
                generated_inst_path = mastered_inst_wav if mastered_inst_wav.is_file() else inst_res.output_path
                try:
                    percussion_report = analyze_percussion_presence(generated_inst_path)
                except Exception as percussion_exc:
                    percussion_report = {
                        "percussion_detected": False,
                        "missing_percussion_bands": ["2-6kHz snare", "6-14kHz hi-hat/cymbal"],
                        "analysis_status": "unavailable",
                        "error_type": type(percussion_exc).__name__,
                    }
                try:
                    cross_correlation_report = measure_vocal_instrumental_alignment(
                        sep_res.vocals_path,
                        generated_inst_path,
                        bpm=float(melody_summary.get("estimated_bpm") or 100.0),
                    )
                except Exception as correlation_exc:
                    cross_correlation_report = {
                        "synchronization_confidence": 0.0,
                        "synchronization_verified": False,
                        "melody_identity_verified": False,
                        "analysis_status": "unavailable",
                        "error_type": type(correlation_exc).__name__,
                    }
                inst_engine_used = inst_res.engine_used
                inst_upload_path = mastered_inst_mp3 if mastered_inst_mp3.is_file() else generated_inst_path
                inst_upload_mime = "audio/mpeg" if inst_upload_path.suffix.lower() == ".mp3" else inst_res.mime_type
                generated_inst_gf = _store_stem("generated_instrumental", inst_upload_path, inst_upload_mime)
                job_settings["generated_instrumental_file_id"] = str(generated_inst_gf.id)
                job_settings["resolved_arrangement"] = resolved_arr
                used_vocal_audio_conditioning = bool(
                    vocal_reference_conditioning_ready and isinstance(music_adapter, ACEStepRemoteAdapter)
                )
                job_settings["instrumental_generation_report"] = {
                    "method": (
                        "audio2audio_original_instrumental_template_with_vocal_melody_guides"
                        if used_vocal_audio_conditioning
                        else "text_conditioned_new_backing_from_extracted_vocal_melody"
                    ),
                    "reference_source": (
                        "separated_original_instrumental + text_vocal_melody_chord_phrase_guides"
                        if used_vocal_audio_conditioning
                        else "text_melody_chord_phrase_guides"
                    ),
                    "original_template_target_ratio": 0.40,
                    "new_arrangement_target_ratio": 0.60,
                    "instrumental_template_strength": instrumental_template_strength if used_vocal_audio_conditioning else None,
                    "vocal_melody_guide_event_count": len(melody_events),
                    "phrase_timing_guide_count": len(phrase_times),
                    "source_instrumental_blended": False,
                    "percussion_qa": percussion_report,
                    "percussion_fallback": percussion_fallback_report,
                    "percussion_fallback_triggered": bool(percussion_fallback_report.get("triggered")),
                    "percussion_synthesized_fallback_used": bool(
                        percussion_fallback_report.get("percussion_synthesized_fallback_used")
                    ),
                    "percussion_detected": percussion_report.get("percussion_detected"),
                    "missing_percussion_bands": percussion_report.get("missing_percussion_bands", []),
                    "cross_correlation_qa": cross_correlation_report,
                    "vocal_bleed_qa": instrumental_bleed_report,
                    "possible_vocal_bleed": instrumental_bleed_report.get("possible_vocal_bleed"),
                    "melody_identity_verified": bool(cross_correlation_report.get("melody_identity_verified")),
                    "synchronization_verified": bool(cross_correlation_report.get("synchronization_verified")),
                    "synchronization_confidence": cross_correlation_report.get("synchronization_confidence"),
                }
            db.commit()

            if queue.is_cancelled(job_id):
                return {"status": "cancelled"}

            # Stage 6: Suno-Grade Auto-Mix & Auto-Master (LUFS-balanced vocal/instrumental pocket + pyloudnorm)
            _record_stage(db, job, "mixing_audio", 84, "Auto-mixing vocals & new instrumental with studio mastering.")
            mix_instrumental = generated_inst_path if generated_inst_path is not None else sep_res.instrumental_path
            mixed_wav = tmp / f"mixed_{Path(src_file.original_filename).stem}.wav"
            mixed_mp3 = tmp / f"mixed_{Path(src_file.original_filename).stem}.mp3"

            ref_master_path: Path | None = None
            if job_settings.get("reference_master_rights_confirmed") and job_settings.get("reference_master_file_id"):
                ref_m_rec = db.get(UploadedFile, uuid.UUID(str(job_settings["reference_master_file_id"])))
                if ref_m_rec:
                    ref_master_path = storage.download_to_path(ref_m_rec.storage_key, tmp / f"ref_master_{ref_m_rec.original_filename}")

            job_settings["alignment_metrics"] = measure_vocal_instrumental_alignment(
                conv_res.output_path,
                mix_instrumental,
                bpm=float(melody_summary.get("estimated_bpm") or 100.0),
            )
            master_report = mix_and_master_song(
                conv_res.output_path,
                mix_instrumental,
                mixed_wav,
                mixed_mp3,
                genre=effective_genre,
                reference_master_path=ref_master_path,
                reverb_preset=str(vocal_profile["reverb_preset"]),
                mix_balance=str(job_settings.get("vocal_mix_balance") or "balanced"),
                target_duration_seconds=float(meta.duration_seconds),
            )
            with _PostPool(max_workers=2) as qpool:
                f_mix_q = qpool.submit(evaluate_mix_quality, mixed_wav, target_lufs=master_report.target_lufs)
                f_post_v = qpool.submit(
                    validate_mastered_audio,
                    mixed_wav,
                    target_duration_sec=float(meta.duration_seconds),
                    target_lufs=master_report.target_lufs,
                    lufs_tolerance=1.0,
                    max_true_peak_dbtp=-1.0,
                    max_duration_drift_ms=150.0,
                )
                mix_quality = f_mix_q.result()
                post_master_validation = f_post_v.result()
            job_settings["post_master_validation"] = post_master_validation
            if not mix_quality.passed:
                raise RuntimeError(
                    "Final mix failed objective audio validation "
                    f"(peak={mix_quality.true_peak_db} dBFS, clipping={mix_quality.clipping_ratio}, "
                    f"lufs={mix_quality.integrated_lufs})."
                )
            final_mix_gf = _store_stem("final_mix", mixed_mp3, "audio/mpeg")
            final_mix_wav_gf = _store_stem("final_mix_wav", mixed_wav, "audio/wav") if mixed_wav.is_file() else final_mix_gf
            job.output_file_id = final_mix_gf.id
            job_settings["final_mix_wav_file_id"] = str(final_mix_wav_gf.id)
            job_settings["melody_analysis"] = melody_summary
            job_settings["vocal_processing_profile"] = vocal_profile
            try:
                job_settings["qa_report"] = build_structured_quality_report(
                    source_path=local_src,
                    vocal_orig_path=sep_res.vocals_path,
                    vocal_conv_path=conv_res.output_path,
                    instrumental_path=mix_instrumental,
                    final_mix_path=mixed_wav,
                    processing_config={
                        "genre": effective_genre,
                        "recreation_mode": recreation_mode,
                        "instrumental_mode": instrumental_mode,
                        "vocal_reverb": vocal_profile.get("reverb_preset"),
                        "vocal_register": vocal_profile.get("vocal_register"),
                        "instrumental_generation": job_settings.get("instrumental_generation_report"),
                    },
                    model_provider_used={
                        "voice_model": voice_model.name,
                        "voice_engine": conv_res.engine_used,
                        "separation_engine": sep_res.engine_used,
                        "instrumental_engine": inst_engine_used,
                    },
                    melody_summary=melody_summary,
                )
            except Exception as qa_exc:
                job_settings["qa_report"] = {"validation_status": "WARN", "processing_errors": [f"qa_report_error: {type(qa_exc).__name__}"]}
            job_settings["mastering_report"] = {
                "engine_used": master_report.engine_used,
                "input_lufs": master_report.input_lufs,
                "target_lufs": master_report.target_lufs,
                "output_lufs": master_report.output_lufs,
                "true_peak_db": master_report.true_peak_db,
                "crest_factor_db": master_report.crest_factor_db,
                "sample_rate": master_report.sample_rate,
                "bit_depth": master_report.bit_depth,
                "matchering_applied": master_report.matchering_applied,
                "stereo_correlation": mix_quality.stereo_correlation,
                "mono_retention_ratio": mix_quality.mono_retention_ratio,
            }
            job_settings["provenance"] = {
                "separation_engine": sep_res.engine_used,
                "voice_conversion_engine": conv_res.engine_used,
                "voice_model_slug": voice_model.slug,
                "instrumental_engine": inst_engine_used,
                "mastering_engine": master_report.engine_used,
                "recreation_mode": recreation_mode,
                "original_instrumental_conditioned": bool(
                    run_inst_gen
                    and vocal_reference_conditioning_ready
                    and isinstance(music_adapter, ACEStepRemoteAdapter)
                ),
                "vocal_melody_conditioned_generation": bool(run_inst_gen and bool(vocal_melody_guide)),
                "instrumental_generation_method": (job_settings.get("instrumental_generation_report") or {}).get("method", "generation_method_unreported") if run_inst_gen else "original_instrumental_passthrough",
            }
            job.settings_json = job_settings
            db.commit()

            # Stage 7: Fast Stems ZIP Packaging (MP3 stems only with ZIP_STORED -> <1s instead of 2+ minutes!)
            _record_stage(db, job, "finalizing", 94, "Packaging MP3 stems archive and saving to your library.")
            zip_path = tmp / f"stems_{Path(src_file.original_filename).stem}.zip"
            zip_entries = {
                "final_mixed_song.mp3": mixed_mp3,
                "converted_vocals.mp3": enhanced_vocal_mp3,
                f"original_vocals{sep_res.vocals_path.suffix or '.mp3'}": sep_res.vocals_path,
                f"original_instrumental{sep_res.instrumental_path.suffix or '.mp3'}": sep_res.instrumental_path,
            }
            if generated_inst_path is not None:
                zip_entries["generated_instrumental.mp3"] = inst_upload_path
            package_stems_zip(zip_entries, zip_path)
            stems_zip_gf = _store_stem("stems_zip", zip_path, "application/zip")
            job.stems_zip_file_id = stems_zip_gf.id

            primary_audio_id = final_mix_gf.id
            if job.output_mode == "converted_vocals":
                primary_audio_id = conv_vocals_gf.id
            elif job.output_mode == "original_instrumental":
                primary_audio_id = orig_inst_gf.id
            elif job.output_mode == "generated_instrumental" and generated_inst_gf is not None:
                primary_audio_id = generated_inst_gf.id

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
        db = _safe_rollback(db)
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
    import sys
    import threading
    import redis
    from rq import SimpleWorker, Worker

    cfg = get_settings()
    threading.Thread(target=_idle_gpu_watchdog, daemon=True).start()
    if getattr(cfg, "OUTBOX_DISPATCH_ENABLED", False):
        from app.services.outbox import run_outbox_dispatcher
        threading.Thread(target=run_outbox_dispatcher, daemon=True, name="outbox-dispatcher").start()
    conn = redis.Redis.from_url(cfg.REDIS_URL)
    worker_cls = SimpleWorker if sys.platform == "darwin" else Worker
    worker = worker_cls(["music", "rvc", "separation", "audio"], connection=conn)
    worker.work(with_scheduler=True)
