# MusicKH AI — Production Deployment Prerequisites & API Domain Routing

**Date:** 2026-12-03  
**Mode:** READ-ONLY Architecture & Ops Specification (zero source/prod changes made)

---

## 1. Central API Domain (`https://api.musickh.com`) Requirements

| Requirement | Specification | Verified Source / Status |
| :--- | :--- | :--- |
| **DNS Record** | `A` / `CNAME` record for `api.musickh.com` in Cloudflare pointing to Backend Container Host (TLS Full Strict) | Cloudflare DNS (Owner action) |
| **Public API Routing** | `https://api.musickh.com/api/v1/*` routes to the authoritative backend (`apps/api` FastAPI on `:8000` today; `services/java/api-gateway` on `:8080` after Strangler-Fig cutover) | `apps/api/app/main.py`, `services/java/api-gateway` |
| **Private Python AI Routing** | `services/python/*` (`:8100–:8105`) and RunPod GPU workers MUST stay on a **private internal network** (never publicly routable without `X-Internal-Token` / `GPU_WORKER_SHARED_SECRET`) | `apps/workers/gpu_server.py`, `services/python/*/app/core/config.py` |
| **Reverse Proxy / Gateway** | Must forward `X-Forwarded-Proto: https`, `X-Forwarded-For`, `X-Correlation-Id`, and disable edge caching (`Cache-Control: no-store, private`) on `/api/v1/auth/*` and `/api/v1/admin/*` | `infrastructure/caddy/Caddyfile`, `apps/api/app/api/v1/auth.py` |
| **TLS & S2S Auth** | End-to-end HTTPS; `X-Internal-Token` (`INTERNAL_SERVICE_TOKEN`) between Java/Python services; `GPU_WORKER_SHARED_SECRET` between API and GPU workers | `InternalServiceAuthFilter.java`, `apps/api/app/core/config.py` |
| **CORS Allowlist** | `https://app.musickh.com,https://studio.musickh.com,https://admin.musickh.com` with `Access-Control-Allow-Credentials: true` (never `*`) | `apps/api/app/main.py`, `GatewayProperties.java` |
| **Health & Readiness Endpoints** | Active API: `GET https://api.musickh.com/api/v1/health` & `GET /api/v1/health/ready`<br>Java Gateway: `GET /api/v1/gateway/status` & `GET /api/v1/gateway/ready` | `apps/api/app/api/v1/health.py`, `ServiceStatusController.java` |

---

## 2. Google OAuth Studio-Only Pre-Flight Checklist

- **Callback Owner:** `apps/api/app/api/v1/auth.py` (`GET /api/v1/auth/oauth/google/start` & `GET /api/v1/auth/oauth/google/callback`) + `apps/api/app/services/google_oauth.py` (**IMPLEMENTED**, 59 pytest passing with mocked Google; real Google round-trip **NOT VERIFIED** yet).
- **Google Cloud Console Settings:**
  - Authorised JavaScript Origins: `https://app.musickh.com`, `https://studio.musickh.com` (Dev: `http://localhost:3000`, `http://studio.localhost:3000`)
  - Authorised Redirect URIs: `https://api.musickh.com/api/v1/auth/oauth/google/callback` (Dev: `http://studio.localhost:3000/api/v1/auth/oauth/google/callback`, `http://localhost:8000/api/v1/auth/oauth/google/callback`)
- **Security Controls Active:** PKCE `S256`, Redis atomic `GETDEL` `state`, HMAC-signed HttpOnly `kh_oauth_state` cookie, RS256 JWKS signature + `iss`/`aud`/`exp`/`nonce`/`email_verified=true` checks, Admin email rejection, `PENDING_APPROVAL` default for new signups.

---

## 3. Additive Database Migrations Required Before Production

Apply these non-destructive SQL migrations to Neon PostgreSQL (zero table drops, zero data loss):
1. `services/java/auth-service/src/main/resources/db/migration/V2__user_approval_status.sql` — adds `users.approval_status` (`DEFAULT 'APPROVED'` for existing users).
2. `services/java/admin-service/src/main/resources/db/migration/V2__admin_control_plane_config.sql` — creates `studio_control_plane_configs` and `studio_control_plane_versions`.

---

## 4. Confirmed Production Deployment Blockers

| # | Blocker | Impact | Owner / Engineering Action |
| :---: | :--- | :---: | :--- |
| 1 | **RunPod / NVIDIA GPU Worker Not Provisioned** | **HIGH** | Provision RunPod GPU pod with ACE-Step/Demucs/RVC weights; `APP_ENV=production` blocks mock mode. |
| 2 | **Neon Additive Migrations Not Applied to Prod DB** | **HIGH** | Run `V2__user_approval_status.sql` and `V2__admin_control_plane_config.sql` on Neon before deploy. |
| 3 | **Extend `require_approved_user` to Remaining AI Routes** | **MEDIUM** | Currently enforced on `/jobs/music`; extend to `/jobs/separation`, `/jobs/rvc`, `/audio-dsp/*`, and `/song-conversion/jobs` before opening public Google signups. |
| 4 | **Java `api-gateway` Upstash Redis TLS/Password** | **MEDIUM** | Add `spring.data.redis.password` + `ssl.enabled` before switching live traffic from `apps/api` to Java `api-gateway`. |
| 5 | **Real Google OAuth End-to-End Test** | **MEDIUM** | Configure real `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` and verify one live login against Google Cloud Console. |
