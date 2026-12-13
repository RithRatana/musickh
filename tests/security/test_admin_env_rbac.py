"""Security tests for Environment-Based Admin Accounts & SUPER_ADMIN vs ADMIN boundaries."""

from __future__ import annotations

import uuid
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.admin_rbac import assert_can_assign_role, resolve_effective_admin_rbac_role
from app.db.session import Base
from app.models.all_models import SystemSetting, User
from database.seeds.provision_production_admins import (
    OFFICIAL_PRODUCTION_ADMINS,
    provision_production_admins,
)


def _make_in_memory_db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    return sessionmaker(bind=engine)()


def _seed_admin(db, email: str, assigned_rbac: str) -> User:
    u = User(
        id=uuid.uuid4(),
        email=email,
        password_hash="hashed-placeholder",
        role="admin",
        is_active=True,
        is_verified=True,
    )
    db.add(u)
    db.flush()
    db.add(SystemSetting(key=f"rbac_assign:{u.id}", value_json={"role_slug": assigned_rbac}))
    db.commit()
    return u


def test_local_dev_account_is_super_admin_only_in_local():
    db = _make_in_memory_db()
    dev = _seed_admin(db, "dev@rithratana.com", "super_admin")

    assert resolve_effective_admin_rbac_role(db, dev, "development") == "super_admin"
    assert resolve_effective_admin_rbac_role(db, dev, "local") == "super_admin"
    # NEVER SUPER_ADMIN in production even if DB row says super_admin
    assert resolve_effective_admin_rbac_role(db, dev, "production") == "admin"


def test_production_admin_account_is_super_admin_only_in_production():
    db = _make_in_memory_db()
    prod_admin = _seed_admin(db, "admin@rithratana.com", "super_admin")

    assert resolve_effective_admin_rbac_role(db, prod_admin, "production") == "super_admin"
    # NEVER SUPER_ADMIN in local development
    assert resolve_effective_admin_rbac_role(db, prod_admin, "development") == "admin"


def test_support_account_is_always_admin_never_super_admin():
    db = _make_in_memory_db()
    support = _seed_admin(db, "support@rithratana.com", "super_admin")

    assert resolve_effective_admin_rbac_role(db, support, "production") == "admin"
    assert resolve_effective_admin_rbac_role(db, support, "development") == "admin"


def test_admin_cannot_promote_self_or_others_and_cross_env_escalation_rejected():
    super_actor = SimpleNamespace(id=uuid.uuid4(), email="admin@rithratana.com")
    regular_admin = SimpleNamespace(id=uuid.uuid4(), email="support@rithratana.com")
    dev_target = SimpleNamespace(id=uuid.uuid4(), email="dev@rithratana.com")

    # Regular ADMIN cannot promote self or anyone else to SUPER_ADMIN
    with pytest.raises(HTTPException) as exc1:
        assert_can_assign_role(
            actor=regular_admin,
            actor_rbac_role="admin",
            target=regular_admin,
            new_role_slug="super_admin",
            app_env="production",
        )
    assert exc1.value.status_code == 403

    # Even SUPER_ADMIN cannot promote support@rithratana.com to SUPER_ADMIN
    with pytest.raises(HTTPException) as exc2:
        assert_can_assign_role(
            actor=super_actor,
            actor_rbac_role="super_admin",
            target=regular_admin,
            new_role_slug="super_admin",
            app_env="production",
        )
    assert exc2.value.status_code == 403

    # Cross-environment escalation: dev@rithratana.com cannot be assigned SUPER_ADMIN in production
    with pytest.raises(HTTPException) as exc3:
        assert_can_assign_role(
            actor=super_actor,
            actor_rbac_role="super_admin",
            target=dev_target,
            new_role_slug="super_admin",
            app_env="production",
        )
    assert exc3.value.status_code == 403


def test_production_provisioning_script_guards_and_non_overwrite():
    db = _make_in_memory_db()

    # Refuses to run outside production
    with pytest.raises(RuntimeError):
        provision_production_admins(
            db,
            app_env="development",
            super_admin_password="ProdSuperPass#2026",
            support_admin_password="ProdSupportPass#2026",
        )

    # Official production list never includes dev@rithratana.com
    emails = [e for e, _, _, _ in OFFICIAL_PRODUCTION_ADMINS]
    assert "dev@rithratana.com" not in emails
    assert emails == ["admin@rithratana.com", "support@rithratana.com"]

    # Runs cleanly in production and never overwrites existing accounts on rerun
    first = provision_production_admins(
        db,
        app_env="production",
        super_admin_password="ProdSuperPass#2026",
        support_admin_password="ProdSupportPass#2026",
    )
    assert first["admin@rithratana.com"] == "created (super_admin)"
    assert first["support@rithratana.com"] == "created (admin)"

    second = provision_production_admins(
        db,
        app_env="production",
        super_admin_password="DifferentPassword#999",
        support_admin_password="DifferentPassword#888",
    )
    assert "preserved" in second["admin@rithratana.com"]
    assert "preserved" in second["support@rithratana.com"]
