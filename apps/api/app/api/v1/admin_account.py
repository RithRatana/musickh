"""Admin Account Center APIs (15-section authenticated self-service & security controls).

Backed strictly by real database records (`users`, `user_profiles`, `sessions`,
`audit_logs`, `system_settings`). Never returns passwords, full secrets, TOTP
seeds after setup, recovery codes after issuance, or raw API tokens after creation.
"""

from __future__ import annotations

import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.v1.deps import require_admin, verify_csrf
from app.core.security import hash_password, hash_token, verify_password
from app.db.session import get_db
from app.models.all_models import AuditLog, SessionRecord, SystemSetting, User, UserProfile
from app.services.audit import record_audit_log

router = APIRouter(prefix="/admin/account", tags=["admin-account-center"])

LOGIN_HISTORY_ACTIONS = (
    "admin.login_success",
    "admin.login_failure",
    "admin.auth_lockout",
    "admin.logout",
)


class ProfileUpdateRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    bio: Optional[str] = Field(default=None, max_length=500)
    preferred_language: Optional[str] = Field(default=None, pattern=r"^(km|en)$")
    preferred_theme: Optional[str] = Field(default=None, pattern=r"^(light|dark)$")


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=256)
    new_password: str = Field(..., min_length=10, max_length=256)
    revoke_other_sessions: bool = True


class CreatePatRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    scopes: List[str] = Field(default_factory=lambda: ["overview.read"])
    expires_in_days: int = Field(default=30, ge=1, le=365)
    current_password: str = Field(..., min_length=1, max_length=256)


class RegenerateRecoveryRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=256)


class PreferencesUpdateRequest(BaseModel):
    preferred_language: Optional[str] = Field(default=None, pattern=r"^(km|en)$")
    preferred_theme: Optional[str] = Field(default=None, pattern=r"^(light|dark)$")
    compact_tables: Optional[bool] = None
    timezone: Optional[str] = Field(default=None, max_length=64)
    auto_refresh_seconds: Optional[int] = Field(default=None, ge=0, le=300)


class NotificationPrefsRequest(BaseModel):
    security_alerts: bool = True
    failed_login_alerts: bool = True
    budget_threshold_alerts: bool = True
    system_health_alerts: bool = True
    approval_requests: bool = True
    digest_frequency: str = Field(default="realtime", pattern=r"^(realtime|daily|weekly|off)$")


def _validate_strong_password(pw: str) -> None:
    if len(pw) < 10:
        raise HTTPException(status_code=400, detail="New password must be at least 10 characters.")
    if not any(c.isupper() for c in pw) or not any(c.islower() for c in pw) or not any(c.isdigit() for c in pw):
        raise HTTPException(
            status_code=400,
            detail="New password must include uppercase, lowercase, and at least one digit.",
        )


def _get_or_init_setting(db: Session, key: str, default_val: dict[str, Any], desc_text: str) -> SystemSetting:
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if row is None:
        row = SystemSetting(key=key, value_json=default_val, description=desc_text)
        db.add(row)
        db.flush()
    return row


@router.get("/overview")
def account_overview(
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == admin.id))
    rbac_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"rbac_assign:{admin.id}"))
    mfa_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_mfa:{admin.id}"))
    prefs_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_prefs:{admin.id}"))
    notif_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_notif:{admin.id}"))
    pat_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_pat:{admin.id}"))

    now = datetime.now(timezone.utc)
    active_sessions = db.scalars(
        select(SessionRecord).where(
            SessionRecord.user_id == admin.id,
            SessionRecord.revoked_at.is_(None),
            SessionRecord.expires_at > now,
        )
    ).all()

    last_login = db.scalar(
        select(AuditLog)
        .where(AuditLog.actor_user_id == admin.id, AuditLog.action == "admin.login_success")
        .order_by(desc(AuditLog.created_at))
        .limit(1)
    )

    mfa_json = mfa_row.value_json if mfa_row and isinstance(mfa_row.value_json, dict) else {}
    mfa_enabled = bool(mfa_json.get("enabled"))
    recovery_remaining = len(mfa_json.get("recovery_hashes", [])) if mfa_enabled else 0
    devices = mfa_json.get("devices", []) if mfa_enabled else []
    if mfa_enabled and not devices:
        devices = [{"id": "primary-totp", "label": "Primary Authenticator App (TOTP)", "added_at": mfa_json.get("enabled_at")}]

    pat_list = (pat_row.value_json.get("tokens", []) if pat_row and isinstance(pat_row.value_json, dict) else [])
    active_pat_count = sum(1 for t in pat_list if not t.get("revoked_at"))

    return {
        "user": {
            "id": str(admin.id),
            "email": admin.email,
            "role": admin.role,
            "rbac_role": rbac_row.value_json.get("role_slug", "super_admin") if rbac_row else "super_admin",
            "is_active": admin.is_active,
            "is_verified": admin.is_verified,
            "created_at": admin.created_at.isoformat(),
            "display_name": profile.display_name if profile else admin.email,
            "bio": profile.bio if profile else "",
            "preferred_language": profile.preferred_language if profile else "km",
            "preferred_theme": profile.preferred_theme if profile else "dark",
        },
        "security": {
            "mfa_enabled": mfa_enabled,
            "recovery_codes_remaining": recovery_remaining,
            "authenticator_devices": devices,
            "active_sessions_count": len(active_sessions),
            "active_tokens_count": active_pat_count,
            "current_session_id": getattr(request.state, "session_id", ""),
            "last_login_at": last_login.created_at.isoformat() if last_login else None,
            "last_login_ip": last_login.ip_address if last_login else None,
        },
        "preferences": prefs_row.value_json if prefs_row and isinstance(prefs_row.value_json, dict) else {
            "compact_tables": False,
            "timezone": "Asia/Phnom_Penh",
            "auto_refresh_seconds": 0,
        },
        "notifications": notif_row.value_json if notif_row and isinstance(notif_row.value_json, dict) else {
            "security_alerts": True,
            "failed_login_alerts": True,
            "budget_threshold_alerts": True,
            "system_health_alerts": True,
            "approval_requests": True,
            "digest_frequency": "realtime",
        },
    }


@router.patch("/profile", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def update_account_profile(
    payload: ProfileUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == admin.id))
    if profile is None:
        profile = UserProfile(user_id=admin.id, display_name=admin.email)
        db.add(profile)

    if payload.display_name is not None:
        profile.display_name = payload.display_name.strip()
    if payload.bio is not None:
        profile.bio = payload.bio.strip()
    if payload.preferred_language is not None:
        profile.preferred_language = payload.preferred_language
    if payload.preferred_theme is not None:
        profile.preferred_theme = payload.preferred_theme

    record_audit_log(
        db,
        action="admin.profile_updated",
        target_type="admin_account",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"display_name": profile.display_name, "language": profile.preferred_language, "theme": profile.preferred_theme},
    )
    db.commit()
    return {
        "updated": True,
        "display_name": profile.display_name,
        "bio": profile.bio,
        "preferred_language": profile.preferred_language,
        "preferred_theme": profile.preferred_theme,
    }


@router.post("/change-password", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def change_admin_password(
    payload: ChangePasswordRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, admin.password_hash):
        record_audit_log(
            db,
            action="admin.password_change_failed",
            target_type="admin_account",
            target_id=str(admin.id),
            actor_user_id=admin.id,
            ip_address=request.client.host if request.client else None,
            details={"reason": "invalid_current_password"},
        )
        db.commit()
        raise HTTPException(status_code=401, detail="Current password is incorrect.")

    _validate_strong_password(payload.new_password)
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="New password must differ from current password.")

    admin.password_hash = hash_password(payload.new_password)

    revoked_count = 0
    if payload.revoke_other_sessions:
        current_sid = getattr(request.state, "session_id", "")
        now = datetime.now(timezone.utc)
        for s in db.scalars(
            select(SessionRecord).where(
                SessionRecord.user_id == admin.id,
                SessionRecord.revoked_at.is_(None),
            )
        ).all():
            if str(s.id) != current_sid:
                s.revoked_at = now
                revoked_count += 1

    record_audit_log(
        db,
        action="admin.password_changed",
        target_type="admin_account",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"revoked_other_sessions": revoked_count},
    )
    db.commit()
    return {"changed": True, "revoked_other_sessions": revoked_count}


@router.get("/sessions")
def list_my_sessions(
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    current_sid = getattr(request.state, "session_id", "")
    rows = db.scalars(
        select(SessionRecord)
        .where(
            SessionRecord.user_id == admin.id,
            SessionRecord.revoked_at.is_(None),
            SessionRecord.expires_at > now,
        )
        .order_by(desc(SessionRecord.created_at))
    ).all()
    return {
        "items": [
            {
                "id": str(s.id),
                "is_current": str(s.id) == current_sid,
                "ip_address": s.ip_address or "unknown",
                "user_agent": s.user_agent or "unknown",
                "created_at": s.created_at.isoformat(),
                "expires_at": s.expires_at.isoformat(),
            }
            for s in rows
        ],
        "total": len(rows),
    }


@router.post("/sessions/{session_id}/revoke", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def revoke_my_session(
    session_id: str,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        sid = uuid.UUID(session_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid session_id.")

    sess = db.scalar(
        select(SessionRecord).where(SessionRecord.id == sid, SessionRecord.user_id == admin.id)
    )
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found.")

    sess.revoked_at = datetime.now(timezone.utc)
    record_audit_log(
        db,
        action="admin.session_revoked",
        target_type="session",
        target_id=str(sess.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"revoked": True, "session_id": str(sess.id)}


@router.post("/sessions/revoke-others", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def revoke_other_sessions(
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    current_sid = getattr(request.state, "session_id", "")
    now = datetime.now(timezone.utc)
    count = 0
    for s in db.scalars(
        select(SessionRecord).where(
            SessionRecord.user_id == admin.id,
            SessionRecord.revoked_at.is_(None),
        )
    ).all():
        if str(s.id) != current_sid:
            s.revoked_at = now
            count += 1
    record_audit_log(
        db,
        action="admin.sessions_revoked_others",
        target_type="admin_account",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"revoked_count": count},
    )
    db.commit()
    return {"revoked_count": count}


@router.get("/login-history")
def my_login_history(
    limit: int = Query(default=50, ge=1, le=200),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(AuditLog)
        .where(
            AuditLog.actor_user_id == admin.id,
            AuditLog.action.in_(LOGIN_HISTORY_ACTIONS),
        )
        .order_by(desc(AuditLog.created_at))
        .limit(limit)
    ).all()
    return {
        "items": [
            {
                "id": str(r.id),
                "action": r.action,
                "ip_address": r.ip_address or "unknown",
                "details": r.details_json or {},
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
        "total": len(rows),
    }


@router.get("/activity-logs")
def my_activity_logs(
    limit: int = Query(default=50, ge=1, le=200),
    action: Optional[str] = Query(default=None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    stmt = select(AuditLog).where(AuditLog.actor_user_id == admin.id)
    if action and action.strip():
        stmt = stmt.where(AuditLog.action.ilike(f"%{action.strip()}%"))
    rows = db.scalars(stmt.order_by(desc(AuditLog.created_at)).limit(limit)).all()
    return {
        "items": [
            {
                "id": str(r.id),
                "action": r.action,
                "target_type": r.target_type,
                "target_id": r.target_id,
                "ip_address": r.ip_address or "unknown",
                "details": r.details_json or {},
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
        "total": len(rows),
    }


@router.get("/tokens")
def list_personal_tokens(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_pat:{admin.id}"))
    raw_tokens = row.value_json.get("tokens", []) if row and isinstance(row.value_json, dict) else []
    # Never return token_hash or raw secret — only safe metadata & prefix hint
    safe_items = [
        {
            "id": t["id"],
            "name": t["name"],
            "token_hint": t["token_hint"],
            "scopes": t.get("scopes", []),
            "created_at": t["created_at"],
            "expires_at": t["expires_at"],
            "revoked_at": t.get("revoked_at"),
        }
        for t in raw_tokens
    ]
    return {"items": safe_items, "total": len(safe_items)}


@router.post("/tokens", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin), Depends(verify_csrf)])
def create_personal_token(
    payload: CreatePatRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, admin.password_hash):
        raise HTTPException(status_code=401, detail="Password re-authentication failed.")

    raw_token = f"mkh_adm_{secrets.token_urlsafe(32)}"
    token_hint = f"{raw_token[:12]}...{raw_token[-4:]}"
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(days=payload.expires_in_days)
    token_id = str(uuid.uuid4())

    row = _get_or_init_setting(db, f"admin_pat:{admin.id}", {"tokens": []}, "Admin personal access tokens (hashed)")
    tokens = list(row.value_json.get("tokens", [])) if isinstance(row.value_json, dict) else []
    tokens.insert(
        0,
        {
            "id": token_id,
            "name": payload.name.strip(),
            "token_hash": hash_token(raw_token),
            "token_hint": token_hint,
            "scopes": payload.scopes,
            "created_at": now.isoformat(),
            "expires_at": expires_at.isoformat(),
            "revoked_at": None,
        },
    )
    row.value_json = {"tokens": tokens}

    record_audit_log(
        db,
        action="admin.pat_created",
        target_type="admin_pat",
        target_id=token_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"name": payload.name.strip(), "scopes": payload.scopes, "token_hint": token_hint},
    )
    db.commit()
    return {
        "id": token_id,
        "name": payload.name.strip(),
        "token": raw_token,  # Shown ONCE on creation; never stored in plaintext or returned again
        "token_hint": token_hint,
        "scopes": payload.scopes,
        "expires_at": expires_at.isoformat(),
    }


@router.delete("/tokens/{token_id}", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def revoke_personal_token(
    token_id: str,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_pat:{admin.id}"))
    if not row or not isinstance(row.value_json, dict):
        raise HTTPException(status_code=404, detail="Token not found.")
    tokens = list(row.value_json.get("tokens", []))
    found = False
    for t in tokens:
        if t.get("id") == token_id:
            t["revoked_at"] = datetime.now(timezone.utc).isoformat()
            found = True
            break
    if not found:
        raise HTTPException(status_code=404, detail="Token not found.")
    row.value_json = {"tokens": tokens}
    record_audit_log(
        db,
        action="admin.pat_revoked",
        target_type="admin_pat",
        target_id=token_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"revoked": True, "id": token_id}


@router.post("/mfa/regenerate-recovery-codes", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def regenerate_recovery_codes(
    payload: RegenerateRecoveryRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, admin.password_hash):
        raise HTTPException(status_code=401, detail="Password re-authentication failed.")

    mfa_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_mfa:{admin.id}"))
    if not mfa_row or not isinstance(mfa_row.value_json, dict) or not mfa_row.value_json.get("enabled"):
        raise HTTPException(status_code=400, detail="Enable Two-Factor Authentication before generating recovery codes.")

    plain_codes = [f"{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}" for _ in range(8)]
    hashed_codes = [hashlib.sha256(c.encode("utf-8")).hexdigest() for c in plain_codes]
    updated = dict(mfa_row.value_json)
    updated["recovery_hashes"] = hashed_codes
    mfa_row.value_json = updated

    record_audit_log(
        db,
        action="admin.mfa_recovery_regenerated",
        target_type="admin_mfa",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"recovery_codes": plain_codes, "count": len(plain_codes)}


@router.put("/preferences", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def save_preferences(
    payload: PreferencesUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == admin.id))
    if profile:
        if payload.preferred_language is not None:
            profile.preferred_language = payload.preferred_language
        if payload.preferred_theme is not None:
            profile.preferred_theme = payload.preferred_theme

    row = _get_or_init_setting(db, f"admin_prefs:{admin.id}", {}, "Admin account preferences")
    prefs = dict(row.value_json) if isinstance(row.value_json, dict) else {}
    if payload.compact_tables is not None:
        prefs["compact_tables"] = payload.compact_tables
    if payload.timezone is not None:
        prefs["timezone"] = payload.timezone
    if payload.auto_refresh_seconds is not None:
        prefs["auto_refresh_seconds"] = payload.auto_refresh_seconds
    row.value_json = prefs

    record_audit_log(
        db,
        action="admin.preferences_updated",
        target_type="admin_account",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=prefs,
    )
    db.commit()
    return {"saved": True, "preferences": prefs}


@router.put("/notifications", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def save_notification_preferences(
    payload: NotificationPrefsRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = _get_or_init_setting(db, f"admin_notif:{admin.id}", {}, "Admin notification preferences")
    data = payload.model_dump()
    row.value_json = data
    record_audit_log(
        db,
        action="admin.notifications_updated",
        target_type="admin_account",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=data,
    )
    db.commit()
    return {"saved": True, "notifications": data}
