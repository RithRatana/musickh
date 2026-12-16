"""Engine adapter for ace-step with honest readiness verification."""

from __future__ import annotations

import os
import shutil
from typing import Any

ENGINE_NAME = "ace-step"
CAPABILITIES: list[str] = ["full_song_generation", "vocal_generation", "instrumental_generation", "khmer_lyrics_conditioning"]
MODELS: list[dict[str, Any]] = [
  {
    "id": "ace-step-v1-3.5b",
    "engine": "ace-step",
    "studio_visible": True,
    "languages": [
      "km",
      "en"
    ],
    "supports_vocals": True,
    "supports_instrumental": True
  }
]
REQUIRED_BINARY: str | None = None
WEIGHTS_ENV_VAR: str | None = 'ACESTEP_MODEL_PATH'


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
