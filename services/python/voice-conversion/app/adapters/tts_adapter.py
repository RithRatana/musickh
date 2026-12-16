"""Genuine cloned-voice TTS adapter boundary.

Coqui XTTS-compatible inference is invoked only when its model path and
reference audio are explicitly configured. No model download is performed.
RVC is deliberately not used here.
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Any


class TTSAdapterError(RuntimeError):
    pass


class ClonedVoiceTTSAdapter:
    engine_name = "coqui-xtts-compatible"

    def __init__(self, model_path: str | None = None, supported_languages: set[str] | None = None) -> None:
        self.model_path = model_path or os.getenv("TTS_MODEL_PATH", "").strip()
        configured = os.getenv("TTS_SUPPORTED_LANGUAGES", "km,en")
        self.supported_languages = supported_languages or {x.strip() for x in configured.split(",") if x.strip()}
        self._engine: Any = None

    def readiness(self) -> tuple[bool, str]:
        if not self.model_path or not Path(self.model_path).exists():
            return False, "TTS_MODEL_PATH is not configured; no cloned-voice TTS weights are available."
        try:
            import TTS  # type: ignore  # noqa: F401
        except ImportError:
            return False, "Coqui TTS runtime is not installed."
        return True, "Cloned-voice TTS runtime and model path are configured."

    def _load(self) -> Any:
        if self._engine is None:
            ready, note = self.readiness()
            if not ready:
                raise TTSAdapterError(note)
            from TTS.api import TTS  # type: ignore
            self._engine = TTS(model_path=self.model_path, progress_bar=False, gpu=os.getenv("TTS_USE_GPU", "true").lower() == "true")
        return self._engine

    def synthesize(self, text: str, reference_audio: Path, output_path: Path, language: str, consent_confirmed: bool) -> Path:
        if not text.strip():
            raise TTSAdapterError("TTS text cannot be empty.")
        if language not in self.supported_languages:
            raise TTSAdapterError(f"TTS model is not configured for language: {language}.")
        if not consent_confirmed:
            raise TTSAdapterError("Explicit voice-owner consent is required for cloned-voice TTS.")
        if not reference_audio.is_file():
            raise TTSAdapterError("Reference voice audio does not exist.")
        output_path.parent.mkdir(parents=True, exist_ok=True)
        try:
            self._load().tts_to_file(
                text=text,
                speaker_wav=str(reference_audio),
                language=language,
                file_path=str(output_path),
            )
        except Exception as exc:
            raise TTSAdapterError(f"Cloned-voice TTS inference failed: {exc}") from exc
        if not output_path.is_file() or output_path.stat().st_size == 0:
            raise TTSAdapterError("Cloned-voice TTS produced no output.")
        return output_path
