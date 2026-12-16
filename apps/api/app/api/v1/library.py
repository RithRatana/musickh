"""Music Library, Voice Models, File Uploads, and Signed Download endpoints."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_approved_user, verify_csrf
from app.core.config import get_settings
from app.core.security import validate_upload_file
from app.db.session import get_db
from app.models.all_models import GeneratedFile, Song, UploadedFile, User, VoiceModel
from app.schemas.common import SongUpdateRequest
from app.services.storage import LocalStorageAdapter, get_storage_adapter
from app.services.control_plane import enforce_studio_tool_policy

router = APIRouter(prefix="/library", tags=["Library"])

async def _read_upload_limited(file: UploadFile, max_bytes: int) -> bytes:
    """Read an upload in bounded chunks and stop as soon as the configured limit is exceeded."""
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



@router.get("/voice-models")
def list_voice_models(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    models = db.scalars(select(VoiceModel).where(VoiceModel.is_active.is_(True)).order_by(VoiceModel.name)).all()
    return {
        "items": [
            {
                "id": str(m.id),
                "name": m.name,
                "slug": m.slug,
                "description": m.description,
                "language": m.language,
                "license_type": m.license_type,
            }
            for m in models
        ]
    }


@router.get("/songs")
def list_songs(
    project_id: Optional[uuid.UUID] = None,
    source_type: Optional[str] = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Song).where(Song.user_id == user.id, Song.deleted_at.is_(None))
    if project_id:
        stmt = stmt.where(Song.project_id == project_id)
    if source_type:
        stmt = stmt.where(Song.source_type == source_type)
    songs = db.scalars(stmt.order_by(desc(Song.created_at))).all()
    storage = get_storage_adapter()
    items = []
    for s in songs:
        gen_file = db.get(GeneratedFile, s.audio_file_id) if s.audio_file_id else None
        cover_file = db.get(UploadedFile, s.cover_file_id) if s.cover_file_id else None
        download_url = (
            storage.create_signed_download_url(gen_file.storage_key, filename=gen_file.filename)
            if gen_file
            else None
        )
        cover_url = (
            storage.create_signed_download_url(cover_file.storage_key, filename=cover_file.original_filename)
            if cover_file and cover_file.deleted_at is None
            else None
        )
        items.append(
            {
                "id": str(s.id),
                "title": s.title,
                "prompt": s.prompt,
                "genre": s.genre,
                "source_type": s.source_type,
                "project_id": str(s.project_id) if s.project_id else None,
                "audio_file_id": str(s.audio_file_id) if s.audio_file_id else None,
                "cover_file_id": str(s.cover_file_id) if s.cover_file_id else None,
                "cover_url": cover_url,
                "duration_seconds": s.duration_seconds,
                "waveform_peaks": gen_file.waveform_peaks if gen_file else None,
                "download_url": download_url,
                "is_favorite": s.is_favorite,
                "created_at": s.created_at.isoformat(),
            }
        )
    return {"items": items}


@router.patch("/songs/{song_id}", dependencies=[Depends(verify_csrf)])
def update_song(
    song_id: uuid.UUID,
    body: SongUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if body.cover_file_id is not None:
        enforce_studio_tool_policy(db, "music_cover_generator")
    song = db.scalar(select(Song).where(Song.id == song_id, Song.user_id == user.id, Song.deleted_at.is_(None)))
    if not song:
        raise HTTPException(status_code=404, detail="Song not found.")
    if body.title is not None:
        song.title = body.title.strip()
    if body.genre is not None:
        song.genre = body.genre.strip() or None
    if body.project_id is not None:
        song.project_id = body.project_id
    if body.cover_file_id is not None:
        cover = db.scalar(
            select(UploadedFile).where(
                UploadedFile.id == body.cover_file_id,
                UploadedFile.user_id == user.id,
                UploadedFile.kind == "image",
                UploadedFile.deleted_at.is_(None),
            )
        )
        if not cover:
            raise HTTPException(status_code=404, detail="Cover image file not found or not owned by user.")
        song.cover_file_id = body.cover_file_id
    if body.is_favorite is not None:
        song.is_favorite = body.is_favorite
    db.commit()
    return {"message": "Song updated."}


@router.delete("/songs/{song_id}", dependencies=[Depends(verify_csrf)])
def delete_song(song_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    song = db.scalar(select(Song).where(Song.id == song_id, Song.user_id == user.id, Song.deleted_at.is_(None)))
    if not song:
        raise HTTPException(status_code=404, detail="Song not found.")
    song.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Song deleted."}


@router.get("/trash")
def list_deleted_songs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    songs = db.scalars(
        select(Song)
        .where(Song.user_id == user.id, Song.deleted_at.is_not(None))
        .order_by(desc(Song.deleted_at))
    ).all()
    return {
        "items": [
            {
                "id": str(song.id),
                "title": song.title,
                "source_type": song.source_type,
                "duration_seconds": song.duration_seconds,
                "deleted_at": song.deleted_at.isoformat() if song.deleted_at else None,
                "created_at": song.created_at.isoformat(),
            }
            for song in songs
        ]
    }


@router.post("/songs/{song_id}/restore", dependencies=[Depends(verify_csrf)])
def restore_song(song_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    song = db.scalar(select(Song).where(Song.id == song_id, Song.user_id == user.id, Song.deleted_at.is_not(None)))
    if not song:
        raise HTTPException(status_code=404, detail="Deleted song not found.")
    song.deleted_at = None
    db.commit()
    return {"message": "Song restored."}


@router.delete("/songs/{song_id}/permanent", dependencies=[Depends(verify_csrf)])
def permanently_delete_song(song_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    song = db.scalar(select(Song).where(Song.id == song_id, Song.user_id == user.id, Song.deleted_at.is_not(None)))
    if not song:
        raise HTTPException(status_code=404, detail="Deleted song not found.")

    generated = db.get(GeneratedFile, song.audio_file_id) if song.audio_file_id else None
    if generated:
        shared_song = db.scalar(
            select(Song.id).where(
                Song.audio_file_id == generated.id,
                Song.id != song.id,
            ).limit(1)
        )
        if shared_song is None:
            get_storage_adapter().delete(generated.storage_key)
            db.delete(generated)

    db.delete(song)
    db.commit()
    return {"message": "Song permanently deleted."}


@router.post("/upload", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
async def upload_file(
    file: UploadFile = File(...),
    kind: str = Form(default="audio"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    data = await _read_upload_limited(file, settings.max_upload_bytes)
    try:
        safe_name = validate_upload_file(
            filename=file.filename or "upload",
            content_type=file.content_type or "",
            data=data,
            kind=kind,
            max_bytes=settings.max_upload_bytes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    storage = get_storage_adapter(settings)
    storage_key = f"uploads/{user.id}/{kind}/{uuid.uuid4().hex}_{safe_name}"
    storage.put_bytes(storage_key, data, content_type=file.content_type or "application/octet-stream")

    record = UploadedFile(
        user_id=user.id,
        original_filename=safe_name,
        storage_key=storage_key,
        mime_type=file.content_type or "application/octet-stream",
        size_bytes=len(data),
        kind=kind,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return {
        "id": str(record.id),
        "filename": record.original_filename,
        "size_bytes": record.size_bytes,
        "kind": record.kind,
    }


@router.get("/files/{file_id}/download")
def get_signed_download(
    file_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    gen = db.scalar(
        select(GeneratedFile).where(
            GeneratedFile.id == file_id,
            GeneratedFile.user_id == user.id,
            GeneratedFile.deleted_at.is_(None),
        )
    )
    if gen:
        url = get_storage_adapter().create_signed_download_url(gen.storage_key, filename=gen.filename)
        return {"url": url, "filename": gen.filename}

    up = db.scalar(
        select(UploadedFile).where(
            UploadedFile.id == file_id,
            UploadedFile.user_id == user.id,
            UploadedFile.deleted_at.is_(None),
        )
    )
    if up:
        url = get_storage_adapter().create_signed_download_url(up.storage_key, filename=up.original_filename)
        return {"url": url, "filename": up.original_filename}

    raise HTTPException(status_code=404, detail="File not found.")


@router.get("/files/local-download")
def local_signed_download(
    key: str = Query(...),
    expires: int = Query(...),
    sig: str = Query(...),
    filename: Optional[str] = Query(default=None),
):
    settings = get_settings()
    storage = get_storage_adapter(settings)
    if not isinstance(storage, LocalStorageAdapter):
        raise HTTPException(status_code=400, detail="Local download endpoint disabled when using R2.")
    if not storage.verify_local_signature(key, expires, sig):
        raise HTTPException(status_code=403, detail="Invalid or expired signed URL.")
    try:
        path = storage._safe_target(key)
    except ValueError:
        raise HTTPException(status_code=403, detail="Invalid storage key.")
    if not path.exists():
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(path=str(path), filename=filename or Path(path).name)


@router.post("/convert-audio", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
async def convert_audio_file(
    file: UploadFile = File(...),
    target_format: str = Form(default="mp3"),
    bitrate: str = Form(default="192k"),
    sample_rate: int = Form(default=44100),
    user: User = Depends(require_approved_user),
    db: Session = Depends(get_db),
):
    enforce_studio_tool_policy(db, "vocal_separation")
    import asyncio, subprocess, tempfile
    allowed_formats = {
        "mp3": ("libmp3lame", "audio/mpeg"),
        "wav": ("pcm_s16le", "audio/wav"),
        "flac": ("flac", "audio/flac"),
        "ogg": ("libvorbis", "audio/ogg"),
        "m4a": ("aac", "audio/mp4"),
    }
    fmt = target_format.lower().strip()
    if fmt not in allowed_formats:
        raise HTTPException(status_code=400, detail="Unsupported target format.")
    if bitrate not in {"128k", "192k", "256k", "320k"}:
        raise HTTPException(status_code=400, detail="Invalid bitrate.")
    if sample_rate not in {22050, 44100, 48000}:
        raise HTTPException(status_code=400, detail="Invalid sample rate.")

    settings = get_settings()
    data = await _read_upload_limited(file, settings.max_upload_bytes)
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

    codec, mime_type = allowed_formats[fmt]
    out_filename = f"{Path(safe_name).stem}_converted.{fmt}"

    with tempfile.TemporaryDirectory(prefix="kh_conv_") as tmp:
        tmp_p = Path(tmp)
        in_path = tmp_p / safe_name
        out_path = tmp_p / out_filename
        in_path.write_bytes(data)

        cmd = ["ffmpeg", "-y", "-threads", "0", "-i", str(in_path), "-vn", "-ar", str(sample_rate), "-acodec", codec]
        if fmt in {"mp3", "ogg", "m4a"}:
            cmd.extend(["-b:a", bitrate])
        elif fmt == "flac":
            cmd.extend(["-compression_level", "2"])
        cmd.append(str(out_path))

        proc = await asyncio.to_thread(subprocess.run, cmd, capture_output=True, text=True, timeout=120)
        if proc.returncode != 0 or not out_path.exists():
            raise HTTPException(status_code=500, detail="Audio conversion failed.")
        out_bytes = out_path.read_bytes()

    storage = get_storage_adapter(settings)
    storage_key = f"generated/{user.id}/converted/{uuid.uuid4().hex}_{out_filename}"
    storage.put_bytes(storage_key, out_bytes, content_type=mime_type)

    gen_file = GeneratedFile(
        user_id=user.id,
        storage_key=storage_key,
        filename=out_filename,
        mime_type=mime_type,
        size_bytes=len(out_bytes),
        file_role="converted",
    )
    db.add(gen_file)
    db.commit()
    db.refresh(gen_file)

    download_url = storage.create_signed_download_url(storage_key, filename=out_filename)
    return {
        "id": str(gen_file.id),
        "filename": out_filename,
        "format": fmt,
        "size_bytes": len(out_bytes),
        "download_url": download_url,
    }
