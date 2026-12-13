# MusicKH AI — Phase 3A Routing & Rollback Guide

## 1. Old Routing (Default / Rollback Target)
- **Next.js Frontend (`apps/web/next.config.ts`)**: Rewrites `/api/v1/:path*` directly to `http://127.0.0.1:8000/api/v1/:path*` (`apps/api`).
- **Next.js Middleware (`apps/web/src/middleware.ts`)**: Verifies sessions directly against `http://127.0.0.1:8000/api/v1/{auth,admin/auth}/me`.
- **Status**: Preserved as the default so zero production or local traffic is switched prematurely.

## 2. New Phase 3A Strangler-Fig Gateway Routing (Opt-In)
- **Java API Gateway (`services/java/api-gateway` on `:8080`)**:
  - `GET /api/v1/gateway/status` — Gateway metadata & version
  - `GET /api/v1/gateway/ready` — Live readiness probe checking legacy `apps/api` (`/api/v1/health`) and Redis connectivity
  - `/api/v1/**` (all 161 existing legacy routes) — Authenticated, CSRF-validated, Redis rate-limited, correlation-ID-tagged reverse proxy forwarding to `${LEGACY_API_BASE_URL:http://127.0.0.1:8000}`.
- **How to Enable Opt-In Gateway Routing Locally (Profile B — 8GB RAM Safe)**:
  ```bash
  # Terminal 1: Start lightweight Java API Gateway (~160MB max heap)
  JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home \
    java -Xms64m -Xmx160m -jar services/java/api-gateway/target/api-gateway-1.0.0.jar

  # Terminal 2: Point apps/web to the Gateway via env var (no code edits needed)
  API_INTERNAL_URL=http://127.0.0.1:8080/api/v1 npm --prefix apps/web run dev
  ```

## 3. Instant Rollback Instructions
Because `apps/web/next.config.ts` and `apps/web/src/middleware.ts` read `API_INTERNAL_URL` with fallback `http://127.0.0.1:8000/api/v1`, rolling back to legacy routing requires **zero code changes**:
1. Unset `API_INTERNAL_URL` (or set `API_INTERNAL_URL=http://127.0.0.1:8000/api/v1`).
2. Restart `apps/web` (`npm --prefix apps/web run dev`).
3. Stop `api-gateway` (`:8080`). All 161 routes immediately resume direct `apps/web -> apps/api:8000` flow.
