"""End-to-end isolated tests for Customer Signup -> Admin Approval -> Login workflow."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1 import deps as deps_mod
from app.core.config import get_settings
from app.core.security import create_access_token, generate_csrf_token, hash_password, hash_token
from app.db.session import Base, get_db
from app.main import app
from app.models.all_models import AuditLog, SessionRecord, User, UserProfile


def _make_isolated_app():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app), TestingSessionLocal


def _seed_admin(db, email="admin-test@musickh.com"):
    admin = User(
        id=uuid.uuid4(),
        email=email,
        password_hash=hash_password("AdminPass!2026"),
        role="admin",
        is_active=True,
        is_verified=True,
        approval_status="APPROVED",
    )
    db.add(admin)
    db.flush()
    db.add(UserProfile(user_id=admin.id, display_name="Test Admin"))
    settings = get_settings()
    token = create_access_token(
        str(admin.id),
        role="admin",
        secret_key=settings.SECRET_KEY,
        extra={"scope": "admin"},
    )
    sid = uuid.uuid4()
    csrf = generate_csrf_token(str(sid), settings.CSRF_SECRET_KEY)
    db.add(
        SessionRecord(
            id=sid,
            user_id=admin.id,
            token_hash=hash_token(token),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=4),
        )
    )
    db.commit()
    return admin, token, csrf


def test_full_ten_case_customer_signup_approval_login_matrix():
    client, SessionLocal = _make_isolated_app()
    try:
        # Case 1: Validation + New customer signup (PENDING_APPROVAL, role="user", hashed password, no session)
        blank_name = client.post(
            "/api/v1/auth/register",
            json={"email": "blank@musickh.com", "password": "CustomerPass!2026", "display_name": "   "},
        )
        assert blank_name.status_code == 422

        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": "new-customer@musickh.com",
                "password": "CustomerPass!2026",
                "display_name": "New Customer",
                "preferred_language": "km",
                "role": "admin",
                "approval_status": "APPROVED",
            },
        )
        assert reg_res.status_code == 201, reg_res.text
        reg_body = reg_res.json()
        assert reg_body["user"]["role"] == "user"
        assert reg_body["user"]["approval_status"] == "PENDING_APPROVAL"
        assert reg_body["pending_approval"] is True
        assert reg_body.get("access_token") is None
        assert not reg_res.cookies.get("kh_session")
        assert "password_hash" not in reg_body["user"]
        customer_id = reg_body["user"]["id"]

        with SessionLocal() as db:
            db_user = db.scalar(select(User).where(User.id == uuid.UUID(customer_id)))
            assert db_user is not None
            assert db_user.password_hash != "CustomerPass!2026"
            assert db_user.password_hash.startswith("$argon2id$") or db_user.password_hash.startswith("pbkdf2_sha256$")
            assert db_user.role == "user"
            assert db_user.approval_status == "PENDING_APPROVAL"
            assert len(db.scalars(select(SessionRecord).where(SessionRecord.user_id == db_user.id)).all()) == 0

        # Case 2: Duplicate email signup denied (case-insensitive)
        dup_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": "NEW-CUSTOMER@musickh.com",
                "password": "OtherPassword!2026",
                "display_name": "Duplicate Customer",
            },
        )
        assert dup_res.status_code == 409

        # Invalid credentials returns generic 401 without leaking approval status
        bad_pw = client.post(
            "/api/v1/auth/login",
            json={"email": "new-customer@musickh.com", "password": "WrongPassword!999"},
        )
        assert bad_pw.status_code == 401
        assert "pending" not in bad_pw.json()["detail"].lower()

        # Case 3: Pending customer login denied server-side with approval-pending message
        pending_login = client.post(
            "/api/v1/auth/login",
            json={"email": "new-customer@musickh.com", "password": "CustomerPass!2026"},
        )
        assert pending_login.status_code == 403
        assert "pending" in pending_login.json()["detail"].lower()
        assert not pending_login.cookies.get("kh_session")

        # Case 9 (while pending): Customer cannot approve their own account
        self_approve_pending = client.post(f"/api/v1/admin/user-management/users/{customer_id}/approve")
        assert self_approve_pending.status_code in (401, 403)

        # Seed Admin + existing approved account (Case 10)
        with SessionLocal() as db:
            _, admin_token, admin_csrf = _seed_admin(db)
            existing = User(
                id=uuid.uuid4(),
                email="existing-approved@musickh.com",
                password_hash=hash_password("ExistingPass!2026"),
                role="user",
                is_active=True,
                is_verified=True,
                approval_status="APPROVED",
            )
            db.add(existing)
            db.flush()
            db.add(UserProfile(user_id=existing.id, display_name="Existing Approved"))
            db.commit()

        admin_client = TestClient(app)
        admin_client.cookies.set("kh_admin_session", admin_token)
        admin_client.cookies.set("kh_csrf", admin_csrf)
        admin_headers = {"X-CSRF-Token": admin_csrf}

        # Case 4: Admin reviews pending queue (visible even with 0 sessions) and approves customer
        queue_res = admin_client.get("/api/v1/admin/user-management/users?approval_status=PENDING_APPROVAL")
        assert queue_res.status_code == 200
        assert any(u["id"] == customer_id for u in queue_res.json()["items"])

        approve_res = admin_client.post(
            f"/api/v1/admin/user-management/users/{customer_id}/approve",
            headers=admin_headers,
        )
        assert approve_res.status_code == 200, approve_res.text
        assert approve_res.json()["approval_status"] == "APPROVED"

        # Case 5: Approved customer login succeeds
        approved_client = TestClient(app)
        ok_login = approved_client.post(
            "/api/v1/auth/login",
            json={"email": "new-customer@musickh.com", "password": "CustomerPass!2026"},
        )
        assert ok_login.status_code == 200, ok_login.text
        assert ok_login.cookies.get("kh_session")
        assert approved_client.get("/api/v1/auth/me").status_code == 200
        approved_csrf = ok_login.json()["csrf_token"]
        approved_token = ok_login.json()["access_token"]

        # Case 8: Approved customer cannot access Admin endpoints (even if stuffing kh_admin_session)
        assert approved_client.get("/api/v1/admin/user-management/users").status_code in (401, 403)
        approved_client.cookies.set("kh_admin_session", approved_token)
        assert approved_client.get("/api/v1/admin/user-management/users").status_code in (401, 403)

        # Case 9 (while approved): Customer cannot approve any account
        assert (
            approved_client.post(
                f"/api/v1/admin/user-management/users/{customer_id}/approve",
                headers={"X-CSRF-Token": approved_csrf},
            ).status_code
            in (401, 403)
        )

        # Case 10: Existing approved accounts remain compatible
        existing_client = TestClient(app)
        existing_login = existing_client.post(
            "/api/v1/auth/login",
            json={"email": "existing-approved@musickh.com", "password": "ExistingPass!2026"},
        )
        assert existing_login.status_code == 200, existing_login.text
        assert existing_client.get("/api/v1/auth/me").status_code == 200

        # Case 6: Rejected customer login denied server-side
        rej_reg = client.post(
            "/api/v1/auth/register",
            json={
                "email": "rejected-customer@musickh.com",
                "password": "CustomerPass!2026",
                "display_name": "Rejected Customer",
            },
        )
        assert rej_reg.status_code == 201
        rej_id = rej_reg.json()["user"]["id"]

        rej_action = admin_client.post(
            f"/api/v1/admin/user-management/users/{rej_id}/reject",
            json={"reason": "Invalid account details"},
            headers=admin_headers,
        )
        assert rej_action.status_code == 200
        assert rej_action.json()["approval_status"] == "REJECTED"

        rej_login = client.post(
            "/api/v1/auth/login",
            json={"email": "rejected-customer@musickh.com", "password": "CustomerPass!2026"},
        )
        assert rej_login.status_code == 403
        assert "rejected" in rej_login.json()["detail"].lower()
        assert not rej_login.cookies.get("kh_session")

        # Case 7: Suspended customer login denied & active sessions revoked
        susp_action = admin_client.patch(
            f"/api/v1/admin/user-management/users/{customer_id}/status",
            json={"is_active": False},
            headers=admin_headers,
        )
        assert susp_action.status_code == 200
        assert approved_client.get("/api/v1/auth/me").status_code in (401, 403)

        susp_login = TestClient(app).post(
            "/api/v1/auth/login",
            json={"email": "new-customer@musickh.com", "password": "CustomerPass!2026"},
        )
        assert susp_login.status_code == 403
        assert "suspended" in susp_login.json()["detail"].lower() or "disabled" in susp_login.json()["detail"].lower()
        assert not susp_login.cookies.get("kh_session")
    finally:
        from app.main import rate_limiter

        for attr in ("_buckets", "_memory", "_store", "_hits"):
            store = getattr(rate_limiter, attr, None)
            if isinstance(store, dict):
                store.clear()
        app.dependency_overrides.clear()


def test_java_admin_session_bridge_keeps_databases_separate(monkeypatch):
    client, SessionLocal = _make_isolated_app()
    try:
        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": "java-bridge@musickh.com",
                "password": "CustomerPass!2026",
                "display_name": "Java Bridge User",
            },
        )
        assert reg_res.status_code == 201
        customer_id = reg_res.json()["user"]["id"]
        java_admin_id = str(uuid.uuid4())

        import json as _json

        class _FakeResp:
            status = 200

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def read(self):
                return _json.dumps(
                    {
                        "id": java_admin_id,
                        "email": "java-admin@musickh.com",
                        "role": "SUPER_ADMIN",
                        "permissions": ["USER_MANAGEMENT_WRITE"],
                    }
                ).encode("utf-8")

        monkeypatch.setattr(deps_mod, "urlopen", lambda *a, **kw: _FakeResp())
        patched = get_settings().model_copy(update={"ADMIN_JAVA_API_URL": "http://localhost:8083"})
        monkeypatch.setattr(deps_mod, "get_settings", lambda: patched)

        jclient = TestClient(app)
        jclient.cookies.set("kh_admin_session", "opaque-java-admin-session-token-xyz")
        jclient.cookies.set("kh_admin_csrf", "java-csrf-xyz")

        # Missing CSRF header rejected
        assert jclient.post(f"/api/v1/admin/user-management/users/{customer_id}/approve").status_code == 403

        # Valid double-submit CSRF approves customer
        res = jclient.post(
            f"/api/v1/admin/user-management/users/{customer_id}/approve",
            headers={"X-CSRF-Token": "java-csrf-xyz"},
        )
        assert res.status_code == 200, res.text
        assert res.json()["approval_status"] == "APPROVED"

        with SessionLocal() as db:
            # No admin row exists in Customer DB
            assert db.scalar(select(User).where(User.role == "admin")) is None
            u = db.scalar(select(User).where(User.id == uuid.UUID(customer_id)))
            assert u.approval_status == "APPROVED"
            assert str(u.approval_reviewed_by) == java_admin_id
            audit = db.scalar(
                select(AuditLog).where(
                    AuditLog.target_id == customer_id,
                    AuditLog.action == "user_mgmt.registration_approved",
                )
            )
            assert audit is not None
            assert audit.actor_user_id is None
            assert audit.details_json["actor_admin_id"] == java_admin_id
    finally:
        from app.main import rate_limiter

        for attr in ("_buckets", "_memory", "_store", "_hits"):
            store = getattr(rate_limiter, attr, None)
            if isinstance(store, dict):
                store.clear()
        app.dependency_overrides.clear()
