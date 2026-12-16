"""Comprehensive Google OAuth 2.0 + OIDC + PKCE + Approval Security Tests (Mocked Google)."""

from __future__ import annotations

import base64
import hashlib
import json
import time
import uuid
from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1 import auth as auth_mod
from app.core.config import Settings
from app.db.session import Base, get_db
from app.main import app
import app.main as main_module
from app.core.rate_limit import RateLimiter
from app.models.all_models import Account, SessionRecord, User, UserProfile
from app.services import google_oauth as goauth

# Small deterministic test RSA keypair (2048-bit generated for unit tests ONLY — never used in prod)
# Generated using standard RSA primes p, q with e = 65537
_TEST_P = 0xD4B5E3F1A7C9B1E3D5F7A9C1B3E5D7F9A1C3B5E7D9F1A3C5B7E9D1F3A5C7B9E1D3F5A7C9B1E3D5F7A9C1B3E5D7F9A1C3B5E7D9F1A3C5B7E9D1F3A5C7B9E1
_TEST_E = 65537


def _is_probable_prime(n: int) -> bool:
    if n < 2 or n % 2 == 0:
        return False
    d, r = n - 1, 0
    while d % 2 == 0:
        d //= 2
        r += 1
    for a in (2, 3, 5, 7, 11, 13, 17, 19, 23):
        if a >= n:
            continue
        x = pow(a, d, n)
        if x in (1, n - 1):
            continue
        for _ in range(r - 1):
            x = pow(x, 2, n)
            if x == n - 1:
                break
        else:
            return False
    return True


def _next_prime(start: int) -> int:
    cand = start | 1
    while not _is_probable_prime(cand):
        cand += 2
    return cand


def _make_test_rsa_keypair():
    p = _next_prime(1 << 511)
    q = _next_prime((1 << 511) + 1234567890123456789)
    n = p * q
    phi = (p - 1) * (q - 1)
    d = pow(_TEST_E, -1, phi)
    n_bytes = n.to_bytes((n.bit_length() + 7) // 8, "big")
    e_bytes = _TEST_E.to_bytes((_TEST_E.bit_length() + 7) // 8, "big")
    jwk = {
        "kty": "RSA",
        "kid": "test-google-kid-1",
        "alg": "RS256",
        "n": base64.urlsafe_b64encode(n_bytes).rstrip(b"=").decode("ascii"),
        "e": base64.urlsafe_b64encode(e_bytes).rstrip(b"=").decode("ascii"),
    }
    return n, d, jwk


_RSA_N, _RSA_D, _TEST_JWK = _make_test_rsa_keypair()


def _sign_test_id_token(claims: dict, kid: str = "test-google-kid-1", tamper_sig: bool = False) -> str:
    header = {"alg": "RS256", "typ": "JWT", "kid": kid}
    h_b64 = base64.urlsafe_b64encode(json.dumps(header).encode()).rstrip(b"=").decode("ascii")
    p_b64 = base64.urlsafe_b64encode(json.dumps(claims).encode()).rstrip(b"=").decode("ascii")
    signing_input = f"{h_b64}.{p_b64}".encode("ascii")
    digest = hashlib.sha256(signing_input).digest()
    t = goauth._SHA256_DIGEST_INFO + digest
    k = (_RSA_N.bit_length() + 7) // 8
    em = b"\x00\x01" + (b"\xff" * (k - len(t) - 3)) + b"\x00" + t
    sig_int = pow(int.from_bytes(em, "big"), _RSA_D, _RSA_N)
    sig_bytes = bytearray(sig_int.to_bytes(k, "big"))
    if tamper_sig:
        sig_bytes[-1] ^= 0xFF
    s_b64 = base64.urlsafe_b64encode(bytes(sig_bytes)).rstrip(b"=").decode("ascii")
    return f"{h_b64}.{p_b64}.{s_b64}"


def _make_db():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)


def _test_settings(app_env: str = "development") -> Settings:
    return Settings(
        APP_ENV=app_env,
        API_PUBLIC_URL="https://api.musickh.com" if app_env == "production" else "http://localhost:8000",
        STUDIO_URL="https://studio.musickh.com",
        GOOGLE_CLIENT_ID="test-google-client-id.apps.googleusercontent.com",
        GOOGLE_CLIENT_SECRET="test-google-client-secret",
        CSRF_SECRET_KEY="test-csrf-secret-key-for-oauth-unit-tests-32b",
        SECRET_KEY="test-jwt-secret-key-for-oauth-unit-tests-32b",
        COOKIE_SECURE=(app_env == "production"),
        USER_COOKIE_DOMAIN=".musickh.com" if app_env == "production" else "",
        REDIS_URL="redis://127.0.0.1:63999/0",  # Force in-memory fallback in unit tests
    )


def test_google_oauth_full_security_matrix(monkeypatch):
    # Each test gets an isolated in-memory limiter; production middleware remains unchanged.
    monkeypatch.setattr(main_module, "rate_limiter", RateLimiter())
    SessionLocal = _make_db()
    db = SessionLocal()
    settings = _test_settings("development")

    monkeypatch.setattr(auth_mod, "get_settings", lambda: settings)
    monkeypatch.setattr(goauth, "fetch_google_jwks", lambda: [_TEST_JWK])

    def override_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_db

    # Seed Admin user & verified customer user & unverified customer user
    admin_u = User(id=uuid.uuid4(), email="admin@musickh.com", password_hash="x", role="admin", is_active=True, is_verified=True, approval_status="APPROVED")
    verified_u = User(id=uuid.uuid4(), email="verified@musickh.com", password_hash="x", role="user", is_active=True, is_verified=True, approval_status="APPROVED")
    unverified_u = User(id=uuid.uuid4(), email="unverified@musickh.com", password_hash="x", role="user", is_active=True, is_verified=False, approval_status="APPROVED")
    db.add_all([admin_u, verified_u, unverified_u])
    db.flush()
    db.add(UserProfile(user_id=verified_u.id, display_name="Verified User"))
    db.commit()

    try:
        client = TestClient(app, follow_redirects=False)

        # 1. Start OAuth with unsafe open redirect & local studio proxy host
        start_res = client.get(
            "/api/v1/auth/oauth/google/start?callbackUrl=https://evil.example/steal",
            headers={"x-forwarded-host": "studio.localhost:3000"},
        )
        assert start_res.status_code == 302
        assert start_res.headers.get("cache-control") == "no-store, private"
        loc = urlparse(start_res.headers["location"])
        qs = parse_qs(loc.query)
        assert qs["code_challenge_method"] == ["S256"]
        assert qs["redirect_uri"] == ["http://studio.localhost:3000/api/v1/auth/oauth/google/callback"]
        assert goauth.OAUTH_STATE_COOKIE in start_res.cookies
        state_1 = qs["state"][0]
        nonce_1 = qs["nonce"][0]

        # 2. Tampered state cookie rejected (Login CSRF protection)
        bad_cookie_res = client.get(
            f"/api/v1/auth/oauth/google/callback?code=abc&state={state_1}",
            cookies={goauth.OAUTH_STATE_COOKIE: f"{state_1}.invalidsig"},
        )
        assert bad_cookie_res.status_code == 302
        assert "oauth_error=invalid_state" in bad_cookie_res.headers["location"]

        # 3. Successful new Google user -> created as PENDING_APPROVAL + redirected to /pending-approval
        valid_claims = {
            "iss": "https://accounts.google.com",
            "aud": settings.GOOGLE_CLIENT_ID,
            "sub": "google-sub-new-user-001",
            "email": "newcreator@gmail.com",
            "email_verified": True,
            "name": "New Creator",
            "nonce": nonce_1,
            "exp": int(time.time()) + 300,
        }
        valid_id_token = _sign_test_id_token(valid_claims)
        captured_verifier = {}

        def mock_exchange(code, code_verifier, redirect_uri, settings):
            captured_verifier["v"] = code_verifier
            return {"id_token": valid_id_token, "access_token": "mock-at"}

        monkeypatch.setattr(auth_mod, "exchange_google_code", mock_exchange)
        cb_res = client.get(
            f"/api/v1/auth/oauth/google/callback?code=valid-code&state={state_1}",
            headers={"x-forwarded-host": "studio.localhost:3000"},
            cookies={goauth.OAUTH_STATE_COOKIE: start_res.cookies[goauth.OAUTH_STATE_COOKIE]},
        )
        assert cb_res.status_code == 302
        assert cb_res.headers["location"] == "http://studio.localhost:3000/pending-approval"
        assert "kh_session" not in cb_res.cookies or not cb_res.cookies.get("kh_session")
        assert len(captured_verifier["v"]) >= 32

        created_user = db.scalar(select(User).where(User.email == "newcreator@gmail.com"))
        assert created_user is not None
        assert created_user.approval_status == "PENDING_APPROVAL"
        linked = db.scalar(select(Account).where(Account.provider == "google", Account.provider_account_id == "google-sub-new-user-001"))
        assert linked is not None and linked.user_id == created_user.id

        # 4. Replay of same state MUST fail (single-use atomic consumption)
        replay_res = client.get(
            f"/api/v1/auth/oauth/google/callback?code=valid-code&state={state_1}",
            cookies={goauth.OAUTH_STATE_COOKIE: start_res.cookies[goauth.OAUTH_STATE_COOKIE]},
        )
        assert replay_res.status_code == 302
        assert "oauth_error=expired_state" in replay_res.headers["location"]

        # 5. Approve user -> second login via existing Google Account lands on allowlisted /create + rotates session
        created_user.approval_status = "APPROVED"
        db.commit()
        old_session_count = len(db.scalars(select(SessionRecord).where(SessionRecord.user_id == created_user.id)).all())

        s2 = client.get("/api/v1/auth/oauth/google/start?callbackUrl=/create", headers={"x-forwarded-host": "studio.localhost:3000"})
        qs2 = parse_qs(urlparse(s2.headers["location"]).query)
        valid_claims_2 = {**valid_claims, "nonce": qs2["nonce"][0]}
        monkeypatch.setattr(auth_mod, "exchange_google_code", lambda **kw: {"id_token": _sign_test_id_token(valid_claims_2)})
        cb2 = client.get(
            f"/api/v1/auth/oauth/google/callback?code=c2&state={qs2['state'][0]}",
            headers={"x-forwarded-host": "studio.localhost:3000"},
            cookies={goauth.OAUTH_STATE_COOKIE: s2.cookies[goauth.OAUTH_STATE_COOKIE]},
        )
        assert cb2.status_code == 302
        assert cb2.headers["location"] == "http://studio.localhost:3000/create"
        new_session_count = len(db.scalars(select(SessionRecord).where(SessionRecord.user_id == created_user.id)).all())
        assert new_session_count == old_session_count + 1

        # 6. Admin email MUST be rejected
        s3 = client.get("/api/v1/auth/oauth/google/start")
        qs3 = parse_qs(urlparse(s3.headers["location"]).query)
        admin_claims = {**valid_claims, "sub": "google-sub-admin", "email": "admin@musickh.com", "nonce": qs3["nonce"][0]}
        monkeypatch.setattr(auth_mod, "exchange_google_code", lambda **kw: {"id_token": _sign_test_id_token(admin_claims)})
        cb_admin = client.get(
            f"/api/v1/auth/oauth/google/callback?code=c3&state={qs3['state'][0]}",
            cookies={goauth.OAUTH_STATE_COOKIE: s3.cookies[goauth.OAUTH_STATE_COOKIE]},
        )
        assert "oauth_error=admin_not_allowed" in cb_admin.headers["location"]
        assert "kh_session" not in cb_admin.cookies

        # 7. Duplicate unverified password account rejected; verified password account linked safely
        s4 = client.get("/api/v1/auth/oauth/google/start")
        qs4 = parse_qs(urlparse(s4.headers["location"]).query)
        unver_claims = {**valid_claims, "sub": "google-sub-unver", "email": "unverified@musickh.com", "nonce": qs4["nonce"][0]}
        monkeypatch.setattr(auth_mod, "exchange_google_code", lambda **kw: {"id_token": _sign_test_id_token(unver_claims)})
        cb_unver = client.get(
            f"/api/v1/auth/oauth/google/callback?code=c4&state={qs4['state'][0]}",
            cookies={goauth.OAUTH_STATE_COOKIE: s4.cookies[goauth.OAUTH_STATE_COOKIE]},
        )
        assert "oauth_error=account_exists_unverified" in cb_unver.headers["location"]

        s5 = client.get("/api/v1/auth/oauth/google/start")
        qs5 = parse_qs(urlparse(s5.headers["location"]).query)
        ver_claims = {**valid_claims, "sub": "google-sub-ver", "email": "verified@musickh.com", "nonce": qs5["nonce"][0]}
        monkeypatch.setattr(auth_mod, "exchange_google_code", lambda **kw: {"id_token": _sign_test_id_token(ver_claims)})
        cb_ver = client.get(
            f"/api/v1/auth/oauth/google/callback?code=c5&state={qs5['state'][0]}",
            cookies={goauth.OAUTH_STATE_COOKIE: s5.cookies[goauth.OAUTH_STATE_COOKIE]},
        )
        assert cb_ver.headers["location"] == "http://studio.localhost:3000/"

        # 8. Invalid signature, wrong audience, wrong issuer, wrong nonce, unverified email ALL rejected
        for bad_claims, tamper in [
            ({**valid_claims, "nonce": "n"}, True),  # tampered signature
            ({**valid_claims, "aud": "wrong-aud", "nonce": "n"}, False),
            ({**valid_claims, "iss": "https://evil.example", "nonce": "n"}, False),
            ({**valid_claims, "nonce": "wrong-nonce"}, False),
            ({**valid_claims, "email_verified": False, "nonce": "n"}, False),
        ]:
            sx = client.get("/api/v1/auth/oauth/google/start")
            qsx = parse_qs(urlparse(sx.headers["location"]).query)
            c = {**bad_claims}
            if c["nonce"] == "n":
                c["nonce"] = qsx["nonce"][0]
            monkeypatch.setattr(auth_mod, "exchange_google_code", lambda **kw: {"id_token": _sign_test_id_token(c, tamper_sig=tamper)})
            rx = client.get(
                f"/api/v1/auth/oauth/google/callback?code=cx&state={qsx['state'][0]}",
                cookies={goauth.OAUTH_STATE_COOKIE: sx.cookies[goauth.OAUTH_STATE_COOKIE]},
            )
            assert "oauth_error=verification_failed" in rx.headers["location"]

        # 9. Cancellation (?error=access_denied) redirects cleanly
        cancel_res = client.get("/api/v1/auth/oauth/google/callback?error=access_denied")
        assert cancel_res.status_code == 302
        assert "oauth_error=cancelled" in cancel_res.headers["location"]

        # 10. Production callback routing uses https://api.musickh.com/api/v1/auth/oauth/google/callback
        prod_settings = _test_settings("production")
        monkeypatch.setattr(auth_mod, "get_settings", lambda: prod_settings)
        prod_start = client.get("/api/v1/auth/oauth/google/start")
        prod_qs = parse_qs(urlparse(prod_start.headers["location"]).query)
        assert prod_qs["redirect_uri"] == ["https://api.musickh.com/api/v1/auth/oauth/google/callback"]
    finally:
        app.dependency_overrides.clear()
        db.close()
