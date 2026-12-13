# MusicKH AI — Production Secrets Matrix

> **Rule:** Every variable listed below is a **SECRET**. Never commit real values to Git, never log them, and never expose them via `NEXT_PUBLIC_*`.

---

## 1. Secret Inventory & Service Ownership

| Secret Variable | Owner / Source | Consuming Services | Rotation Cadence | Generation / Retrieval |
| :--- | :--- | :--- | :---: | :--- |
| `SECRET_KEY` | Internal | `apps/api` | 90 days | `openssl rand -hex 32` |
| `CSRF_SECRET_KEY` | Internal | `apps/api` | 90 days | `openssl rand -hex 32` |
| `PROVIDER_SECRETS_MASTER_KEY` | Internal | `apps/api` | 180 days (re-encrypt) | `openssl rand -hex 32` |
| `INTERNAL_SERVICE_TOKEN` | Internal | `apps/api`, `services/java/*`, `services/python/*` | 90 days | `openssl rand -hex 32` |
| `PYTHON_DATABASE_URL` | Neon PostgreSQL | `apps/api` | 90 days | Neon Console (`postgresql+psycopg://...?sslmode=require`) |
| `JAVA_DATABASE_JDBC_URL` | Neon PostgreSQL | `services/java/*` (10 services) | 90 days | Neon Console (`jdbc:postgresql://...?sslmode=require`) |
| `JAVA_DATABASE_USERNAME` | Neon PostgreSQL | `services/java/*` | 90 days | Neon role username |
| `JAVA_DATABASE_PASSWORD` | Neon PostgreSQL | `services/java/*` | 90 days | Neon role password |
| `REDIS_URL` | Upstash Redis | `apps/api`, `apps/workers` | 90 days | Upstash TLS URI (`rediss://...`) |
| `REDIS_PASSWORD` | Upstash Redis | `services/java/api-gateway` | 90 days | Upstash Console password |
| `R2_ACCESS_KEY_ID` | Cloudflare R2 | `apps/api`, `services/python/*` | 90 days | Token `musickh-ai-production-r2` |
| `R2_SECRET_ACCESS_KEY` | Cloudflare R2 | `apps/api`, `services/python/*` | 90 days | Token `musickh-ai-production-r2` |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Google Cloud | `apps/api` | On compromise / 180d | Google Cloud Credentials |
| `FACEBOOK_APP_SECRET` | Meta Developers | `apps/api` | On compromise / 180d | Meta App Settings → Basic |
| `APPLE_PRIVATE_KEY` | Apple Developer | `apps/api` | 180 days | `.p8` key (`MusicKH AI Studio Sign In`) |
| `RUNPOD_API_KEY` | RunPod | `apps/api`, `apps/workers` | 90 days | RunPod Account Settings |
| `RESEND_API_KEY` / `SMTP_PASS` | Resend / SMTP | `apps/api` (optional) | 90 days | Email provider dashboard |
| `RABBITMQ_URL` | RabbitMQ | `apps/api`, `apps/workers` (optional) | 90 days | Managed AMQP broker |
| `ADMIN_BOOTSTRAP_PASSWORD` | Owner (one-time) | `apps/api` (bootstrap only) | Remove after bootstrap | Password manager (24+ chars) |

---

## 2. Secret Handling Guardrails

1. **Zero Frontend Exposure:** `apps/web` receives ONLY public URLs (`NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_STUDIO_URL`, `NEXT_PUBLIC_ADMIN_URL`) and server-only proxy routing (`API_PROXY_TARGET`).
2. **Git Protection:** `.gitignore` blocks `.env`, `.env.local`, `.env.production`, `.env.staging`, `.env.test`, `.env.*.local`, `*.pem`, `*.key`, and `*.p8`.
3. **Startup Validation:** `Settings.validate_production_config()` checks length, TLS schemes, and non-default values without printing any secret value.
4. **Admin Control Plane Encryption:** Dynamic provider API keys saved in the Admin Control Plane are encrypted at rest with `PROVIDER_SECRETS_MASTER_KEY` and returned masked in API responses.
