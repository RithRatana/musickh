"""Security and architecture tests for Dual AI Provider Architecture (Assistants vs Music Engines)."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.ai_agent_seed import INITIAL_PROVIDERS
from app.services.music_engine_router import GLOBAL_EXTERNAL_TESTING_BUDGET_USD, INITIAL_MUSIC_ENGINES
from app.services.secret_vault import decrypt_secret, encrypt_secret, mask_api_key


def test_dual_ai_routes_strictly_separated():
    paths = {route.path for route in app.routes}
    expected = {
        "/api/v1/admin/ai/providers",
        "/api/v1/admin/ai/providers/{provider_id}",
        "/api/v1/admin/ai/providers/{provider_id}/credentials",
        "/api/v1/admin/ai/providers/{provider_id}/test-connection",
        "/api/v1/admin/music-engines",
        "/api/v1/admin/music-engines/{engine_id}",
        "/api/v1/admin/music-engines/{engine_id}/credentials",
        "/api/v1/admin/music-engines/{engine_id}/test-connection",
        "/api/v1/studio/music-engines/available",
        "/api/v1/studio/assistants/available",
    }
    missing = expected - paths
    assert not missing, f"Missing dual AI routes: {missing}"


def test_secret_vault_encrypts_at_rest_and_masks_hints():
    raw_key = "sk-proj-TestSecretKeyValue1234567890"
    enc = encrypt_secret(raw_key)
    assert raw_key not in enc.ciphertext_b64
    assert enc.key_hint == "sk-p...7890"
    assert mask_api_key("short") == "****"
    assert decrypt_secret(enc.ciphertext_b64, enc.nonce_b64, enc.key_version) == raw_key

    # Tampered ciphertext must fail verification (always flip first char even if it starts with 'A')
    flipped = "B" if enc.ciphertext_b64[0] == "A" else "A"
    tampered = flipped + enc.ciphertext_b64[1:]
    with pytest.raises(Exception):
        decrypt_secret(tampered, enc.nonce_b64, enc.key_version)


def test_assistant_providers_and_music_engines_honest_defaults():
    assistant_slugs = {p["slug"] for p in INITIAL_PROVIDERS}
    for req in ("openai", "anthropic", "google-gemini", "groq", "deepseek", "openrouter"):
        assert req in assistant_slugs

    engines = {e["slug"]: e for e in INITIAL_MUSIC_ENGINES}
    for req_engine in (
        "ace-step-local",
        "google-lyria",
        "eleven-music",
        "stability-audio",
        "minimax-music",
        "mureka-music",
        "suno-api",
        "fal-music",
        "replicate-music",
        "aimlapi-music",
    ):
        assert req_engine in engines

    # Stability AI must be instrumental-only and unsupported for Khmer singing
    assert engines["stability-audio"]["supports_vocals"] is False
    assert engines["stability-audio"]["khmer_singing_status"] == "unsupported"

    # No engine may claim Khmer verified before real human evaluation
    for slug, eng in engines.items():
        assert eng["khmer_singing_status"] != "verified", f"{slug} cannot be pre-marked verified"

    # External paid engines disabled by default; global testing budget hard-capped at $10.00
    assert engines["google-lyria"]["enabled"] is False
    assert engines["eleven-music"]["enabled"] is False
    assert engines["stability-audio"]["enabled"] is False
    assert GLOBAL_EXTERNAL_TESTING_BUDGET_USD == 10.00


def test_admin_dual_ai_endpoints_reject_unauthenticated():
    client = TestClient(app)
    for path in (
        "/api/v1/admin/music-engines",
        "/api/v1/admin/ai/providers",
        "/api/v1/studio/music-engines/available",
        "/api/v1/studio/assistants/available",
    ):
        resp = client.get(path)
        assert resp.status_code in (401, 403), f"{path} returned {resp.status_code}"


def test_default_studio_policy_exposes_only_ai_musickh_and_blocks_disabled_external():
    from app.db.session import SessionLocal
    from app.services.music_engine_router import EngineRoutingError, select_music_engine

    with SessionLocal() as db:
        # Auto selection resolves to AI MusicKH (ace-step-local)
        res = select_music_engine(db, requested_slug=None, instrumental=False, language="km")
        assert res.engine.slug == "ace-step-local"
        assert res.engine.name == "AI MusicKH"

        # Manually requesting a disabled/unconfigured external engine must be rejected server-side with 403
        with pytest.raises(EngineRoutingError) as exc_info:
            select_music_engine(db, requested_slug="google-lyria", instrumental=False, language="km")
        assert exc_info.value.status_code == 403

        with pytest.raises(EngineRoutingError) as exc_info2:
            select_music_engine(db, requested_slug="eleven-music", instrumental=False, language="km")
        assert exc_info2.value.status_code == 403

        with pytest.raises(EngineRoutingError) as exc_info3:
            select_music_engine(db, requested_slug="stability-audio", instrumental=False, language="km")
        assert exc_info3.value.status_code == 403
