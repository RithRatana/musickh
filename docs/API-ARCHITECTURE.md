# MusicKH AI — Central API Architecture

## 1. Design Principles

- **Centralized & Versioned:** All backend endpoints live under `/api/v1/*` in `apps/api` (FastAPI). Future breaking changes will introduce `/api/v2/*` without disrupting active clients.
- **Strict Authorization Boundaries:** Every Studio and Admin endpoint validates the server-side session and resource ownership (`user_id === current_user.id` or `role === "admin"`).
- **Same-Origin Local Dev Proxy:** `apps/web/next.config.ts` rewrites `/api/v1/:path*` to `http://127.0.0.1:8000/api/v1/:path*` in development so host-only cookies (`kh_admin_session`) work cleanly on `admin.localhost:3000`. In production, `NEXT_PUBLIC_API_URL=https://api.musickh.com/api/v1`.

## 2. Endpoint Surface (`/api/v1`)

| Router | File | Auth Level | Key Responsibilities |
|---|---|---|---|
| `health` | `apps/api/app/api/v1/health.py` | Public | Liveness/readiness probes (`/api/v1/health`) |
| `auth` | `apps/api/app/api/v1/auth.py` | Public / Session | Register, Login, Logout, `/auth/me`, password reset, session revocation |
| `users` | `apps/api/app/api/v1/users.py` | User Session | Profile, credits balance, account preferences |
| `projects` | `apps/api/app/api/v1/projects.py` | User Session | Project CRUD with strict owner checks |
| `jobs` | `apps/api/app/api/v1/jobs.py` | User Session / Internal | AI music generation jobs, status polling, cancellation, idempotency |
| `song_conversion` | `apps/api/app/api/v1/song_conversion.py` | User Session | RVC song voice conversion & voice studio models |
| `audio_dsp` | `apps/api/app/api/v1/audio_dsp.py` | User Session | Vocal separation (Demucs), audio enhancement, trimming/editing |
| `library` | `apps/api/app/api/v1/library.py` | User Session | User tracks, signed R2 upload/download URLs, ownership-verified streaming |
| `support` | `apps/api/app/api/v1/support.py` | Public (Rate-Limited) | Contact Support form (`POST /api/v1/support/contact`) with validation & honeypot |
| `admin` | `apps/api/app/api/v1/admin.py` | **Admin Only** | Platform telemetry, staff accounts, RVC voice registry, global jobs, settings, audit logs |

## 3. Next.js Edge Route Handlers

- `GET /api/platform/status` (`apps/web/src/app/api/platform/status/route.ts`): Returns non-secret runtime diagnostics (hosting provider, R2/Queue binding presence, integration configured flags). Never exposes secrets.

## 4. Database Layer

- **Engine:** Neon PostgreSQL (`DATABASE_URL` with `sslmode=require` in production).
- **ORM & Migrations:** SQLAlchemy 2 + Alembic (`apps/api/alembic.ini`, `apps/api/alembic/`). *(Note: This repository uses SQLAlchemy/Alembic rather than Prisma.)*
- **Connection Hygiene:** Keep connection pools small on Phase 1 (`pool_pre_ping=True`) and use Neon's pooled connection string (`-pooler`) for serverless/Worker traffic, while running Alembic migrations against the direct connection string.

## 5. Error & Rate-Limit Contract

- Standard JSON error format: `{"detail": "<human-readable message>"}`.
- Rate limiting returns HTTP `429` with `X-RateLimit-Remaining` header.
- All protected endpoints return `401 Unauthorized` when unauthenticated and `403 Forbidden` when lacking ownership or admin role.
