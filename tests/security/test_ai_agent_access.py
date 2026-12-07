"""Security tests for external AI Assistant Admin API access keys."""

from fastapi.testclient import TestClient

from app.main import app
from app.services.ai_agent_access import (
    AGENT_KEY_PREFIX,
    is_agent_request_allowed,
    is_sensitive_setting_key,
)


def test_read_scope_allows_only_safe_methods():
    assert is_agent_request_allowed("GET", "/api/v1/admin/overview", "read")[0] is True
    assert is_agent_request_allowed("POST", "/api/v1/admin/tools/voice-conversion", "read")[0] is False
    assert is_agent_request_allowed("DELETE", "/api/v1/admin/music-engines/x", "read")[0] is False


def test_write_scope_allows_mutations_on_normal_admin_endpoints():
    assert is_agent_request_allowed("PUT", "/api/v1/admin/tools/voice-conversion", "write")[0] is True
    assert is_agent_request_allowed("PATCH", "/api/v1/admin/music-engines/abc", "write")[0] is True


def test_sensitive_surfaces_always_blocked_even_for_write():
    blocked = [
        ("GET", "/api/v1/admin/ai-agent-access"),
        ("POST", "/api/v1/admin/ai-agent-access/keys"),
        ("PUT", "/api/v1/admin/ai-agent-access/settings"),
        ("POST", "/api/v1/admin/auth/login"),
        ("POST", "/api/v1/admin/account/change-password"),
        ("POST", "/api/v1/admin/account/tokens"),
        ("GET", "/api/v1/admin/admin-accounts"),
        ("PUT", "/api/v1/admin/roles/assign/123"),
        ("POST", "/api/v1/admin/backups/metadata-snapshot"),
        ("POST", "/api/v1/admin/security-center/sessions/1/revoke"),
        ("POST", "/api/v1/admin/music-engines/abc/credentials"),
        ("POST", "/api/v1/admin/ai/providers/abc/credentials"),
        ("PUT", "/api/v1/admin/settings/admin_ai_agent_access"),
        ("PUT", "/api/v1/admin/settings/admin_pat:xyz"),
    ]
    for method, path in blocked:
        assert is_agent_request_allowed(method, path, "write")[0] is False, f"{method} {path} must be blocked"


def test_non_admin_paths_and_bad_scope_rejected():
    assert is_agent_request_allowed("GET", "/api/v1/library/songs", "write")[0] is False
    assert is_agent_request_allowed("GET", "/api/v1/admin/overview", "superuser")[0] is False


def test_sensitive_setting_keys_hidden():
    assert is_sensitive_setting_key("admin_ai_agent_access") is True
    assert is_sensitive_setting_key("admin_pat:1234") is True
    assert is_sensitive_setting_key("maintenance_mode") is False


def test_agent_access_endpoints_require_auth_and_bogus_agent_key_rejected():
    client = TestClient(app)
    assert client.get("/api/v1/admin/ai-agent-access").status_code in (401, 403)
    # Agent keys are never accepted on non-admin endpoints
    r = client.get("/api/v1/users/profile", headers={"Authorization": f"Bearer {AGENT_KEY_PREFIX}bogus"})
    assert r.status_code in (401, 403)
