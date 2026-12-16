# MusicKH AI — Owner Credentials & External Accounts Checklist

> **Audience:** Project Owner  
> **Purpose:** Exact, step-by-step list of external accounts, resources, and credentials you must create personally. Never share or commit real secret values into Git.

---

## Phase A — MUST CREATE NOW (Core Infrastructure)

### 1. Cloudflare (DNS + R2 Object Storage)
- **Where:** [Cloudflare Dashboard](https://dash.cloudflare.com)
- **Resources to Create:**
  1. Verify domain zone `musickh.com` with DNS records for:
     - `app.musickh.com` (Public Website)
     - `studio.musickh.com` (User Studio)
     - `admin.musickh.com` (Admin Console)
     - `api.musickh.com` (Central Backend API)
  2. Create R2 Bucket: **`musickh-ai-private-prod`** (keep Public Access **DISABLED**).
  3. Create R2 API Token: **`musickh-ai-production-r2`** with Object Read & Write scoped **only** to `musickh-ai-private-prod`.
- **Values to Collect:**
  - `R2_ACCOUNT_ID`
  - `R2_ACCESS_KEY_ID`
  - `R2_SECRET_ACCESS_KEY`
  - `R2_BUCKET_NAME` = `musickh-ai-private-prod`
  - `R2_ENDPOINT_URL` = `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`

### 2. Neon PostgreSQL (Production Database)
- **Where:** [Neon Console](https://console.neon.tech)
- **Resources to Create:**
  1. Project: **`musickh-ai-production`** (PostgreSQL 16, closest region to backend hosting).
  2. Database: **`musickh_ai`**.
- **Values to Collect:**
  - `PYTHON_DATABASE_URL` = `postgresql+psycopg://<user>:<password>@<neon-host>/musickh_ai?sslmode=require`
  - `JAVA_DATABASE_JDBC_URL` = `jdbc:postgresql://<neon-host>/musickh_ai?sslmode=require`
  - `JAVA_DATABASE_USERNAME` = `<user>`
  - `JAVA_DATABASE_PASSWORD` = `<password>`

### 3. Upstash Redis (Sessions, OAuth State, Rate Limiting)
- **Where:** [Upstash Console](https://console.upstash.com)
- **Resources to Create:**
  1. Redis Database: **`musickh-ai-production-redis`** (TLS enabled).
- **Values to Collect:**
  - `REDIS_URL` = `rediss://default:<password>@<host>:6379`
  - `REDIS_HOST` = `<host>`
  - `REDIS_PORT` = `6379`
  - `REDIS_PASSWORD` = `<password>`
  - `REDIS_SSL_ENABLED` = `true`

### 4. Internal Cryptographic Secrets (Generate Locally — Never Reuse)
Run `openssl rand -hex 32` **four separate times** on your machine to generate:
- `SECRET_KEY`
- `CSRF_SECRET_KEY`
- `PROVIDER_SECRETS_MASTER_KEY`
- `INTERNAL_SERVICE_TOKEN`

---

## Phase B — MUST CREATE BEFORE PRIVATE BETA (Studio Auth & GPU AI)

### 5. Google Cloud Console (Google OAuth — User Studio ONLY)
- **Where:** [Google Cloud Console — Credentials](https://console.cloud.google.com/apis/credentials)
- **Resources to Create:**
  1. OAuth Consent Screen configured for `musickh.com`.
  2. OAuth 2.0 Client ID (Web Application): **`MusicKH AI Studio — Google OAuth`**.
  3. **Authorised JavaScript origins:**
     - `http://localhost:3000`
     - `http://studio.localhost:3000`
     - `https://studio.musickh.com`
  4. **Authorised redirect URIs:**
     - `http://localhost:8000/api/v1/auth/oauth/google/callback`
     - `https://api.musickh.com/api/v1/auth/oauth/google/callback`
- **Values to Collect:**
  - `GOOGLE_OAUTH_CLIENT_ID`
  - `GOOGLE_OAUTH_CLIENT_SECRET`

### 6. RunPod (NVIDIA GPU AI Workers)
- **Where:** [RunPod Console](https://www.runpod.io/console)
- **Resources to Create:**
  1. GPU Pod / Serverless Template: **`musickh-ai-gpu-worker`**.
  2. API Key for worker orchestration.
- **Values to Collect:**
  - `GPU_PROVIDER` = `runpod_pod`
  - `GPU_WORKER_URL` = `https://<pod-id>-8100.proxy.runpod.net`
  - `RUNPOD_API_KEY`

---

## Phase C — MUST CREATE BEFORE PUBLIC PRODUCTION (Additional Studio Social Logins)

### 7. Meta for Developers (Facebook Login — User Studio ONLY)
- **Where:** [Meta Developers](https://developers.facebook.com/apps)
- **Resources to Create:**
  1. Consumer/Authenticate App: **`MusicKH AI Studio — Facebook Login`**.
  2. Valid OAuth Redirect URI: `https://api.musickh.com/api/v1/auth/oauth/facebook/callback`.
- **Values to Collect:**
  - `FACEBOOK_APP_ID`
  - `FACEBOOK_APP_SECRET`

### 8. Apple Developer Portal (Sign in with Apple — User Studio ONLY)
- **Where:** [Apple Developer Identifiers & Keys](https://developer.apple.com/account/resources)
- **Resources to Create:**
  1. Services ID: **`com.musickh.ai.studio`** (enable Sign in with Apple).
  2. Domain: `api.musickh.com`; Return URL: `https://api.musickh.com/api/v1/auth/oauth/apple/callback`.
  3. Key: **`MusicKH AI Studio Sign In`** (download `.p8` file once — store securely, never commit!).
- **Values to Collect:**
  - `APPLE_CLIENT_ID` = `com.musickh.ai.studio`
  - `APPLE_TEAM_ID`
  - `APPLE_KEY_ID`
  - `APPLE_PRIVATE_KEY` (contents of `.p8` with `\n` line breaks)

---

## Phase D — OPTIONAL (Email, Monitoring, Async Queue)

### 9. Resend (or SMTP) — Transactional Email
- **Values:** `RESEND_API_KEY`, `EMAIL_FROM=noreply@musickh.com` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`).

### 10. Sentry — Error Monitoring
- **Values:** `SENTRY_DSN` (backend & frontend).

### 11. Managed RabbitMQ — Only If Enabling Async RabbitMQ Queue
- **Values:** `QUEUE_BACKEND=rabbitmq`, `RABBITMQ_URL=amqps://...`.
