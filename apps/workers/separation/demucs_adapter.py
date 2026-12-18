"""
Vocal / Instrumental Separation Adapter (Demucs / UVR).
- DemucsRemoteAdapter: Calls remote GPU worker running Demucs (htdemucs) or UVR.
- MockSeparationAdapter: Local CPU/M1 dev mode using FFmpeg center/side & bandpass filtering.
"""

from __future__ import annotations

import io
import logging
import subprocess
import zipfile
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path

import httpx

logger = logging.getLogger(__name__)


@dataclass
class SeparationResult:
    vocals_path: Path
    instrumental_path: Path
    mime_type: str
    engine_used: str
    extra_stems: dict[str, Path] | None = None


class SeparationAdapter(ABC):
    @abstractmethod
    def separate(
        self,
        source_path: Path,
        engine_name: str,
        stems_mode: str,
        output_dir: Path,
    ) -> SeparationResult:
        raise NotImplementedError


class DemucsRemoteAdapter(SeparationAdapter):
    def __init__(self, worker_url: str, shared_secret: str) -> None:
        self.worker_url = worker_url.rstrip("/")
        self.shared_secret = shared_secret

    def separate(
        self,
        source_path: Path,
        engine_name: str,
        stems_mode: str,
        output_dir: Path,
    ) -> SeparationResult:
        headers = {"X-Worker-Secret": self.shared_secret} if self.shared_secret else {}
        upload_path = source_path
        temp_upload: Path | None = None
        if source_path.suffix.lower() == ".wav" and source_path.stat().st_size > 12 * 1024 * 1024:
            candidate = output_dir / "_sep_upload.flac"
            proc = subprocess.run(
                ["ffmpeg", "-y", "-i", str(source_path), "-vn", "-acodec", "flac", "-compression_level", "2", str(candidate)],
                capture_output=True,
                timeout=60,
            )
            if proc.returncode == 0 and candidate.is_file():
                upload_path = candidate
                temp_upload = candidate

        try:
            with open(upload_path, "rb") as f:
                files = {"audio": (upload_path.name, f, "application/octet-stream")}
                data = {"engine_name": engine_name, "stems_mode": stems_mode, "output_format": "flac"}
                timeout = httpx.Timeout(connect=30.0, read=600.0, write=300.0, pool=30.0)
                with httpx.Client(timeout=timeout) as client:
                    resp = client.post(f"{self.worker_url}/infer/separate", data=data, files=files, headers=headers)
                    if resp.status_code == 422:
                        detail_snippet = resp.text[:500]
                        logger.warning(
                            "Remote /infer/separate returned 422 (engine=%s, stems=%s): %s",
                            engine_name,
                            stems_mode,
                            detail_snippet,
                        )
                        if '"file"' in detail_snippet or "'file'" in detail_snippet or "file" in detail_snippet.lower():
                            f.seek(0)
                            compat_files = {"file": (upload_path.name, f, "application/octet-stream")}
                            compat_data = {
                                "engine_name": engine_name,
                                "engine": engine_name,
                                "model": engine_name.removeprefix("demucs_"),
                                "stems_mode": stems_mode,
                                "stems": stems_mode,
                                "mode": stems_mode,
                                "output_format": "flac",
                            }
                            resp = client.post(
                                f"{self.worker_url}/infer/separate",
                                data=compat_data,
                                files=compat_files,
                                headers=headers,
                            )
                            if resp.status_code == 422:
                                logger.warning(
                                    "Remote /infer/separate compat retry also returned 422: %s",
                                    resp.text[:500],
                                )
                    resp.raise_for_status()
                    with zipfile.ZipFile(io.BytesIO(resp.content)) as zf:
                        # Guard against Zip Slip path traversal
                        for member in zf.namelist():
                            target = (output_dir / member).resolve()
                            output_root = output_dir.resolve()
                            if target != output_root and output_root not in target.parents:
                                raise ValueError(f"Unsafe archive member path: {member}")
                        zf.extractall(output_dir)
        finally:
            if temp_upload and temp_upload.exists():
                temp_upload.unlink(missing_ok=True)

        vocals = next((output_dir / name for name in ("vocals.mp3", "vocals.flac", "vocals.wav") if (output_dir / name).is_file()), None)
        inst = next((output_dir / name for name in ("instrumental.mp3", "instrumental.flac", "instrumental.wav") if (output_dir / name).is_file()), None)
        if not vocals or not inst:
            raise RuntimeError("Remote Demucs worker returned incomplete stems.")
        extra: dict[str, Path] = {}
        for stem_name in ("drums", "bass", "other"):
            for ext in ("mp3", "flac", "wav"):
                candidate = output_dir / f"{stem_name}.{ext}"
                if candidate.exists():
                    extra[stem_name] = candidate
                    break
        mime = "audio/wav" if vocals.suffix.lower() == ".wav" else ("audio/flac" if vocals.suffix.lower() == ".flac" else "audio/mpeg")
        return SeparationResult(
            vocals_path=vocals,
            instrumental_path=inst,
            mime_type=mime,
            engine_used=f"{engine_name}-remote-gpu",
            extra_stems=extra or None,
        )


class MockSeparationAdapter(SeparationAdapter):
    """CPU/M1-safe mock separation producing playable vocals + instrumental MP3 stems."""

    def separate(
        self,
        source_path: Path,
        engine_name: str,
        stems_mode: str,
        output_dir: Path,
    ) -> SeparationResult:
        vocals = output_dir / "vocals_mock.mp3"
        inst = output_dir / "instrumental_mock.mp3"

        # Vocal-focused bandpass (200Hz-3500Hz)
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(source_path),
                "-af", "highpass=f=200,lowpass=f=3500",
                "-acodec", "libmp3lame", "-b:a", "192k", str(vocals),
            ],
            capture_output=True,
            timeout=120,
            check=True,
        )
        # Instrumental-focused stereo subtraction / low+high emphasis
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(source_path),
                "-af", "pan=stereo|c0=c0-0.5*c1|c1=c1-0.5*c0",
                "-acodec", "libmp3lame", "-b:a", "192k", str(inst),
            ],
            capture_output=True,
            timeout=120,
            check=True,
        )
        return SeparationResult(
            vocals_path=vocals,
            instrumental_path=inst,
            mime_type="audio/mpeg",
            engine_used=f"{engine_name}-mock-cpu",
        )


class BSRoFormerRemoteAdapter(DemucsRemoteAdapter):
    """Remote GPU adapter targeting BS-RoFormer vocal separation with explicit Demucs fallback if unavailable."""

    def separate(
        self,
        source_path: Path,
        engine_name: str,
        stems_mode: str,
        output_dir: Path,
    ) -> SeparationResult:
        try:
            return super().separate(source_path, "bs_roformer", stems_mode, output_dir)
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code not in (500, 501, 502, 503, 504):
                raise
            reason = f"http_{exc.response.status_code}"
        except httpx.RequestError as exc:
            reason = type(exc).__name__

        logger.warning("BS-RoFormer unavailable (%s); retrying separation with Demucs htdemucs.", reason)
        res = super().separate(source_path, "demucs_htdemucs", stems_mode, output_dir)
        res.engine_used = f"demucs_htdemucs-fallback-after-bs_roformer-{reason}"
        return res
