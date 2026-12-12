# MusicKH AI — Production Environment Variables Inventory

**Date:** 2026-12-03  
**Audit Scope:** Full monorepo read-only scan (`apps/web`, `apps/api`, `apps/workers`, `services/java` [11 modules], `services/python` [6 services + common], `packages`, `docker-compose*.yml`, `wrangler*.jsonc`).  
**Total Audited Variables:** **78** (**31 Required for Production**, **47 Optional / Conditional / Proposed**)

---

## 1. Summary Counts by Category

| Category | Total | Required (Prod) | Optional / Conditional | Code Status |
| :--- | :---: | :---: | :---: | :--- |
| Frontend Public & Runtime (`apps/web`) | 10 | 6 | 4 | **IMPLEMENTED** |
| Core App, Security & Sessions (`apps/api`) | 16 | 13 | 3 | **IMPLEMENTED** |
| Database — Neon PostgreSQL (`apps/api`, `services/java`) | 5 | 4 | 1 | **IMPLEMENTED** |
| Object Storage — Cloudflare R2 (`apps/api`, `services/python`) | 8 | 6 | 2 | **IMPLEMENTED** |
| Cache & Queue — Redis / RabbitMQ (`apps/api`, `services/java`, `services/python`) | 9 | 1 (`REDIS_URL`) | 8 | **IMPLEMENTED** *(RabbitMQ optional)* |
| OAuth — Google / Apple / Facebook (`apps/api`) | 7 | 2 *(Google OAuth for Studio)* | 5 | **IMPLEMENTED** *(Google PKCE+OIDC+Callback; real Google test pending)* |
| AI GPU & Model Paths (`apps/api`, `apps/workers`, `services/python`) | 16 | 1 (`AI_MOCK_MODE=false`) + RunPod if GPU active | 15 | **IMPLEMENTED** *(Mock in dev; RunPod in prod)* |
| Email / SMTP (`apps/api`, `services/java/notification-service`) | 1 | 0 | 1 | **PARTIAL** *(SMTP host check only; Resend NOT in code)* |
| Java Gateway & Service Tuning (`services/java`) | 6 | 0 | 6 | **IMPLEMENTED** *(sensible defaults)* |

---

## 2. Complete Production Environment Variables Table

### A. Frontend (`apps/web` — Public Web, User Studio, Admin Console)

| Variable | Service | Req/Opt | Scope | Class | Purpose | Placeholder Format | Obtain From | Dashboard URL | Free Plan | Cost / Limits | Code Status | Required Before Prod? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_NAME` | `apps/web` | Optional | All | PUBLIC | Brand display name | `MusicKH AI` | Self-defined | N/A | N/A | None | IMPLEMENTED (`wrangler*.jsonc`) | No |
| `NEXT_PUBLIC_APP_URL` | `apps/web` | Required | All | PUBLIC | Public Website canonical URL | `https://app.musickh.com` | Cloudflare DNS | https://dash.cloudflare.com | Yes | Free DNS | IMPLEMENTED | Yes |
| `NEXT_PUBLIC_STUDIO_URL` | `apps/web` | Required | All | PUBLIC | User Studio canonical URL | `https://studio.musickh.com` | Cloudflare DNS | https://dash.cloudflare.com | Yes | Free DNS | IMPLEMENTED | Yes |
| `NEXT_PUBLIC_ADMIN_URL` | `apps/web` | Required | All | PUBLIC | Admin Console canonical URL | `https://admin.musickh.com` | Cloudflare DNS | https://dash.cloudflare.com | Yes | Free DNS | IMPLEMENTED | Yes |
| `NEXT_PUBLIC_API_URL` | `apps/web` | Required | All | PUBLIC | Browser API base URL | `https://api.musickh.com/api/v1` | Cloudflare DNS | https://dash.cloudflare.com | Yes | Free DNS | IMPLEMENTED | Yes |
| `API_INTERNAL_URL` | `apps/web` (SSR/Middleware) | Required | All | INTERNAL | Server-side API proxy URL | `https://api.musickh.com/api/v1` | Backend host | N/A | N/A | None | IMPLEMENTED | Yes |
| `NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED` | `apps/web` (Admin auth) | Required | Admin | PUBLIC | Enables Java-only Admin auth and session validation | `true` | Deployment config | N/A | N/A | None | IMPLEMENTED; fails closed when disabled | Yes |
| `NEXT_PUBLIC_ADMIN_JAVA_API_URL` | `apps/web` (Admin auth) | Required | Admin | PUBLIC | Java Admin API base; Admin auth never falls back to Customer API | `https://<admin-java-host>/api/v1` | Admin Java service deployment | N/A | N/A | None | IMPLEMENTED; must be configured | Yes |
| `NODE_ENV` | `apps/web` | Required | Prod | INFRA | Node runtime mode | `production` | Runtime | N/A | N/A | None | IMPLEMENTED | Yes |
| `ENVIRONMENT` | `apps/web`, `services/python` | Optional | All | INFRA | Deployment environment label | `production` | Runtime | N/A | N/A | None | IMPLEMENTED | No |
| `BUILD_TARGET` | `apps/web` | Optional | Prod | INFRA | Set `docker` for standalone output | `docker` | Build config | N/A | N/A | None | IMPLEMENTED | Only for Docker |
| `HOSTING_PROVIDER` / `HOSTING_REGION` | `apps/web` | Optional | Prod | INFRA | Hosting telemetry metadata | `cloudflare` / `ap-southeast-1` | Self-defined | N/A | N/A | None | IMPLEMENTED | No |

### B. Core Backend, Security, Cookies & CORS (`apps/api`)

| Variable | Service | Req/Opt | Scope | Class | Purpose | Placeholder Format | Obtain From | Dashboard URL | Free Plan | Cost / Limits | Code Status | Required Before Prod? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `APP_ENV` | `apps/api` | Required | All | INFRA | Enables production security guards | `production` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes |
| `DEBUG` | `apps/api` | Required | Prod | INFRA | Must be `false` in production | `false` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes |
| `FRONTEND_URL` | `apps/api` | Required | All | PUBLIC | Primary frontend URL | `https://app.musickh.com` | Cloudflare DNS | https://dash.cloudflare.com | Yes | None | IMPLEMENTED | Yes |
| `APP_URL` / `STUDIO_URL` / `ADMIN_URL` | `apps/api` | Required | All | PUBLIC | Surface URLs for redirects | `https://{app,studio,admin}.musickh.com` | Cloudflare DNS | https://dash.cloudflare.com | Yes | None | IMPLEMENTED | Yes |
| `API_PUBLIC_URL` | `apps/api` | Required | All | PUBLIC | Public API origin (used for OAuth callbacks) | `https://api.musickh.com` | Cloudflare DNS | https://dash.cloudflare.com | Yes | None | IMPLEMENTED | Yes |
| `CORS_ORIGINS` | `apps/api`, `api-gateway` | Required | All | INFRA | Comma-separated allowed origins | `https://app.musickh.com,https://studio.musickh.com,https://admin.musickh.com` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes |
| `SECRET_KEY` | `apps/api` | Required | All | SECRET | Session & token signing key (>=32B) | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | `openssl rand -hex 32` | Local CLI | Free | None | IMPLEMENTED | Yes |
| `CSRF_SECRET_KEY` | `apps/api` | Required | All | SECRET | CSRF HMAC signing key (>=32B) | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | `openssl rand -hex 32` | Local CLI | Free | None | IMPLEMENTED | Yes |
| `PROVIDER_SECRETS_MASTER_KEY` | `apps/api` | Required (Prod) | Prod | SECRET | Encrypts AI provider/engine keys in DB | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | `openssl rand -hex 32` | Local CLI | Free | None | IMPLEMENTED | Yes |
| `COOKIE_SECURE` | `apps/api` | Required | Prod | INFRA | Enforce HTTPS-only cookies (`true`) | `true` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes |
| `COOKIE_SAMESITE` | `apps/api` | Required | Prod | INFRA | SameSite policy (`lax`) | `lax` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes |
| `USER_COOKIE_DOMAIN` | `apps/api` | Required | Prod | INFRA | Shared customer cookie domain | `.musickh.com` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes |
| `ADMIN_COOKIE_NAME` | `apps/api` | Required | Prod | INFRA | Host-only Admin cookie name | `__Host-kh_admin_session` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes |
| `INTERNAL_SERVICE_TOKEN` | `services/java`, `services/python` | Required (Multi-svc) | Prod | INTERNAL | Shared S2S auth header (`X-Internal-Token`) | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | `openssl rand -hex 32` | Local CLI | Free | None | IMPLEMENTED | Yes (when microservices live) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` / `SESSION_EXPIRE_DAYS` | `apps/api` | Optional | All | INFRA | Token/session TTLs | `60` / `7` | Self-defined | N/A | N/A | None | IMPLEMENTED | No |

### C. Database — Neon PostgreSQL (`apps/api`, `services/java`)

| Variable | Service | Req/Opt | Scope | Class | Purpose | Placeholder Format | Obtain From | Dashboard URL | Free Plan | Cost / Limits | Code Status | Required Before Prod? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `PYTHON_DATABASE_URL` | `apps/api` (Customer Neon) | Required | Dev/Prod | SECRET | Customer PostgreSQL URL (`postgresql+psycopg://`, `sslmode=require`) | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Neon Console → Customer project connection details | https://console.neon.tech | Yes | 0.5 GB storage, 190 compute hrs/mo free | IMPLEMENTED | Yes |
| `ADMIN_DATABASE_JDBC_URL` / `ADMIN_DATABASE_USERNAME` / `ADMIN_DATABASE_PASSWORD` | `admin-service` (Admin Neon only) | Required | Dev/Prod | SECRET | Admin PostgreSQL JDBC URL and separate credentials | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Neon Console → Admin project connection details | https://console.neon.tech | Yes | Included in Neon | IMPLEMENTED | Yes |
| `DATABASE_USERNAME` | `services/java` (10 services) | Required (Java) | Prod | SECRET | PostgreSQL user for JDBC | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Neon Console | https://console.neon.tech | Yes | Included in Neon | IMPLEMENTED | Yes (for Java) |
| `DATABASE_PASSWORD` | `services/java` (10 services) | Required (Java) | Prod | SECRET | PostgreSQL password for JDBC | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Neon Console | https://console.neon.tech | Yes | Included in Neon | IMPLEMENTED | Yes (for Java) |
| `DB_POOL_MAX` | `services/java` | Optional | Prod | INFRA | HikariCP max pool size | `5` | Self-defined | N/A | N/A | Respect Neon connection cap | IMPLEMENTED | No |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Local Docker Compose only | Optional | Dev | SECRET | Local Docker Postgres bootstrap | `khmusic` / `__DEV_ONLY__` / `khmusic_db` | Local only | N/A | Free | Local only | IMPLEMENTED | No (Dev only) |

### D. Object Storage — Cloudflare R2 (`apps/api`, `services/python`)

| Variable | Service | Req/Opt | Scope | Class | Purpose | Placeholder Format | Obtain From | Dashboard URL | Free Plan | Cost / Limits | Code Status | Required Before Prod? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `STORAGE_BACKEND` | `apps/api` | Required | Prod | INFRA | Must be `r2` in production | `r2` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes |
| `R2_ACCOUNT_ID` | `apps/api` | Required | Prod | INFRA | Cloudflare Account ID | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Cloudflare Dashboard → R2 | https://dash.cloudflare.com | Yes | 10 GB storage, 10M Class B ops/mo free; zero egress | IMPLEMENTED | Yes |
| `R2_ACCESS_KEY_ID` | `apps/api` | Required | Prod | SECRET | R2 S3 API Access Key ID | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Cloudflare → R2 → Manage API Tokens | https://dash.cloudflare.com | Yes | Included in R2 | IMPLEMENTED | Yes |
| `R2_SECRET_ACCESS_KEY` | `apps/api` | Required | Prod | SECRET | R2 S3 API Secret Access Key | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Cloudflare → R2 → Manage API Tokens | https://dash.cloudflare.com | Yes | Included in R2 | IMPLEMENTED | Yes |
| `R2_BUCKET_NAME` | `apps/api` | Required | Prod | INFRA | Private R2 audio/media bucket | `musickh-ai-private-prod` | Cloudflare → R2 → Buckets | https://dash.cloudflare.com | Yes | Included in R2 | IMPLEMENTED | Yes |
| `R2_ENDPOINT_URL` | `apps/api` | Required | Prod | INFRA | R2 S3 API endpoint | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` | Cloudflare → R2 Bucket Settings | https://dash.cloudflare.com | Yes | Included in R2 | IMPLEMENTED | Yes |
| `S3_ENDPOINT` / `S3_BUCKET` | `services/python` | Optional (Phase 3) | Prod | INFRA | R2 S3 endpoint & bucket for Python services | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` / `musickh-ai-private-prod` | Cloudflare R2 | https://dash.cloudflare.com | Yes | Included in R2 | IMPLEMENTED | When Python services live |
| `SIGNED_URL_EXPIRE_SECONDS` / `LOCAL_STORAGE_PATH` | `apps/api` | Optional | All | INFRA | Presigned URL TTL (`900`) / Dev local path | `900` / `./storage_data` | Self-defined | N/A | N/A | None | IMPLEMENTED | No |

### E. Cache & Queue — Redis & RabbitMQ (`apps/api`, `services/java`, `services/python`)

| Variable | Service | Req/Opt | Scope | Class | Purpose | Placeholder Format | Obtain From | Dashboard URL | Free Plan | Cost / Limits | Code Status | Required Before Prod? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `REDIS_URL` | `apps/api`, `services/python` | Required | Prod | SECRET | Redis connection URI (queues & rate limiting) | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Upstash / Redis Cloud / self-hosted | https://console.upstash.com | Yes | 500K commands/mo free (Upstash) | IMPLEMENTED | Yes |
| `REDIS_HOST` / `REDIS_PORT` | `services/java/api-gateway` | Optional | Prod | INTERNAL | Redis host/port for Gateway rate limiter | `your-redis-host` / `6379` | Redis provider | https://console.upstash.com | Yes | Included | IMPLEMENTED | When Java Gateway live |
| `QUEUE_BACKEND` | `services/python` | Optional | All | INFRA | `redis-streams` or `rabbitmq` | `redis-streams` | Self-defined | N/A | N/A | None | IMPLEMENTED | No |
| `RABBITMQ_URL` | `services/python/common` | Optional | Prod | SECRET | AMQP broker URI (only if `QUEUE_BACKEND=rabbitmq`) | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | CloudAMQP / self-hosted RabbitMQ | https://www.cloudamqp.com | Yes | Little Lemur free tier | IMPLEMENTED | Only if RabbitMQ enabled |
| `ALLOW_IN_MEMORY_FALLBACK` | `services/python/common` | Optional | Prod | INFRA | Set `false` in production | `false` | Self-defined | N/A | N/A | None | IMPLEMENTED | Recommended `false` |
| `JOB_TIMEOUT_SECONDS` / `MAX_JOB_RETRIES` | `apps/api`, `services/python` | Optional | All | INFRA | Job timeout (`900`) & retries (`2`) | `900` / `2` | Self-defined | N/A | N/A | None | IMPLEMENTED | No |

### F. OAuth — Google / Apple / Facebook (`apps/api`)

| Variable | Service | Req/Opt | Scope | Class | Purpose | Placeholder Format | Obtain From | Dashboard URL | Free Plan | Cost / Limits | Code Status | Required Before Prod? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GOOGLE_CLIENT_ID` | `apps/api` | Required (Studio OAuth) | All | PUBLIC | Google OAuth 2.0 Web Client ID (Studio users only) | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Google Cloud Console → Credentials | https://console.cloud.google.com/apis/credentials | Yes | Free | IMPLEMENTED *(mock-tested; live test pending)* | Yes (for Studio Google Login) |
| `GOOGLE_CLIENT_SECRET` | `apps/api` | Required (Studio OAuth) | All | SECRET | Google OAuth 2.0 Client Secret (server-side only) | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | Google Cloud Console → Credentials | https://console.cloud.google.com/apis/credentials | Yes | Free | IMPLEMENTED *(mock-tested; live test pending)* | Yes (for Studio Google Login) |
| `APPLE_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` | `apps/api` | Optional | Prod | SECRET | Apple Sign-In credentials | `__OPTIONAL__` | Apple Developer Portal | https://developer.apple.com | No | \$99/yr | PARTIAL *(callback pending)* | No |
| `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` | `apps/api` | Optional | Prod | SECRET | Facebook OAuth credentials | `__OPTIONAL__` | Meta for Developers | https://developers.facebook.com | Yes | Free | PARTIAL *(callback pending)* | No |

### G. AI GPU Workers & Model Paths (`apps/api`, `apps/workers`, `services/python`)

| Variable | Service | Req/Opt | Scope | Class | Purpose | Placeholder Format | Obtain From | Dashboard URL | Free Plan | Cost / Limits | Code Status | Required Before Prod? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `AI_MOCK_MODE` | `apps/api` | Required | Prod | INFRA | **Must be `false` in production** (enforced by `check_ai_provider_available()`) | `false` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes |
| `GPU_PROVIDER` | `apps/api` | Required | Prod | INFRA | Must be `runpod_pod` (not `mock`) for live AI jobs | `runpod_pod` | Self-defined | N/A | N/A | None | IMPLEMENTED | Yes (for real AI) |
| `RUNPOD_API_KEY` | `apps/api`, `apps/web` (server) | Required (for GPU) | Prod | SECRET | RunPod GraphQL API key | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | RunPod → Settings → API Keys | https://www.runpod.io/console/user/settings | No | Pay-as-you-go (~\$0.34–\$0.69/hr RTX 4090) | IMPLEMENTED | Yes (for real AI) |
| `RUNPOD_POD_TEMPLATE_ID` | `apps/api` | Required (for GPU) | Prod | INFRA | RunPod container template ID | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | RunPod → Templates | https://www.runpod.io/console/user/templates | No | Included | IMPLEMENTED | Yes (for real AI) |
| `RUNPOD_GPU_TYPE_ID` | `apps/api` | Optional | Prod | INFRA | Target GPU SKU | `NVIDIA GeForce RTX 4090` | RunPod GPU list | https://www.runpod.io | No | Usage-based | IMPLEMENTED | No |
| `RUNPOD_WORKER_URL` / `GPU_WORKER_URL` | `apps/api`, `services/python/voice-conversion` | Required (for GPU) | Prod | INTERNAL | Remote GPU inference worker HTTPS URL | `https://gpu-worker.internal.musickh.com` | RunPod Pod / GPU Host | https://www.runpod.io | No | Usage-based | IMPLEMENTED | Yes (for real AI) |
| `GPU_WORKER_SHARED_SECRET` | `apps/api`, `apps/workers`, `services/python` | Required (for GPU) | Prod | SECRET | Shared auth token between API & GPU worker | `__SET_IN_DEPLOYMENT_SECRET_MANAGER__` | `openssl rand -hex 32` | Local CLI | Free | None | IMPLEMENTED | Yes (for real AI) |
| `ACESTEP_MODEL_PATH` / `DEMUCS_MODEL_DIR` / `RVC_MODELS_DIR` / `TTS_MODEL_PATH` | `services/python/*` | Optional (GPU Host) | Prod | INFRA | Local disk paths to model weights on GPU node | `/models/ace-step`, `/models/demucs`, `/models/rvc`, `/models/xtts` | Hugging Face / Model Volume | https://huggingface.co | Yes | Storage cost on GPU volume | IMPLEMENTED | On GPU node |
| `GPU_MAX_CONCURRENT_JOBS` / `GPU_DAILY_SPEND_LIMIT_USD` / `GPU_STARTUP_TIMEOUT_SECONDS` / `GPU_IDLE_SHUTDOWN_SECONDS` | `apps/api` | Optional | Prod | INFRA | Spend cap & concurrency guardrails | `2` / `25.00` / `180` / `600` | Self-defined | N/A | N/A | Protects budget | IMPLEMENTED | Recommended |

### H. Email, Upload Limits & Proposed Future Integrations

| Variable | Service | Req/Opt | Scope | Class | Purpose | Placeholder Format | Obtain From | Dashboard URL | Free Plan | Cost / Limits | Code Status | Required Before Prod? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SMTP_HOST` | `apps/api`, `services/java/notification-service` | Optional | Prod | INFRA | Outbound SMTP hostname (checked for email status) | `smtp.resend.com` | Resend / Postmark / SES | https://resend.com | Yes | 3,000 emails/mo free (Resend) | PARTIAL *(status check only; full SMTP sender not wired)* | No |
| `MAX_UPLOAD_SIZE_MB` / `MAX_AUDIO_DURATION_SECONDS` | `apps/api` | Optional | All | INFRA | Upload size (`50` MB) & audio length (`600` s) limits | `50` / `600` | Self-defined | N/A | N/A | None | IMPLEMENTED | No |
| `SENTRY_DSN` / `RESEND_API_KEY` / `STRIPE_SECRET_KEY` | *(Proposed — NOT in code)* | Optional | Prod | SECRET | Error tracking / Transactional email / Billing | `__PROPOSED_FUTURE__` | Sentry / Resend / Stripe | https://sentry.io, https://resend.com, https://stripe.com | Yes | Tiered | **PROPOSED** *(NOT in source code)* | No |
