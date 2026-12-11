"""Tests for environment configuration validation, DB/Redis/R2/GPU standardization, and user approval guards."""

from __future__ import annotations

import uuid
import pytest
from fastapi.testclient import TestClient

from app.api.v1.deps import get_current_user, verify_csrf
from app.core.config import Settings
from app.main import app
from app.models.all_models import User


def test_python_database_url_rejects_jdbc_and_prefers_canonical():
    s_bad = Settings(PYTHON_DATABASE_URL="jdbc:postgresql://ep-test.neon.tech/musickh_ai?sslmode=require")
    with pytest.raises(ValueError, match="Java JDBC URL"):
        _ = s_bad.effective_database_url

    s_ok = Settings(PYTHON_DATABASE_URL="postgresql+psycopg://u:p@ep-test.neon.tech/musickh_ai?sslmode=require")
    assert s_ok.effective_database_url.startswith("postgresql+psycopg://")


def test_python_database_url_does_not_fall_back_to_generic_database_url():
    settings = Settings(
        _env_file=None,
        PYTHON_DATABASE_URL="",
        DATABASE_URL="postgresql://admin.example/neondb",
    )

    with pytest.raises(ValueError, match="DATABASE_URL is not accepted as a fallback"):
        _ = settings.effective_database_url


def test_gpu_worker_url_prefers_canonical_over_legacy_runpod():
    s = Settings(GPU_WORKER_URL="https://gpu.internal.musickh.com", RUNPOD_WORKER_URL="http://localhost:8100")
    assert s.effective_gpu_worker_url == "https://gpu.internal.musickh.com"


def test_production_config_validation_blocks_unsafe_settings():
    unsafe_prod = Settings(
        APP_ENV="production",
        DEBUG=True,
        COOKIE_SECURE=False,
        AI_MOCK_MODE=True,
        GPU_PROVIDER="mock",
        PYTHON_DATABASE_URL="postgresql+psycopg://u:p@localhost:5432/db",
        REDIS_URL="redis://localhost:6379/0",
        API_PUBLIC_URL="http://api.musickh.com",
        CORS_ORIGINS="http://localhost:3000",
        STORAGE_BACKEND="r2",
        R2_ACCOUNT_ID="",
        R2_ENDPOINT_URL="http://insecure-r2",
        GPU_WORKER_URL="http://localhost:8100",
        SECRET_KEY="dev-only-insecure",
        CSRF_SECRET_KEY="dev-only-csrf",
    )
    errors = unsafe_prod.validate_production_config()
    joined = "\n".join(errors)
    assert "DEBUG must be false" in joined
    assert "COOKIE_SECURE must be true" in joined
    assert "AI_MOCK_MODE must be false" in joined
    assert "REDIS_URL must use TLS" in joined
    assert "API_PUBLIC_URL must use https://" in joined
    assert "CORS_ORIGINS" in joined
    assert "R2_ACCOUNT_ID" in joined
    assert "GPU_WORKER_URL" in joined
    assert "SECRET_KEY" in joined
    # Never leak actual secret values in error messages
    assert "dev-only-insecure" not in joined


def test_production_config_validation_passes_when_hardened():
    safe_prod = Settings(
        APP_ENV="production",
        DEBUG=False,
        COOKIE_SECURE=True,
        AI_MOCK_MODE=False,
        GPU_PROVIDER="runpod_pod",
        PYTHON_DATABASE_URL="postgresql+psycopg://u:p@ep-prod.ap-southeast-1.aws.neon.tech/musickh_ai?sslmode=require",
        REDIS_URL="rediss://default:token@musickh-ai-production-redis.upstash.io:6379",
        API_PUBLIC_URL="https://api.musickh.com",
        CORS_ORIGINS="https://app.musickh.com,https://studio.musickh.com,https://admin.musickh.com",
        STORAGE_BACKEND="r2",
        R2_ACCOUNT_ID="acct123",
        R2_ACCESS_KEY_ID="key123",
        R2_SECRET_ACCESS_KEY="secret123",
        R2_BUCKET_NAME="musickh-ai-private-prod",
        R2_ENDPOINT_URL="https://acct123.r2.cloudflarestorage.com",
        GPU_WORKER_URL="https://gpu-worker.musickh.com",
        SECRET_KEY="a" * 64,
        CSRF_SECRET_KEY="b" * 64,
    )
    assert safe_prod.validate_production_config() == []


def test_pending_approval_user_blocked_on_all_protected_ai_endpoints():
    pending_user = User(
        id=uuid.uuid4(),
        email="pending@musickh.com",
        password_hash="x",
        role="user",
        is_active=True,
        is_verified=True,
        approval_status="PENDING_APPROVAL",
    )
    app.dependency_overrides[get_current_user] = lambda: pending_user
    app.dependency_overrides[verify_csrf] = lambda: None

    try:
        client = TestClient(app)
        protected_post_endpoints = [
            ("/api/v1/jobs/music", {"prompt": "Khmer pop song", "duration_seconds": 30}),
            ("/api/v1/jobs/rvc", {"source_file_id": str(uuid.uuid4()), "voice_model_id": str(uuid.uuid4())}),
            ("/api/v1/jobs/separation", {"source_file_id": str(uuid.uuid4())}),
            ("/api/v1/jobs/batch", {"prompts": ["test"]}),
            ("/api/v1/song-conversion/jobs", {"source_file_id": str(uuid.uuid4()), "voice_model_id": str(uuid.uuid4())}),
        ]
        for path, body in protected_post_endpoints:
            res = client.post(path, json=body)
            assert res.status_code == 403, f"Expected 403 on {path}, got {res.status_code}"
            assert "pending administrator approval" in res.json().get("detail", "").lower()

        # Multipart AI / DSP endpoints also enforce approval before processing
        files = {"file": ("test.wav", b"RIFF0000WAVE", "audio/wav")}
        for path in (
            "/api/v1/audio-dsp/enhance",
            "/api/v1/audio-dsp/effects",
            "/api/v1/audio-dsp/edit",
            "/api/v1/song-conversion/analyze-upload",
            "/api/v1/library/convert-audio",
        ):
            res = client.post(path, files=files)
            assert res.status_code == 403, f"Expected 403 on {path}, got {res.status_code}"
    finally:
        app.dependency_overrides.clear()
