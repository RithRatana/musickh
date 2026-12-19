"""Strictly separated Admin Account Management, User Management, and Extended Console APIs.

Enforces hard authorization boundaries:
- `/api/v1/admin/admin-accounts/*` -> strictly `User.role == "admin"` ONLY (never customers).
- `/api/v1/admin/user-management/*` -> strictly `User.role == "user"` ONLY (never admins; never grants admin roles).
- `/api/v1/admin/extended/*` -> real DB-backed Promotions, AI Tools/Workflows/Knowledge/Usage,
  Khmer Benchmark, Database Health, System Resources, and Announcements.
"""

from __future__ import annotations

import os
import platform
import shutil
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, or_, select, text, update
from sqlalchemy.orm import Session

from app.api.v1.deps import require_admin, require_permission, require_super_admin, verify_csrf
from app.core.admin_rbac import assert_can_assign_role, resolve_effective_admin_rbac_role
from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import get_db
from app.models.ai_agent_models import (
    AiAgentExecution,
    AiKnowledgeSource,
    AiTool,
    AiWorkflow,
)
from app.models.all_models import (
    AbuseReport,
    AuditLog,
    Credit,
    CreditTransaction,
    GenerationJob,
    SessionRecord,
    Song,
    SystemSetting,
    User,
    UserProfile,
)
from app.models.music_engine_models import AiProviderUsageLedger
from app.services.audit import record_audit_log
from app.services.credits import refund_or_grant_credits
from app.services.integrations_vault import (
    DEFAULT_UI_PROVIDERS,
    SUPPORTED_PROVIDERS as VAULT_PROVIDERS,
    clear_integration_vault,
    delete_custom_service,
    get_integration_safe_view,
    list_custom_services,
    resolve_integration_runtime,
    save_integration_vault,
    upsert_custom_service,
)

admin_accounts_router = APIRouter(
    prefix="/admin/admin-accounts",
    tags=["admin-accounts"],
    dependencies=[Depends(require_super_admin)],
)
user_mgmt_router = APIRouter(prefix="/admin/user-management", tags=["admin-user-management"])
extended_router = APIRouter(prefix="/admin/extended", tags=["admin-extended"])
require_customer_credit_edit = require_permission("users", "edit")


def _customer_has_signup():
    return select(AuditLog.id).where(
        AuditLog.actor_user_id == User.id,
        AuditLog.action.in_(("auth.register", "auth.oauth.google.registered_pending", "auth.oauth.google.login")),
    ).correlate(User).exists()


def _customer_has_login():
    explicit_login = select(AuditLog.id).where(
        AuditLog.actor_user_id == User.id,
        AuditLog.action.in_(("auth.login", "auth.oauth.google.login")),
    ).correlate(User).exists()
    issued_session = select(SessionRecord.id).where(SessionRecord.user_id == User.id).correlate(User).exists()
    return or_(explicit_login, issued_session)


def _customer_is_visible_in_user_mgmt():
    """Include all registered customers (pending, approved, rejected, or logged in)."""
    return or_(
        _customer_has_signup(),
        _customer_has_login(),
        User.approval_status.in_(("PENDING", "PENDING_APPROVAL", "APPROVED", "REJECTED")),
    )


def _audit_actor_for_customer_db(request: Request, admin: User) -> Optional[uuid.UUID]:
    """Avoid FK violation on Customer DB audit_logs.actor_user_id for separate Java Admin accounts."""
    if getattr(request.state, "java_admin_authenticated", False):
        return None
    return admin.id


def _audit_actor_details(request: Request, admin: User, extra: dict[str, Any]) -> dict[str, Any]:
    if getattr(request.state, "java_admin_authenticated", False):
        return {"actor_admin_id": str(admin.id), "actor_admin_email": admin.email, **extra}
    return extra


# ============================================================================
# 1. ADMIN ACCOUNT MANAGEMENT (Strictly User.role == "admin" ONLY)
# ============================================================================

class InviteAdminRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    rbac_role: str = Field(default="admin", max_length=64)
    note: str = Field(default="", max_length=300)


class CreateAdminAccountRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    display_name: str = Field(..., min_length=1, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)
    rbac_role: str = Field(default="admin", max_length=64)


class AdminStatusPatchRequest(BaseModel):
    is_active: bool


class CustomerRegistrationDecisionRequest(BaseModel):
    status: str = Field(..., pattern="^(approved|rejected)$")
    reason: str = Field(default="", max_length=500)


class CustomerReportStatusRequest(BaseModel):
    status: str = Field(..., pattern="^(open|reviewing|resolved|dismissed)$")


@admin_accounts_router.get("/overview")
def admin_accounts_overview(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    admins = db.scalars(select(User).where(User.role == "admin", User.deleted_at.is_(None))).all()
    admin_ids = [a.id for a in admins]
    now = datetime.now(timezone.utc)
    active_sessions = (
        db.scalar(
            select(func.count(SessionRecord.id)).where(
                SessionRecord.user_id.in_(admin_ids),
                SessionRecord.revoked_at.is_(None),
                SessionRecord.expires_at > now,
            )
        )
        if admin_ids
        else 0
    )
    mfa_enabled_count = 0
    super_admin_count = 0
    for a in admins:
        if resolve_effective_admin_rbac_role(db, a, settings.APP_ENV) == "super_admin":
            super_admin_count += 1
        mfa = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_mfa:{a.id}"))
        if mfa and isinstance(mfa.value_json, dict) and mfa.value_json.get("enabled"):
            mfa_enabled_count += 1

    invites = db.scalars(select(SystemSetting).where(SystemSetting.key.like("admin_invite:%"))).all()
    return {
        "total_admins": len(admins),
        "active_admins": sum(1 for a in admins if a.is_active),
        "suspended_admins": sum(1 for a in admins if not a.is_active),
        "super_admins": super_admin_count,
        "mfa_enabled_admins": mfa_enabled_count,
        "active_admin_sessions": int(active_sessions or 0),
        "pending_invitations": len(invites),
    }


@admin_accounts_router.get("")
def list_admin_accounts(
    q: Optional[str] = Query(default=None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    now = datetime.now(timezone.utc)
    rows = db.scalars(
        select(User).where(User.role == "admin", User.deleted_at.is_(None)).order_by(desc(User.created_at))
    ).all()
    items = []
    for a in rows:
        profile = db.scalar(select(UserProfile).where(UserProfile.user_id == a.id))
        mfa = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_mfa:{a.id}"))
        rbac = resolve_effective_admin_rbac_role(db, a, settings.APP_ENV)
        active_sess = db.scalar(
            select(func.count(SessionRecord.id)).where(
                SessionRecord.user_id == a.id,
                SessionRecord.revoked_at.is_(None),
                SessionRecord.expires_at > now,
            )
        )
        last_login_row = db.scalar(
            select(AuditLog.created_at)
            .where(
                AuditLog.actor_user_id == a.id,
                AuditLog.action == "admin.login_success",
            )
            .order_by(desc(AuditLog.created_at))
            .limit(1)
        )
        entry = {
            "id": str(a.id),
            "email": a.email,
            "display_name": profile.display_name if profile else a.email,
            "role": "admin",
            "rbac_role": rbac,
            "is_active": a.is_active,
            "is_verified": a.is_verified,
            "mfa_enabled": bool(mfa and isinstance(mfa.value_json, dict) and mfa.value_json.get("enabled")),
            "active_sessions": int(active_sess or 0),
            "last_login_at": last_login_row.isoformat() if last_login_row else None,
            "created_at": a.created_at.isoformat(),
        }
        if q and q.strip():
            needle = q.strip().lower()
            if needle not in entry["email"].lower() and needle not in entry["display_name"].lower():
                continue
        items.append(entry)
    return {
        "items": items,
        "total": len(items),
        "app_env": settings.APP_ENV,
        "current_admin_id": str(admin.id),
        "current_admin_rbac_role": resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV),
    }


@admin_accounts_router.post("", status_code=201, dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def create_admin_account(
    payload: CreateAdminAccountRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Invalid email address.")
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="Email is already registered.")

    actor_rbac = resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV)
    candidate = User(id=uuid.uuid4(), email=email, password_hash="", role="admin")
    assert_can_assign_role(
        actor=admin,
        actor_rbac_role=actor_rbac,
        target=candidate,
        new_role_slug=payload.rbac_role,
        app_env=settings.APP_ENV,
    )

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        role="admin",
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.flush()
    db.add(UserProfile(user_id=user.id, display_name=payload.display_name.strip(), preferred_language="km"))
    db.add(
        SystemSetting(
            key=f"rbac_assign:{user.id}",
            value_json={
                "role_slug": payload.rbac_role,
                "assigned_by": str(admin.id),
                "assigned_at": datetime.now(timezone.utc).isoformat(),
            },
            description=f"RBAC assignment for {email}",
        )
    )
    record_audit_log(
        db,
        action="admin_account.created",
        target_type="admin_account",
        target_id=str(user.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"email": email, "rbac_role": payload.rbac_role},
    )
    db.commit()
    return {
        "id": str(user.id),
        "email": user.email,
        "display_name": payload.display_name.strip(),
        "role": "admin",
        "rbac_role": resolve_effective_admin_rbac_role(db, user, settings.APP_ENV),
        "is_active": True,
        "mfa_enabled": False,
    }


@admin_accounts_router.post("/{target_id}/reset-mfa", dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def reset_admin_mfa(
    target_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    target = db.scalar(select(User).where(User.id == target_id, User.role == "admin", User.deleted_at.is_(None)))
    if not target:
        raise HTTPException(status_code=404, detail="Admin account not found.")
    mfa_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_mfa:{target.id}"))
    if mfa_row:
        db.delete(mfa_row)
    record_audit_log(
        db,
        action="admin_account.mfa_reset",
        target_type="admin_account",
        target_id=str(target.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"email": target.email},
    )
    db.commit()
    return {"id": str(target.id), "mfa_enabled": False}


@admin_accounts_router.patch("/{target_id}/status", dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def update_admin_account_status(
    target_id: uuid.UUID,
    payload: AdminStatusPatchRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    target = db.scalar(select(User).where(User.id == target_id, User.role == "admin", User.deleted_at.is_(None)))
    if not target:
        raise HTTPException(status_code=404, detail="Admin account not found.")
    if target.id == admin.id and not payload.is_active:
        raise HTTPException(status_code=400, detail="Cannot suspend your own Super Admin account.")
    if resolve_effective_admin_rbac_role(db, target, settings.APP_ENV) == "super_admin" and not payload.is_active:
        raise HTTPException(status_code=403, detail="Owner (SUPER_ADMIN) account cannot be suspended or removed.")
    target.is_active = payload.is_active
    record_audit_log(
        db,
        action="admin_account.status_changed",
        target_type="admin_account",
        target_id=str(target.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"email": target.email, "is_active": target.is_active},
    )
    db.commit()
    return {"id": str(target.id), "is_active": target.is_active}


@admin_accounts_router.get("/invitations")
def list_admin_invitations(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(SystemSetting).where(SystemSetting.key.like("admin_invite:%"))).all()
    items = [{"id": r.key.split(":", 1)[1], **(r.value_json or {})} for r in rows]
    return {
        "items": items,
        "total": len(items),
        "smtp_configured": bool(resolve_integration_runtime(db, "smtp_email")["configured"]),
    }


@admin_accounts_router.post("/invitations", status_code=201, dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def create_admin_invitation(
    payload: InviteAdminRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    email = payload.email.strip().lower()
    fake_target = User(id=uuid.uuid4(), email=email, password_hash="", role="admin")
    assert_can_assign_role(
        actor=admin,
        actor_rbac_role=resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV),
        target=fake_target,
        new_role_slug=payload.rbac_role,
        app_env=settings.APP_ENV,
    )
    inv_id = str(uuid.uuid4())
    data = {
        "email": email,
        "rbac_role": payload.rbac_role,
        "note": payload.note,
        "invited_by": admin.email,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    db.add(SystemSetting(key=f"admin_invite:{inv_id}", value_json=data, description=f"Admin invitation for {email}"))
    record_audit_log(
        db,
        action="admin_account.invited",
        target_type="admin_invitation",
        target_id=inv_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"email": email, "rbac_role": payload.rbac_role},
    )
    db.commit()
    return {"id": inv_id, **data, "smtp_configured": bool(resolve_integration_runtime(db, "smtp_email")["configured"])}


@admin_accounts_router.delete("/invitations/{inv_id}", dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def revoke_admin_invitation(
    inv_id: str,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_invite:{inv_id}"))
    if not row:
        raise HTTPException(status_code=404, detail="Invitation not found.")
    db.delete(row)
    record_audit_log(
        db,
        action="admin_account.invitation_revoked",
        target_type="admin_invitation",
        target_id=inv_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"revoked": True, "id": inv_id}


@admin_accounts_router.get("/sessions")
def list_all_admin_sessions(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    admins = db.scalars(select(User).where(User.role == "admin", User.deleted_at.is_(None))).all()
    if not admins:
        return {"items": [], "total": 0}
    admin_map = {a.id: a.email for a in admins}
    profiles = {
        p.user_id: p.display_name
        for p in db.scalars(select(UserProfile).where(UserProfile.user_id.in_(list(admin_map.keys())))).all()
    }
    now = datetime.now(timezone.utc)
    rows = db.scalars(
        select(SessionRecord)
        .where(
            SessionRecord.user_id.in_(list(admin_map.keys())),
            SessionRecord.revoked_at.is_(None),
            SessionRecord.expires_at > now,
        )
        .order_by(desc(SessionRecord.created_at))
        .limit(100)
    ).all()
    return {
        "items": [
            {
                "id": str(s.id),
                "user_id": str(s.user_id),
                "email": admin_map.get(s.user_id, ""),
                "display_name": profiles.get(s.user_id) or admin_map.get(s.user_id, ""),
                "ip_address": s.ip_address or "unknown",
                "user_agent": s.user_agent or "unknown",
                "created_at": s.created_at.isoformat(),
                "expires_at": s.expires_at.isoformat(),
            }
            for s in rows
        ],
        "total": len(rows),
    }


@admin_accounts_router.post(
    "/sessions/{session_id}/revoke",
    dependencies=[Depends(require_super_admin), Depends(verify_csrf)],
)
def revoke_admin_session(
    session_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    sess = db.scalar(select(SessionRecord).where(SessionRecord.id == session_id))
    if not sess:
        raise HTTPException(status_code=404, detail="Admin session not found.")
    owner = db.scalar(select(User).where(User.id == sess.user_id, User.role == "admin"))
    if not owner:
        raise HTTPException(status_code=404, detail="Admin session not found.")
    if sess.revoked_at is None:
        sess.revoked_at = datetime.now(timezone.utc)
        record_audit_log(
            db,
            action="admin_account.session_revoked",
            target_type="admin_session",
            target_id=str(sess.id),
            actor_user_id=admin.id,
            ip_address=request.client.host if request.client else None,
            details={"email": owner.email},
        )
        db.commit()
    return {"revoked": True, "id": str(sess.id)}


ADMIN_LOGIN_HISTORY_ACTIONS = (
    "admin.login_success",
    "admin.login_failure",
    "admin.auth_lockout",
    "admin.logout",
)


@admin_accounts_router.get("/login-history")
def list_all_admin_login_history(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    rows = db.scalars(
        select(AuditLog)
        .where(AuditLog.action.in_(ADMIN_LOGIN_HISTORY_ACTIONS))
        .order_by(desc(AuditLog.created_at))
        .limit(100)
    ).all()
    return {
        "items": [
            {
                "id": str(r.id),
                "action": r.action,
                "target_id": r.target_id,
                "ip_address": r.ip_address or "unknown",
                "details": r.details_json or {},
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
        "total": len(rows),
        "can_delete": resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV) == "super_admin",
    }


@admin_accounts_router.delete(
    "/login-history/{log_id}",
    dependencies=[Depends(require_super_admin), Depends(verify_csrf)],
)
def delete_admin_login_history_item(
    log_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    row = db.scalar(
        select(AuditLog).where(
            AuditLog.id == log_id,
            AuditLog.action.in_(ADMIN_LOGIN_HISTORY_ACTIONS),
        )
    )
    if not row:
        raise HTTPException(status_code=404, detail="Login history record not found.")
    db.delete(row)
    record_audit_log(
        db,
        action="admin_account.login_history_deleted",
        target_type="login_history",
        target_id=str(log_id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"deleted": True, "id": str(log_id)}


@admin_accounts_router.delete(
    "/login-history",
    dependencies=[Depends(require_super_admin), Depends(verify_csrf)],
)
def clear_admin_login_history(
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(AuditLog).where(AuditLog.action.in_(ADMIN_LOGIN_HISTORY_ACTIONS))
    ).all()
    deleted_count = len(rows)
    for row in rows:
        db.delete(row)
    record_audit_log(
        db,
        action="admin_account.login_history_cleared",
        target_type="login_history",
        target_id="all",
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"deleted_count": deleted_count},
    )
    db.commit()
    return {"cleared": True, "deleted_count": deleted_count}


@admin_accounts_router.get("/security")
def get_admin_only_security(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Strictly internal Admin / Website Management security posture (zero customer data)."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    since_24h = now - timedelta(hours=24)

    admins = db.scalars(
        select(User).where(User.role == "admin", User.deleted_at.is_(None))
    ).all()
    admin_ids = [a.id for a in admins]
    admin_map = {a.id: a.email for a in admins}
    profiles = {
        p.user_id: p.display_name
        for p in (
            db.scalars(select(UserProfile).where(UserProfile.user_id.in_(admin_ids))).all()
            if admin_ids
            else []
        )
    }

    mfa_enabled_count = 0
    for a in admins:
        mfa = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_mfa:{a.id}"))
        if mfa and isinstance(mfa.value_json, dict) and mfa.value_json.get("enabled"):
            mfa_enabled_count += 1

    active_sessions = (
        db.scalars(
            select(SessionRecord)
            .where(
                SessionRecord.user_id.in_(admin_ids),
                SessionRecord.revoked_at.is_(None),
                SessionRecord.expires_at > now,
            )
            .order_by(desc(SessionRecord.created_at))
            .limit(50)
        ).all()
        if admin_ids
        else []
    )

    failed_logins_24h = (
        db.scalar(
            select(func.count(AuditLog.id)).where(
                AuditLog.action.in_(("admin.login_failure", "admin.auth_lockout")),
                AuditLog.created_at >= since_24h,
            )
        )
        or 0
    )

    recent_events = db.scalars(
        select(AuditLog)
        .where(
            or_(
                AuditLog.action.in_(
                    (
                        "admin.login_success",
                        "admin.login_failure",
                        "admin.auth_lockout",
                        "admin.logout",
                        "admin.rbac_assign",
                    )
                ),
                AuditLog.action.like("admin_account.%"),
            )
        )
        .order_by(desc(AuditLog.created_at))
        .limit(40)
    ).all()

    return {
        "posture": {
            "total_admins": len(admins),
            "mfa_enabled_admins": mfa_enabled_count,
            "active_admin_sessions": len(active_sessions),
            "failed_logins_24h": int(failed_logins_24h),
            "cookie_secure": settings.COOKIE_SECURE,
            "cookie_samesite": settings.COOKIE_SAMESITE,
            "admin_cookie_host_only": True,
            "csrf_enabled": True,
            "rate_limit_enabled": True,
            "app_env": settings.APP_ENV,
        },
        "active_sessions": [
            {
                "id": str(s.id),
                "user_id": str(s.user_id),
                "email": admin_map.get(s.user_id, ""),
                "display_name": profiles.get(s.user_id) or admin_map.get(s.user_id, ""),
                "ip_address": s.ip_address or "unknown",
                "user_agent": s.user_agent or "unknown",
                "created_at": s.created_at.isoformat(),
                "expires_at": s.expires_at.isoformat(),
            }
            for s in active_sessions
        ],
        "recent_events": [
            {
                "id": str(r.id),
                "action": r.action,
                "actor_email": admin_map.get(r.actor_user_id) if r.actor_user_id else None,
                "ip_address": r.ip_address or "unknown",
                "details": r.details_json or {},
                "created_at": r.created_at.isoformat(),
            }
            for r in recent_events
        ],
        "can_manage": resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV) == "super_admin",
    }


def _admin_only_audit_log_filter(db: Session):
    """Build SQLAlchemy conditions for strictly internal Admin / Website Management audit logs."""
    admins = db.scalars(select(User).where(User.role == "admin")).all()
    admin_ids = [a.id for a in admins]
    admin_map = {a.id: a.email for a in admins}
    conditions = [
        AuditLog.action.like("admin.%"),
        AuditLog.action.like("admin_account.%"),
    ]
    if admin_ids:
        conditions.append(AuditLog.actor_user_id.in_(admin_ids))
    return conditions, admin_map


@admin_accounts_router.get("/audit-logs")
def list_admin_only_audit_logs(
    limit: int = Query(default=100, ge=1, le=200),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Strictly internal Admin / Website Management activity & audit logs (excludes Studio customer events)."""
    settings = get_settings()
    conditions, admin_map = _admin_only_audit_log_filter(db)

    rows = db.scalars(
        select(AuditLog)
        .where(
            or_(*conditions),
            ~AuditLog.action.in_(("auth.register", "auth.login", "auth.logout")),
        )
        .order_by(desc(AuditLog.created_at))
        .limit(limit)
    ).all()

    return {
        "items": [
            {
                "id": str(r.id),
                "action": r.action,
                "target_type": r.target_type,
                "target_id": r.target_id,
                "actor_user_id": str(r.actor_user_id) if r.actor_user_id else None,
                "actor_email": admin_map.get(r.actor_user_id) if r.actor_user_id else None,
                "ip_address": r.ip_address,
                "details_json": r.details_json or {},
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
        "total": len(rows),
        "can_delete": resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV) == "super_admin",
    }


@admin_accounts_router.delete(
    "/audit-logs/{log_id}",
    dependencies=[Depends(require_super_admin), Depends(verify_csrf)],
)
def delete_admin_audit_log_item(
    log_id: uuid.UUID,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    conditions, _ = _admin_only_audit_log_filter(db)
    row = db.scalar(
        select(AuditLog).where(
            AuditLog.id == log_id,
            or_(*conditions),
            ~AuditLog.action.in_(("auth.register", "auth.login", "auth.logout")),
        )
    )
    if not row:
        raise HTTPException(status_code=404, detail="Audit log record not found.")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": str(log_id)}


@admin_accounts_router.delete(
    "/audit-logs",
    dependencies=[Depends(require_super_admin), Depends(verify_csrf)],
)
def clear_admin_audit_logs(
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    conditions, _ = _admin_only_audit_log_filter(db)
    rows = db.scalars(
        select(AuditLog).where(
            or_(*conditions),
            ~AuditLog.action.in_(("auth.register", "auth.login", "auth.logout")),
        )
    ).all()
    deleted_count = len(rows)
    for row in rows:
        db.delete(row)
    db.commit()
    return {"cleared": True, "deleted_count": deleted_count}


# ============================================================================
# 2. USER MANAGEMENT (Strictly User.role == "user" ONLY — NEVER Admins!)
# ============================================================================

class CreateCustomerRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    display_name: str = Field(..., min_length=1, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)
    initial_credits: int = Field(default=100, ge=0, le=100000)


class AdjustUserCreditsRequest(BaseModel):
    amount: int = Field(..., ge=-50000, le=50000)
    reason: str = Field(..., min_length=2, max_length=200)


class UserRestrictionRequest(BaseModel):
    user_id: uuid.UUID
    restriction_type: str = Field(..., min_length=2, max_length=64)
    reason: str = Field(..., min_length=3, max_length=300)


@user_mgmt_router.get("/overview")
def user_management_overview(
    days: int = Query(default=30, ge=7, le=90),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    has_signup = _customer_has_signup()
    has_login = _customer_is_visible_in_user_mgmt()
    users = db.scalars(select(User).where(User.role == "user", has_signup, has_login)).all()
    active_users = [u for u in users if u.deleted_at is None and u.is_active]
    suspended_users = [u for u in users if u.deleted_at is None and not u.is_active]
    deleted_users = [u for u in users if u.deleted_at is not None]
    verified_users = [u for u in users if u.deleted_at is None and u.is_verified]
    user_ids = [u.id for u in users if u.deleted_at is None]
    total_songs = (
        db.scalar(select(func.count(Song.id)).where(Song.user_id.in_(user_ids), Song.deleted_at.is_(None))) if user_ids else 0
    )
    today = datetime.now(timezone.utc).date()
    first_day = today - timedelta(days=days - 1)
    start_at = datetime.combine(first_day, datetime.min.time(), tzinfo=timezone.utc)
    signup_day = func.date(User.created_at)
    signup_rows = db.execute(
        select(signup_day, func.count(User.id))
        .where(User.role == "user", User.deleted_at.is_(None), has_signup, has_login, User.created_at >= start_at)
        .group_by(signup_day)
    ).all()
    signup_counts = {
        day.isoformat() if hasattr(day, "isoformat") else str(day): int(count)
        for day, count in signup_rows
    }
    signup_trend = [
        {"date": (first_day + timedelta(days=offset)).isoformat(), "count": signup_counts.get((first_day + timedelta(days=offset)).isoformat(), 0)}
        for offset in range(days)
    ]
    total_credits = db.scalar(
        select(func.coalesce(func.sum(Credit.balance), 0))
        .join(User, Credit.user_id == User.id)
        .where(User.role == "user", User.deleted_at.is_(None), has_signup, has_login)
    ) or 0
    return {
        "total_users": len(users) - len(deleted_users),
        "active_users": len(active_users),
        "suspended_users": len(suspended_users),
        "verified_users": len(verified_users),
        "deleted_users": len(deleted_users),
        "total_user_songs": int(total_songs or 0),
        "total_credits": int(total_credits),
        "period_days": days,
        "new_users_period": sum(signup_counts.values()),
        "signup_trend": signup_trend,
    }


@user_mgmt_router.get("/users")
def list_customer_users(
    q: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    verified: Optional[bool] = Query(default=None),
    approval_status: Optional[str] = Query(default=None),
    deleted: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    has_signup = _customer_has_signup()
    is_visible = _customer_is_visible_in_user_mgmt()
    last_login_audit = (
        select(func.max(AuditLog.created_at))
        .where(AuditLog.actor_user_id == User.id, AuditLog.action == "auth.login")
        .correlate(User)
        .scalar_subquery()
    )
    last_session_login = (
        select(func.max(SessionRecord.created_at))
        .where(SessionRecord.user_id == User.id)
        .correlate(User)
        .scalar_subquery()
    )
    last_login_at = func.coalesce(last_login_audit, last_session_login)
    stmt = select(User, last_login_at.label("last_login_at")).where(User.role == "user", has_signup, is_visible)
    if deleted:
        stmt = stmt.where(User.deleted_at.is_not(None))
    else:
        stmt = stmt.where(User.deleted_at.is_(None))
    if status_filter == "active":
        stmt = stmt.where(User.is_active.is_(True))
    elif status_filter == "suspended":
        stmt = stmt.where(User.is_active.is_(False))
    if verified is not None:
        stmt = stmt.where(User.is_verified.is_(verified))
    if approval_status:
        normalized_status = approval_status.strip().upper()
        if normalized_status in ("PENDING", "PENDING_APPROVAL"):
            stmt = stmt.where(User.approval_status.in_(("PENDING", "PENDING_APPROVAL")))
        else:
            stmt = stmt.where(User.approval_status == normalized_status)

    rows = db.execute(stmt.order_by(desc(User.created_at)).limit(200)).all()
    items = []
    for u, last_login in rows:
        profile = db.scalar(select(UserProfile).where(UserProfile.user_id == u.id))
        credit = db.scalar(select(Credit).where(Credit.user_id == u.id))
        reviewed_at = getattr(u, "approval_reviewed_at", None)
        reviewed_by = getattr(u, "approval_reviewed_by", None)
        entry = {
            "id": str(u.id),
            "email": u.email,
            "display_name": profile.display_name if profile else u.email,
            "preferred_language": profile.preferred_language if profile else "km",
            "role": "user",
            "is_active": u.is_active,
            "is_verified": u.is_verified,
            "approval_status": getattr(u, "approval_status", "APPROVED"),
            "approval_reviewed_by": str(reviewed_by) if reviewed_by else None,
            "approval_reviewed_at": reviewed_at.isoformat() if reviewed_at else None,
            "approval_rejection_reason": getattr(u, "approval_rejection_reason", None),
            "credits_balance": credit.balance if credit else 0,
            "created_at": u.created_at.isoformat(),
            "last_login_at": last_login.isoformat() if last_login else None,
            "deleted_at": u.deleted_at.isoformat() if u.deleted_at else None,
        }
        if q and q.strip():
            needle = q.strip().lower()
            if needle not in entry["email"].lower() and needle not in entry["display_name"].lower():
                continue
        items.append(entry)
    total = len(items)
    start = (page - 1) * page_size
    paged_items = items[start : start + page_size]
    return {
        "items": paged_items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@user_mgmt_router.post("/users", status_code=201, dependencies=[Depends(require_admin), Depends(verify_csrf)])
def create_customer_user(
    payload: CreateCustomerRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == email, User.role == "user")):
        raise HTTPException(status_code=409, detail="Customer email already exists.")
    # Hardcoded role="user" — User Management can NEVER create Admin/Super Admin
    u = User(
        email=email,
        password_hash=hash_password(payload.password),
        role="user",
        is_active=True,
        is_verified=False,
    )
    db.add(u)
    db.flush()
    db.add(UserProfile(user_id=u.id, display_name=payload.display_name.strip(), preferred_language="km", preferred_theme="dark"))
    db.add(Credit(user_id=u.id, balance=payload.initial_credits, lifetime_earned=payload.initial_credits, lifetime_spent=0))
    record_audit_log(
        db,
        action="user_mgmt.user_created",
        target_type="user",
        target_id=str(u.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"email": email, "initial_credits": payload.initial_credits},
    )
    db.commit()
    return {"id": str(u.id), "email": u.email, "role": "user", "credits_balance": payload.initial_credits}


@user_mgmt_router.patch("/users/{user_id}/status", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def update_customer_status(
    user_id: uuid.UUID,
    payload: AdminStatusPatchRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    u = db.scalar(select(User).where(User.id == user_id, User.role == "user", User.deleted_at.is_(None)))
    if not u:
        raise HTTPException(status_code=404, detail="Customer user not found.")
    u.is_active = payload.is_active
    if not payload.is_active:
        now = datetime.now(timezone.utc)
        db.execute(
            update(SessionRecord)
            .where(SessionRecord.user_id == u.id, SessionRecord.revoked_at.is_(None))
            .values(revoked_at=now)
        )
    record_audit_log(
        db,
        action="user_mgmt.status_changed",
        target_type="user",
        target_id=str(u.id),
        actor_user_id=_audit_actor_for_customer_db(request, admin),
        ip_address=request.client.host if request.client else None,
        details=_audit_actor_details(request, admin, {"email": u.email, "is_active": u.is_active}),
    )
    db.commit()
    return {"id": str(u.id), "is_active": u.is_active}


@user_mgmt_router.patch("/users/{user_id}/verify", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def verify_customer_user(
    user_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    u = db.scalar(select(User).where(User.id == user_id, User.role == "user", User.deleted_at.is_(None)))
    if not u:
        raise HTTPException(status_code=404, detail="Customer user not found.")
    currently_approved = getattr(u, "approval_status", "APPROVED") == "APPROVED" and u.is_verified
    if currently_approved:
        u.is_verified = False
        u.approval_status = "PENDING_APPROVAL"
        now = datetime.now(timezone.utc)
        db.execute(
            update(SessionRecord)
            .where(SessionRecord.user_id == u.id, SessionRecord.revoked_at.is_(None))
            .values(revoked_at=now)
        )
    else:
        u.is_verified = True
        u.approval_status = "APPROVED"
        credit = db.scalar(select(Credit).where(Credit.user_id == u.id))
        current_balance = credit.balance if credit else 0
        if current_balance < 100:
            refund_or_grant_credits(
                db,
                u.id,
                100 - current_balance,
                "approval_bonus",
                "Admin approval 100 credits",
                f"approval:{u.id}",
            )
    record_audit_log(
        db,
        action="user_mgmt.verification_toggled",
        target_type="user",
        target_id=str(u.id),
        actor_user_id=_audit_actor_for_customer_db(request, admin),
        ip_address=request.client.host if request.client else None,
        details=_audit_actor_details(request, admin, {"email": u.email, "is_verified": u.is_verified, "approval_status": u.approval_status}),
    )
    db.commit()
    return {"id": str(u.id), "is_verified": u.is_verified, "approval_status": u.approval_status}


class CustomerRejectRequest(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)


def _try_notify_customer_approval(db: Session, email: str, approved: bool, reason: str | None = None) -> bool:
    """Best-effort customer notification using configured SMTP integration; never fabricates delivery."""
    try:
        smtp_cfg = resolve_integration_runtime(db, "smtp_email")
        if not smtp_cfg or not smtp_cfg.get("host") or not smtp_cfg.get("from_email"):
            return False
        import smtplib
        from email.message import EmailMessage

        msg = EmailMessage()
        msg["Subject"] = "MusicKH AI — Account Approved" if approved else "MusicKH AI — Registration Update"
        msg["From"] = smtp_cfg["from_email"]
        msg["To"] = email
        if approved:
            msg.set_content("Your MusicKH AI Studio account has been approved. You can now sign in and use all Studio features.")
        else:
            msg.set_content(f"Your MusicKH AI registration was not approved. Reason: {reason or 'Policy review'}")
        port = int(smtp_cfg.get("port") or 587)
        with smtplib.SMTP(smtp_cfg["host"], port, timeout=5) as client:
            if smtp_cfg.get("username") and smtp_cfg.get("password"):
                client.starttls()
                client.login(smtp_cfg["username"], smtp_cfg["password"])
            client.send_message(msg)
        return True
    except Exception:
        return False


@user_mgmt_router.get("/users/{user_id}")
def get_customer_user_detail(
    user_id: uuid.UUID,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    u = db.scalar(select(User).where(User.id == user_id, User.role == "user"))
    if not u:
        raise HTTPException(status_code=404, detail="Customer user not found.")
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == u.id))
    credit = db.scalar(select(Credit).where(Credit.user_id == u.id))
    now = datetime.now(timezone.utc)
    active_sessions = db.scalar(
        select(func.count(SessionRecord.id)).where(
            SessionRecord.user_id == u.id,
            SessionRecord.revoked_at.is_(None),
            SessionRecord.expires_at > now,
        )
    ) or 0
    recent_jobs = db.scalar(select(func.count(GenerationJob.id)).where(GenerationJob.user_id == u.id)) or 0
    recent_logs = db.scalars(
        select(AuditLog)
        .where(or_(AuditLog.actor_user_id == u.id, AuditLog.target_id == str(u.id)))
        .order_by(desc(AuditLog.created_at))
        .limit(15)
    ).all()
    reviewed_at = getattr(u, "approval_reviewed_at", None)
    reviewed_by = getattr(u, "approval_reviewed_by", None)
    return {
        "id": str(u.id),
        "email": u.email,
        "display_name": profile.display_name if profile else u.email,
        "preferred_language": profile.preferred_language if profile else "km",
        "role": "user",
        "is_active": u.is_active,
        "is_verified": u.is_verified,
        "approval_status": getattr(u, "approval_status", "APPROVED"),
        "approval_reviewed_by": str(reviewed_by) if reviewed_by else None,
        "approval_reviewed_at": reviewed_at.isoformat() if reviewed_at else None,
        "approval_rejection_reason": getattr(u, "approval_rejection_reason", None),
        "credits_balance": credit.balance if credit else 0,
        "active_sessions": active_sessions,
        "total_jobs": recent_jobs,
        "created_at": u.created_at.isoformat(),
        "recent_activity": [
            {
                "id": str(log.id),
                "action": log.action,
                "ip_address": log.ip_address or "unknown",
                "created_at": log.created_at.isoformat(),
            }
            for log in recent_logs
        ],
    }


@user_mgmt_router.post("/users/{user_id}/approve", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def approve_customer_registration(
    user_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    result = db.execute(
        update(User)
        .where(
            User.id == user_id,
            User.role == "user",
            User.deleted_at.is_(None),
            User.approval_status.in_(("PENDING", "PENDING_APPROVAL")),
        )
        .values(
            approval_status="APPROVED",
            is_active=True,
            is_verified=True,
            approval_reviewed_by=admin.id,
            approval_reviewed_at=now,
            approval_rejection_reason=None,
        )
    )
    if result.rowcount == 0:
        existing = db.scalar(select(User).where(User.id == user_id, User.role == "user", User.deleted_at.is_(None)))
        if not existing:
            raise HTTPException(status_code=404, detail="Customer user not found.")
        raise HTTPException(status_code=409, detail="Registration decision has already been recorded.")

    u = db.scalar(select(User).where(User.id == user_id))
    if u:
        credit = db.scalar(select(Credit).where(Credit.user_id == u.id))
        current_balance = credit.balance if credit else 0
        if current_balance < 100:
            refund_or_grant_credits(
                db,
                u.id,
                100 - current_balance,
                "approval_bonus",
                "Admin approval 100 credits",
                f"approval:{u.id}",
            )
    notified = _try_notify_customer_approval(db, u.email, approved=True) if u else False
    record_audit_log(
        db,
        action="user_mgmt.registration_approved",
        target_type="user",
        target_id=str(user_id),
        actor_user_id=_audit_actor_for_customer_db(request, admin),
        ip_address=request.client.host if request.client else None,
        details=_audit_actor_details(
            request,
            admin,
            {"email": u.email if u else str(user_id), "approval_status": "APPROVED", "notified": notified},
        ),
    )
    db.commit()
    return {
        "id": str(user_id),
        "approval_status": "APPROVED",
        "is_active": True,
        "is_verified": True,
        "reviewed_by": str(admin.id),
        "reviewed_at": now.isoformat(),
        "notified": notified,
    }


@user_mgmt_router.post("/users/{user_id}/reject", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def reject_customer_registration(
    user_id: uuid.UUID,
    payload: CustomerRejectRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    reason = payload.reason.strip()
    result = db.execute(
        update(User)
        .where(
            User.id == user_id,
            User.role == "user",
            User.deleted_at.is_(None),
            User.approval_status.in_(("PENDING", "PENDING_APPROVAL")),
        )
        .values(
            approval_status="REJECTED",
            is_verified=False,
            approval_reviewed_by=admin.id,
            approval_reviewed_at=now,
            approval_rejection_reason=reason,
        )
    )
    if result.rowcount == 0:
        existing = db.scalar(select(User).where(User.id == user_id, User.role == "user", User.deleted_at.is_(None)))
        if not existing:
            raise HTTPException(status_code=404, detail="Customer user not found.")
        raise HTTPException(status_code=409, detail="Registration decision has already been recorded.")

    db.execute(
        update(SessionRecord)
        .where(SessionRecord.user_id == user_id, SessionRecord.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    u = db.scalar(select(User).where(User.id == user_id))
    notified = _try_notify_customer_approval(db, u.email, approved=False, reason=reason) if u else False
    record_audit_log(
        db,
        action="user_mgmt.registration_rejected",
        target_type="user",
        target_id=str(user_id),
        actor_user_id=_audit_actor_for_customer_db(request, admin),
        ip_address=request.client.host if request.client else None,
        details=_audit_actor_details(
            request,
            admin,
            {"email": u.email if u else str(user_id), "approval_status": "REJECTED", "reason": reason, "notified": notified},
        ),
    )
    db.commit()
    return {
        "id": str(user_id),
        "approval_status": "REJECTED",
        "is_verified": False,
        "rejection_reason": reason,
        "reviewed_by": str(admin.id),
        "reviewed_at": now.isoformat(),
        "notified": notified,
    }


@user_mgmt_router.patch(
    "/users/{user_id}/registration",
    dependencies=[Depends(require_admin), Depends(verify_csrf)],
)
def decide_customer_registration(
    user_id: uuid.UUID,
    payload: CustomerRegistrationDecisionRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    # This endpoint is strictly customer-only: User.role == "user".
    # Valid outcomes are approval_status = "APPROVED" and approval_status = "REJECTED".
    if payload.status == "approved":
        return approve_customer_registration(user_id, request, admin, db)
    return reject_customer_registration(
        user_id,
        CustomerRejectRequest(reason=payload.reason or "Registration rejected by administrator."),
        request,
        admin,
        db,
    )


@user_mgmt_router.get("/reports")
def list_customer_reports(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=200),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = (
        select(AbuseReport, User.email)
        .join(User, User.id == AbuseReport.reporter_user_id)
        .where(User.role == "user")
        .order_by(desc(AbuseReport.created_at))
        .limit(limit)
    )
    if status_filter:
        query = query.where(AbuseReport.status == status_filter)
    rows = db.execute(query).all()
    return {
        "items": [
            {
                "id": str(report.id),
                "reporter_user_id": str(report.reporter_user_id),
                "reporter_email": email,
                "target_job_id": str(report.target_job_id) if report.target_job_id else None,
                "target_voice_model_id": str(report.target_voice_model_id) if report.target_voice_model_id else None,
                "reason": report.reason,
                "details": report.details,
                "status": report.status,
                "created_at": report.created_at.isoformat(),
            }
            for report, email in rows
        ],
        "total": len(rows),
    }


@user_mgmt_router.patch(
    "/reports/{report_id}",
    dependencies=[Depends(require_admin), Depends(verify_csrf)],
)
def update_customer_report_status(
    report_id: uuid.UUID,
    payload: CustomerReportStatusRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    report = db.scalar(
        select(AbuseReport)
        .join(User, User.id == AbuseReport.reporter_user_id)
        .where(AbuseReport.id == report_id, User.role == "user")
    )
    if not report:
        raise HTTPException(status_code=404, detail="Customer report not found.")
    report.status = payload.status
    record_audit_log(
        db,
        action="user_mgmt.report_status_updated",
        target_type="abuse_report",
        target_id=str(report.id),
        actor_user_id=_audit_actor_for_customer_db(request, admin),
        ip_address=request.client.host if request.client else None,
        details=_audit_actor_details(request, admin, {"status": payload.status}),
    )
    db.commit()
    return {"id": str(report.id), "status": report.status}


@user_mgmt_router.get("/activity")
def list_customer_activity(
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=200),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(AuditLog, User.email)
        .join(User, User.id == AuditLog.actor_user_id)
        .where(User.role == "user")
        .order_by(desc(AuditLog.created_at))
        .limit(limit)
    ).all()
    items = []
    for log, email in rows:
        if q and q.strip():
            needle = q.strip().lower()
            if needle not in email.lower() and needle not in log.action.lower():
                continue
        items.append(
            {
                "id": str(log.id),
                "user_id": str(log.actor_user_id) if log.actor_user_id else None,
                "email": email,
                "action": log.action,
                "target_type": log.target_type,
                "target_id": log.target_id,
                "ip_address": log.ip_address or "unknown",
                "created_at": log.created_at.isoformat(),
            }
        )
    return {"items": items, "total": len(items)}


@user_mgmt_router.post("/users/{user_id}/credits", dependencies=[Depends(verify_csrf)])
def adjust_customer_credits(
    user_id: uuid.UUID,
    payload: AdjustUserCreditsRequest,
    request: Request,
    admin: User = Depends(require_customer_credit_edit),
    db: Session = Depends(get_db),
):
    u = db.scalar(select(User).where(User.id == user_id, User.role == "user", User.deleted_at.is_(None)))
    if not u:
        raise HTTPException(status_code=404, detail="Customer user not found.")
    new_bal = refund_or_grant_credits(db, u.id, payload.amount, "admin_adjustment", payload.reason)
    record_audit_log(
        db,
        action="user_mgmt.credits_adjusted",
        target_type="user",
        target_id=str(u.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"amount": payload.amount, "reason": payload.reason, "balance_after": new_bal},
    )
    db.commit()
    return {"user_id": str(u.id), "balance": new_bal}


@user_mgmt_router.get("/credits")
def list_customer_credit_ledger(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    has_signup = _customer_has_signup()
    has_login = _customer_has_login()
    user_map = {
        u.id: u.email
        for u in db.scalars(select(User).where(User.role == "user", has_signup, has_login)).all()
    }
    if not user_map:
        return {"items": [], "total": 0}
    txs = db.scalars(
        select(CreditTransaction)
        .where(CreditTransaction.user_id.in_(list(user_map.keys())))
        .order_by(desc(CreditTransaction.created_at))
        .limit(100)
    ).all()
    return {
        "items": [
            {
                "id": str(t.id),
                "email": user_map.get(t.user_id, ""),
                "amount": t.amount,
                "balance_after": t.balance_after,
                "tx_type": t.tx_type,
                "description": t.description,
                "created_at": t.created_at.isoformat(),
            }
            for t in txs
        ],
        "total": len(txs),
    }


@user_mgmt_router.get("/songs")
def list_customer_songs(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user_map = {u.id: u.email for u in db.scalars(select(User).where(User.role == "user")).all()}
    if not user_map:
        return {"items": [], "total": 0}
    songs = db.scalars(
        select(Song).where(Song.user_id.in_(list(user_map.keys()))).order_by(desc(Song.created_at)).limit(100)
    ).all()
    return {
        "items": [
            {
                "id": str(s.id),
                "title": s.title,
                "owner_email": user_map.get(s.user_id, ""),
                "genre": s.genre,
                "duration_seconds": s.duration_seconds,
                "created_at": s.created_at.isoformat(),
            }
            for s in songs
        ],
        "total": len(songs),
    }


@user_mgmt_router.get("/sessions")
def list_customer_sessions(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    has_signup = _customer_has_signup()
    has_login = _customer_has_login()
    now = datetime.now(timezone.utc)
    rows = db.execute(
        select(SessionRecord, User.email, UserProfile.display_name)
        .join(User, User.id == SessionRecord.user_id)
        .outerjoin(UserProfile, UserProfile.user_id == User.id)
        .where(
            User.role == "user",
            User.deleted_at.is_(None),
            has_signup,
            has_login,
            SessionRecord.revoked_at.is_(None),
            SessionRecord.expires_at > now,
        )
        .order_by(desc(SessionRecord.created_at))
        .limit(100)
    ).all()
    return {
        "items": [
            {
                "id": str(s.id),
                "email": email,
                "display_name": display_name or email,
                "ip_address": s.ip_address or "unknown",
                "user_agent": s.user_agent or "unknown",
                "created_at": s.created_at.isoformat(),
                "expires_at": s.expires_at.isoformat(),
            }
            for s, email, display_name in rows
        ],
        "total": len(rows),
    }


@user_mgmt_router.get("/security-center")
def customer_security_center(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    has_signup = _customer_has_signup()
    has_login = _customer_has_login()
    eligible = select(User.id).where(User.role == "user", User.deleted_at.is_(None), has_signup, has_login)
    now = datetime.now(timezone.utc)
    active_filter = (
        SessionRecord.user_id.in_(eligible),
        SessionRecord.revoked_at.is_(None),
        SessionRecord.expires_at > now,
    )
    active_session_count = db.scalar(
        select(func.count(SessionRecord.id)).where(*active_filter)
    ) or 0
    active_sessions = db.execute(
        select(SessionRecord, User.email, UserProfile.display_name)
        .join(User, User.id == SessionRecord.user_id)
        .outerjoin(UserProfile, UserProfile.user_id == User.id)
        .where(*active_filter)
        .order_by(desc(SessionRecord.created_at))
        .limit(100)
    ).all()
    recent_events = db.execute(
        select(AuditLog, User.email, UserProfile.display_name)
        .join(User, User.id == AuditLog.actor_user_id)
        .outerjoin(UserProfile, UserProfile.user_id == User.id)
        .where(
            User.role == "user",
            User.deleted_at.is_(None),
            has_signup,
            has_login,
            AuditLog.action.in_(("auth.register", "auth.login", "auth.logout")),
        )
        .order_by(desc(AuditLog.created_at))
        .limit(100)
    ).all()
    total_customers = db.scalar(select(func.count(User.id)).where(User.id.in_(eligible))) or 0
    unverified_customers = db.scalar(
        select(func.count(User.id)).where(User.id.in_(eligible), User.is_verified.is_(False))
    ) or 0
    recent_logins = db.scalar(
        select(func.count(AuditLog.id)).where(
            AuditLog.actor_user_id.in_(eligible),
            AuditLog.action == "auth.login",
            AuditLog.created_at >= now - timedelta(hours=24),
        )
    ) or 0
    return {
        "summary": {
            "customers": int(total_customers),
            "active_sessions": int(active_session_count),
            "logins_last_24h": int(recent_logins),
            "unverified_customers": int(unverified_customers),
        },
        "active_sessions": [
            {
                "id": str(session.id),
                "user_id": str(session.user_id),
                "email": email,
                "display_name": display_name or email,
                "ip_address": session.ip_address or "unknown",
                "user_agent": session.user_agent or "unknown",
                "created_at": session.created_at.isoformat(),
                "expires_at": session.expires_at.isoformat(),
            }
            for session, email, display_name in active_sessions
        ],
        "recent_auth_events": [
            {
                "id": str(event.id),
                "user_id": str(event.actor_user_id),
                "email": email,
                "display_name": display_name or email,
                "action": event.action,
                "ip_address": event.ip_address or "unknown",
                "created_at": event.created_at.isoformat(),
            }
            for event, email, display_name in recent_events
        ],
    }


@user_mgmt_router.post("/security-center/sessions/{session_id}/revoke", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def revoke_customer_security_session(
    session_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    session = db.get(SessionRecord, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Customer session not found.")
    has_signup = _customer_has_signup()
    has_login = _customer_has_login()
    customer = db.scalar(
        select(User).where(User.id == session.user_id, User.role == "user", User.deleted_at.is_(None), has_signup, has_login)
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Studio customer session not found.")
    now = datetime.now(timezone.utc)
    expires_at = session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if session.revoked_at is not None or expires_at <= now:
        raise HTTPException(status_code=409, detail="Customer session is no longer active.")
    session.revoked_at = now
    record_audit_log(
        db,
        action="user_mgmt.session_revoked",
        target_type="customer_session",
        target_id=str(session.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"customer_id": str(customer.id), "email": customer.email},
    )
    db.commit()
    return {"id": str(session.id), "revoked": True}


@user_mgmt_router.get("/restrictions")
def list_user_restrictions(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(SystemSetting).where(SystemSetting.key.like("user_restriction:%"))).all()
    return {"items": [{"id": r.key.split(":", 1)[1], **(r.value_json or {})} for r in rows], "total": len(rows)}


@user_mgmt_router.post("/restrictions", status_code=201, dependencies=[Depends(require_admin), Depends(verify_csrf)])
def create_user_restriction(
    payload: UserRestrictionRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    u = db.scalar(select(User).where(User.id == payload.user_id, User.role == "user"))
    if not u:
        raise HTTPException(status_code=404, detail="Customer user not found.")
    rid = str(uuid.uuid4())
    data = {
        "user_id": str(u.id),
        "email": u.email,
        "restriction_type": payload.restriction_type,
        "reason": payload.reason,
        "created_by": admin.email,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    db.add(SystemSetting(key=f"user_restriction:{rid}", value_json=data, description=f"Restriction for {u.email}"))
    record_audit_log(
        db,
        action="user_mgmt.restriction_added",
        target_type="user",
        target_id=str(u.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=data,
    )
    db.commit()
    return {"id": rid, **data}


# ============================================================================
# 3. EXTENDED ENTERPRISE CONSOLE APIs (Promotions, AI Tools/Workflows/Knowledge,
#    Khmer Benchmark, DB Health, System Resources, Announcements)
# ============================================================================

class SimpleSettingItemRequest(BaseModel):
    slug: str = Field(..., min_length=2, max_length=80)
    title: str = Field(..., min_length=2, max_length=160)
    description: str = Field(default="", max_length=1000)
    metadata: dict[str, Any] = Field(default_factory=dict)


@extended_router.get("/database-health")
def get_database_health(
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    rev = db.execute(text("SELECT version_num FROM alembic_version LIMIT 1")).scalar()
    tables_count = db.execute(
        text("SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")
    ).scalar()
    users_count = db.scalar(select(func.count(User.id))) or 0
    jobs_count = db.scalar(select(func.count(GenerationJob.id))) or 0
    audit_count = db.scalar(select(func.count(AuditLog.id))) or 0
    return {
        "status": "healthy",
        "alembic_revision": rev or "unknown",
        "public_tables_count": int(tables_count or 0),
        "row_counts": {
            "users": int(users_count),
            "generation_jobs": int(jobs_count),
            "audit_logs": int(audit_count),
        },
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }


@extended_router.get("/system-resources")
def get_system_resources(admin: User = Depends(require_super_admin)):
    disk = shutil.disk_usage(".")
    load_avg = os.getloadavg() if hasattr(os, "getloadavg") else (0.0, 0.0, 0.0)
    return {
        "platform": platform.platform(),
        "python_version": platform.python_version(),
        "cpu_count": os.cpu_count() or 1,
        "load_avg_1m": round(load_avg[0], 2),
        "load_avg_5m": round(load_avg[1], 2),
        "disk_total_gb": round(disk.total / (1024**3), 2),
        "disk_used_gb": round(disk.used / (1024**3), 2),
        "disk_free_gb": round(disk.free / (1024**3), 2),
    }


@extended_router.get("/ai-usage")
def get_ai_usage_ledger(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(AiProviderUsageLedger).order_by(desc(AiProviderUsageLedger.created_at)).limit(100)).all()
    execs = db.scalars(select(AiAgentExecution).order_by(desc(AiAgentExecution.created_at)).limit(50)).all()
    return {
        "ledger": [
            {
                "id": str(r.id),
                "domain": r.domain,
                "provider_slug": r.provider_slug,
                "reserved_usd": r.reserved_usd,
                "actual_usd": r.actual_usd,
                "credits_charged": r.credits_charged,
                "status": r.status,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
        "agent_executions": [
            {
                "id": str(e.id),
                "task_mode": e.task_mode,
                "status": e.status,
                "latency_ms": e.latency_ms,
                "estimated_cost_usd": e.estimated_cost_usd,
                "created_at": e.created_at.isoformat(),
            }
            for e in execs
        ],
    }


@extended_router.get("/collections/{namespace}")
def list_namespaced_collection(
    namespace: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    allowed = {"promotions", "announcements", "khmer_benchmark", "deletion_requests", "help_articles"}
    if namespace not in allowed:
        raise HTTPException(status_code=400, detail="Unsupported collection namespace.")
    rows = db.scalars(select(SystemSetting).where(SystemSetting.key.like(f"{namespace}:%"))).all()
    return {"items": [{"id": r.key.split(":", 1)[1], **(r.value_json or {})} for r in rows], "total": len(rows)}


@extended_router.post("/collections/{namespace}", status_code=201, dependencies=[Depends(require_admin), Depends(verify_csrf)])
def create_namespaced_collection_item(
    namespace: str,
    payload: SimpleSettingItemRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    allowed = {"promotions", "announcements", "khmer_benchmark", "deletion_requests", "help_articles"}
    if namespace not in allowed:
        raise HTTPException(status_code=400, detail="Unsupported collection namespace.")
    key = f"{namespace}:{payload.slug.strip().lower()}"
    if db.scalar(select(SystemSetting).where(SystemSetting.key == key)):
        raise HTTPException(status_code=409, detail="Item slug already exists.")
    data = {
        "slug": payload.slug.strip().lower(),
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "metadata": payload.metadata,
        "created_by": admin.email,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    db.add(SystemSetting(key=key, value_json=data, description=f"{namespace} item {payload.title}"))
    record_audit_log(
        db,
        action=f"admin.{namespace}_created",
        target_type=namespace,
        target_id=payload.slug,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"title": payload.title},
    )
    db.commit()
    return {"id": payload.slug.strip().lower(), **data}


class SaveIntegrationVaultRequest(BaseModel):
    enabled: bool = True
    public: dict[str, str] = Field(default_factory=dict)
    secrets: dict[str, str] = Field(default_factory=dict)


class SaveCustomServiceRequest(BaseModel):
    slug: Optional[str] = Field(default=None, max_length=64)
    name: str = Field(..., min_length=2, max_length=80)
    category: str = Field(default="other", max_length=32)
    endpoint_url: str = Field(default="", max_length=300)
    public_key: str = Field(default="", max_length=200)
    api_secret: str = Field(default="", max_length=4096)
    notes: str = Field(default="", max_length=300)
    enabled: bool = True


@extended_router.get("/integrations-vault")
def list_integrations_vault(
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    items = [get_integration_safe_view(db, provider) for provider in DEFAULT_UI_PROVIDERS]
    return {
        "items": items,
        "custom_items": list_custom_services(db),
        "can_edit": resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV) == "super_admin",
    }


@extended_router.post(
    "/integrations-vault/custom",
    status_code=201,
    dependencies=[Depends(require_super_admin), Depends(verify_csrf)],
)
def create_or_update_custom_service(
    payload: SaveCustomServiceRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    item = upsert_custom_service(
        db,
        slug=payload.slug,
        name=payload.name,
        category=payload.category,
        endpoint_url=payload.endpoint_url,
        public_key=payload.public_key,
        api_secret=payload.api_secret,
        notes=payload.notes,
        enabled=payload.enabled,
        actor_email=admin.email,
    )
    record_audit_log(
        db,
        action="admin.custom_service_saved",
        target_type="custom_service",
        target_id=item["slug"],
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"name": item["name"], "category": item["category"], "enabled": item["enabled"]},
    )
    db.commit()
    return item


@extended_router.delete(
    "/integrations-vault/custom/{slug}",
    dependencies=[Depends(require_super_admin), Depends(verify_csrf)],
)
def remove_custom_service(
    slug: str,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    if not delete_custom_service(db, slug):
        raise HTTPException(status_code=404, detail="Custom service not found.")
    record_audit_log(
        db,
        action="admin.custom_service_deleted",
        target_type="custom_service",
        target_id=slug,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"deleted": True, "slug": slug}


@extended_router.put(
    "/integrations-vault/{provider}",
    dependencies=[Depends(require_super_admin), Depends(verify_csrf)],
)
def update_integration_vault(
    provider: str,
    payload: SaveIntegrationVaultRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    if provider not in VAULT_PROVIDERS:
        raise HTTPException(status_code=404, detail="Unsupported integration provider.")
    result = save_integration_vault(
        db,
        provider,
        enabled=payload.enabled,
        public_fields=payload.public,
        secret_fields=payload.secrets,
        actor_email=admin.email,
    )
    record_audit_log(
        db,
        action="admin.integration_vault_updated",
        target_type="integration",
        target_id=provider,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"enabled": payload.enabled, "configured": result["configured"]},
    )
    db.commit()
    return result


@extended_router.delete(
    "/integrations-vault/{provider}",
    dependencies=[Depends(require_super_admin), Depends(verify_csrf)],
)
def delete_integration_vault(
    provider: str,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    if provider not in VAULT_PROVIDERS:
        raise HTTPException(status_code=404, detail="Unsupported integration provider.")
    result = clear_integration_vault(db, provider)
    record_audit_log(
        db,
        action="admin.integration_vault_cleared",
        target_type="integration",
        target_id=provider,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return result


@extended_router.get("/ai-registry-extras")
def get_ai_registry_extras(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    tools = db.scalars(select(AiTool).order_by(AiTool.name.asc())).all()
    workflows = db.scalars(select(AiWorkflow).order_by(AiWorkflow.name.asc())).all()
    knowledge = db.scalars(select(AiKnowledgeSource).order_by(AiKnowledgeSource.title.asc())).all()
    return {
        "tools": [{"id": str(t.id), "slug": t.slug, "name": t.name, "description": t.description, "enabled": t.enabled, "requires_approval": t.requires_approval} for t in tools],
        "workflows": [{"id": str(w.id), "slug": w.slug, "name": w.name, "version": w.version, "enabled": w.enabled, "is_template": w.is_template} for w in workflows],
        "knowledge": [{"id": str(k.id), "slug": k.slug, "title": k.title, "category": k.category, "access_scope": k.access_scope, "version": k.version} for k in knowledge],
    }


@user_mgmt_router.get("/integrations-vault")
def bridge_list_integrations_vault(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    items = [get_integration_safe_view(db, provider) for provider in DEFAULT_UI_PROVIDERS]
    return {"items": items, "custom_items": list_custom_services(db)}


@user_mgmt_router.put("/integrations-vault/{provider}")
def bridge_save_integration_vault(
    provider: str,
    payload: SaveIntegrationVaultRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if provider not in VAULT_PROVIDERS:
        raise HTTPException(status_code=404, detail="Unsupported integration provider.")
    result = save_integration_vault(
        db,
        provider,
        enabled=payload.enabled,
        public_fields=payload.public,
        secret_fields=payload.secrets,
        actor_email=admin.email,
    )
    db.commit()
    try:
        get_settings.cache_clear()
    except Exception:
        pass
    return result


@user_mgmt_router.delete("/integrations-vault/{provider}")
def bridge_delete_integration_vault(
    provider: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if provider not in VAULT_PROVIDERS:
        raise HTTPException(status_code=404, detail="Unsupported integration provider.")
    result = clear_integration_vault(db, provider)
    db.commit()
    try:
        get_settings.cache_clear()
    except Exception:
        pass
    return result


@user_mgmt_router.post("/integrations-vault/test-r2")
def bridge_test_r2(
    payload: Optional[Dict[str, Any]] = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    runtime = resolve_integration_runtime(db, "cloudflare_r2")
    runtime_vals = runtime.get("values") if isinstance(runtime.get("values"), dict) else {}
    vals: Dict[str, Any] = {}
    account_id = str(runtime_vals.get("account_id") or "").strip()
    bucket_name = str(runtime_vals.get("bucket_name") or "").strip()
    access_key_id = str(runtime_vals.get("access_key_id") or "").strip()
    secret_access_key = str(runtime_vals.get("secret_access_key") or "").strip()

    if not all((account_id, bucket_name, access_key_id, secret_access_key)):
        return {
            "connected": False,
            "configured": False,
            "source": runtime.get("source", "not_configured"),
            "detail": "Cloudflare R2 configuration is incomplete.",
            "objects": [],
        }

    try:
        import boto3

        client = boto3.client(
            "s3",
            endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
            aws_access_key_id=access_key_id,
            aws_secret_access_key=secret_access_key,
            region_name="auto",
        )
        objects: list[Dict[str, Any]] = []
        paginator = client.get_paginator("list_objects_v2")
        for page in paginator.paginate(Bucket=bucket_name, Prefix="models/"):
            for obj in page.get("Contents", []):
                key = str(obj.get("Key") or "")
                if key:
                    objects.append({"key": key, "size": int(obj.get("Size", 0))})
        return {
            "connected": True,
            "configured": True,
            "source": runtime.get("source", "dashboard"),
            "detail": "R2 list_objects_v2 succeeded.",
            "objects": sorted(objects, key=lambda item: item["key"]),
        }
    except Exception as exc:
        return {
            "connected": False,
            "configured": True,
            "source": runtime.get("source", "dashboard"),
            "detail": f"R2 connectivity failed: {type(exc).__name__}",
            "objects": [],
        }


@user_mgmt_router.post("/integrations-vault/test-gpu")
def bridge_test_gpu_worker(
    payload: Optional[Dict[str, Any]] = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    import time
    import httpx

    runtime = resolve_integration_runtime(db, "runpod_gpu")
    runtime_vals = runtime.get("values") if isinstance(runtime.get("values"), dict) else {}
    raw_url = str((payload or {}).get("worker_url") or runtime_vals.get("worker_url") or "").strip().rstrip("/")
    shared_secret = str((payload or {}).get("shared_secret") or runtime_vals.get("shared_secret") or "").strip()
    if not raw_url.startswith(("http://", "https://")):
        return {
            "healthy": False,
            "ready": False,
            "worker_url": raw_url,
            "health_status": None,
            "ready_status": None,
            "latency_ms": None,
            "cuda_available": None,
            "gpu_name": None,
            "models_loaded": None,
            "detail": "GPU Worker URL is not configured or must start with http(s)://",
        }

    health_status: Optional[int] = None
    ready_status: Optional[int] = None
    healthy = False
    ready = False
    cuda_available: Optional[bool] = None
    gpu_name: Optional[str] = None
    vram_gb: Optional[float] = None
    models_loaded: Any = None
    checks_payload: Dict[str, Any] = {}
    errors: List[str] = []
    headers: Dict[str, str] = {"X-Worker-Secret": shared_secret} if shared_secret else {}
    t0 = time.perf_counter()

    try:
        from concurrent.futures import ThreadPoolExecutor

        def _probe(path: str):
            with httpx.Client(timeout=8.0, follow_redirects=True, headers=headers) as client:
                return client.get(f"{raw_url}{path}")

        with ThreadPoolExecutor(max_workers=2) as pool:
            f_health = pool.submit(_probe, "/health")
            f_ready = pool.submit(_probe, "/ready")
            try:
                h_resp = f_health.result()
                health_status = h_resp.status_code
                healthy = 200 <= h_resp.status_code < 300
                if healthy:
                    try:
                        h_json = h_resp.json()
                        if isinstance(h_json, dict):
                            if "cuda_available" in h_json:
                                cuda_available = bool(h_json.get("cuda_available"))
                            if h_json.get("gpu_name"):
                                gpu_name = str(h_json.get("gpu_name"))
                            if "models_loaded" in h_json:
                                models_loaded = h_json.get("models_loaded")
                    except Exception:
                        pass
                else:
                    errors.append(f"/health returned HTTP {h_resp.status_code}")
            except Exception as exc:
                errors.append(f"/health failed: {exc}")

            try:
                r_resp = f_ready.result()
                ready_status = r_resp.status_code
                ready = 200 <= r_resp.status_code < 300
                if ready:
                    try:
                        r_json = r_resp.json()
                        if isinstance(r_json, dict):
                            checks = r_json.get("checks") if isinstance(r_json.get("checks"), dict) else {}
                            checks_payload = checks
                            if "ready" in r_json:
                                ready = bool(r_json.get("ready"))
                            if "cuda_available" in checks:
                                cuda_available = bool(checks.get("cuda_available"))
                            elif "cuda_available" in r_json:
                                cuda_available = bool(r_json.get("cuda_available"))
                            if checks.get("gpu_name"):
                                gpu_name = str(checks.get("gpu_name"))
                            elif r_json.get("gpu_name"):
                                gpu_name = str(r_json.get("gpu_name"))
                            if checks.get("vram_total_mb"):
                                vram_gb = round(float(checks["vram_total_mb"]) / 1024.0, 1)
                            if "models_loaded" in r_json:
                                models_loaded = r_json.get("models_loaded")
                    except Exception:
                        pass
                else:
                    errors.append(f"/ready returned HTTP {r_resp.status_code}")
            except Exception as exc:
                errors.append(f"/ready failed: {exc}")
    except Exception as exc:
        errors.append(str(exc))

    latency_ms = int((time.perf_counter() - t0) * 1000)

    return {
        "healthy": healthy,
        "ready": ready,
        "worker_url": raw_url,
        "health_status": health_status,
        "ready_status": ready_status,
        "latency_ms": latency_ms,
        "cuda_available": cuda_available,
        "gpu_name": gpu_name,
        "vram_gb": vram_gb,
        "models_loaded": models_loaded,
        "checks": checks_payload,
        "detail": "GPU Worker connected and ready." if (healthy and ready) else ("; ".join(errors) or "GPU Worker check failed."),
    }
