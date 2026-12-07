"""
Vocal / Instrumental Separation Adapter (Demucs / UVR).
- DemucsRemoteAdapter: Calls remote GPU worker running Demucs (htdemucs) or UVR.
- MockSeparationAdapter: Local CPU/M1 dev mode using FFmpeg center/side & bandpass filtering.
"""

from __future__ import annotations

import io
import subprocess
import zipfile
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path

import httpx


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
        with open(source_path, "rb") as f:
            files = {"audio": (source_path.name, f, "application/octet-stream")}
            data = {"engine_name": engine_name, "stems_mode": stems_mode}
            with httpx.Client(timeout=600.0) as client:
                resp = client.post(f"{self.worker_url}/infer/separate", data=data, files=files, headers=headers)
                resp.raise_for_status()
                with zipfile.ZipFile(io.BytesIO(resp.content)) as zf:
                    # Guard against Zip Slip path traversal
                    for member in zf.namelist():
                        target = (output_dir / member).resolve()
                        output_root = output_dir.resolve()
                        if target != output_root and output_root not in target.parents:
                            raise ValueError(f"Unsafe archive member path: {member}")
                    zf.extractall(output_dir)

        vocals = output_dir / "vocals.mp3"
        inst = output_dir / "instrumental.mp3"
        if not vocals.is_file() or not inst.is_file():
            raise RuntimeError("Remote Demucs worker returned incomplete stems.")
        extra: dict[str, Path] = {}
        for stem_name in ("drums", "bass", "other"):
            candidate = output_dir / f"{stem_name}.mp3"
            if candidate.exists():
                extra[stem_name] = candidate
        return SeparationResult(
            vocals_path=vocals,
            instrumental_path=inst,
            mime_type="audio/mpeg",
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
