"""Authentication, RBAC, and CSRF dependencies."""

from __future__ import annotations

import hmac
import json
import uuid
from datetime import datetime, timezone
from typing import Optional
from urllib.request import Request as UrlRequest, urlopen

from fastapi import Cookie, Depends, Header, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.admin_rbac import (
    has_admin_permission,
    resolve_effective_admin_permissions,
    resolve_effective_admin_rbac_role,
)
from app.core.config import get_settings
from app.core.security import decode_access_token, hash_token, verify_csrf_token
from app.db.session import get_db
from app.models.all_models import SessionRecord, User
from app.services.ai_agent_access import AGENT_KEY_PREFIX, authenticate_agent_key

PENDING_APPROVAL_STATUSES = frozenset({"PENDING", "PENDING_APPROVAL"})
SUSPENDED_APPROVAL_STATUSES = frozenset({"SUSPENDED", "DISABLED"})


def assert_customer_account_active_and_approved(user: User) -> None:
    """Enforce server-side customer account status and approval rules."""
    if user.role != "user":
        return
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended or disabled. Please contact support.",
        )
    approval = (getattr(user, "approval_status", "APPROVED") or "APPROVED").strip().upper()
    if approval in PENDING_APPROVAL_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is pending administrator approval.",
        )
    if approval == "REJECTED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account registration was rejected. Please contact support.",
        )
    if approval in SUSPENDED_APPROVAL_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended or disabled. Please contact support.",
        )
    if approval != "APPROVED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not approved for sign-in.",
        )


def _verify_java_admin_session(request: Request, settings) -> Optional[User]:
    """Validate an Admin session cookie against the dedicated Java Spring Boot Admin service.

    Preserves full database isolation: Admin accounts and sessions live exclusively in the
    Java Admin PostgreSQL database and are never queried from or written to the Customer DB.
    """
    admin_base = (getattr(settings, "ADMIN_JAVA_API_URL", "") or "").strip().rstrip("/")
    if not admin_base:
        return None

    host_cookie_name = f"__Host-{settings.ADMIN_COOKIE_NAME}"
    host_cookie = request.cookies.get(host_cookie_name)
    dev_cookie = request.cookies.get(settings.ADMIN_COOKIE_NAME)
    if host_cookie:
        cookie_header = f"{host_cookie_name}={host_cookie}"
    elif dev_cookie:
        cookie_header = f"{settings.ADMIN_COOKIE_NAME}={dev_cookie}"
    else:
        return None

    me_url = f"{admin_base}/admin/auth/me" if admin_base.endswith("/api/v1") else f"{admin_base}/api/v1/admin/auth/me"
    headers = {"Cookie": cookie_header, "Accept": "application/json"}
    ua = request.headers.get("user-agent")
    if ua:
        headers["User-Agent"] = ua
    xff = request.headers.get("x-forwarded-for")
    if xff:
        headers["X-Forwarded-For"] = xff
    elif request.client and request.client.host:
        headers["X-Forwarded-For"] = request.client.host
    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        headers["X-Real-IP"] = real_ip

    try:
        req = UrlRequest(me_url, headers=headers, method="GET")
        with urlopen(req, timeout=2.5) as resp:
            if resp.status != 200:
                return None
            data = json.loads(resp.read().decode("utf-8"))
    except Exception:
        return None

    raw_role = str(data.get("role") or data.get("rbac_role") or "").strip().lower().replace("-", "_").replace(" ", "_")
    if raw_role not in ("admin", "super_admin"):
        return None
    raw_id = data.get("id")
    raw_email = str(data.get("email") or "").strip().lower()
    if not raw_id or not raw_email:
        return None
    try:
        admin_uuid = uuid.UUID(str(raw_id))
    except ValueError:
        return None

    request.state.java_admin_authenticated = True
    request.state.java_admin_role = raw_role
    return User(
        id=admin_uuid,
        email=raw_email,
        password_hash="",
        role="admin",
        is_active=True,
        is_verified=True,
        approval_status="APPROVED",
    )


def _verify_internal_admin_bridge(request: Request, settings) -> Optional[User]:
    """Authenticate signed server-to-server calls from Java Admin Service for user-management ONLY."""
    if not request.url.path.startswith("/api/v1/admin/user-management"):
        return None
    expected = (getattr(settings, "INTERNAL_SERVICE_TOKEN", "") or "").strip()
    provided = (request.headers.get("x-internal-token") or "").strip()
    if not expected or not provided or not hmac.compare_digest(expected, provided):
        return None
    raw_id = (request.headers.get("x-admin-actor-id") or "").strip()
    raw_email = (request.headers.get("x-admin-actor-email") or "").strip().lower()
    raw_role = (request.headers.get("x-admin-actor-role") or "admin").strip().lower().replace("-", "_").replace(" ", "_")
    if raw_role not in ("admin", "super_admin"):
        raw_role = "admin"
    try:
        admin_uuid = uuid.UUID(raw_id) if raw_id else uuid.UUID("00000000-0000-0000-0000-000000000001")
    except ValueError:
        admin_uuid = uuid.UUID("00000000-0000-0000-0000-000000000001")
    request.state.java_admin_authenticated = True
    request.state.java_admin_role = raw_role
    request.state.internal_bridge_authenticated = True
    return User(
        id=admin_uuid,
        email=raw_email or "admin-bridge@musickh.com",
        password_hash="",
        role="admin",
        is_active=True,
        is_verified=True,
        approval_status="APPROVED",
    )


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
    kh_session: Optional[str] = Cookie(default=None),
    kh_admin_session: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
) -> User:
    settings = get_settings()
    is_admin_path = request.url.path.startswith("/api/v1/admin")
    if is_admin_path:
        bridged = _verify_internal_admin_bridge(request, settings)
        if bridged is not None:
            return bridged
    host_prefixed_admin = request.cookies.get(f"__Host-{settings.ADMIN_COOKIE_NAME}")
    admin_cookie = host_prefixed_admin or kh_admin_session

    if is_admin_path:
        # Strict isolation: Admin APIs NEVER accept a normal user kh_session cookie
        token = admin_cookie
    else:
        # Strict isolation: Normal User APIs NEVER accept an admin session cookie
        token = kh_session

    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")

    # External AI assistant keys: Admin API only, scoped, revocable, audited.
    if token.startswith(AGENT_KEY_PREFIX):
        if not is_admin_path:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="AI agent keys may only call Admin API endpoints.")
        return authenticate_agent_key(db, request, token)

    payload = decode_access_token(token, settings.SECRET_KEY)
    if not payload or "sub" not in payload:
        # Fallback for dedicated Java Spring Boot Admin opaque session cookies
        if is_admin_path and admin_cookie:
            java_admin = _verify_java_admin_session(request, settings)
            if java_admin is not None:
                return java_admin
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session token.")
    if is_admin_path:
        if payload.get("role") != "admin" or payload.get("scope") != "admin":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator privileges required.")
    else:
        if payload.get("scope") == "admin":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin sessions cannot access normal user endpoints.")

    sess = db.scalar(
        select(SessionRecord).where(
            SessionRecord.token_hash == hash_token(token),
            SessionRecord.revoked_at.is_(None),
        )
    )
    if not sess:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired or revoked.")
    expires_at = sess.expires_at.replace(tzinfo=timezone.utc) if sess.expires_at.tzinfo is None else sess.expires_at
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired or revoked.")

    user = db.scalar(
        select(User).where(User.id == uuid.UUID(payload["sub"]), User.deleted_at.is_(None))
    )
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account inactive or not found.")
    if not is_admin_path:
        assert_customer_account_active_and_approved(user)

    request.state.session_id = str(sess.id)
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator privileges required.")
    return user


def require_approved_user(user: User = Depends(get_current_user)) -> User:
    """Enforce server-side account approval before executing protected AI operations."""
    assert_customer_account_active_and_approved(user)
    return user


def require_super_admin(
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> User:
    if getattr(request.state, "auth_via_agent_key", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Admin operations cannot be performed with AI agent keys.",
        )
    if getattr(request.state, "java_admin_authenticated", False):
        if getattr(request.state, "java_admin_role", "") != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Super Admin privileges required for this operation.",
            )
        return admin
    settings = get_settings()
    effective_role = resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV)
    if effective_role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Admin privileges required for this operation.",
        )
    return admin


def require_permission(category: str, action: str = "view"):
    """Granular RBAC dependency checking verified server-side role permissions."""
    def _dep(
        admin: User = Depends(require_admin),
        db: Session = Depends(get_db),
    ) -> User:
        settings = get_settings()
        perms = resolve_effective_admin_permissions(db, admin, settings.APP_ENV)
        if not has_admin_permission(perms, category, action):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing required permission '{category}:{action}'.",
            )
        return admin

    return _dep


def verify_csrf(
    request: Request,
    db: Session = Depends(get_db),
    x_csrf_token: Optional[str] = Header(default=None),
) -> None:
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    # Signed server-to-server internal bridge calls are exempt from browser cookie CSRF
    if getattr(request.state, "internal_bridge_authenticated", False):
        return
    # Bearer-token API clients are exempt from cookie CSRF; cookie sessions require X-CSRF-Token
    auth_header = request.headers.get("authorization", "")
    if auth_header.lower().startswith("bearer "):
        return
    settings = get_settings()
    is_admin_path = request.url.path.startswith("/api/v1/admin")
    host_prefixed_admin = request.cookies.get(f"__Host-{settings.ADMIN_COOKIE_NAME}")
    admin_cookie = host_prefixed_admin or request.cookies.get(settings.ADMIN_COOKIE_NAME)
    user_cookie = request.cookies.get("kh_session")
    active_cookie = admin_cookie if is_admin_path else user_cookie
    if not active_cookie:
        return

    # Dedicated Java Spring Boot Admin sessions use the kh_admin_csrf double-submit cookie
    if is_admin_path and getattr(request.state, "java_admin_authenticated", False):
        java_csrf_cookie = request.cookies.get("kh_admin_csrf")
        if (
            not x_csrf_token
            or not java_csrf_cookie
            or not hmac.compare_digest(java_csrf_cookie, x_csrf_token)
        ):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid or missing CSRF token.")
        return

    session_id = getattr(request.state, "session_id", "")
    if not session_id:
        sess = db.scalar(
            select(SessionRecord).where(
                SessionRecord.token_hash == hash_token(active_cookie),
                SessionRecord.revoked_at.is_(None),
            )
        )
        if sess:
            session_id = str(sess.id)
            request.state.session_id = session_id

    if not x_csrf_token or not session_id or not verify_csrf_token(x_csrf_token, session_id, settings.CSRF_SECRET_KEY):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid or missing CSRF token.")
