# MusicKH AI — External Services Setup Guide

> **Scope:** Exact setup instructions for all 8 external services aligned with the approved MusicKH AI architecture (`app.musickh.com`, `studio.musickh.com`, `admin.musickh.com`, `api.musickh.com`).

---

## 1. Cloudflare (DNS + R2 Object Storage) — Phase A (MUST DO NOW)

1. **DNS (`musickh.com` zone):**
   - Create `app.musickh.com` → Frontend hosting target (Public Website).
   - Create `studio.musickh.com` → Frontend hosting target (User Studio).
   - Create `admin.musickh.com` → Frontend hosting target (Admin Console).
   - Create `api.musickh.com` → Backend API Gateway origin.
   - Enforce **Full (Strict)** SSL/TLS mode and Always Use HTTPS.
2. **Cloudflare R2:**
   - Create bucket **`musickh-ai-private-prod`**.
   - Keep **Public Access DISABLED** (all audio stems, tracks, and voice models are served via short-lived signed URLs).
   - Create an R2 API Token named **`musickh-ai-production-r2`** with **Object Read & Write** scoped exclusively to `musickh-ai-private-prod`.
   - Record: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME=musickh-ai-private-prod`, `R2_ENDPOINT_URL=https://<account-id>.r2.cloudflarestorage.com`.

---

## 2. Neon PostgreSQL — Phase A (MUST DO NOW)

1. Create Neon project **`musickh-ai-production`** (PostgreSQL 16).
2. Create database **`musickh_ai`** and a dedicated least-privilege application role.
3. Copy the pooled connection string and format TWO runtime-specific variables:
   - **Python (`apps/api`):** `PYTHON_DATABASE_URL=postgresql+psycopg://<user>:<password>@<neon-host>/musickh_ai?sslmode=require`
   - **Java (`services/java/*`):**
     - `JAVA_DATABASE_JDBC_URL=jdbc:postgresql://<neon-host>/musickh_ai?sslmode=require`
     - `JAVA_DATABASE_USERNAME=<user>`
     - `JAVA_DATABASE_PASSWORD=<password>`
4. Never share `jdbc:` URLs with Python or `postgresql+psycopg://` URLs with Java.

---

## 3. Upstash Redis (TLS) — Phase A (MUST DO NOW)

1. Create Redis database **`musickh-ai-production-redis`** with TLS enabled.
2. Collect both URI and discrete fields:
   - **Python (`apps/api`, `apps/workers`):** `REDIS_URL=rediss://default:<password>@<host>:6379`
   - **Java (`api-gateway`):** `REDIS_HOST=<host>`, `REDIS_PORT=6379`, `REDIS_PASSWORD=<password>`, `REDIS_SSL_ENABLED=true`.
3. Set `ALLOW_IN_MEMORY_FALLBACK=false` in production so OAuth state and rate-limit counters strictly require Redis.

---

## 4. Google Cloud Console (Google OAuth — Studio ONLY) — Phase B (BEFORE BETA)

1. Configure the OAuth Consent Screen for `musickh.com` (External, scopes: `openid`, `email`, `profile`).
2. Create an OAuth 2.0 Web Application Client named **`MusicKH AI Studio — Google OAuth`**.
3. **Authorised JavaScript origins:**
   - `http://localhost:3000`
   - `http://studio.localhost:3000`
   - `https://studio.musickh.com`
4. **Authorised redirect URIs:**
   - `http://localhost:8000/api/v1/auth/oauth/google/callback`
   - `https://api.musickh.com/api/v1/auth/oauth/google/callback`
5. Record: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`.
6. **Policy:** Do NOT register `admin.musickh.com` or `app.musickh.com` as Studio OAuth login surfaces.

---

## 5. RunPod (NVIDIA GPU AI Workers) — Phase B (BEFORE BETA)

1. Create GPU template **`musickh-ai-gpu-worker`** (PyTorch + CUDA, running `services/python/*` workers with lazy model loading).
2. Generate a RunPod API key (`RUNPOD_API_KEY`).
3. Configure `apps/api`:
   - `AI_MOCK_MODE=false`
   - `GPU_PROVIDER=runpod_pod`
   - `GPU_WORKER_URL=https://<pod-id>-8100.proxy.runpod.net`
   - `INTERNAL_SERVICE_TOKEN=<shared-secret>` (must match worker's `INTERNAL_SERVICE_TOKEN`).

---

## 6. Meta for Developers (Facebook Login — Studio ONLY) — Phase C (BEFORE PUBLIC LAUNCH)

1. Create Meta App **`MusicKH AI Studio — Facebook Login`** with Facebook Login product enabled.
2. Add App Domains: `studio.musickh.com`, `api.musickh.com`.
3. Add Valid OAuth Redirect URI: `https://api.musickh.com/api/v1/auth/oauth/facebook/callback`.
4. Record: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`.

---

## 7. Apple Developer Portal (Sign in with Apple — Studio ONLY) — Phase C (BEFORE PUBLIC LAUNCH)

1. Register Services ID **`com.musickh.ai.studio`** and enable **Sign in with Apple**.
2. Configure Domain `api.musickh.com` and Return URL `https://api.musickh.com/api/v1/auth/oauth/apple/callback`.
3. Create Key **`MusicKH AI Studio Sign In`** with Sign in with Apple enabled; download the `.p8` key file once.
4. Record: `APPLE_CLIENT_ID=com.musickh.ai.studio`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (PEM contents with `\n` escapes; never commit the `.p8` file).

---

## 8. Optional Services — Phase D

- **Resend / SMTP:** Configure `RESEND_API_KEY` + `EMAIL_FROM` (or `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`) for user approval emails and password resets.
- **Sentry:** Configure `SENTRY_DSN` for exception telemetry.
- **RabbitMQ:** Only required if setting `QUEUE_BACKEND=rabbitmq`; provide `RABBITMQ_URL=amqps://...`.
