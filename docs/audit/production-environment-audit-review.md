# MusicKH AI — Production Environment Audit Cross-Review (READ-ONLY)

**Date:** 2026-12-03  
**Mode:** READ-ONLY Cross-Review (zero source, env, DB, or cloud files modified)  
**Reviewed Artifacts:** `production-environment-inventory.md`, `external-services-setup-guide.md`, `production-secrets-matrix.md`, `environment-configuration-map.md`, `.env.production.example`, `.env.example`

---

## 1. Verification of the 78 Variables & Classification Accuracy

| Audit Check | Finding | Evidence |
| :--- | :--- | :--- |
| **Total Count (78)** | **VERIFIED** | Matches actual code scan across `apps/web`, `apps/api`, `apps/workers`, `services/java` (11), `services/python` (6 + common), `packages/config`, and `docker-compose*.yml`. |
| **Secrets in `NEXT_PUBLIC_*`** | **VERIFIED CLEAN (0)** | Only `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_STUDIO_URL`, `NEXT_PUBLIC_ADMIN_URL`, `NEXT_PUBLIC_API_URL` exist. |
| **Proposed (Not in Code)** | **CORRECTLY FLAGGED** | `SENTRY_DSN`, `RESEND_API_KEY`, `STRIPE_SECRET_KEY` are explicitly labeled `PROPOSED`. |
| **Unused / Config-Only Vars** | **IDENTIFIED** | `NEXT_PUBLIC_APP_NAME` is declared in `wrangler*.jsonc` / `.env.example` but not read via `process.env` in `apps/web/src/`. `LOCAL_ADMIN_EMAIL` / `LOCAL_ADMIN_PASSWORD` are local seed scripts only (must NOT be in production). |
| **Stale Status Update** | **UPDATED** | `production-environment-inventory.md` & `production-secrets-matrix.md` listed Google OAuth `/callback` and `approval_status` as missing; both are now implemented in `apps/api/app/services/google_oauth.py`, `auth.py`, and `V2__user_approval_status.sql` (59 pytest passing; real Google Cloud Console round-trip still `NOT VERIFIED`). |
| **Misclassification Catch** | **FOUND (1)** | `R2_ACCOUNT_ID` is classified as `INFRASTRUCTURE` — acceptable (not a secret), though it must stay server-side only (never `NEXT_PUBLIC_*`). |

---

## 2. Verification of the 31 Production-Required Variables

| Group | Required Vars | Why Required in Production |
| :--- | :--- | :--- |
| **Frontend (6)** | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_STUDIO_URL`, `NEXT_PUBLIC_ADMIN_URL`, `NEXT_PUBLIC_API_URL`, `API_INTERNAL_URL`, `NODE_ENV` | Canonical multi-subdomain routing (`app`, `studio`, `admin`, `api.musickh.com`), SSR middleware session verification, and production Next.js optimization. |
| **Core & Security (13)** | `APP_ENV=production`, `DEBUG=false`, `FRONTEND_URL`, `APP_URL`, `STUDIO_URL`, `ADMIN_URL`, `API_PUBLIC_URL`, `CORS_ORIGINS`, `SECRET_KEY`, `CSRF_SECRET_KEY`, `PROVIDER_SECRETS_MASTER_KEY`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax`, `USER_COOKIE_DOMAIN=.musickh.com`, `ADMIN_COOKIE_NAME=__Host-kh_admin_session`, `INTERNAL_SERVICE_TOKEN` | Activates production safety guards, prevents dev secret reuse, enforces HTTPS cookies, isolates Admin (`__Host-kh_admin_session`) from Studio (`kh_session`), encrypts DB provider secrets, and secures S2S traffic. |
| **Database (4)** | `DATABASE_URL` (Python & Java format), `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DB_POOL_MAX` | Persistent Neon PostgreSQL connectivity (`sslmode=require`) without exhausting Neon connection limits. |
| **Cloudflare R2 (6)** | `STORAGE_BACKEND=r2`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT_URL` | Private audio/artwork object storage with signed URLs (local `./storage_data` is ephemeral in containers). |
| **Cache / Queue (1)** | `REDIS_URL` | Production job queue, OAuth `state` atomic `GETDEL`, and rate limiting. |
| **AI Guard (1 + RunPod if live AI)** | `AI_MOCK_MODE=false` *(plus `GPU_PROVIDER=runpod_pod`, `RUNPOD_API_KEY`, `RUNPOD_POD_TEMPLATE_ID`, `RUNPOD_WORKER_URL`, `GPU_WORKER_SHARED_SECRET`)* | `apps/api/app/core/config.py:113-125` explicitly blocks mock mode and `localhost` GPU URLs when `APP_ENV=production`. |

---

## 3. Configuration Conflicts Between Next.js, Java Spring Boot & Python FastAPI

| # | Conflict | Severity | Evidence | Resolution Required |
| :---: | :--- | :---: | :--- | :--- |
| 1 | **`DATABASE_URL` Driver Format Incompatibility** | **HIGH** | Python `apps/api` requires `postgresql+psycopg://user:pass@host/db?sslmode=require`, while Java Spring Boot (`services/java/*`) requires `jdbc:postgresql://host/db?sslmode=require` + separate `DATABASE_USERNAME`/`DATABASE_PASSWORD`. | **Never share one verbatim `DATABASE_URL` env file between FastAPI and Java.** Set driver-specific `DATABASE_URL` per deployment target. |
| 2 | **Java `api-gateway` Missing Upstash Redis Auth & TLS** | **HIGH** | `services/java/api-gateway/src/main/resources/application.yml:7-11` only configures `REDIS_HOST` and `REDIS_PORT` (no `password` or `ssl.enabled`). Upstash requires TLS (`rediss://`) + password. | Add `spring.data.redis.password` and `spring.data.redis.ssl.enabled` (or `spring.data.redis.url: ${REDIS_URL}`) before deploying Java `api-gateway` against Upstash. |
| 3 | **Duplicate R2/S3 Naming (`R2_*` vs `S3_*`)** | **MEDIUM** | `apps/api` reads `R2_ENDPOINT_URL`/`R2_BUCKET_NAME`/`R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY`; `services/python/*` reads `S3_ENDPOINT`/`S3_BUCKET` (no explicit R2 key vars yet). | Map both consistently when `services/python/*` goes live. |
| 4 | **Duplicate GPU Worker URL (`RUNPOD_WORKER_URL` vs `GPU_WORKER_URL`)** | **LOW** | `apps/api` & `apps/web` read `RUNPOD_WORKER_URL`; `services/python/voice-conversion` reads `GPU_WORKER_URL`. | Set both to the same GPU HTTPS endpoint or unify naming in Phase 3. |

---

## 4. Google OAuth & Architecture Compatibility Check
- **Studio-Only Enforcement:** **VERIFIED** — `apps/api/app/api/v1/auth.py` rejects any `role="admin"` email (`oauth_error=admin_not_allowed`), and `apps/web/src/app/admin/login/page.tsx` has zero Google OAuth entry points.
- **API Domain Callback:** **VERIFIED** — Production uses `https://api.musickh.com/api/v1/auth/oauth/google/callback`; local dev uses `http://studio.localhost:3000/api/v1/auth/oauth/google/callback` via Next.js proxy.
- **Hosting Compatibility:**
  - `apps/web` (`app`, `studio`, `admin.musickh.com`): Compatible with Cloudflare Pages/Workers (OpenNext) or Node 20 container.
  - `apps/api` (FastAPI + FFmpeg) & `services/java` (Java 21 Spring Boot): **Incompatible with Cloudflare Workers** — must deploy on Container Host (Cloud Run / Hetzner VPS / Fly.io / K8s).
  - `apps/workers` / `services/python/*` (ACE-Step, RVC, Demucs): **Incompatible with Cloudflare Workers & CPU-only hosts** — must deploy on NVIDIA GPU host (RunPod RTX 4090/L40S).

---

## 5. Prioritized Owner Setup Checklist

### MUST DO NOW (Foundation)
1. **Cloudflare (`https://dash.cloudflare.com`):** Confirm DNS records for `app`, `studio`, `admin`, `api.musickh.com`; create private R2 bucket (`musickh-ai-private-prod`) + scoped R2 API token.
2. **Neon PostgreSQL (`https://console.neon.tech`):** Copy pooled `DATABASE_URL` (`sslmode=require`) and note separate Python (`postgresql+psycopg://`) vs. Java (`jdbc:postgresql://`) formats.
3. **Generate 5 Cryptographic Secrets Locally (`openssl rand -hex 32`):** `SECRET_KEY`, `CSRF_SECRET_KEY`, `PROVIDER_SECRETS_MASTER_KEY`, `INTERNAL_SERVICE_TOKEN`, `GPU_WORKER_SHARED_SECRET`.

### MUST DO BEFORE BETA
4. **Upstash Redis (`https://console.upstash.com` — Singapore):** Create TLS Redis and collect `REDIS_URL`.
5. **Run Additive Neon Migration:** Apply `V2__user_approval_status.sql` (`ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) NOT NULL DEFAULT 'APPROVED'`).
6. **Extend `require_approved_user`:** Apply server-side approval guard to `/jobs/separation`, `/jobs/rvc`, `/audio-dsp/*`, and `/song-conversion/jobs` (currently wired on `/jobs/music`).
7. **Google Cloud Console (`https://console.cloud.google.com/apis/credentials`):** Create Web OAuth client, add `http://studio.localhost:3000/api/v1/auth/oauth/google/callback` + `https://api.musickh.com/api/v1/auth/oauth/google/callback`, and run a real Google login end-to-end test.

### MUST DO BEFORE PRODUCTION
8. **RunPod GPU Worker (`https://www.runpod.io`):** Deploy GPU container with ACE-Step/Demucs/RVC weights, set `AI_MOCK_MODE=false`, `GPU_PROVIDER=runpod_pod`, `RUNPOD_API_KEY`, `RUNPOD_POD_TEMPLATE_ID`, `RUNPOD_WORKER_URL`, and `GPU_DAILY_SPEND_LIMIT_USD=25.00`.
9. **Fix Java `api-gateway` Redis TLS/Auth** before switching production traffic from `apps/api` to Java `api-gateway`.
10. **Verify Production Security Flags:** `APP_ENV=production`, `DEBUG=false`, `COOKIE_SECURE=true`, `USER_COOKIE_DOMAIN=.musickh.com`, `ADMIN_COOKIE_NAME=__Host-kh_admin_session`, `STORAGE_BACKEND=r2`, `ALLOW_IN_MEMORY_FALLBACK=false`.

### OPTIONAL (Post-Launch)
11. **Resend / SMTP Email** (`SMTP_HOST` + full sender implementation).
12. **RabbitMQ** (CloudAMQP — only when scaling beyond Redis Streams).
13. **Sentry Error Tracking & Stripe/KHQR Billing** (not yet in source code).
