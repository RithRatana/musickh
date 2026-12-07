"""Security tests for Owner (SUPER_ADMIN) vs Regular ADMIN RBAC boundaries and dynamic permissions."""

from __future__ import annotations

import os
import sys
import uuid
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../apps/api")))

from app.core.admin_rbac import has_admin_permission, resolve_effective_admin_permissions  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.security import create_access_token, generate_csrf_token, hash_password, hash_token  # noqa: E402
from app.db.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.all_models import SessionRecord, SystemSetting, User  # noqa: E402


def _build_client_and_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSession = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    Base.metadata.create_all(bind=engine)

    def _override_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_db
    return TestClient(app), TestingSession


def _create_admin_session(db, email: str, rbac_role: str):
    settings = get_settings()
    user = User(
        id=uuid.uuid4(),
        email=email,
        password_hash=hash_password("StrongTestPass#2026"),
        role="admin",
        is_active=True,
        is_verified=True,
        approval_status="APPROVED",
    )
    db.add(user)
    db.flush()
    db.add(SystemSetting(key=f"rbac_assign:{user.id}", value_json={"role_slug": rbac_role}))
    raw_token = create_access_token(
        str(user.id),
        "admin",
        settings.SECRET_KEY,
        expires_minutes=60,
        extra={"scope": "admin"},
    )
    sess = SessionRecord(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=datetime.now(timezone.utc) + timedelta(hours=8),
    )
    db.add(sess)
    db.commit()
    csrf = generate_csrf_token(str(sess.id), settings.CSRF_SECRET_KEY)
    return user, raw_token, csrf


def test_regular_admin_blocked_from_all_owner_endpoints():
    client, SessionLocal = _build_client_and_db()
    try:
        with SessionLocal() as db:
            _, admin_tok, _ = _create_admin_session(db, "support@rithratana.com", "admin")

        client.cookies.set("kh_admin_session", admin_tok)

        owner_get_endpoints = [
            "/api/v1/admin/roles",
            "/api/v1/admin/workers",
            "/api/v1/admin/security-center",
            "/api/v1/admin/backups",
            "/api/v1/admin/feature-flags",
            "/api/v1/admin/settings",
            "/api/v1/admin/storage",
            "/api/v1/admin/audit-logs",
            "/api/v1/admin/admin-accounts/overview",
            "/api/v1/admin/extended/system-resources",
            "/api/v1/admin/extended/integrations-vault",
        ]
        for path in owner_get_endpoints:
            res = client.get(path)
            assert res.status_code == 403, f"Expected 403 for regular ADMIN on {path}, got {res.status_code}"

        # Regular ADMIN can still access /admin/auth/me and receives scoped permissions (not wildcard)
        me = client.get("/api/v1/admin/auth/me")
        assert me.status_code == 200
        body = me.json()
        assert body["rbac_role"] == "admin"
        assert "*" not in body["permissions"]
        assert "dashboard" in body["permissions"]
    finally:
        app.dependency_overrides.clear()


def test_super_admin_role_crud_and_dynamic_permissions():
    client, SessionLocal = _build_client_and_db()
    try:
        with SessionLocal() as db:
            _, super_tok, super_csrf = _create_admin_session(db, "dev@rithratana.com", "super_admin")

        client.cookies.set("kh_admin_session", super_tok)
        headers = {"X-CSRF-Token": super_csrf}

        # /admin/auth/me returns wildcard permissions for SUPER_ADMIN
        me = client.get("/api/v1/admin/auth/me")
        assert me.status_code == 200
        assert me.json()["permissions"] == {"*": ["*"]}

        # Create custom role with custom feature
        create = client.post(
            "/api/v1/admin/roles",
            json={
                "slug": "music_ops_lead",
                "name": "Music Ops Lead",
                "description": "Manages AI music jobs and voice licensing",
                "permissions": {"dashboard": ["view"], "jobs": ["view", "edit"], "voice_licensing": ["view", "create"]},
            },
            headers=headers,
        )
        assert create.status_code == 201

        # Verify role appears in GET /admin/roles
        listed = client.get("/api/v1/admin/roles")
        assert listed.status_code == 200
        slugs = [r["slug"] for r in listed.json()["roles"]]
        assert "music_ops_lead" in slugs

        # Verify dynamic DB permission resolution picks up the custom role
        with SessionLocal() as db:
            custom_user, _, _ = _create_admin_session(db, "ops@rithratana.com", "music_ops_lead")
            perms = resolve_effective_admin_permissions(db, custom_user, "development")
            assert has_admin_permission(perms, "voice_licensing", "create") is True
            assert has_admin_permission(perms, "finance", "delete") is False

        # Cannot delete or overwrite built-in super_admin
        assert client.delete("/api/v1/admin/roles/super_admin", headers=headers).status_code == 403

        # Can delete custom role cleanly
        deleted = client.delete("/api/v1/admin/roles/music_ops_lead", headers=headers)
        assert deleted.status_code == 200
    finally:
        app.dependency_overrides.clear()
