"""Stage B tests for AI Agent Registry, Provider Registry, and Model Registry."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app
from app.services.ai_agent_seed import INITIAL_AGENTS, INITIAL_MODELS, INITIAL_PROVIDERS


def test_stage_b_ai_registry_routes_registered():
    paths = {route.path for route in app.routes}
    expected = {
        "/api/v1/admin/ai/providers",
        "/api/v1/admin/ai/providers/{provider_id}",
        "/api/v1/admin/ai/models",
        "/api/v1/admin/ai/models/{model_uuid}",
        "/api/v1/admin/ai/agents",
        "/api/v1/admin/ai/agents/{agent_id}",
    }
    missing = expected - paths
    assert not missing, f"Missing Stage B routes: {missing}"


def test_stage_b_seed_catalog_has_all_29_agents_and_4_categories():
    assert len(INITIAL_AGENTS) == 29
    counts: dict[str, int] = {}
    slugs = set()
    for slug, _name, category, _desc, _caps in INITIAL_AGENTS:
        assert slug not in slugs, f"Duplicate agent slug: {slug}"
        slugs.add(slug)
        counts[category] = counts.get(category, 0) + 1

    assert counts == {
        "music_creative": 10,
        "audio_voice": 6,
        "language_intelligence": 5,
        "platform_operations": 8,
    }
    assert len(INITIAL_PROVIDERS) >= 8
    assert len(INITIAL_MODELS) >= 7


def test_stage_b_endpoints_reject_unauthenticated_access():
    client = TestClient(app)
    for path in (
        "/api/v1/admin/ai/agents",
        "/api/v1/admin/ai/providers",
        "/api/v1/admin/ai/models",
    ):
        resp = client.get(path)
        assert resp.status_code in (401, 403), f"{path} should reject unauthenticated access, got {resp.status_code}"
