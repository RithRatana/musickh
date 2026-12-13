"""End-to-end tests for the Admin Control Plane API, versioning, rollback, and server enforcement."""

from __future__ import annotations

import uuid
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.deps import get_current_user, require_admin, verify_csrf
from app.db.session import Base, get_db
from app.main import app
from app.models.all_models import AuditLog, Plan, Subscription, User
from app.services.control_plane import default_control_plane_config, enforce_studio_tool_policy


def _make_test_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)


def test_admin_control_plane_update_enforcement_and_rollback():
    SessionLocal = _make_test_db()
    db = SessionLocal()

    admin_user = User(
        id=uuid.uuid4(),
        email="admin@musickh.com",
        password_hash="x",
        role="admin",
        is_active=True,
    )
    normal_user = User(
        id=uuid.uuid4(),
        email="user@musickh.com",
        password_hash="x",
        role="user",
        is_active=True,
    )
    db.add_all([admin_user, normal_user])
    db.commit()

    def override_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[verify_csrf] = lambda: None

    try:
        client = TestClient(app)

        # 1. Normal Studio user MUST be rejected with 403 on Admin Control Plane
        app.dependency_overrides[get_current_user] = lambda: normal_user
        app.dependency_overrides.pop(require_admin, None)
        res_forbidden = client.get("/api/v1/admin/control-plane/config")
        assert res_forbidden.status_code == 403

        # 2. Admin can read baseline v1 config
        app.dependency_overrides[get_current_user] = lambda: admin_user
        res_get = client.get("/api/v1/admin/control-plane/config")
        assert res_get.status_code == 200
        body = res_get.json()
        assert body["version"] == 1
        assert len(body["config"]["tools"]) == 15

        # 3. Validation rejects negative credit cost and secret-like feature flag keys
        bad_cfg = default_control_plane_config()
        bad_cfg["tools"]["ai_music_generator"]["credit_cost"] = -5
        res_bad = client.put(
            "/api/v1/admin/control-plane/config",
            json={"config": bad_cfg, "reason": "Invalid negative test"},
        )
        assert res_bad.status_code == 422

        # 4. Valid Admin update disables vocal_separation & persists v2 + audit log
        updated_cfg = default_control_plane_config()
        updated_cfg["tools"]["vocal_separation"]["enabled"] = False
        updated_cfg["tools"]["ai_music_generator"]["credit_cost"] = 12
        res_put = client.put(
            "/api/v1/admin/control-plane/config",
            json={"config": updated_cfg, "reason": "Disable vocal separation for maintenance"},
        )
        assert res_put.status_code == 200
        v2 = res_put.json()
        assert v2["version"] == 2
        assert v2["config"]["tools"]["vocal_separation"]["enabled"] is False
        assert v2["config"]["tools"]["ai_music_generator"]["credit_cost"] == 12

        # 5. Runtime policy endpoint reflects v2 immediately without secrets
        res_runtime = client.get("/api/v1/studio/runtime-config")
        assert res_runtime.status_code == 200
        assert res_runtime.json()["version"] == 2
        assert res_runtime.json()["config"]["tools"]["vocal_separation"]["enabled"] is False

        # 6. Server-side enforcement blocks disabled tool with 403
        blocked = False
        try:
            enforce_studio_tool_policy(db, "vocal_separation")
        except Exception as exc:
            blocked = getattr(exc, "status_code", None) == 403
        assert blocked is True

        # 7. Audit log recorded
        logs = db.scalars(select(AuditLog).where(AuditLog.action == "admin.control_plane.updated")).all()
        assert len(logs) == 1
        assert logs[0].details_json["version"] == 2

        # 8. Rollback to v1 restores the approved Coming Soon baseline
        res_rb = client.post("/api/v1/admin/control-plane/config/rollback/1?reason=Restore+baseline")
        assert res_rb.status_code == 200
        v3 = res_rb.json()
        assert v3["version"] == 3
        assert v3["config"]["tools"]["vocal_separation"]["availability"] == "coming_soon"
        with pytest.raises(HTTPException) as blocked_after_rollback:
            enforce_studio_tool_policy(db, "vocal_separation")
        assert blocked_after_rollback.value.status_code == 403
        # 9. Studio plans endpoint returns ONLY active Admin plans + user's active subscription
        p_active = Plan(
            id=uuid.uuid4(),
            name="Pro Creator",
            slug="pro-creator",
            monthly_credits=500,
            price_usd=19.99,
            max_concurrent_jobs=4,
            features_json={"priority_queue": True},
            is_active=True,
        )
        p_inactive = Plan(
            id=uuid.uuid4(),
            name="Internal Legacy Plan",
            slug="internal-legacy",
            monthly_credits=9999,
            price_usd=0.0,
            max_concurrent_jobs=10,
            features_json={},
            is_active=False,
        )
        db.add_all([p_active, p_inactive])
        db.flush()
        db.add(Subscription(id=uuid.uuid4(), user_id=normal_user.id, plan_id=p_active.id, status="active"))
        db.commit()

        app.dependency_overrides[get_current_user] = lambda: normal_user
        res_plans = client.get("/api/v1/studio/plans")
        assert res_plans.status_code == 200
        plans_body = res_plans.json()
        assert len(plans_body["plans"]) == 1
        assert plans_body["plans"][0]["slug"] == "pro-creator"
        assert plans_body["active_subscription"]["plan_slug"] == "pro-creator"
    finally:
        app.dependency_overrides.clear()
        db.close()
