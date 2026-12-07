from __future__ import annotations

from pathlib import Path

import pytest

from app.adapters.rvc_adapter import RVCAdapter, RVCAdapterError, RVCRequest
from app.adapters.tts_adapter import ClonedVoiceTTSAdapter, TTSAdapterError


def test_rvc_requires_owner_consent_and_never_claims_tts(tmp_path: Path):
    source = tmp_path / "source.wav"
    source.write_bytes(b"RIFF")
    request = RVCRequest(source, "/authorized/model.pth", tmp_path / "out.mp3", "km", False)
    with pytest.raises(RVCAdapterError, match="consent"):
        RVCAdapter().validate(request)


def test_tts_requires_configured_model_and_consent(tmp_path: Path, monkeypatch):
    monkeypatch.delenv("TTS_MODEL_PATH", raising=False)
    adapter = ClonedVoiceTTSAdapter()
    ready, note = adapter.readiness()
    assert ready is False
    assert "not configured" in note
    with pytest.raises(TTSAdapterError, match="consent"):
        adapter.synthesize("សួស្តី", tmp_path / "ref.wav", tmp_path / "out.wav", "km", False)
