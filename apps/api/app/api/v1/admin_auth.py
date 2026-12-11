"""Dedicated High-Security Admin Authentication API.

Provides:
- Separate Admin login (/api/v1/admin/auth/login) with server-side role verification
- Progressive brute-force temporary lockout (non-permanent, prevents DoS)
- Real RFC 6238 TOTP MFA enrollment, verification, and SHA-256 hashed one-time recovery codes
- Strict host-only Admin session cookies (__Host-kh_admin_session in prod, kh_admin_session in dev)
- Dedicated Admin /me, /logout, and Admin password recovery (/recovery/request & /recovery/confirm)
- Full security audit logging without ever logging passwords, tokens, or MFA secrets
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import struct
import time
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.deps import require_admin, verify_csrf
from app.core.admin_rbac import resolve_effective_admin_permissions, resolve_effective_admin_rbac_role
from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    generate_csrf_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.db.session import get_db
from app.models.all_models import SessionRecord, SystemSetting, User, UserProfile
from app.services.audit import record_audit_log

router = APIRouter(prefix="/admin/auth", tags=["Admin Authentication"])

# In-memory brute-force lockout tracker: key -> (fail_count, lock_until_epoch)
_ADMIN_LOCKOUTS: Dict[str, Tuple[int, float]] = {}
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_WINDOW_SECONDS = 900  # 15 minutes temporary lockout


def _admin_cookie_name(settings) -> str:
    name = settings.ADMIN_COOKIE_NAME
    if settings.COOKIE_SECURE and not name.startswith("__Host-"):
        return f"__Host-{name}"
    return name


def _check_lockout(key: str) -> Optional[int]:
    entry = _ADMIN_LOCKOUTS.get(key)
    if not entry:
        return None
    count, lock_until = entry
    now = time.time()
    if lock_until > now:
        return int(lock_until - now)
    if lock_until > 0 and lock_until <= now:
        _ADMIN_LOCKOUTS.pop(key, None)
    return None


def _record_failed_attempt(key: str) -> Tuple[int, bool]:
    now = time.time()
    count, _ = _ADMIN_LOCKOUTS.get(key, (0, 0.0))
    count += 1
    locked = count >= MAX_FAILED_ATTEMPTS
    lock_until = (now + LOCKOUT_WINDOW_SECONDS) if locked else 0.0
    _ADMIN_LOCKOUTS[key] = (count, lock_until)
    return count, locked


def _clear_lockout(key: str) -> None:
    _ADMIN_LOCKOUTS.pop(key, None)


# --- RFC 6238 TOTP Implementation (Pure Python, Zero Extra Dependencies) ---
def generate_totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def compute_totp(secret_b32: str, for_time: Optional[int] = None, step: int = 30, digits: int = 6) -> str:
    padded = secret_b32.upper() + "=" * ((8 - len(secret_b32) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    counter = int((time.time() if for_time is None else for_time) // step)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(code_int % (10**digits)).zfill(digits)


def verify_totp(secret_b32: str, code: str, window: int = 1) -> bool:
    cleaned = code.strip().replace(" ", "")
    if not cleaned.isdigit() or len(cleaned) != 6:
        return False
    now = int(time.time())
    for offset in range(-window, window + 1):
        expected = compute_totp(secret_b32, for_time=now + offset * 30)
        if hmac.compare_digest(expected, cleaned):
            return True
    return False


class AdminLoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=1, max_length=128)
    remember_session: bool = False
    totp_code: Optional[str] = Field(default=None, max_length=16)
    recovery_code: Optional[str] = Field(default=None, max_length=32)


class AdminMfaVerifyRequest(BaseModel):
    totp_code: str = Field(min_length=6, max_length=10)


class AdminRecoveryRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)


class AdminRecoveryConfirmRequest(BaseModel):
    token: str = Field(min_length=16, max_length=128)
    new_password: str = Field(min_length=10, max_length=128)


@router.post("/login")
def admin_login(
    body: AdminLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    settings = get_settings()
    email = body.email.lower().strip()
    client_ip = request.client.host if request.client else "unknown"
    lock_key = f"{email}:{client_ip}"

    remaining_lock = _check_lockout(lock_key)
    if remaining_lock is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed admin sign-in attempts. Try again in {max(1, remaining_lock // 60)} minute(s).",
        )

    # Admin login strictly authenticates role='admin' identities only
    user = db.scalar(
        select(User).where(User.email == email, User.role == "admin", User.deleted_at.is_(None))
    )
    # Generic error for non-existent, wrong password, or non-admin to prevent account enumeration
    if not user or user.role != "admin" or not verify_password(body.password, user.password_hash):
        attempts, locked = _record_failed_attempt(lock_key)
        record_audit_log(
            db,
            action="admin.auth_lockout" if locked else "admin.login_failure",
            target_type="admin_auth",
            target_id=str(user.id) if user else email[:64],
            actor_user_id=user.id if user else None,
            ip_address=client_ip,
            details={"attempts": attempts, "locked": locked, "user_agent": request.headers.get("user-agent", "")[:160]},
        )
        db.commit()
        if locked:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Account temporarily locked due to repeated failed sign-in attempts. Try again in 15 minutes.",
            )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid administrator credentials.")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator account is suspended.")

    # Check if TOTP MFA is enabled for this Admin
    mfa_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_mfa:{user.id}"))
    if mfa_row and isinstance(mfa_row.value_json, dict) and mfa_row.value_json.get("enabled"):
        secret_b32 = str(mfa_row.value_json.get("secret", ""))
        recovery_hashes: List[str] = list(mfa_row.value_json.get("recovery_hashes", []))
        if not body.totp_code and not body.recovery_code:
            return {"mfa_required": True, "message": "Authenticator verification code required."}

        mfa_ok = False
        used_recovery = False
        if body.totp_code and verify_totp(secret_b32, body.totp_code):
            mfa_ok = True
        elif body.recovery_code:
            rc_hash = hash_token(body.recovery_code.strip().upper())
            if rc_hash in recovery_hashes:
                recovery_hashes.remove(rc_hash)
                mfa_row.value_json = {**mfa_row.value_json, "recovery_hashes": recovery_hashes}
                mfa_ok = True
                used_recovery = True

        if not mfa_ok:
            attempts, locked = _record_failed_attempt(lock_key)
            record_audit_log(
                db,
                action="admin.mfa_failure",
                target_type="admin_auth",
                target_id=str(user.id),
                actor_user_id=user.id,
                ip_address=client_ip,
                details={"attempts": attempts, "locked": locked},
            )
            db.commit()
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid MFA verification code.")
        if used_recovery:
            record_audit_log(
                db,
                action="admin.mfa_recovery_code_used",
                target_type="admin_auth",
                target_id=str(user.id),
                actor_user_id=user.id,
                ip_address=client_ip,
            )

    _clear_lockout(lock_key)

    # Session fixation protection: revoke any existing admin session cookie
    cookie_key = _admin_cookie_name(settings)
    for old_name in (cookie_key, settings.ADMIN_COOKIE_NAME):
        old_tok = request.cookies.get(old_name)
        if old_tok:
            old_sess = db.scalar(
                select(SessionRecord).where(
                    SessionRecord.token_hash == hash_token(old_tok),
                    SessionRecord.revoked_at.is_(None),
                )
            )
            if old_sess:
                old_sess.revoked_at = datetime.now(timezone.utc)

    ttl_hours = 24 if body.remember_session else 8
    token = create_access_token(
        subject=str(user.id),
        role="admin",
        secret_key=settings.SECRET_KEY,
        expires_minutes=ttl_hours * 60,
        extra={"scope": "admin"},
    )
    expires_at = datetime.now(timezone.utc) + timedelta(hours=ttl_hours)
    sess = SessionRecord(
        user_id=user.id,
        token_hash=hash_token(token),
        ip_address=client_ip,
        user_agent=request.headers.get("user-agent", "")[:500],
        expires_at=expires_at,
    )
    db.add(sess)
    db.flush()

    csrf_token = generate_csrf_token(str(sess.id), settings.CSRF_SECRET_KEY)
    # Host-only cookie (domain=None), HttpOnly, Secure in prod, SameSite=Strict in prod
    response.set_cookie(
        key=cookie_key,
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="strict" if settings.COOKIE_SECURE else "lax",
        max_age=ttl_hours * 3600,
        path="/",
    )

    rbac_role = resolve_effective_admin_rbac_role(db, user, settings.APP_ENV)

    record_audit_log(
        db,
        action="admin.login_success",
        target_type="admin_auth",
        target_id=str(user.id),
        actor_user_id=user.id,
        ip_address=client_ip,
        details={"rbac_role": rbac_role, "ttl_hours": ttl_hours},
    )
    db.commit()

    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    return {
        "mfa_required": False,
        "csrf_token": csrf_token,
        "expires_at": expires_at.isoformat(),
        "admin": {
            "id": str(user.id),
            "email": user.email,
            "role": user.role,
            "rbac_role": rbac_role,
            "display_name": profile.display_name if profile else user.email,
        },
    }


@router.get("/me")
def admin_me(request: Request, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    settings = get_settings()
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == admin.id))
    mfa_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_mfa:{admin.id}"))
    rbac_role = resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV)
    permissions = resolve_effective_admin_permissions(db, admin, settings.APP_ENV)
    session_id = getattr(request.state, "session_id", "")
    csrf_token = generate_csrf_token(session_id, settings.CSRF_SECRET_KEY) if session_id else ""
    return {
        "id": str(admin.id),
        "email": admin.email,
        "role": admin.role,
        "rbac_role": rbac_role,
        "permissions": permissions,
        "display_name": profile.display_name if profile else admin.email,
        "mfa_enabled": bool(mfa_row and isinstance(mfa_row.value_json, dict) and mfa_row.value_json.get("enabled")),
        "csrf_token": csrf_token,
    }


@router.post("/logout", dependencies=[Depends(verify_csrf)])
def admin_logout(
    request: Request,
    response: Response,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    cookie_key = _admin_cookie_name(settings)
    for name in (cookie_key, settings.ADMIN_COOKIE_NAME):
        tok = request.cookies.get(name)
        if tok:
            sess = db.scalar(select(SessionRecord).where(SessionRecord.token_hash == hash_token(tok)))
            if sess:
                sess.revoked_at = datetime.now(timezone.utc)
        response.delete_cookie(name, path="/")

    record_audit_log(
        db,
        action="admin.logout",
        target_type="admin_auth",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"message": "Admin session revoked and signed out."}


@router.post("/mfa/enroll", dependencies=[Depends(verify_csrf)])
def enroll_admin_mfa(
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    secret_b32 = generate_totp_secret()
    raw_codes = [f"{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}" for _ in range(8)]
    hashed_codes = [hash_token(c) for c in raw_codes]
    val = {
        "enabled": False,
        "secret": secret_b32,
        "recovery_hashes": hashed_codes,
        "enrolled_at": datetime.now(timezone.utc).isoformat(),
    }
    key = f"admin_mfa:{admin.id}"
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if not row:
        db.add(SystemSetting(key=key, value_json=val, description="Admin TOTP MFA configuration"))
    else:
        row.value_json = val
    record_audit_log(
        db,
        action="admin.mfa_enroll_started",
        target_type="admin_auth",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    otpauth_uri = f"otpauth://totp/MusicKH%20AI%20Admin:{admin.email}?secret={secret_b32}&issuer=MusicKH%20AI%20Admin"
    return {
        "otpauth_uri": otpauth_uri,
        "manual_secret": secret_b32,
        "recovery_codes": raw_codes,
        "enabled": False,
    }


@router.post("/mfa/verify-enable", dependencies=[Depends(verify_csrf)])
def verify_and_enable_admin_mfa(
    body: AdminMfaVerifyRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_mfa:{admin.id}"))
    if not row or not isinstance(row.value_json, dict) or not row.value_json.get("secret"):
        raise HTTPException(status_code=400, detail="Start MFA enrollment first.")
    if not verify_totp(str(row.value_json["secret"]), body.totp_code):
        raise HTTPException(status_code=400, detail="Invalid authenticator code.")
    row.value_json = {**row.value_json, "enabled": True}
    record_audit_log(
        db,
        action="admin.mfa_enabled",
        target_type="admin_auth",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"enabled": True, "message": "TOTP MFA enabled for administrator account."}


@router.post("/recovery/request")
def request_admin_recovery(
    body: AdminRecoveryRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    email = body.email.lower().strip()
    admin = db.scalar(select(User).where(User.email == email, User.role == "admin", User.deleted_at.is_(None)))
    if admin:
        raw_token = secrets.token_urlsafe(32)
        admin.reset_token_hash = hash_token(raw_token)
        admin.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)
        record_audit_log(
            db,
            action="admin.password_recovery_requested",
            target_type="admin_auth",
            target_id=str(admin.id),
            actor_user_id=admin.id,
            ip_address=request.client.host if request.client else None,
        )
        db.commit()
    return {
        "message": "If an authorized administrator account matches that email, a short-lived recovery procedure has been logged for out-of-band verification."
    }


@router.post("/recovery/confirm")
def confirm_admin_recovery(
    body: AdminRecoveryConfirmRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    token_hash = hash_token(body.token.strip())
    admin = db.scalar(
        select(User).where(
            User.reset_token_hash == token_hash,
            User.role == "admin",
            User.deleted_at.is_(None),
        )
    )
    if not admin or not admin.reset_token_expires_at or admin.reset_token_expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Invalid or expired administrator recovery token.")

    admin.password_hash = hash_password(body.new_password)
    admin.reset_token_hash = None
    admin.reset_token_expires_at = None

    # Revoke ALL active sessions for this admin after password reset
    now = datetime.now(timezone.utc)
    for sess in db.scalars(
        select(SessionRecord).where(SessionRecord.user_id == admin.id, SessionRecord.revoked_at.is_(None))
    ).all():
        sess.revoked_at = now

    record_audit_log(
        db,
        action="admin.password_changed_recovery",
        target_type="admin_auth",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"message": "Administrator password updated and all previous sessions revoked."}
