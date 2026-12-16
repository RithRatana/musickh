"""Authentication routes: register, login, logout, me, forgot/reset password, CSRF."""

from __future__ import annotations

import json
import logging
import secrets
import time
from datetime import datetime, timedelta, timezone

from typing import Optional
from urllib.parse import urlencode
from urllib.request import Request as UrlRequest, urlopen

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.deps import (
    PENDING_APPROVAL_STATUSES,
    SUSPENDED_APPROVAL_STATUSES,
    assert_customer_account_active_and_approved,
    get_current_user,
)
from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    generate_csrf_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.db.session import get_db
from app.models.all_models import Account, Credit, CreditTransaction, SessionRecord, User, UserProfile
from app.schemas.common import (
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.services.audit import record_audit_log
from app.services.password_reset_email import send_password_reset_email
from app.services.integrations_vault import resolve_integration_runtime
from app.services.google_oauth import (
    OAUTH_STATE_COOKIE,
    OAUTH_STATE_TTL_SECONDS,
    build_pkce_pair,
    consume_oauth_state,
    exchange_google_code,
    resolve_google_callback_uri,
    resolve_studio_origin,
    sanitize_studio_callback_path,
    sign_oauth_state_cookie,
    store_oauth_state,
    verify_google_id_token,
    verify_oauth_state_cookie,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _is_admin_origin(request: Request) -> bool:
    origin = (request.headers.get("origin") or request.headers.get("host") or "").lower()
    return "://admin." in origin or origin.startswith("admin.")


def _resolve_user_cookie_domain(request: Request, settings) -> str | None:
    return settings.USER_COOKIE_DOMAIN or None


def _issue_session(db: Session, user: User, request: Request, response: Response) -> dict:
    settings = get_settings()
    # Session fixation protection: revoke any pre-existing session cookie before issuing a new one
    for old_cookie in (settings.ADMIN_COOKIE_NAME, "kh_session"):
        old_token = request.cookies.get(old_cookie)
        if old_token:
            old_sess = db.scalar(
                select(SessionRecord).where(
                    SessionRecord.token_hash == hash_token(old_token),
                    SessionRecord.revoked_at.is_(None),
                )
            )
            if old_sess:
                old_sess.revoked_at = datetime.now(timezone.utc)

    token = create_access_token(
        subject=str(user.id),
        role=user.role,
        secret_key=settings.SECRET_KEY,
        expires_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
    )
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.SESSION_EXPIRE_DAYS)
    sess = SessionRecord(
        user_id=user.id,
        token_hash=hash_token(token),
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent", "")[:500],
        expires_at=expires_at,
    )
    db.add(sess)
    db.flush()

    csrf_token = generate_csrf_token(str(sess.id), settings.CSRF_SECRET_KEY)
    is_admin_console = user.role == "admin" and _is_admin_origin(request)

    if is_admin_console:
        # Admin authentication uses a dedicated host-only cookie (never shared across subdomains)
        response.set_cookie(
            key=settings.ADMIN_COOKIE_NAME,
            value=token,
            httponly=True,
            secure=settings.COOKIE_SECURE,
            samesite="strict" if settings.COOKIE_SECURE else settings.COOKIE_SAMESITE,
            max_age=settings.SESSION_EXPIRE_DAYS * 86400,
            path="/",
        )
    else:
        cookie_kwargs: dict = {
            "key": "kh_session",
            "value": token,
            "httponly": True,
            "secure": settings.COOKIE_SECURE,
            "samesite": settings.COOKIE_SAMESITE,
            "max_age": settings.SESSION_EXPIRE_DAYS * 86400,
            "path": "/",
        }
        cookie_domain = _resolve_user_cookie_domain(request, settings)
        if cookie_domain:
            cookie_kwargs["domain"] = cookie_domain
        response.set_cookie(**cookie_kwargs)

    return {"access_token": token, "csrf_token": csrf_token, "expires_at": expires_at.isoformat()}


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    settings = get_settings()
    email = body.email.lower().strip()
    display_name = body.display_name.strip()
    if db.scalar(select(User).where(User.email == email, User.role == "user")):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")

    user = User(
        email=email,
        password_hash=hash_password(body.password),
        role="user",
        is_active=True,
        is_verified=False,
        approval_status="PENDING_APPROVAL",
    )
    db.add(user)
    db.flush()

    db.add(
        UserProfile(
            user_id=user.id,
            display_name=display_name,
            preferred_language=body.preferred_language,
            preferred_theme="dark",
        )
    )
    db.add(Credit(user_id=user.id, balance=100, lifetime_earned=100, lifetime_spent=0))
    db.add(
        CreditTransaction(
            user_id=user.id,
            amount=100,
            balance_after=100,
            tx_type="signup_bonus",
            description="Welcome studio credits",
        )
    )
    # Never issue an authenticated session or cookie to a PENDING_APPROVAL account.
    cookie_domain = _resolve_user_cookie_domain(request, settings)
    if cookie_domain:
        response.delete_cookie("kh_session", path="/", domain=cookie_domain)
    response.delete_cookie("kh_session", path="/")
    record_audit_log(
        db,
        action="auth.register",
        target_type="user",
        target_id=str(user.id),
        actor_user_id=user.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {
        "user": {
            "id": str(user.id),
            "email": user.email,
            "role": user.role,
            "approval_status": user.approval_status,
            "display_name": display_name,
        },
        "pending_approval": True,
        "message": "Your account has been created and is pending administrator approval.",
    }


@router.post("/login")
def login(body: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    email = body.email.lower().strip()
    # Normal User login strictly authenticates role='user' identities only
    user = db.scalar(
        select(User).where(User.email == email, User.role == "user", User.deleted_at.is_(None))
    )
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    # Server-side account status & approval enforcement before any session is issued
    try:
        assert_customer_account_active_and_approved(user)
    except HTTPException as exc:
        approval = (getattr(user, "approval_status", "APPROVED") or "APPROVED").strip().upper()
        if not user.is_active or approval in SUSPENDED_APPROVAL_STATUSES:
            audit_action = "auth.login_denied_suspended"
        elif approval == "REJECTED":
            audit_action = "auth.login_denied_rejected"
        else:
            audit_action = "auth.login_denied_pending"
        record_audit_log(
            db,
            action=audit_action,
            target_type="user",
            target_id=str(user.id),
            actor_user_id=user.id,
            details={"approval_status": approval, "is_active": user.is_active},
            ip_address=request.client.host if request.client else None,
        )
        db.commit()
        raise exc

    session_info = _issue_session(db, user, request, response)
    record_audit_log(
        db,
        action="auth.login",
        target_type="user",
        target_id=str(user.id),
        actor_user_id=user.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    return {
        "user": {
            "id": str(user.id),
            "email": user.email,
            "role": user.role,
            "approval_status": getattr(user, "approval_status", "APPROVED"),
            "display_name": profile.display_name if profile else user.email,
            "preferred_language": profile.preferred_language if profile else "en",
            "preferred_theme": profile.preferred_theme if profile else "dark",
        },
        **session_info,
    }


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    token = request.cookies.get("kh_session")
    if token:
        sess = db.scalar(select(SessionRecord).where(SessionRecord.token_hash == hash_token(token)))
        if sess:
            sess.revoked_at = datetime.now(timezone.utc)
    cookie_domain = _resolve_user_cookie_domain(request, settings)
    if cookie_domain:
        response.delete_cookie("kh_session", path="/", domain=cookie_domain)
    response.delete_cookie("kh_session", path="/")
    record_audit_log(db, action="auth.logout", target_type="user", target_id=str(user.id), actor_user_id=user.id)
    db.commit()
    return {"message": "Logged out successfully."}


@router.get("/me")
def me(request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    settings = get_settings()
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    credit = db.scalar(select(Credit).where(Credit.user_id == user.id))
    session_id = getattr(request.state, "session_id", "")
    csrf_token = generate_csrf_token(session_id, settings.CSRF_SECRET_KEY) if session_id else ""
    return {
        "id": str(user.id),
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active,
        "approval_status": getattr(user, "approval_status", "APPROVED"),
        "display_name": profile.display_name if profile else user.email,
        "bio": profile.bio if profile else "",
        "preferred_language": profile.preferred_language if profile else "en",
        "preferred_theme": profile.preferred_theme if profile else "dark",
        "credits_balance": credit.balance if credit else 0,
        "csrf_token": csrf_token,
    }


@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    user = db.scalar(
        select(User).where(
            User.email == body.email.lower().strip(),
            User.role == "user",
            User.deleted_at.is_(None),
        )
    )
    dev_token = None
    if user:
        raw_token = secrets.token_urlsafe(32)
        user.reset_token_hash = hash_token(raw_token)
        user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(hours=1)
        db.commit()
        if settings.APP_ENV == "development":
            dev_token = raw_token
        else:
            try:
                reset_url = f"{settings.PASSWORD_RESET_URL}#{urlencode({'token': raw_token})}"
                send_password_reset_email(
                    to_email=user.email,
                    reset_url=reset_url,
                    settings=settings,
                )
            except Exception:
                logging.getLogger(__name__).exception("Password reset email delivery failed.")
                user.reset_token_hash = None
                user.reset_token_expires_at = None
                db.commit()
    resp = {"message": "If that email exists, password reset instructions have been generated."}
    if dev_token:
        resp["dev_reset_token"] = dev_token
    return resp


@router.post("/reset-password")
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    token_hash = hash_token(body.token)
    user = db.scalar(
        select(User)
        .where(
            User.reset_token_hash == token_hash,
            User.role == "user",
            User.deleted_at.is_(None),
        )
        .with_for_update()
    )
    if not user or not user.reset_token_expires_at or user.reset_token_expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token.")
    user.password_hash = hash_password(body.new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    record_audit_log(db, action="auth.reset_password", target_type="user", target_id=str(user.id), actor_user_id=user.id)
    db.commit()
    return {"message": "Password reset successfully."}


_DEFAULT_SOCIAL_PROVIDER_POLICY = {
    "enabled": True,
    "showButton": True,
    "allowLogin": True,
    "allowSignUp": True,
}
_SOCIAL_POLICY_CACHE: dict[str, object] = {"expires_at": 0.0, "data": None}


def _default_social_policy() -> dict[str, dict[str, bool]]:
    return {
        "google": dict(_DEFAULT_SOCIAL_PROVIDER_POLICY),
        "apple": dict(_DEFAULT_SOCIAL_PROVIDER_POLICY),
    }


def _normalize_provider_policy(raw: object) -> dict[str, bool]:
    if not isinstance(raw, dict):
        return dict(_DEFAULT_SOCIAL_PROVIDER_POLICY)
    enabled = bool(raw.get("enabled", True))
    if not enabled:
        return {"enabled": False, "showButton": False, "allowLogin": False, "allowSignUp": False}
    return {
        "enabled": True,
        "showButton": bool(raw.get("showButton", True)),
        "allowLogin": bool(raw.get("allowLogin", True)),
        "allowSignUp": bool(raw.get("allowSignUp", True)),
    }


def get_social_login_policy(settings) -> dict[str, dict[str, bool]]:
    """Fetch public social login availability from Java Admin with short TTL caching."""
    now = time.monotonic()
    cached_data = _SOCIAL_POLICY_CACHE.get("data")
    if cached_data is not None and now < float(_SOCIAL_POLICY_CACHE.get("expires_at") or 0.0):
        return cached_data  # type: ignore[return-value]

    admin_base = (getattr(settings, "ADMIN_JAVA_API_URL", "") or "").strip().rstrip("/")
    if not admin_base:
        return _default_social_policy()

    try:
        req = UrlRequest(f"{admin_base}/api/v1/public/auth-settings/social-login", method="GET")
        with urlopen(req, timeout=1.5) as resp:
            if resp.status == 200:
                payload = json.loads(resp.read().decode("utf-8"))
                parsed = {
                    "google": _normalize_provider_policy(payload.get("google")),
                    "apple": _normalize_provider_policy(payload.get("apple")),
                }
                _SOCIAL_POLICY_CACHE["data"] = parsed
                _SOCIAL_POLICY_CACHE["expires_at"] = now + 15.0
                return parsed
    except Exception:
        if cached_data is not None:
            return cached_data  # type: ignore[return-value]
    return _default_social_policy()


def _enforce_social_provider_policy(settings, provider: str, intent: str) -> None:
    if provider not in ("google", "apple"):
        return
    policy = get_social_login_policy(settings).get(provider, _DEFAULT_SOCIAL_PROVIDER_POLICY)
    if not policy["enabled"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"{provider.capitalize()} Sign-In is currently disabled by administrator policy.",
        )
    if intent == "register" and not policy["allowSignUp"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"{provider.capitalize()} Sign-Up is currently disabled by administrator policy.",
        )
    if intent != "register" and not policy["allowLogin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"{provider.capitalize()} Login is currently disabled by administrator policy.",
        )


@router.get("/oauth/providers")
def list_oauth_providers(db: Session = Depends(get_db)):
    """Public availability for Google & Apple social login buttons (never exposes secrets)."""
    settings = get_settings()
    policy = get_social_login_policy(settings)
    google_configured = bool(resolve_integration_runtime(db, "google_oauth", settings=settings)["configured"])
    apple_configured = bool(resolve_integration_runtime(db, "apple_oauth", settings=settings)["configured"])
    return {
        "google": {**policy["google"], "configured": google_configured},
        "apple": {**policy["apple"], "configured": apple_configured},
    }


@router.get("/oauth/{provider}/status")
def oauth_provider_status(provider: str, db: Session = Depends(get_db)):
    settings = get_settings()
    p = provider.lower()
    if p == "google":
        return {"provider": "google", "configured": bool(resolve_integration_runtime(db, "google_oauth", settings=settings)["configured"])}
    if p == "apple":
        return {"provider": "apple", "configured": bool(resolve_integration_runtime(db, "apple_oauth", settings=settings)["configured"])}
    if p == "facebook":
        return {"provider": "facebook", "configured": bool(resolve_integration_runtime(db, "facebook_oauth", settings=settings)["configured"])}
    if p == "discord":
        return {"provider": "discord", "configured": bool(settings.DISCORD_CLIENT_ID and settings.DISCORD_CLIENT_SECRET)}
    raise HTTPException(status_code=400, detail="Unsupported OAuth provider.")


@router.get("/oauth/{provider}/start")
def oauth_start(
    provider: str,
    request: Request,
    callbackUrl: Optional[str] = Query(default="/"),
    intent: str = Query(default="login"),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    p = provider.lower()
    _enforce_social_provider_policy(settings, p, intent.lower().strip())

    if p == "google":
        google_rt = resolve_integration_runtime(db, "google_oauth", settings=settings)
        google_client_id = google_rt["values"].get("client_id", "")
        google_client_secret = google_rt["values"].get("client_secret", "")
        if not google_client_id or not google_client_secret:
            raise HTTPException(
                status_code=501,
                detail="Google Sign-In requires GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in Admin Dashboard or .env",
            )
        safe_callback = sanitize_studio_callback_path(callbackUrl)
        redirect_uri = resolve_google_callback_uri(request, settings)
        state = secrets.token_urlsafe(32)
        nonce = secrets.token_urlsafe(32)
        code_verifier, code_challenge = build_pkce_pair()

        store_oauth_state(
            state,
            {
                "code_verifier": code_verifier,
                "nonce": nonce,
                "callback_path": safe_callback,
                "redirect_uri": redirect_uri,
            },
            settings,
        )

        params = urlencode(
            {
                "client_id": google_client_id,
                "redirect_uri": redirect_uri,
                "response_type": "code",
                "scope": "openid email profile",
                "state": state,
                "nonce": nonce,
                "code_challenge": code_challenge,
                "code_challenge_method": "S256",
                "prompt": "select_account",
            }
        )
        resp = RedirectResponse(f"https://accounts.google.com/o/oauth2/v2/auth?{params}", status_code=302)
        resp.headers["Cache-Control"] = "no-store, private"
        resp.set_cookie(
            key=OAUTH_STATE_COOKIE,
            value=sign_oauth_state_cookie(state, settings.CSRF_SECRET_KEY),
            httponly=True,
            secure=settings.COOKIE_SECURE,
            samesite="lax",
            max_age=OAUTH_STATE_TTL_SECONDS,
            path="/api/v1/auth/oauth",
        )
        return resp

    callback_origin = (settings.API_PUBLIC_URL or settings.FRONTEND_URL).rstrip("/")
    callback = f"{callback_origin}/api/v1/auth/oauth/{p}/callback"
    state = secrets.token_urlsafe(24)

    if p == "facebook":
        fb_rt = resolve_integration_runtime(db, "facebook_oauth", settings=settings)
        fb_app_id = fb_rt["values"].get("app_id", "")
        if not fb_app_id:
            raise HTTPException(status_code=501, detail="Facebook Sign-In requires FACEBOOK_APP_ID & FACEBOOK_APP_SECRET in Admin Dashboard or .env")
        params = urlencode({
            "client_id": fb_app_id,
            "redirect_uri": callback,
            "scope": "email,public_profile",
            "state": state,
        })
        return RedirectResponse(f"https://www.facebook.com/v20.0/dialog/oauth?{params}")

    if p == "discord":
        if not settings.DISCORD_CLIENT_ID or not settings.DISCORD_CLIENT_SECRET:
            raise HTTPException(status_code=501, detail="Discord Sign-In requires DISCORD_CLIENT_ID & DISCORD_CLIENT_SECRET in .env")
        params = urlencode({
            "client_id": settings.DISCORD_CLIENT_ID,
            "redirect_uri": callback,
            "response_type": "code",
            "scope": "identify email",
            "state": state,
        })
        return RedirectResponse(f"https://discord.com/oauth2/authorize?{params}")

    if p == "apple":
        apple_rt = resolve_integration_runtime(db, "apple_oauth", settings=settings)
        apple_client_id = apple_rt["values"].get("client_id", "")
        if not apple_client_id:
            raise HTTPException(status_code=501, detail="Apple Sign-In requires APPLE_CLIENT_ID & APPLE_TEAM_ID in Admin Dashboard or .env")
        params = urlencode({
            "client_id": apple_client_id,
            "redirect_uri": callback,
            "response_type": "code",
            "scope": "name email",
            "response_mode": "form_post",
            "state": state,
        })
        return RedirectResponse(f"https://appleid.apple.com/auth/authorize?{params}")

    raise HTTPException(status_code=400, detail="Unsupported OAuth provider.")


@router.get("/oauth/google/callback")
def google_oauth_callback(
    request: Request,
    code: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    error: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    studio_origin = resolve_studio_origin(request, settings)

    def _error_redirect(reason_code: str) -> RedirectResponse:
        r = RedirectResponse(f"{studio_origin}/login?oauth_error={reason_code}", status_code=302)
        r.headers["Cache-Control"] = "no-store, private"
        r.delete_cookie(OAUTH_STATE_COOKIE, path="/api/v1/auth/oauth")
        return r

    if error:
        err_code = "cancelled" if error == "access_denied" else "provider_error"
        record_audit_log(
            db,
            action="auth.oauth.google.failed",
            target_type="oauth",
            target_id="google",
            details={"reason": err_code},
            ip_address=request.client.host if request.client else None,
        )
        db.commit()
        return _error_redirect(err_code)

    if not code or not state:
        return _error_redirect("missing_params")

    # 1. Verify HMAC-signed browser cookie matches state (prevents Login CSRF)
    state_cookie = request.cookies.get(OAUTH_STATE_COOKIE)
    if not verify_oauth_state_cookie(state_cookie, state, settings.CSRF_SECRET_KEY):
        return _error_redirect("invalid_state")

    # 2. Atomically consume single-use state from Redis/store (prevents replay)
    stored = consume_oauth_state(state, settings)
    if not stored:
        return _error_redirect("expired_state")

    # 3. Exchange authorization code + PKCE verifier server-to-server
    try:
        token_payload = exchange_google_code(
            code=code,
            code_verifier=stored["code_verifier"],
            redirect_uri=stored["redirect_uri"],
            settings=settings,
        )
        id_token_str = token_payload.get("id_token")
        if not id_token_str:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing id_token.")
        claims = verify_google_id_token(
            id_token_str=id_token_str,
            expected_audience=settings.GOOGLE_CLIENT_ID,
            expected_nonce=stored["nonce"],
        )
    except HTTPException as exc:
        record_audit_log(
            db,
            action="auth.oauth.google.failed",
            target_type="oauth",
            target_id="google",
            details={"status": exc.status_code},
            ip_address=request.client.host if request.client else None,
        )
        db.commit()
        return _error_redirect("verification_failed")

    google_sub = str(claims["sub"])
    google_email = str(claims["email"]).lower().strip()
    display_name = str(claims.get("name") or google_email.split("@")[0])[:120]

    # 4. NEVER allow Google OAuth to authenticate or link an Admin account
    admin_collision = db.scalar(
        select(User).where(User.email == google_email, User.role == "admin", User.deleted_at.is_(None))
    )
    if admin_collision:
        record_audit_log(
            db,
            action="auth.oauth.google.admin_rejected",
            target_type="user",
            target_id=str(admin_collision.id),
            ip_address=request.client.host if request.client else None,
        )
        db.commit()
        return _error_redirect("admin_not_allowed")

    # 5. Lookup existing linked Google Account by immutable (provider, sub)
    linked_account = db.scalar(
        select(Account).where(Account.provider == "google", Account.provider_account_id == google_sub)
    )
    user: Optional[User] = None

    if linked_account:
        user = db.scalar(
            select(User).where(User.id == linked_account.user_id, User.role == "user", User.deleted_at.is_(None))
        )
        if not user or not user.is_active:
            return _error_redirect("account_inactive")
        _enforce_social_provider_policy(settings, "google", "login")
    else:
        # Check duplicate customer email safely (prevent pre-account takeover)
        existing_customer = db.scalar(
            select(User).where(User.email == google_email, User.role == "user", User.deleted_at.is_(None))
        )
        if existing_customer:
            _enforce_social_provider_policy(settings, "google", "login")
            if not existing_customer.is_active:
                return _error_redirect("account_inactive")
            if not existing_customer.is_verified:
                record_audit_log(
                    db,
                    action="auth.oauth.google.unverified_collision",
                    target_type="user",
                    target_id=str(existing_customer.id),
                    ip_address=request.client.host if request.client else None,
                )
                db.commit()
                return _error_redirect("account_exists_unverified")
            user = existing_customer
            db.add(
                Account(
                    user_id=user.id,
                    provider="google",
                    provider_account_id=google_sub,
                    metadata_json={"email": google_email, "linked_via": "verified_email"},
                )
            )
            record_audit_log(
                db,
                action="auth.oauth.google.linked",
                target_type="user",
                target_id=str(user.id),
                actor_user_id=user.id,
                ip_address=request.client.host if request.client else None,
            )
        else:
            _enforce_social_provider_policy(settings, "google", "register")
            # New Google customer starts in PENDING_APPROVAL (cannot run protected AI jobs until approved)
            user = User(
                email=google_email,
                password_hash=hash_password(secrets.token_urlsafe(32)),
                role="user",
                is_active=True,
                is_verified=True,
                approval_status="PENDING_APPROVAL",
            )
            db.add(user)
            db.flush()
            db.add(
                Account(
                    user_id=user.id,
                    provider="google",
                    provider_account_id=google_sub,
                    metadata_json={"email": google_email},
                )
            )
            db.add(UserProfile(user_id=user.id, display_name=display_name, preferred_language="km", preferred_theme="dark"))
            db.add(Credit(user_id=user.id, balance=50))
            db.add(
                CreditTransaction(
                    user_id=user.id,
                    amount=50,
                    balance_after=50,
                    tx_type="welcome_bonus",
                    description="Welcome starter credits (Google Sign-In)",
                )
            )
            record_audit_log(
                db,
                action="auth.oauth.google.registered_pending",
                target_type="user",
                target_id=str(user.id),
                actor_user_id=user.id,
                ip_address=request.client.host if request.client else None,
            )

    # 6. Enforce server-side approval status BEFORE issuing any session
    approval = (getattr(user, "approval_status", "APPROVED") or "APPROVED").strip().upper()
    if approval != "APPROVED":
        if approval == "REJECTED":
            dest = f"{studio_origin}/login?oauth_error=account_rejected"
        elif approval in SUSPENDED_APPROVAL_STATUSES:
            dest = f"{studio_origin}/login?oauth_error=account_inactive"
        else:
            dest = f"{studio_origin}/pending-approval"
        redirect_resp = RedirectResponse(dest, status_code=302)
        redirect_resp.headers["Cache-Control"] = "no-store, private"
        redirect_resp.delete_cookie(OAUTH_STATE_COOKIE, path="/api/v1/auth/oauth")
        cookie_domain = _resolve_user_cookie_domain(request, settings)
        if cookie_domain:
            redirect_resp.delete_cookie("kh_session", path="/", domain=cookie_domain)
        redirect_resp.delete_cookie("kh_session", path="/")
        record_audit_log(
            db,
            action="auth.oauth.google.denied_unapproved",
            target_type="user",
            target_id=str(user.id),
            actor_user_id=user.id,
            details={"approval_status": approval},
            ip_address=request.client.host if request.client else None,
        )
        db.commit()
        return redirect_resp

    # 7. Always issue a brand-new session for APPROVED accounts (prevents session fixation)
    safe_target = sanitize_studio_callback_path(stored.get("callback_path"))
    dest = f"{studio_origin}{safe_target}"
    redirect_resp = RedirectResponse(dest, status_code=302)
    redirect_resp.headers["Cache-Control"] = "no-store, private"
    redirect_resp.delete_cookie(OAUTH_STATE_COOKIE, path="/api/v1/auth/oauth")

    _issue_session(db, user, request, redirect_resp)
    record_audit_log(
        db,
        action="auth.oauth.google.login",
        target_type="user",
        target_id=str(user.id),
        actor_user_id=user.id,
        details={"approval_status": approval},
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return redirect_resp
