from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from fastapi.routing import APIRoute

import app.api.v1.deps as admin_deps
import app.api.v1.admin_console_extended as admin_console
from app.core.admin_rbac import DEFAULT_ROLE_PERMISSIONS


def test_credit_adjustment_route_requires_users_edit_and_csrf():
    route = next(
        route
        for route in admin_console.user_mgmt_router.routes
        if isinstance(route, APIRoute)
        and route.path.endswith("/users/{user_id}/credits")
        and "POST" in route.methods
    )

    dependencies = route.dependant.dependencies
    assert any(dep.call is admin_console.require_customer_credit_edit for dep in dependencies)
    assert any(dep.call is admin_deps.verify_csrf for dep in dependencies)


def test_finance_admin_cannot_adjust_customer_credits(monkeypatch):
    monkeypatch.setattr(admin_deps, "get_settings", lambda: SimpleNamespace(APP_ENV="test"))
    monkeypatch.setattr(
        admin_deps,
        "resolve_effective_admin_permissions",
        lambda _db, _admin, _app_env: DEFAULT_ROLE_PERMISSIONS["finance_admin"],
    )
    admin = SimpleNamespace(role="admin")

    with pytest.raises(HTTPException) as error:
        admin_console.require_customer_credit_edit(admin=admin, db=object())

    assert error.value.status_code == 403


def test_admin_with_user_edit_permission_can_adjust_customer_credits(monkeypatch):
    monkeypatch.setattr(admin_deps, "get_settings", lambda: SimpleNamespace(APP_ENV="test"))
    monkeypatch.setattr(
        admin_deps,
        "resolve_effective_admin_permissions",
        lambda _db, _admin, _app_env: DEFAULT_ROLE_PERMISSIONS["admin"],
    )
    admin = SimpleNamespace(role="admin")

    assert admin_console.require_customer_credit_edit(admin=admin, db=object()) is admin
