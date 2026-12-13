"""Tests for the 15-section Admin Account Center APIs and security controls."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app


def test_admin_account_center_routes_registered():
    paths = {route.path for route in app.routes}
    expected = {
        "/api/v1/admin/account/overview",
        "/api/v1/admin/account/profile",
        "/api/v1/admin/account/change-password",
        "/api/v1/admin/account/sessions",
        "/api/v1/admin/account/sessions/{session_id}/revoke",
        "/api/v1/admin/account/sessions/revoke-others",
        "/api/v1/admin/account/login-history",
        "/api/v1/admin/account/activity-logs",
        "/api/v1/admin/account/tokens",
        "/api/v1/admin/account/tokens/{token_id}",
        "/api/v1/admin/account/mfa/regenerate-recovery-codes",
        "/api/v1/admin/account/preferences",
        "/api/v1/admin/account/notifications",
    }
    missing = expected - paths
    assert not missing, f"Missing Admin Account Center routes: {missing}"


def test_admin_account_center_rejects_unauthenticated():
    client = TestClient(app)
    for path in (
        "/api/v1/admin/account/overview",
        "/api/v1/admin/account/sessions",
        "/api/v1/admin/account/login-history",
        "/api/v1/admin/account/activity-logs",
        "/api/v1/admin/account/tokens",
    ):
        resp = client.get(path)
        assert resp.status_code in (401, 403), f"{path} returned {resp.status_code}"
