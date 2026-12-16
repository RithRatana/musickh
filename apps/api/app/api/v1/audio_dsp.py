"""Real FFmpeg Audio Processing API: Enhancement (Denoise/Normalize), Audio Effects, and Music Editor."""

from __future__ import annotations

import asyncio
import subprocess
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.v1.deps import require_approved_user, verify_csrf
from app.core.config import get_settings
from app.core.security import validate_upload_file
from app.db.session import get_db
from app.models.all_models import GeneratedFile, Song, User
from app.services.control_plane import enforce_studio_tool_policy
from app.services.storage import get_storage_adapter
from apps.workers.audio.processor import extract_waveform_peaks, probe_audio, safe_temp_workspace

router = APIRouter(prefix="/audio-dsp", tags=["Audio Processing DSP"])


def _run_ffmpeg(cmd: list[str], timeout: int) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)


def _save_dsp_output(
    db: Session,
    user: User,
    out_path: Path,
    out_filename: str,
    mime_type: str,
    file_role: str,
    source_type: str = "audio_dsp",
    genre: str = "Audio Studio",
) -> dict:
    settings = get_settings()
    storage = get_storage_adapter(settings)
    storage_key = f"generated/{user.id}/dsp/{uuid.uuid4().hex}_{out_filename}"
    storage.put_file(storage_key, out_path, mime_type)

    meta = probe_audio(out_path, settings.MAX_AUDIO_DURATION_SECONDS)
    peaks = extract_waveform_peaks(out_path, num_bars=64)

    gf = GeneratedFile(
        user_id=user.id,
        storage_key=storage_key,
        filename=out_filename,
        mime_type=mime_type,
        size_bytes=out_path.stat().st_size,
        duration_seconds=meta.duration_seconds,
        waveform_peaks=peaks,
        file_role=file_role,
    )
    db.add(gf)
    db.flush()

    song = Song(
        user_id=user.id,
        title=Path(out_filename).stem.replace("_", " ")[:180],
        genre=genre,
        source_type=source_type,
        audio_file_id=gf.id,
        duration_seconds=meta.duration_seconds,
    )
    db.add(song)
    db.commit()
    db.refresh(gf)
    db.refresh(song)

    return {
        "id": str(gf.id),
        "song_id": str(song.id),
        "filename": gf.filename,
        "duration_seconds": gf.duration_seconds,
        "size_bytes": gf.size_bytes,
        "waveform_peaks": gf.waveform_peaks,
        "download_url": storage.create_signed_download_url(storage_key, filename=gf.filename),
    }


@router.post("/enhance", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
async def enhance_audio(
    file: UploadFile = File(...),
    noise_reduction: bool = Form(default=True),
    vocal_cleaning: bool = Form(default=True),
    normalize: bool = Form(default=True),
    denoise_strength: float = Form(default=0.5),
    compressor: bool = Form(default=True),
    reverb: bool = Form(default=False),
    bass_db: float = Form(default=0.0),
    presence_db: float = Form(default=1.5),
    export_format: str = Form(default="mp3"),
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    """Non-destructive vocal cleanup and mix polish using FFmpeg DSP."""
    enforce_studio_tool_policy(db, "audio_enhancer")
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

    if not (0.0 <= denoise_strength <= 1.0):
        raise HTTPException(status_code=400, detail="denoise_strength must be between 0.0 and 1.0.")
    fmt = export_format.lower().strip()
    codecs = {
        "mp3": ("libmp3lame", "audio/mpeg", ".mp3"),
        "wav": ("pcm_s24le", "audio/wav", ".wav"),
        "flac": ("flac", "audio/flac", ".flac"),
    }
    if fmt not in codecs:
        raise HTTPException(status_code=400, detail="Export format must be mp3, wav, or flac.")
    bass_db = max(-6.0, min(6.0, bass_db))
    presence_db = max(-4.0, min(4.0, presence_db))

    filters = []
    if vocal_cleaning:
        filters.append("highpass=f=75")
        filters.append("equalizer=f=280:t=q:w=1.1:g=-1.0")
        filters.append("equalizer=f=420:t=q:w=1.3:g=-1.2")
        filters.append("equalizer=f=2800:t=q:w=1.2:g=1.2")
        filters.append("equalizer=f=6500:t=q:w=1.8:g=-1.2")
    if abs(bass_db) > 0.05:
        filters.append(f"equalizer=f=120:t=q:w=1.0:g={bass_db:.2f}")
    if abs(presence_db) > 0.05:
        filters.append(f"equalizer=f=3500:t=q:w=1.0:g={presence_db:.2f}")
    if noise_reduction:
        nf = max(-60, min(-15, int(-20 - denoise_strength * 30)))
        filters.append(f"afftdn=nf={nf}")
    if compressor:
        filters.append("acompressor=threshold=-18dB:ratio=2.0:attack=18:release=150:knee=6:makeup=1.0")
    if reverb:
        filters.append("aecho=0.85:0.22:55|90:0.12|0.08")
    if normalize:
        filters.append("loudnorm=I=-16:TP=-1.0:LRA=11")
        filters.append("alimiter=limit=0.891:attack=2:release=50:level=disabled")
    if not filters:
        filters.append("anull")

    codec, mime_type, extension = codecs[fmt]
    out_filename = f"{Path(safe_name).stem}_studio{extension}"
    with safe_temp_workspace("kh_enh_") as tmp:
        in_path = tmp / safe_name
        out_path = tmp / out_filename
        in_path.write_bytes(data)
        try:
            await asyncio.to_thread(probe_audio, in_path, settings.MAX_AUDIO_DURATION_SECONDS)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

        cmd = [
            "ffmpeg", "-y", "-i", str(in_path), "-vn",
            "-af", ",".join(filters),
            "-acodec", codec,
            *([ "-b:a", "320k" ] if fmt == "mp3" else []),
            str(out_path),
        ]
        try:
            proc = await asyncio.to_thread(_run_ffmpeg, cmd, 150)
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=504, detail="FFmpeg audio enhancement timed out.")
        if proc.returncode != 0 or not out_path.exists():
            raise HTTPException(status_code=500, detail="FFmpeg audio enhancement failed.")
        return _save_dsp_output(
            db, user, out_path, out_filename, mime_type, "enhanced",
            source_type="audio_enhanced", genre="Audio Enhancer",
        )


@router.post("/effects", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
async def apply_audio_effects(
    file: UploadFile = File(...),
    reverb: bool = Form(default=False),
    echo_delay_ms: int = Form(default=0),
    pitch_shift: int = Form(default=0),
    tempo_rate: float = Form(default=1.0),
    bass_db: float = Form(default=0.0),
    treble_db: float = Form(default=0.0),
    compressor: bool = Form(default=False),
    export_format: str = Form(default="mp3"),
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    """Real FFmpeg Audio Effects: Reverb, Echo/Delay, Pitch Shift, Tempo Change, EQ, and Compressor."""
    enforce_studio_tool_policy(db, "audio_trimmer")
    allowed_exports = {
        "mp3": ("libmp3lame", "audio/mpeg"),
        "wav": ("pcm_s16le", "audio/wav"),
        "flac": ("flac", "audio/flac"),
    }
    fmt = export_format.lower().strip()
    if fmt not in allowed_exports:
        raise HTTPException(status_code=400, detail="Export format must be mp3, wav, or flac.")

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

    filters = []
    clamped_pitch = max(-12, min(12, pitch_shift))
    clamped_tempo = max(0.5, min(2.0, tempo_rate))

    if clamped_pitch != 0:
        pf = 2 ** (clamped_pitch / 12.0)
        inv = max(0.5, min(2.0, 1.0 / pf))
        filters.append(f"asetrate=44100*{pf:.4f},aresample=44100,atempo={inv:.4f}")
    if abs(clamped_tempo - 1.0) > 0.01:
        filters.append(f"atempo={clamped_tempo:.3f}")
    if abs(bass_db) > 0.1:
        g = max(-12.0, min(12.0, bass_db))
        filters.append(f"equalizer=f=120:t=q:w=1.0:g={g:.1f}")
    if abs(treble_db) > 0.1:
        g = max(-12.0, min(12.0, treble_db))
        filters.append(f"equalizer=f=8000:t=q:w=1.0:g={g:.1f}")
    if compressor:
        filters.append("acompressor=threshold=-12dB:ratio=1.8:attack=25:release=220")
        filters.append("alimiter=limit=0.891:attack=2:release=50:level=disabled")
    if echo_delay_ms > 0:
        d = max(40, min(800, echo_delay_ms))
        filters.append(f"aecho=0.8:0.88:{d}:0.4")
    if reverb:
        filters.append("aecho=0.8:0.9:55|95:0.35|0.25")
    if not filters:
        filters.append("anull")

    codec, mime_type = allowed_exports[fmt]
    out_filename = f"{Path(safe_name).stem}_fx.{fmt}"
    with safe_temp_workspace("kh_fx_") as tmp:
        in_path = tmp / safe_name
        out_path = tmp / out_filename
        in_path.write_bytes(data)
        try:
            await asyncio.to_thread(probe_audio, in_path, settings.MAX_AUDIO_DURATION_SECONDS)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

        cmd = [
            "ffmpeg", "-y", "-i", str(in_path), "-vn",
            "-af", ",".join(filters),
            "-acodec", codec,
        ]
        if fmt == "mp3":
            cmd.extend(["-b:a", "192k"])
        cmd.append(str(out_path))
        try:
            proc = await asyncio.to_thread(_run_ffmpeg, cmd, 150)
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=504, detail="FFmpeg audio effects processing timed out.")
        if proc.returncode != 0 or not out_path.exists():
            raise HTTPException(status_code=500, detail="FFmpeg audio effects processing failed.")
        return _save_dsp_output(
            db, user, out_path, out_filename, mime_type, "effects",
            source_type="audio_effects", genre="Audio Effects",
        )


@router.post("/edit", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
async def edit_audio_track(
    file: UploadFile = File(...),
    second_file: Optional[UploadFile] = File(default=None),
    operation: str = Form(default="trim"),  # trim | mix | merge
    start_seconds: float = Form(default=0.0),
    end_seconds: float = Form(default=0.0),
    volume_gain: float = Form(default=1.0),
    fade_in_seconds: float = Form(default=0.0),
    fade_out_seconds: float = Form(default=0.0),
    export_format: str = Form(default="mp3"),
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    """Real FFmpeg Music Editor: Trim/Cut, Volume, Fade In/Out, Merge/Mix 2 Tracks, and Export."""
    enforce_studio_tool_policy(db, "audio_trimmer")
    allowed_exports = {
        "mp3": ("libmp3lame", "audio/mpeg"),
        "wav": ("pcm_s16le", "audio/wav"),
        "flac": ("flac", "audio/flac"),
    }
    fmt = export_format.lower().strip()
    if fmt not in allowed_exports:
        raise HTTPException(status_code=400, detail="Export format must be mp3, wav, or flac.")
    if operation not in ("trim", "mix", "merge"):
        raise HTTPException(status_code=400, detail="Operation must be trim, mix, or merge.")

    if operation in ("mix", "merge") and second_file is None:
        raise HTTPException(status_code=400, detail="A second audio file is required for mix or merge.")
    if start_seconds < 0:
        raise HTTPException(status_code=400, detail="start_seconds must be >= 0.")
    if end_seconds > 0 and end_seconds <= start_seconds:
        raise HTTPException(status_code=400, detail="end_seconds must be greater than start_seconds.")

    settings = get_settings()
    data1 = await file.read()
    try:
        safe_name1 = validate_upload_file(
            filename=file.filename or "track1.wav",
            content_type=file.content_type or "",
            data=data1,
            kind="audio",
            max_bytes=settings.max_upload_bytes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    codec, mime_type = allowed_exports[fmt]
    out_filename = f"{Path(safe_name1).stem}_edited.{fmt}"

    with safe_temp_workspace("kh_edit_") as tmp:
        in1 = tmp / safe_name1
        in1.write_bytes(data1)
        try:
            meta1 = await asyncio.to_thread(probe_audio, in1, settings.MAX_AUDIO_DURATION_SECONDS)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        out_path = tmp / out_filename

        vol = max(0.1, min(3.0, volume_gain))
        fi = max(0.0, min(15.0, fade_in_seconds))
        fo = max(0.0, min(15.0, fade_out_seconds))

        if operation in ("mix", "merge") and second_file is not None:
            data2 = await second_file.read()
            try:
                safe_name2 = validate_upload_file(
                    filename=second_file.filename or "track2.wav",
                    content_type=second_file.content_type or "",
                    data=data2,
                    kind="audio",
                    max_bytes=settings.max_upload_bytes,
                )
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc))
            in2 = tmp / f"second_{safe_name2}"
            in2.write_bytes(data2)
            try:
                await asyncio.to_thread(probe_audio, in2, settings.MAX_AUDIO_DURATION_SECONDS)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc))

            if operation == "mix":
                fc = f"[0:a]volume={vol:.2f}[a];[1:a]volume=1.0[b];[a][b]amix=inputs=2:duration=longest[out]"
            else:
                fc = f"[0:a]volume={vol:.2f}[a];[1:a]volume=1.0[b];[a][b]concat=n=2:v=0:a=1[out]"
            cmd = ["ffmpeg", "-y", "-i", str(in1), "-i", str(in2), "-filter_complex", fc, "-map", "[out]", "-acodec", codec]
            if fmt == "mp3":
                cmd.extend(["-b:a", "192k"])
            cmd.append(str(out_path))
        else:
            start = max(0.0, start_seconds)
            if start >= meta1.duration_seconds:
                raise HTTPException(status_code=400, detail="start_seconds exceeds audio duration.")
            end = end_seconds if end_seconds > start else meta1.duration_seconds
            clip_dur = max(0.2, min(meta1.duration_seconds - start, end - start))

            af_parts = [f"volume={vol:.2f}"]
            if fi > 0:
                af_parts.append(f"afade=t=in:st=0:d={min(fi, clip_dur / 2):.2f}")
            if fo > 0:
                fade_start = max(0.0, clip_dur - min(fo, clip_dur / 2))
                af_parts.append(f"afade=t=out:st={fade_start:.2f}:d={min(fo, clip_dur / 2):.2f}")

            cmd = [
                "ffmpeg", "-y", "-ss", f"{start:.2f}", "-t", f"{clip_dur:.2f}",
                "-i", str(in1), "-vn",
                "-af", ",".join(af_parts),
                "-acodec", codec,
            ]
            if fmt == "mp3":
                cmd.extend(["-b:a", "192k"])
            cmd.append(str(out_path))

        try:
            proc = await asyncio.to_thread(_run_ffmpeg, cmd, 180)
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=504, detail="FFmpeg music editor export timed out.")
        if proc.returncode != 0 or not out_path.exists():
            raise HTTPException(status_code=500, detail="FFmpeg music editor export failed.")
        return _save_dsp_output(
            db, user, out_path, out_filename, mime_type, "edited",
            source_type="audio_edited", genre="Audio Editor",
        )
