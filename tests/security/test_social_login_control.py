from __future__ import annotations

from fastapi.testclient import TestClient

from app.api.v1 import auth as auth_module
from app.main import app
import app.main as main_module
from app.core.rate_limit import RateLimiter


def _set_mock_policy(monkeypatch, google: dict, apple: dict):
    auth_module._SOCIAL_POLICY_CACHE["data"] = None
    auth_module._SOCIAL_POLICY_CACHE["expires_at"] = 0.0
    monkeypatch.setattr(
        auth_module,
        "get_social_login_policy",
        lambda _settings: {"google": google, "apple": apple},
    )


def test_oauth_providers_endpoint_reflects_admin_policy_without_exposing_secrets(monkeypatch):
    monkeypatch.setattr(main_module, "rate_limiter", RateLimiter())
    client = TestClient(app)

    _set_mock_policy(
        monkeypatch,
        {"enabled": True, "showButton": True, "allowLogin": True, "allowSignUp": False},
        {"enabled": False, "showButton": False, "allowLogin": False, "allowSignUp": False},
    )
    res = client.get("/api/v1/auth/oauth/providers")
    assert res.status_code == 200
    body = res.json()
    assert body["google"]["enabled"] is True
    assert body["google"]["allowLogin"] is True
    assert body["google"]["allowSignUp"] is False
    assert body["apple"]["enabled"] is False
    assert body["apple"]["showButton"] is False
    # Never expose OAuth secrets or client IDs
    raw_text = res.text.lower()
    assert "client_secret" not in raw_text
    assert "client_id" not in raw_text
    assert "private_key" not in raw_text


def test_oauth_start_enforces_enabled_login_only_and_signup_only_modes(monkeypatch):
    monkeypatch.setattr(main_module, "rate_limiter", RateLimiter())
    client = TestClient(app)

    # 1. Both providers disabled -> 403
    _set_mock_policy(
        monkeypatch,
        {"enabled": False, "showButton": False, "allowLogin": False, "allowSignUp": False},
        {"enabled": False, "showButton": False, "allowLogin": False, "allowSignUp": False},
    )
    assert client.get("/api/v1/auth/oauth/google/start?intent=login").status_code == 403
    assert client.get("/api/v1/auth/oauth/apple/start?intent=register").status_code == 403

    # 2. Login-only Google, Sign-up-only Apple
    _set_mock_policy(
        monkeypatch,
        {"enabled": True, "showButton": True, "allowLogin": True, "allowSignUp": False},
        {"enabled": True, "showButton": True, "allowLogin": False, "allowSignUp": True},
    )
    assert client.get("/api/v1/auth/oauth/google/start?intent=register").status_code == 403
    assert client.get("/api/v1/auth/oauth/apple/start?intent=login").status_code == 403
