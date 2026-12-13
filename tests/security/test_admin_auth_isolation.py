"""Security tests for separate Admin Auth, session isolation, TOTP MFA, and brute-force lockout."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.api.v1.admin_auth import (
    _ADMIN_LOCKOUTS,
    _check_lockout,
    _clear_lockout,
    _record_failed_attempt,
    compute_totp,
    generate_totp_secret,
    verify_totp,
)
from app.core.config import get_settings
from app.core.security import create_access_token
from app.main import app


def test_admin_auth_routes_registered():
    paths = {route.path for route in app.routes}
    expected = {
        "/api/v1/admin/auth/login",
        "/api/v1/admin/auth/me",
        "/api/v1/admin/auth/logout",
        "/api/v1/admin/auth/mfa/enroll",
        "/api/v1/admin/auth/mfa/verify-enable",
        "/api/v1/admin/auth/recovery/request",
        "/api/v1/admin/auth/recovery/confirm",
    }
    assert expected.issubset(paths)


def test_rfc6238_totp_generation_and_verification():
    secret = generate_totp_secret()
    assert len(secret) >= 16
    code = compute_totp(secret)
    assert len(code) == 6 and code.isdigit()
    assert verify_totp(secret, code) is True
    assert verify_totp(secret, "000000" if code != "000000" else "999999") is False
    assert verify_totp(secret, "abcdef") is False


def test_admin_brute_force_temporary_lockout():
    key = "test-admin@musickh.com:127.0.0.1"
    _clear_lockout(key)
    assert _check_lockout(key) is None
    for i in range(4):
        count, locked = _record_failed_attempt(key)
        assert count == i + 1
        assert locked is False
    count, locked = _record_failed_attempt(key)
    assert count == 5
    assert locked is True
    remaining = _check_lockout(key)
    assert remaining is not None and remaining > 0
    _clear_lockout(key)


def test_user_session_cookie_is_rejected_on_admin_api():
    """Session isolation: a normal user kh_session cookie MUST NEVER grant Admin API access."""
    settings = get_settings()
    user_token = create_access_token(subject="00000000-0000-0000-0000-000000000001", role="user", secret_key=settings.SECRET_KEY)
    client = TestClient(app)
    resp = client.get("/api/v1/admin/overview", cookies={"kh_session": user_token})
    assert resp.status_code == 401
    resp2 = client.get("/api/v1/admin/auth/me", cookies={"kh_session": user_token})
    assert resp2.status_code == 401


def test_admin_recovery_rejects_invalid_token():
    client = TestClient(app)
    resp = client.post(
        "/api/v1/admin/auth/recovery/confirm",
        json={"token": "invalid-recovery-token-12345678", "new_password": "NewStrongPassword123!"},
    )
    assert resp.status_code == 400
