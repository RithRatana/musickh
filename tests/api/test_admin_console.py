"""Tests for the 12-Module Admin Console RBAC, routes, schemas, and security."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.api.v1.admin import (
    OFFICIAL_10_TOOLS,
    AdminAbuseStatusRequest,
    AdminCreatePlanRequest,
    AdminToolConfigRequest,
)
from app.main import app


from app.api.v1.admin_enterprise import DEFAULT_ROLES, PERMISSION_ACTIONS, PERMISSION_CATEGORIES


def test_all_16_admin_modules_and_command_center_routes_registered():
    paths = {route.path for route in app.routes}
    expected = {
        "/api/v1/admin/overview",
        "/api/v1/admin/users",
        "/api/v1/admin/users/{user_id}",
        "/api/v1/admin/users/{user_id}/revoke-sessions",
        "/api/v1/admin/roles",
        "/api/v1/admin/roles/assign/{user_id}",
        "/api/v1/admin/plans",
        "/api/v1/admin/plans/{plan_id}/toggle",
        "/api/v1/admin/payments",
        "/api/v1/admin/voice-models",
        "/api/v1/admin/voice-models/{model_id}/toggle",
        "/api/v1/admin/workers",
        "/api/v1/admin/workers/heartbeat",
        "/api/v1/admin/jobs",
        "/api/v1/admin/jobs/{job_type}/{job_id}/cancel",
        "/api/v1/admin/tools",
        "/api/v1/admin/tools/{tool_slug}",
        "/api/v1/admin/storage",
        "/api/v1/admin/storage/{asset_type}/{asset_id}",
        "/api/v1/admin/analytics",
        "/api/v1/admin/security-center",
        "/api/v1/admin/security-center/sessions/{session_id}/revoke",
        "/api/v1/admin/audit-logs",
        "/api/v1/admin/audit-logs/export",
        "/api/v1/admin/settings",
        "/api/v1/admin/settings/{key}",
        "/api/v1/admin/support-reports",
        "/api/v1/admin/abuse-reports/{report_id}",
        "/api/v1/admin/backups",
        "/api/v1/admin/backups/metadata-snapshot",
        "/api/v1/admin/search",
        "/api/v1/admin/notifications",
        "/api/v1/admin/feature-flags",
        "/api/v1/admin/feature-flags/{flag_key}",
        "/api/v1/admin/maintenance-mode",
        "/api/v1/admin/approvals",
        "/api/v1/admin/approvals/{approval_id}",
        "/api/v1/admin/me/profile",
        "/api/v1/admin/me/preferences",
    }
    missing = expected - paths
    assert not missing, f"Missing Enterprise Admin API routes: {missing}"


def test_default_7_enterprise_rbac_roles_and_matrix():
    assert len(DEFAULT_ROLES) == 7
    assert len(PERMISSION_CATEGORIES) == 16
    assert len(PERMISSION_ACTIONS) == 8
    slugs = {r["slug"] for r in DEFAULT_ROLES}
    assert slugs == {
        "super_admin",
        "administrator",
        "finance_admin",
        "ai_ops_admin",
        "support_admin",
        "security_admin",
        "readonly_analyst",
    }


def test_enterprise_admin_endpoints_reject_unauthenticated():
    client = TestClient(app)
    for path in (
        "/api/v1/admin/roles",
        "/api/v1/admin/workers",
        "/api/v1/admin/security-center",
        "/api/v1/admin/backups",
        "/api/v1/admin/search?q=admin",
        "/api/v1/admin/notifications",
        "/api/v1/admin/feature-flags",
        "/api/v1/admin/approvals",
        "/api/v1/admin/audit-logs/export",
        "/api/v1/admin/me/profile",
    ):
        resp = client.get(path)
        assert resp.status_code == 401, f"{path} returned {resp.status_code}"


def test_official_10_tools_registry_complete():
    assert len(OFFICIAL_10_TOOLS) == 10
    routes = {t[2] for t in OFFICIAL_10_TOOLS}
    assert routes == {
        "/create",
        "/dashboard/song-conversion",
        "/dashboard/voice-studio",
        "/separation",
        "/dashboard/audio-enhancement",
        "/dashboard/music-editor",
        "/dashboard/lyrics-studio",
        "/dashboard/cover-art-studio",
        "/batch",
        "/library",
    }


def test_admin_endpoints_reject_unauthenticated_requests():
    client = TestClient(app)
    protected_gets = [
        "/api/v1/admin/overview",
        "/api/v1/admin/users",
        "/api/v1/admin/plans",
        "/api/v1/admin/payments",
        "/api/v1/admin/voice-models",
        "/api/v1/admin/jobs",
        "/api/v1/admin/tools",
        "/api/v1/admin/storage",
        "/api/v1/admin/analytics",
        "/api/v1/admin/audit-logs",
        "/api/v1/admin/settings",
        "/api/v1/admin/support-reports",
    ]
    for path in protected_gets:
        resp = client.get(path)
        assert resp.status_code == 401, f"{path} should reject unauthenticated access (got {resp.status_code})"


def test_admin_request_schema_validations():
    plan = AdminCreatePlanRequest(name="Creator Pro", slug="creator-pro", monthly_credits=1000, price_usd=19.99)
    assert plan.slug == "creator-pro"

    tool_cfg = AdminToolConfigRequest(enabled=False, maintenance_message="GPU upgrade")
    assert tool_cfg.enabled is False

    abuse = AdminAbuseStatusRequest(status="resolved")
    assert abuse.status == "resolved"
