"""Authentication, RBAC, and CSRF dependencies."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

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


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
    kh_session: Optional[str] = Cookie(default=None),
    kh_admin_session: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
) -> User:
    settings = get_settings()
    is_admin_path = request.url.path.startswith("/api/v1/admin")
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

    request.state.session_id = str(sess.id)
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator privileges required.")
    return user


def require_approved_user(user: User = Depends(get_current_user)) -> User:
    """Enforce server-side account approval before executing protected AI operations."""
    if user.role == "user" and getattr(user, "approval_status", "APPROVED") != "APPROVED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is pending administrator approval.",
        )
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
