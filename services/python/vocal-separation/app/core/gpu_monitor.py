"""Honest GPU/CPU hardware telemetry (never fabricates GPU availability)."""

from __future__ import annotations

import os
import platform
import shutil
from typing import Any


def get_hardware_status() -> dict[str, Any]:
    gpu_available = False
    gpu_backend = "cpu"
    device_name = None

    try:
        import torch  # type: ignore[import-not-found]
        if torch.cuda.is_available():
            gpu_available = True
            gpu_backend = "cuda"
            device_name = torch.cuda.get_device_name(0)
        elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            gpu_available = True
            gpu_backend = "mps"
            device_name = "Apple Silicon MPS"
    except Exception:
        pass

    return {
        "gpu_available": gpu_available,
        "compute_backend": gpu_backend,
        "device_name": device_name,
        "cpu_count": os.cpu_count() or 1,
        "platform": platform.platform(),
        "ffmpeg_available": shutil.which("ffmpeg") is not None,
    }
