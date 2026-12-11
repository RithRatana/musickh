""""KH MUSIC AI VOICE - FastAPI Application Entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1 import admin, admin_account, admin_ai_agent_access, admin_auth, admin_console_extended, admin_control_plane, admin_enterprise, admin_live_stream, ai_agents, audio_dsp, auth, health, jobs, library, music_engines, projects, song_conversion, studio_navigation, support, users
from app.core.config import get_settings
from app.core.rate_limit import RateLimiter, RateLimiterUnavailable

settings = get_settings()


def _build_rate_limiter() -> RateLimiter:
    """Use shared Redis enforcement; production must not silently degrade to local limits."""
    try:
        import redis

        client = redis.Redis.from_url(
            settings.REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=2,
            socket_timeout=2,
        )
        return RateLimiter(client, fail_closed=settings.is_production)
    except Exception:
        return RateLimiter(fail_closed=settings.is_production)


rate_limiter = _build_rate_limiter()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Reject unsafe production configuration before accepting requests."""
    if settings.is_production:
        errors = settings.validate_production_config()
        if errors:
            # Error messages contain setting names and requirements, never secret values.
            raise RuntimeError(
                "Production configuration validation failed: " + " ".join(errors)
            )
    yield


app = FastAPI(
    title="KH MUSIC AI VOICE API",
    version="1.0.0",
    description="Modular AI Music Generation, RVC Voice Conversion, and Vocal Separation API.",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-CSRF-Token"],
)


def _extract_client_ip(request: Request) -> str:
    """Resolve real client IP behind Cloudflare / Caddy reverse proxies."""
    cf_ip = (request.headers.get("cf-connecting-ip") or "").strip()
    if cf_ip:
        return cf_ip
    xff = (request.headers.get("x-forwarded-for") or "").strip()
    if xff:
        first_ip = xff.split(",")[0].strip()
        if first_ip:
            return first_ip
    return request.client.host if request.client else "unknown"


@app.middleware("http")
async def security_headers_and_rate_limit(request: Request, call_next):
    client_ip = _extract_client_ip(request)
    path = request.url.path
    is_session_check = request.method == "GET" and path in (
        "/api/v1/admin/auth/me",
        "/api/v1/auth/me",
    )
    is_admin_auth = not is_session_check and path.startswith("/api/v1/admin/auth/")
    is_admin_read = (
        not is_session_check
        and not is_admin_auth
        and request.method == "GET"
        and path.startswith("/api/v1/admin/")
    )
    is_auth_route = not is_session_check and path.startswith("/api/v1/auth/")
    if is_session_check:
        limit = 300
        bucket = "session_check"
    elif is_admin_auth:
        limit = 15
        bucket = "admin_auth"
    elif is_admin_read:
        limit = 600
        bucket = "admin_read"
    elif is_auth_route:
        limit = 30
        bucket = "auth"
    else:
        limit = 180
        bucket = "api"

    try:
        strict_limit = settings.is_production and (
            request.method not in ("GET", "HEAD", "OPTIONS")
            or bucket in ("auth", "admin_auth")
        )
        allowed, remaining = rate_limiter.check(
            f"rl:{client_ip}:{bucket}",
            limit=limit,
            window_seconds=60,
            fail_closed=strict_limit,
        )
    except RateLimiterUnavailable:
        return JSONResponse(
            status_code=503,
            content={"detail": "Rate limiting is temporarily unavailable. Please retry shortly."},
            headers={"Retry-After": "5"},
        )

    if not allowed:
        return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Please try again shortly."})

    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "microphone=(), camera=(), geolocation=()"
    response.headers["X-RateLimit-Remaining"] = str(remaining)
    return response


API_PREFIX = "/api/v1"
app.include_router(health.router, prefix=API_PREFIX)
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(users.router, prefix=API_PREFIX)
app.include_router(projects.router, prefix=API_PREFIX)
app.include_router(jobs.router, prefix=API_PREFIX)
app.include_router(library.router, prefix=API_PREFIX)
app.include_router(song_conversion.router, prefix=API_PREFIX)
app.include_router(audio_dsp.router, prefix=API_PREFIX)
app.include_router(support.router, prefix=API_PREFIX)
app.include_router(admin.router, prefix=API_PREFIX)
app.include_router(admin_auth.router, prefix=API_PREFIX)
app.include_router(admin_account.router, prefix=API_PREFIX)
app.include_router(admin_enterprise.router, prefix=API_PREFIX)
app.include_router(admin_live_stream.router, prefix=API_PREFIX)
app.include_router(admin_control_plane.router, prefix=API_PREFIX)
app.include_router(admin_console_extended.admin_accounts_router, prefix=API_PREFIX)
app.include_router(admin_console_extended.user_mgmt_router, prefix=API_PREFIX)
app.include_router(admin_console_extended.extended_router, prefix=API_PREFIX)
app.include_router(ai_agents.router, prefix=API_PREFIX)
app.include_router(admin_ai_agent_access.router, prefix=API_PREFIX)
app.include_router(music_engines.admin_router, prefix=API_PREFIX)
app.include_router(music_engines.studio_router, prefix=API_PREFIX)
app.include_router(studio_navigation.router, prefix=API_PREFIX)
