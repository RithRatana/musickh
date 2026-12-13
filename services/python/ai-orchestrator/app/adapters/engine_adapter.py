"""Engine adapter for ai-orchestrator with honest readiness verification."""

from __future__ import annotations

import os
import shutil
from typing import Any

ENGINE_NAME = "ai-orchestrator"
CAPABILITIES: list[str] = ["task_routing", "model_selection", "capability_validation", "studio_policy_guard", "job_cancellation"]
MODELS: list[dict[str, Any]] = [
  {
    "id": "ai-musickh-acestep-v1",
    "engine": "music-generation",
    "studio_visible": True,
    "languages": [
      "km",
      "en"
    ],
    "supports_vocals": True,
    "supports_instrumental": True
  },
  {
    "id": "demucs-htdemucs",
    "engine": "vocal-separation",
    "studio_visible": True,
    "languages": [
      "*"
    ],
    "supports_vocals": True,
    "supports_instrumental": True
  },
  {
    "id": "rvc-v2-khmer",
    "engine": "voice-conversion",
    "studio_visible": True,
    "languages": [
      "km",
      "en"
    ],
    "supports_vocals": True,
    "supports_instrumental": False
  },
  {
    "id": "ffmpeg-loudnorm-v1",
    "engine": "audio-enhancement",
    "studio_visible": True,
    "languages": [
      "*"
    ],
    "supports_vocals": True,
    "supports_instrumental": True
  },
  {
    "id": "ffmpeg-dsp-v1",
    "engine": "audio-processing",
    "studio_visible": True,
    "languages": [
      "*"
    ],
    "supports_vocals": True,
    "supports_instrumental": True
  }
]
REQUIRED_BINARY: str | None = None
WEIGHTS_ENV_VAR: str | None = None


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
