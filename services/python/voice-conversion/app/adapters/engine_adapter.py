"""Engine adapter for rvc-v2 with honest readiness verification."""

from __future__ import annotations

import os
import shutil
from typing import Any

from app.adapters.rvc_adapter import rvc_runtime_note
from app.adapters.tts_adapter import ClonedVoiceTTSAdapter

ENGINE_NAME = "rvc-v2"
CAPABILITIES: list[str] = ["voice_conversion", "pitch_shift", "f0_extraction", "authorized_model_registry", "cloned_voice_tts"]
MODELS: list[dict[str, Any]] = [
  {
    "id": "rvc-v2-base",
    "engine": "rvc",
    "studio_visible": True,
    "languages": [
      "km",
      "en"
    ],
    "supports_vocals": True,
    "supports_instrumental": False
  },
  {
    "id": "cloned-voice-tts-xtts",
    "engine": "coqui-xtts-compatible",
    "studio_visible": False,
    "languages": ["km", "en"],
    "supports_vocals": True,
    "supports_instrumental": False
  }
]
REQUIRED_BINARY: str | None = None
WEIGHTS_ENV_VAR: str | None = 'RVC_MODELS_DIR'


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


def check_tts_runtime_readiness() -> tuple[bool, str]:
    return ClonedVoiceTTSAdapter().readiness()


def check_rvc_runtime_readiness() -> tuple[bool, str]:
    return rvc_runtime_note()
