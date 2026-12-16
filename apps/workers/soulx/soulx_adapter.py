"""Remote adapter for the official SoulX-Singer-SVC inference CLI.

Model assets are resolved by the GPU worker through SOULX_MODEL_DIR; this
adapter intentionally sends only the configured model path to that worker.
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import httpx

from apps.workers.audio.processor import transcode_to_mp3
from apps.workers.rvc.rvc_adapter import RVCAdapter, RVCResult


class SoulXRemoteAdapter(RVCAdapter):
    """Call the authenticated GPU worker's real SoulX-Singer-SVC endpoint."""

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
        n_steps: int = 48,
        auto_shift: Optional[bool] = None,
    ) -> RVCResult:
        if reference_path is None or not reference_path.is_file():
            raise RuntimeError("SoulX-Singer-SVC requires an authorized reference voice file.")

        headers = {"X-Worker-Secret": self.shared_secret} if self.shared_secret else {}
        use_auto_shift = (pitch_shift == 0) if auto_shift is None else bool(auto_shift)
        with source_path.open("rb") as source, reference_path.open("rb") as reference:
            files = {
                "audio": (source_path.name, source, "application/octet-stream"),
                "reference": (reference_path.name, reference, "application/octet-stream"),
            }
            data = {
                "model_path": model_path,
                "pitch_shift": str(pitch_shift),
                "n_steps": str(max(16, min(64, n_steps))),
                "auto_shift": "true" if use_auto_shift else "false",
            }
            with httpx.Client(timeout=900.0) as client:
                response = client.post(
                    f"{self.worker_url}/infer/soulx-svc",
                    data=data,
                    files=files,
                    headers=headers,
                )
                response.raise_for_status()
                wav_out = output_dir / "soulx_output.wav"
                wav_out.write_bytes(response.content)

        return RVCResult(output_path=wav_out, mime_type="audio/wav", engine_used="soulx-singer-svc-remote-gpu")
