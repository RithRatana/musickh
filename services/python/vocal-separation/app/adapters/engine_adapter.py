"""Engine adapter for demucs-uvr with honest readiness verification."""

from __future__ import annotations

import os
import shutil
from typing import Any

ENGINE_NAME = "demucs-uvr"
CAPABILITIES: list[str] = ["vocal_extraction", "instrumental_extraction", "four_stem_separation", "uvr_denoise_bridge"]
MODELS: list[dict[str, Any]] = [
  {
    "id": "htdemucs",
    "engine": "demucs",
    "studio_visible": True,
    "languages": [
      "*"
    ],
    "supports_vocals": True,
    "supports_instrumental": True
  },
  {
    "id": "htdemucs_ft",
    "engine": "demucs",
    "studio_visible": True,
    "languages": [
      "*"
    ],
    "supports_vocals": True,
    "supports_instrumental": True
  }
]
REQUIRED_BINARY: str | None = 'demucs'
WEIGHTS_ENV_VAR: str | None = 'DEMUCS_MODEL_DIR'


def check_runtime_readiness() -> tuple[bool, str]:
    if REQUIRED_BINARY and shutil.which(REQUIRED_BINARY) is None:
        return False, f"Binary '{REQUIRED_BINARY}' is not installed on this host."
    if WEIGHTS_ENV_VAR:
        path = os.getenv(WEIGHTS_ENV_VAR, "").strip()
        if not path or not os.path.exists(path):
            return False, f"Model weights path ({WEIGHTS_ENV_VAR}) is not configured on this host."
    return True, "Runtime adapter ready."


def load_engine_handle(model_id: str) -> dict[str, Any]:
    ready, note = check_runtime_readiness()
    return {"model_id": model_id, "engine": ENGINE_NAME, "ready": ready, "note": note}
