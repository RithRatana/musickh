"""Tests for the 118-page Admin Console APIs and strict Admin vs. User separation."""

from __future__ import annotations

import inspect
from fastapi.testclient import TestClient

from app.api.v1 import admin_console_extended
from app.main import app


def test_admin_console_extended_routes_registered():
    paths = {route.path for route in app.routes}
    expected = {
        # Admin Account Management (strictly role == "admin")
        "/api/v1/admin/admin-accounts/overview",
        "/api/v1/admin/admin-accounts",
        "/api/v1/admin/admin-accounts/{target_id}/status",
        "/api/v1/admin/admin-accounts/invitations",
        "/api/v1/admin/admin-accounts/invitations/{inv_id}",
        "/api/v1/admin/admin-accounts/sessions",
        "/api/v1/admin/admin-accounts/login-history",
        # User Management (strictly role == "user")
        "/api/v1/admin/user-management/overview",
        "/api/v1/admin/user-management/users",
        "/api/v1/admin/user-management/users/{user_id}",
        "/api/v1/admin/user-management/users/{user_id}/status",
        "/api/v1/admin/user-management/users/{user_id}/registration",
        "/api/v1/admin/user-management/users/{user_id}/verify",
        "/api/v1/admin/user-management/users/{user_id}/credits",
        "/api/v1/admin/user-management/credits",
        "/api/v1/admin/user-management/songs",
        "/api/v1/admin/user-management/sessions",
        "/api/v1/admin/user-management/activity",
        "/api/v1/admin/user-management/reports",
        "/api/v1/admin/user-management/reports/{report_id}",
        "/api/v1/admin/user-management/restrictions",
        # Extended Platform Telemetry & Collections
        "/api/v1/admin/extended/database-health",
        "/api/v1/admin/extended/system-resources",
        "/api/v1/admin/extended/ai-usage",
        "/api/v1/admin/extended/collections/{namespace}",
        "/api/v1/admin/extended/ai-registry-extras",
    }
    missing = expected - paths
    assert not missing, f"Missing Admin Console extended routes: {missing}"


def test_admin_console_extended_rejects_unauthenticated():
    client = TestClient(app)
    get_paths = (
        "/api/v1/admin/admin-accounts/overview",
        "/api/v1/admin/admin-accounts",
        "/api/v1/admin/admin-accounts/invitations",
        "/api/v1/admin/admin-accounts/sessions",
        "/api/v1/admin/admin-accounts/login-history",
        "/api/v1/admin/user-management/overview",
        "/api/v1/admin/user-management/users",
        "/api/v1/admin/user-management/users/00000000-0000-0000-0000-000000000000",
        "/api/v1/admin/user-management/credits",
        "/api/v1/admin/user-management/songs",
        "/api/v1/admin/user-management/sessions",
        "/api/v1/admin/user-management/activity",
        "/api/v1/admin/user-management/reports",
        "/api/v1/admin/user-management/restrictions",
        "/api/v1/admin/extended/database-health",
        "/api/v1/admin/extended/system-resources",
        "/api/v1/admin/extended/ai-usage",
        "/api/v1/admin/extended/collections/promotions",
        "/api/v1/admin/extended/ai-registry-extras",
    )
    for path in get_paths:
        resp = client.get(path)
        assert resp.status_code in (401, 403), f"GET {path} returned {resp.status_code}"

    post_paths = (
        "/api/v1/admin/admin-accounts/invitations",
        "/api/v1/admin/user-management/users",
        "/api/v1/admin/user-management/restrictions",
        "/api/v1/admin/extended/collections/promotions",
    )
    for path in post_paths:
        resp = client.post(path, json={})
        assert resp.status_code in (401, 403), f"POST {path} returned {resp.status_code}"

    patch_paths = (
        "/api/v1/admin/user-management/users/00000000-0000-0000-0000-000000000000/registration",
    )
    patch_paths = patch_paths + (
        "/api/v1/admin/user-management/reports/00000000-0000-0000-0000-000000000000",
    )
    for path in patch_paths:
        payload = {"status": "resolved"} if "/reports/" in path else {"status": "approved"}
        resp = client.patch(path, json=payload)
        assert resp.status_code in (401, 403), f"PATCH {path} returned {resp.status_code}"


def test_strict_role_separation_in_handlers():
    """Verify handler implementations enforce role='admin' vs role='user' isolation."""
    list_admins_src = inspect.getsource(admin_console_extended.list_admin_accounts)
    assert 'User.role == "admin"' in list_admins_src

    list_users_src = inspect.getsource(admin_console_extended.list_customer_users)
    assert 'User.role == "user"' in list_users_src
    assert '"total_pages"' in list_users_src

    detail_src = inspect.getsource(admin_console_extended.get_customer_user_detail)
    assert 'User.role == "user"' in detail_src

    create_user_src = inspect.getsource(admin_console_extended.create_customer_user)
    assert 'role="user"' in create_user_src
    assert 'role="admin"' not in create_user_src

    registration_src = inspect.getsource(admin_console_extended.decide_customer_registration)
    assert 'User.role == "user"' in registration_src
    assert 'approval_status = "APPROVED"' in registration_src
    assert 'approval_status = "REJECTED"' in registration_src

    activity_src = inspect.getsource(admin_console_extended.list_customer_activity)
    assert 'User.role == "user"' in activity_src

    reports_src = inspect.getsource(admin_console_extended.list_customer_reports)
    assert 'User.role == "user"' in reports_src
