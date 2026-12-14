"""
Isolated Voice Conversion Adapters (RVC v2 + Zero-Shot Seed-VC).
- RVCRemoteAdapter: RVC .pth or Zero-Shot 30-45s reference voice cloning on remote NVIDIA GPU.
- MockRVCAdapter: Local CPU / Apple Silicon dev mode using FFmpeg pitch & formant DSP.
"""

from __future__ import annotations

import subprocess
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import httpx

from apps.workers.audio.processor import transcode_to_mp3


@dataclass
class RVCResult:
    output_path: Path
    mime_type: str
    engine_used: str


class RVCAdapter(ABC):
    @abstractmethod
    def convert(
        self,
        source_path: Path,
        model_path: str,
        index_path: str | None,
        pitch_shift: int,
        index_rate: float,
        protect_ratio: float,
        f0_method: str,
        output_dir: Path,
        reference_path: Optional[Path] = None,
    ) -> RVCResult:
        raise NotImplementedError


class RVCRemoteAdapter(RVCAdapter):
    def __init__(self, worker_url: str, shared_secret: str) -> None:
        self.worker_url = worker_url.rstrip("/")
        self.shared_secret = shared_secret

    def convert(
        self,
        source_path: Path,
        model_path: str,
        index_path: str | None,
        pitch_shift: int,
        index_rate: float,
        protect_ratio: float,
        f0_method: str,
        output_dir: Path,
        reference_path: Optional[Path] = None,
    ) -> RVCResult:
        headers = {"X-Worker-Secret": self.shared_secret} if self.shared_secret else {}
        if reference_path is not None and reference_path.exists():
            raise RuntimeError(
                "Reference-conditioned conversion is not supported by the real RVC worker; "
                "use an authorized RVC model instead of Seed-VC/TTS."
            )

        upload_path = source_path
        temp_upload: Path | None = None
        if source_path.suffix.lower() == ".wav" and source_path.stat().st_size > 8 * 1024 * 1024:
            candidate = output_dir / "_rvc_upload.flac"
            proc = subprocess.run(
                ["ffmpeg", "-y", "-i", str(source_path), "-vn", "-acodec", "flac", "-compression_level", "3", str(candidate)],
                capture_output=True,
                timeout=60,
            )
            if proc.returncode == 0 and candidate.is_file():
                upload_path = candidate
                temp_upload = candidate

        try:
            with open(upload_path, "rb") as f:
                files = {"audio": (upload_path.name, f, "application/octet-stream")}
                data = {
                    "model_path": model_path,
                    "index_path": index_path or "",
                    "pitch_shift": str(pitch_shift),
                    "index_rate": str(index_rate),
                    "protect_ratio": str(protect_ratio),
                    "f0_method": f0_method,
                    "output_format": "flac",
                }
                timeout = httpx.Timeout(connect=30.0, read=600.0, write=300.0, pool=30.0)
                with httpx.Client(timeout=timeout) as client:
                    resp = client.post(f"{self.worker_url}/infer/rvc", data=data, files=files, headers=headers)
                    resp.raise_for_status()
                    ctype = resp.headers.get("content-type", "").lower()
                    if "flac" in ctype:
                        out_path, out_mime = output_dir / "rvc_output.flac", "audio/flac"
                    elif "mpeg" in ctype:
                        out_path, out_mime = output_dir / "rvc_output.mp3", "audio/mpeg"
                    else:
                        out_path, out_mime = output_dir / "rvc_output.wav", "audio/wav"
                    out_path.write_bytes(resp.content)
        finally:
            if temp_upload and temp_upload.exists():
                temp_upload.unlink(missing_ok=True)

        return RVCResult(output_path=out_path, mime_type=out_mime, engine_used="rvc-remote-gpu")


class MockRVCAdapter(RVCAdapter):
    def convert(
        self,
        source_path: Path,
        model_path: str,
        index_path: str | None,
        pitch_shift: int,
        index_rate: float,
        protect_ratio: float,
        f0_method: str,
        output_dir: Path,
        reference_path: Optional[Path] = None,
    ) -> RVCResult:
        mp3_out = output_dir / ("zeroshot_mock_output.mp3" if reference_path else "rvc_mock_output.mp3")
        semitones = max(-12, min(12, pitch_shift))
        if semitones == 0:
            af = "aresample=44100,alimiter=limit=0.92:attack=2:release=50:level=disabled"
        else:
            pitch_factor = 2 ** (semitones / 12.0)
            inv_tempo = max(0.5, min(2.0, 1.0 / pitch_factor))
            af = (
                f"aresample=44100,asetrate=44100*{pitch_factor:.4f},"
                f"aresample=44100,atempo={inv_tempo:.4f},"
                "alimiter=limit=0.92:attack=2:release=50:level=disabled"
            )
        cmd = ["ffmpeg", "-y", "-i", str(source_path), "-af", af, "-acodec", "libmp3lame", "-b:a", "192k", str(mp3_out)]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if proc.returncode != 0:
            transcode_to_mp3(source_path, mp3_out)
        return RVCResult(output_path=mp3_out, mime_type="audio/mpeg", engine_used="seed-vc-mock-cpu" if reference_path else "rvc-mock-cpu")


def mix_vocals_and_instrumental(vocals_path: Path, instrumental_path: Path, output_path: Path) -> Path:
    cmd = [
        "ffmpeg", "-y", "-i", str(vocals_path), "-i", str(instrumental_path),
        "-filter_complex", "[0:a]volume=1.15[v];[1:a]volume=0.95[i];[v][i]amix=inputs=2:duration=longest:dropout_transition=2",
        "-acodec", "libmp3lame", "-b:a", "192k", str(output_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if proc.returncode != 0:
        transcode_to_mp3(vocals_path, output_path)
    return output_path
