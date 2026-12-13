# MusicKH AI — Final Environment Variable Inventory

> **Status:** Authoritative Master Inventory (verified against repository source code)  
> **Classification:** Secret = sensitive credential/key (never commit, never prefix `NEXT_PUBLIC_`); Public = safe for browser bundle; Internal = non-secret operational/routing config.

---

## 1. Core Application & Domain Routing

| Variable | Consuming Service(s) | Required (Prod) | Class | Prod Example / Format |
| :--- | :--- | :---: | :---: | :--- |
| `APP_ENV` | `apps/api`, `services/java/*` | Yes | Internal | `production` |
| `DEBUG` | `apps/api` | Yes | Internal | `false` |
| `API_PUBLIC_URL` | `apps/api` | Yes | Public | `https://api.musickh.com` |
| `FRONTEND_URL` | `apps/api` | Yes | Public | `https://studio.musickh.com` |
| `ADMIN_FRONTEND_URL` | `apps/api` | Yes | Public | `https://admin.musickh.com` |
| `PUBLIC_WEB_URL` | `apps/api` | Optional | Public | `https://app.musickh.com` |
| `CORS_ORIGINS` | `apps/api`, `api-gateway` | Yes | Internal | `https://app.musickh.com,https://studio.musickh.com,https://admin.musickh.com` |
| `NEXT_PUBLIC_API_BASE_URL` | `apps/web` | Yes | Public | `https://api.musickh.com` |
| `NEXT_PUBLIC_APP_URL` | `apps/web` | Yes | Public | `https://app.musickh.com` |
| `NEXT_PUBLIC_STUDIO_URL` | `apps/web` | Yes | Public | `https://studio.musickh.com` |
| `NEXT_PUBLIC_ADMIN_URL` | `apps/web` | Yes | Public | `https://admin.musickh.com` |
| `API_PROXY_TARGET` | `apps/web` (server-side) | Yes | Internal | `https://api.musickh.com` |
| `LEGACY_API_BASE_URL` | `services/java/api-gateway` | Yes | Internal | Internal FastAPI upstream URL |

---

## 2. Security, Sessions & Service-to-Service Auth

| Variable | Consuming Service(s) | Required (Prod) | Class | Notes |
| :--- | :--- | :---: | :---: | :--- |
| `SECRET_KEY` | `apps/api` | Yes | **Secret** | `>= 32` bytes random hex (`openssl rand -hex 32`) |
| `CSRF_SECRET_KEY` | `apps/api` | Yes | **Secret** | `>= 32` bytes random hex (distinct from `SECRET_KEY`) |
| `PROVIDER_SECRETS_MASTER_KEY` | `apps/api` | Yes | **Secret** | Encrypts Admin Control Plane stored provider secrets |
| `INTERNAL_SERVICE_TOKEN` | `apps/api`, `services/java/*`, `services/python/*` | Yes | **Secret** | `X-Internal-Token` shared secret for internal calls |
| `COOKIE_SECURE` | `apps/api` | Yes | Internal | `true` (mandatory in production) |
| `COOKIE_SAMESITE` | `apps/api` | Yes | Internal | `lax` |
| `COOKIE_DOMAIN` | `apps/api` | Yes | Internal | `.musickh.com` |
| `ADMIN_COOKIE_NAME` | `apps/api` | Yes | Internal | `musickh_admin_session` (isolated from Studio cookie) |
| `USER_COOKIE_NAME` | `apps/api` | Yes | Internal | `musickh_user_session` |
| `AUTH_ENFORCE_USER_APPROVAL` | `apps/api` | Yes | Internal | `true` (blocks `PENDING_APPROVAL` users on AI routes) |

---

## 3. Database (Neon PostgreSQL — Runtime-Separated)

| Variable | Consuming Service(s) | Required (Prod) | Class | Notes |
| :--- | :--- | :---: | :---: | :--- |
| `PYTHON_DATABASE_URL` | `apps/api` | Yes | **Secret** | `postgresql+psycopg://<user>:<pass>@<neon-host>/musickh_ai?sslmode=require` |
| `DATABASE_URL` | `apps/api` (legacy fallback) | Local only | **Secret** | Used locally if `PYTHON_DATABASE_URL` is unset; must NOT be `jdbc:` for Python |
| `JAVA_DATABASE_JDBC_URL` | `services/java/*` (10 domain services) | Yes | **Secret** | `jdbc:postgresql://<neon-host>/musickh_ai?sslmode=require` |
| `JAVA_DATABASE_USERNAME` | `services/java/*` | Yes | **Secret** | Neon role username |
| `JAVA_DATABASE_PASSWORD` | `services/java/*` | Yes | **Secret** | Neon role password |

---

## 4. Cache & Rate Limiting (Upstash Redis TLS)

| Variable | Consuming Service(s) | Required (Prod) | Class | Notes |
| :--- | :--- | :---: | :---: | :--- |
| `REDIS_URL` | `apps/api`, `apps/workers` | Yes | **Secret** | `rediss://default:<password>@<upstash-host>:6379` |
| `REDIS_HOST` | `services/java/api-gateway` | Yes | Internal | `<upstash-host>.upstash.io` |
| `REDIS_PORT` | `services/java/api-gateway` | Yes | Internal | `6379` |
| `REDIS_PASSWORD` | `services/java/api-gateway` | Yes | **Secret** | Upstash Redis password |
| `REDIS_SSL_ENABLED` | `services/java/api-gateway` | Yes | Internal | `true` in production; `false` locally |
| `ALLOW_IN_MEMORY_FALLBACK` | `apps/api` | Yes | Internal | `false` in production (strict Redis for OAuth state & rate limits) |

---

## 5. Object Storage (Cloudflare R2 — Private Bucket)

| Variable | Consuming Service(s) | Required (Prod) | Class | Notes |
| :--- | :--- | :---: | :---: | :--- |
| `STORAGE_BACKEND` | `apps/api`, `services/python/*` | Yes | Internal | `r2` (local dev uses `local`) |
| `R2_ACCOUNT_ID` | `apps/api` | Yes | Internal | Cloudflare Account ID |
| `R2_ACCESS_KEY_ID` | `apps/api`, `services/python/*` | Yes | **Secret** | R2 S3 API Access Key ID (`musickh-ai-production-r2`) |
| `R2_SECRET_ACCESS_KEY` | `apps/api`, `services/python/*` | Yes | **Secret** | R2 S3 API Secret Access Key |
| `R2_BUCKET_NAME` | `apps/api`, `services/python/*` | Yes | Internal | `musickh-ai-private-prod` |
| `R2_ENDPOINT_URL` | `apps/api`, `services/python/*` | Yes | Internal | `https://<account-id>.r2.cloudflarestorage.com` |
| `R2_PUBLIC_URL` | `apps/api` | Optional | Public | Leave empty for private-only signed-URL access |

---

## 6. Social Login Providers (User Studio ONLY)

| Variable | Consuming Service(s) | Required | Class | Notes |
| :--- | :--- | :---: | :---: | :--- |
| `GOOGLE_OAUTH_CLIENT_ID` | `apps/api` | Prod (Studio) | Public | Google Cloud OAuth 2.0 Web Client ID |
| `GOOGLE_OAUTH_CLIENT_SECRET` | `apps/api` | Prod (Studio) | **Secret** | Google Cloud OAuth 2.0 Client Secret |
| `GOOGLE_OAUTH_REDIRECT_URI` | `apps/api` | Optional override | Public | Defaults to `${API_PUBLIC_URL}/api/v1/auth/oauth/google/callback` |
| `FACEBOOK_APP_ID` | `apps/api` | Optional / Beta | Public | Meta App ID (`MusicKH AI Studio — Facebook Login`) |
| `FACEBOOK_APP_SECRET` | `apps/api` | Optional / Beta | **Secret** | Meta App Secret |
| `APPLE_CLIENT_ID` | `apps/api` | Optional / Beta | Public | Apple Services ID (`com.musickh.ai.studio`) |
| `APPLE_TEAM_ID` | `apps/api` | Optional / Beta | Public | 10-character Apple Developer Team ID |
| `APPLE_KEY_ID` | `apps/api` | Optional / Beta | Public | 10-character Sign in with Apple Key ID |
| `APPLE_PRIVATE_KEY` | `apps/api` | Optional / Beta | **Secret** | Contents of `.p8` key (newline-escaped `\n` or base64) |

---

## 7. AI Inference & GPU Workers (RunPod)

| Variable | Consuming Service(s) | Required (Prod) | Class | Notes |
| :--- | :--- | :---: | :---: | :--- |
| `AI_MOCK_MODE` | `apps/api` | Yes | Internal | `false` in production (hard-enforced) |
| `GPU_PROVIDER` | `apps/api` | Yes | Internal | `runpod_pod` (never `mock` in production) |
| `GPU_WORKER_URL` | `apps/api` | Yes | Internal | Canonical remote HTTPS GPU worker endpoint |
| `RUNPOD_WORKER_URL` | `apps/api` | Legacy fallback | Internal | Supported fallback when `GPU_WORKER_URL` is unset |
| `RUNPOD_API_KEY` | `apps/api`, `apps/workers` | Yes (RunPod) | **Secret** | RunPod API key for worker management / auth |
| `QUEUE_BACKEND` | `apps/api`, `apps/workers` | Optional | Internal | `redis` (default) or `rabbitmq` |
| `RABBITMQ_URL` | `apps/api`, `apps/workers` | Optional | **Secret** | Only required when `QUEUE_BACKEND=rabbitmq` |

---

## 8. Optional Operational Services (Email, Monitoring, Admin Bootstrap)

| Variable | Consuming Service(s) | Required | Class | Notes |
| :--- | :--- | :---: | :---: | :--- |
| `RESEND_API_KEY` | `apps/api` | Optional | **Secret** | Transactional email (approval notices, resets) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | `apps/api` | Optional | **Secret** | Alternative SMTP relay if not using Resend |
| `EMAIL_FROM` | `apps/api` | Optional | Public | e.g., `noreply@musickh.com` |
| `SENTRY_DSN` | `apps/api`, `apps/web` | Optional | Internal | Error tracking DSN |
| `ADMIN_BOOTSTRAP_EMAIL` | `apps/api` | One-time setup | Internal | `admin@rithratana.com` (`SUPER_ADMIN`) — never `dev@rithratana.com` in prod |
| `ADMIN_BOOTSTRAP_PASSWORD` | `apps/api` | One-time setup | **Secret** | Strong initial password; rotate/remove after bootstrap |
