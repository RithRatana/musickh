"""Production-hardened Google OAuth 2.0 + OIDC + PKCE (S256) service."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import threading
import time
from typing import Any, Dict, Optional, Tuple

import httpx
from fastapi import HTTPException, Request, status

from app.core.config import Settings

GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
GOOGLE_JWKS_URI = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_ISSUERS = ("https://accounts.google.com", "accounts.google.com")
OAUTH_STATE_COOKIE = "kh_oauth_state"
OAUTH_STATE_TTL_SECONDS = 600

# RFC 8017 SHA-256 DigestInfo ASN.1 prefix for PKCS#1 v1.5 RS256 verification
_SHA256_DIGEST_INFO = bytes.fromhex("3031300d060960864801650304020105000420")

_ALLOWED_STUDIO_PREFIXES = (
    "/",
    "/dashboard",
    "/create",
    "/library",
    "/separation",
    "/batch",
    "/history",
    "/settings",
    "/profile",
    "/projects",
    "/voice-conversion",
    "/convert-audio",
    "/credits",
    "/subscription",
    "/support",
)

# Thread-safe in-memory fallback when Redis is unreachable in local dev/tests
_MEM_LOCK = threading.Lock()
_MEM_STATE_STORE: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_JWKS_CACHE: Dict[str, Any] = {"expires_at": 0.0, "keys": []}


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def build_pkce_pair() -> Tuple[str, str]:
    """Generate OAuth 2.1 PKCE verifier and S256 challenge."""
    verifier = secrets.token_urlsafe(48)
    challenge = _b64url_encode(hashlib.sha256(verifier.encode("ascii")).digest())
    return verifier, challenge


def sanitize_studio_callback_path(raw_path: Optional[str]) -> str:
    """Strictly allow only relative Studio paths to prevent open redirects."""
    if not raw_path:
        return "/"
    trimmed = raw_path.strip()
    if not trimmed or not trimmed.startswith("/") or trimmed.startswith("//"):
        return "/"
    lower = trimmed.lower()
    if any(bad in lower for bad in ("http:", "https:", "javascript:", "data:", "\\")):
        return "/"
    path_only = trimmed.split("?", 1)[0].split("#", 1)[0]
    if path_only in ("/", "/dashboard"):
        return "/"
    for prefix in _ALLOWED_STUDIO_PREFIXES:
        if prefix != "/" and (path_only == prefix or path_only.startswith(f"{prefix}/")):
            return trimmed
    return "/"


def sign_oauth_state_cookie(state: str, secret: str) -> str:
    sig = hmac.new(secret.encode("utf-8"), state.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{state}.{sig}"


def verify_oauth_state_cookie(cookie_value: Optional[str], expected_state: str, secret: str) -> bool:
    if not cookie_value or "." not in cookie_value or not expected_state:
        return False
    cookie_state, provided_sig = cookie_value.rsplit(".", 1)
    if not hmac.compare_digest(cookie_state, expected_state):
        return False
    expected_sig = hmac.new(secret.encode("utf-8"), cookie_state.encode("utf-8"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(provided_sig, expected_sig)


def _get_redis_client(redis_url: str):
    try:
        import redis

        client = redis.Redis.from_url(redis_url, decode_responses=True, socket_connect_timeout=1.0, socket_timeout=1.0)
        client.ping()
        return client
    except Exception:
        return None


def store_oauth_state(state: str, payload: Dict[str, Any], settings: Settings) -> str:
    """Store single-use OAuth state payload in Redis (TTL 600s) with safe local fallback."""
    serialized = json.dumps(payload)
    client = _get_redis_client(settings.REDIS_URL)
    if client is not None:
        client.setex(f"oauth:state:{state}", OAUTH_STATE_TTL_SECONDS, serialized)
        return "redis"
    with _MEM_LOCK:
        now = time.time()
        expired = [k for k, (exp, _) in _MEM_STATE_STORE.items() if exp <= now]
        for k in expired:
            _MEM_STATE_STORE.pop(k, None)
        _MEM_STATE_STORE[state] = (now + OAUTH_STATE_TTL_SECONDS, payload)
    return "memory"


def consume_oauth_state(state: str, settings: Settings) -> Optional[Dict[str, Any]]:
    """Atomically consume OAuth state once (GETDEL) to prevent replay attacks."""
    if not state:
        return None
    client = _get_redis_client(settings.REDIS_URL)
    if client is not None:
        raw = client.getdel(f"oauth:state:{state}")
        if raw:
            return json.loads(raw)
    with _MEM_LOCK:
        entry = _MEM_STATE_STORE.pop(state, None)
        if not entry:
            return None
        exp, payload = entry
        if exp <= time.time():
            return None
        return payload


def resolve_google_callback_uri(request: Request, settings: Settings) -> str:
    """
    Resolve Google OAuth redirect_uri:
    - Production: strictly uses API_PUBLIC_URL (e.g. https://api.musickh.com/api/v1/auth/oauth/google/callback).
    - Local dev: supports Next.js same-origin proxy (http://studio.localhost:3000/api/v1/auth/oauth/google/callback)
      so kh_oauth_state and kh_session cookies stay on studio.localhost without cross-host drops.
    """
    if settings.is_production:
        origin = (settings.API_PUBLIC_URL or settings.APP_URL).rstrip("/")
        return f"{origin}/api/v1/auth/oauth/google/callback"

    fwd_host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or "").lower().strip()
    if fwd_host.startswith("studio.localhost"):
        return f"http://{fwd_host}/api/v1/auth/oauth/google/callback"
    origin = (settings.API_PUBLIC_URL or settings.FRONTEND_URL).rstrip("/")
    return f"{origin}/api/v1/auth/oauth/google/callback"


def resolve_studio_origin(request: Request, settings: Settings) -> str:
    if settings.is_production:
        return settings.STUDIO_URL.rstrip("/")
    fwd_host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or "").lower().strip()
    if fwd_host.startswith("studio.localhost"):
        return f"http://{fwd_host}"
    return "http://studio.localhost:3000"


def fetch_google_jwks() -> list[Dict[str, Any]]:
    now = time.time()
    if _JWKS_CACHE["keys"] and _JWKS_CACHE["expires_at"] > now:
        return _JWKS_CACHE["keys"]
    resp = httpx.get(GOOGLE_JWKS_URI, timeout=8.0)
    resp.raise_for_status()
    keys = resp.json().get("keys", [])
    _JWKS_CACHE["keys"] = keys
    _JWKS_CACHE["expires_at"] = now + 3600.0
    return keys


def verify_rs256_jwt_with_jwk(token: str, jwk: Dict[str, Any]) -> Dict[str, Any]:
    """Verify RS256 PKCS#1 v1.5 JWT signature using JWK (n, e) per RFC 8017."""
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Malformed JWT.")
    header_b64, payload_b64, sig_b64 = parts
    header = json.loads(_b64url_decode(header_b64))
    if header.get("alg") != "RS256":
        raise ValueError("Unsupported JWT algorithm; expected RS256.")

    n_bytes = _b64url_decode(jwk["n"])
    e_bytes = _b64url_decode(jwk["e"])
    n = int.from_bytes(n_bytes, "big")
    e = int.from_bytes(e_bytes, "big")
    k = (n.bit_length() + 7) // 8

    sig_bytes = _b64url_decode(sig_b64)
    if len(sig_bytes) != k:
        raise ValueError("Invalid RS256 signature length.")

    s_int = int.from_bytes(sig_bytes, "big")
    if s_int >= n:
        raise ValueError("Invalid RS256 signature integer.")

    em = pow(s_int, e, n).to_bytes(k, "big")
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    digest = hashlib.sha256(signing_input).digest()
    t = _SHA256_DIGEST_INFO + digest
    ps_len = k - len(t) - 3
    if ps_len < 8:
        raise ValueError("RSA key size too small.")
    expected_em = b"\x00\x01" + (b"\xff" * ps_len) + b"\x00" + t
    if not hmac.compare_digest(em, expected_em):
        raise ValueError("Invalid Google ID token signature.")

    return json.loads(_b64url_decode(payload_b64))


def verify_google_id_token(
    id_token_str: str,
    expected_audience: str,
    expected_nonce: str,
    jwks_keys: Optional[list[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Verify Google OIDC ID token signature, iss, aud, exp, nonce, and email_verified."""
    parts = id_token_str.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google ID token.")
    header = json.loads(_b64url_decode(parts[0]))
    kid = header.get("kid")

    keys = jwks_keys if jwks_keys is not None else fetch_google_jwks()
    jwk = next((k for k in keys if k.get("kid") == kid), None)
    if not jwk:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Google signing key not found.")

    try:
        claims = verify_rs256_jwt_with_jwk(id_token_str, jwk)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc))

    now = time.time()
    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google token issuer.")
    if claims.get("aud") != expected_audience:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google token audience.")
    exp = float(claims.get("exp", 0))
    if exp < now - 30:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Google ID token expired.")
    if not expected_nonce or not hmac.compare_digest(str(claims.get("nonce", "")), expected_nonce):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid OIDC nonce.")
    if claims.get("email_verified") is not True:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Google email must be verified.")
    if not claims.get("sub") or not claims.get("email"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incomplete Google identity claims.")
    return claims


def exchange_google_code(
    code: str,
    code_verifier: str,
    redirect_uri: str,
    settings: Settings,
) -> Dict[str, Any]:
    """Exchange authorization code + PKCE verifier server-to-server with Google."""
    resp = httpx.post(
        GOOGLE_TOKEN_ENDPOINT,
        data={
            "code": code,
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "redirect_uri": redirect_uri,
            "code_verifier": code_verifier,
            "grant_type": "authorization_code",
        },
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        timeout=10.0,
    )
    if resp.status_code != 200:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Google authorization code exchange failed.")
    return resp.json()
