"""Integration tests for Customer Registration Approval/Rejection & RBAC Workflow."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.deps import require_approved_user
from app.core.config import get_settings
from app.core.security import create_access_token, generate_csrf_token, hash_password, hash_token
from app.db.session import Base, get_db
from app.main import app
from app.models.all_models import AuditLog, SessionRecord, User, UserProfile


def _setup_client():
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


def _seed_admin_session(db, email="admin-reviewer@musickh.com"):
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
    db.add(UserProfile(user_id=admin.id, display_name="Reviewer Admin", preferred_language="km", preferred_theme="dark"))
    settings = get_settings()
    raw_token = create_access_token(
        str(admin.id),
        role="admin",
        secret_key=settings.SECRET_KEY,
        extra={"scope": "admin"},
    )
    sess_id = uuid.uuid4()
    csrf = generate_csrf_token(str(sess_id), settings.CSRF_SECRET_KEY)
    db.add(
        SessionRecord(
            id=sess_id,
            user_id=admin.id,
            token_hash=hash_token(raw_token),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=4),
        )
    )
    db.commit()
    return admin, raw_token, csrf


def test_customer_registration_approval_and_duplicate_decision_protection():
    client, SessionLocal = _setup_client()
    try:
        # 1. Customer registers -> receives PENDING_APPROVAL and role="user"
        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": "pending-customer@musickh.com",
                "password": "CustomerPass!2026",
                "display_name": "Pending Customer",
                "preferred_language": "km",
            },
        )
        assert reg_res.status_code == 201, reg_res.text
        reg_data = reg_res.json()
        assert reg_data["user"]["role"] == "user"
        assert reg_data["user"]["approval_status"] == "PENDING_APPROVAL"
        assert reg_data.get("access_token") is None
        assert not reg_res.cookies.get("kh_session")
        customer_id = reg_data["user"]["id"]

        # 2. Pending customer cannot access protected AI endpoints without an approved session
        job_res = client.post(
            "/api/v1/jobs/music",
            json={"prompt": "Khmer classical", "title": "Test", "style": "classical", "duration_seconds": 30},
        )
        assert job_res.status_code in (401, 403)

        # 3. Customer cannot approve themselves (401/403)
        self_approve = client.post(
            f"/api/v1/admin/user-management/users/{customer_id}/approve",
        )
        assert self_approve.status_code in (401, 403)

        # 4. Seed Admin + existing active customer (regression check)
        with SessionLocal() as db:
            admin, admin_token, admin_csrf = _seed_admin_session(db)
            admin_id = admin.id
            existing_active = User(
                id=uuid.uuid4(),
                email="existing-active@musickh.com",
                password_hash=hash_password("ActivePass!2026"),
                role="user",
                is_active=True,
                is_verified=True,
                approval_status="APPROVED",
            )
            db.add(existing_active)
            db.commit()
            existing_active_id = existing_active.id

        admin_client = TestClient(app)
        admin_client.cookies.set("kh_admin_session", admin_token)
        admin_client.cookies.set("kh_csrf", admin_csrf)
        admin_headers = {"X-CSRF-Token": admin_csrf}

        # 5. Admin views pending approvals & user detail (no password_hash exposed)
        pending_list = admin_client.get(
            "/api/v1/admin/user-management/users?approval_status=PENDING_APPROVAL",
        )
        assert pending_list.status_code == 200
        assert any(u["id"] == customer_id for u in pending_list.json()["items"])

        detail_res = admin_client.get(
            f"/api/v1/admin/user-management/users/{customer_id}",
        )
        assert detail_res.status_code == 200
        assert "password_hash" not in detail_res.json()

        # 6. Admin approves pending customer
        approve_res = admin_client.post(
            f"/api/v1/admin/user-management/users/{customer_id}/approve",
            headers=admin_headers,
        )
        assert approve_res.status_code == 200, approve_res.text
        assert approve_res.json()["approval_status"] == "APPROVED"

        # 7. Duplicate / concurrent decision is blocked with 409 Conflict
        dup_approve = admin_client.post(
            f"/api/v1/admin/user-management/users/{customer_id}/approve",
            headers=admin_headers,
        )
        assert dup_approve.status_code == 409

        dup_reject = admin_client.post(
            f"/api/v1/admin/user-management/users/{customer_id}/reject",
            json={"reason": "Late duplicate rejection"},
            headers=admin_headers,
        )
        assert dup_reject.status_code == 409

        # 8. Verify approved customer passes require_approved_user & existing ACTIVE customer untouched
        with SessionLocal() as db:
            approved_user = db.scalar(select(User).where(User.id == uuid.UUID(customer_id)))
            assert approved_user.approval_status == "APPROVED"
            assert approved_user.approval_reviewed_by == admin_id
            assert require_approved_user(approved_user).id == approved_user.id

            untouched = db.scalar(select(User).where(User.id == existing_active_id))
            assert untouched.approval_status == "APPROVED"
            assert untouched.is_active is True

            audit = db.scalar(
                select(AuditLog).where(
                    AuditLog.target_id == customer_id,
                    AuditLog.action == "user_mgmt.registration_approved",
                )
            )
            assert audit is not None
    finally:
        app.dependency_overrides.clear()


def test_admin_rejection_workflow_revokes_sessions_and_records_reason():
    client, SessionLocal = _setup_client()
    try:
        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": "reject-me@musickh.com",
                "password": "CustomerPass!2026",
                "display_name": "Reject Candidate",
                "preferred_language": "en",
            },
        )
        assert reg_res.status_code == 201
        customer_id = reg_res.json()["user"]["id"]

        with SessionLocal() as db:
            _, admin_token, admin_csrf = _seed_admin_session(db, email="admin-rejector@musickh.com")

        admin_client = TestClient(app)
        admin_client.cookies.set("kh_admin_session", admin_token)
        admin_client.cookies.set("kh_csrf", admin_csrf)
        admin_headers = {"X-CSRF-Token": admin_csrf}

        reject_res = admin_client.post(
            f"/api/v1/admin/user-management/users/{customer_id}/reject",
            json={"reason": "Incomplete verification details"},
            headers=admin_headers,
        )
        assert reject_res.status_code == 200, reject_res.text
        assert reject_res.json()["approval_status"] == "REJECTED"
        assert reject_res.json()["rejection_reason"] == "Incomplete verification details"

        with SessionLocal() as db:
            rejected_user = db.scalar(select(User).where(User.id == uuid.UUID(customer_id)))
            assert rejected_user.approval_status == "REJECTED"
            assert rejected_user.approval_rejection_reason == "Incomplete verification details"
            active_sessions = db.scalars(
                select(SessionRecord).where(
                    SessionRecord.user_id == rejected_user.id,
                    SessionRecord.revoked_at.is_(None),
                )
            ).all()
            assert len(active_sessions) == 0
    finally:
        app.dependency_overrides.clear()
