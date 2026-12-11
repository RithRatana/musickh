import uuid

import pytest
from fastapi import HTTPException

from app.api.v1 import jobs
from app.core.config import Settings
from app.schemas.common import MusicGenerateRequest


def test_music_request_keeps_lyrics_separate_from_prompt():
    request = MusicGenerateRequest(
        prompt="Khmer pop ballad, warm piano and acoustic guitar",
        lyrics="[Verse 1]\nខ្ញុំចាំថ្ងៃដែលយើងជួបគ្នា",
        vocal_language="km",
        duration_seconds=60,
    )

    assert request.prompt.startswith("Khmer pop")
    assert request.lyrics.startswith("[Verse 1]")
    assert request.vocal_language == "km"


def test_music_request_preserves_backward_compatible_defaults():
    request = MusicGenerateRequest(prompt="Instrumental ambient music")

    assert request.lyrics is None
    assert request.vocal_language == "km"


def test_music_inference_requires_real_service_in_production(monkeypatch):
    settings = Settings(
        APP_ENV="production",
        AI_MOCK_MODE=False,
        ACE_STEP_API_URL="",
        ACE_STEP_API_KEY="",
    )
    monkeypatch.setattr(jobs, "get_settings", lambda: settings)

    with pytest.raises(HTTPException) as exc:
        jobs._enforce_music_inference_ready()

    assert exc.value.status_code == 503
    assert "ACE_STEP_API_URL" in exc.value.detail



def test_music_inference_rejects_production_mock_mode(monkeypatch):
    settings = Settings(
        APP_ENV="production",
        AI_MOCK_MODE=True,
        ACE_STEP_API_URL="https://music-gpu.musickh.com",
        ACE_STEP_API_KEY="s" * 32,
    )
    monkeypatch.setattr(jobs, "get_settings", lambda: settings)

    with pytest.raises(HTTPException) as exc:
        jobs._enforce_music_inference_ready()

    assert exc.value.status_code == 503
    assert "AI_MOCK_MODE" in exc.value.detail

def test_music_inference_accepts_configured_ace_step_service(monkeypatch):
    settings = Settings(
        APP_ENV="production",
        AI_MOCK_MODE=False,
        ACE_STEP_API_URL="https://music-gpu.musickh.com",
        ACE_STEP_API_KEY="s" * 32,
    )
    monkeypatch.setattr(jobs, "get_settings", lambda: settings)

    assert jobs._enforce_music_inference_ready() == "remote_ace_step"


def test_music_inference_rejects_insecure_production_endpoint(monkeypatch):
    settings = Settings(
        APP_ENV="production",
        AI_MOCK_MODE=False,
        ACE_STEP_API_URL="http://music-gpu.internal:8001",
        ACE_STEP_API_KEY="s" * 32,
    )
    monkeypatch.setattr(jobs, "get_settings", lambda: settings)

    with pytest.raises(HTTPException) as exc:
        jobs._enforce_music_inference_ready()

    assert exc.value.status_code == 503
    assert "HTTPS" in exc.value.detail


def test_mock_music_inference_is_development_only(monkeypatch):
    settings = Settings(
        APP_ENV="development",
        AI_MOCK_MODE=True,
        ACE_STEP_API_URL="",
    )
    monkeypatch.setattr(jobs, "get_settings", lambda: settings)

    assert jobs._enforce_music_inference_ready() == "mock_dev"
