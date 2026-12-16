"""Authorized RVC v2 audio-to-audio conversion adapter.

This adapter is real integration code, but inference remains NOT CONFIGURED
until an approved RVC model directory or authenticated GPU worker is supplied.
It intentionally never treats RVC as cloned-voice TTS.
"""
from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx


@dataclass(frozen=True)
class RVCRequest:
    source_audio: Path
    model_path: str
    output_path: Path
    language: str
    consent_confirmed: bool
    pitch_shift: int = 0
    index_path: str | None = None
    reference_audio: Path | None = None


class RVCAdapterError(RuntimeError):
    pass


class RVCAdapter:
    """RVC interface supporting a remote GPU worker without downloading weights."""

    def __init__(self, worker_url: str | None = None, shared_secret: str | None = None) -> None:
        self.worker_url = (worker_url or os.getenv("GPU_WORKER_URL", "")).rstrip("/")
        self.shared_secret = shared_secret or os.getenv("GPU_WORKER_SHARED_SECRET", "")

    def validate(self, request: RVCRequest) -> None:
        if request.language not in {"km", "en"}:
            raise RVCAdapterError("RVC language must be Khmer (km) or English (en).")
        if not request.consent_confirmed:
            raise RVCAdapterError("Explicit voice-owner consent is required.")
        if not request.source_audio.is_file():
            raise RVCAdapterError("Source audio does not exist.")
        if not request.model_path:
            raise RVCAdapterError("An authorized RVC model path is required.")
        if request.reference_audio and not request.reference_audio.is_file():
            raise RVCAdapterError("Reference audio does not exist.")
        request.output_path.parent.mkdir(parents=True, exist_ok=True)

    def convert(self, request: RVCRequest, timeout_seconds: int = 600) -> Path:
        self.validate(request)
        if not self.worker_url:
            raise RVCAdapterError("RVC GPU worker is not configured.")
        headers = {"X-Worker-Secret": self.shared_secret} if self.shared_secret else {}
        with request.source_audio.open("rb") as audio:
            files: dict[str, Any] = {"audio": (request.source_audio.name, audio, "application/octet-stream")}
            data = {
                "model_path": request.model_path,
                "index_path": request.index_path or "",
                "pitch_shift": str(max(-12, min(12, request.pitch_shift))),
                "language": request.language,
            }
            try:
                response = httpx.post(
                    f"{self.worker_url}/infer/rvc",
                    data=data,
                    files=files,
                    headers=headers,
                    timeout=timeout_seconds,
                )
                response.raise_for_status()
            except httpx.HTTPError as exc:
                raise RVCAdapterError(f"RVC worker request failed: {exc}") from exc
        raw_path = request.output_path.with_suffix(".wav")
        raw_path.write_bytes(response.content)
        self._transcode(raw_path, request.output_path, timeout_seconds)
        return request.output_path

    @staticmethod
    def _transcode(source: Path, target: Path, timeout_seconds: int) -> None:
        proc = subprocess.run(
            ["ffmpeg", "-y", "-i", str(source), "-vn", "-acodec", "libmp3lame", "-b:a", "192k", str(target)],
            capture_output=True, text=True, timeout=timeout_seconds,
        )
        if proc.returncode != 0 or not target.is_file():
            raise RVCAdapterError(f"RVC output transcode failed: {proc.stderr[-400:]}")


def rvc_runtime_note() -> tuple[bool, str]:
    model_dir = os.getenv("RVC_MODELS_DIR", "").strip()
    worker_url = os.getenv("GPU_WORKER_URL", "").strip()
    if model_dir and Path(model_dir).is_dir():
        return True, "Authorized RVC model directory configured; inference requires an RVC runtime worker."
    if worker_url:
        return True, "Authenticated RVC worker endpoint configured; live worker inference still requires verification."
    return False, "RVC_MODELS_DIR or GPU_WORKER_URL is not configured."
