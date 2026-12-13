# MusicKH AI — Production Environment Setup Guide

> **Rule:** Configure all secrets directly in each hosting platform's secret manager. Never commit `.env.production` to Git.

---

## 1. Platform Environment Mapping

### 1.1 Next.js Frontend (`apps/web` — `app.musickh.com`, `studio.musickh.com`, `admin.musickh.com`)
Set **only** public URLs and server-side proxy target:
```dotenv
NEXT_PUBLIC_API_BASE_URL=https://api.musickh.com
NEXT_PUBLIC_APP_URL=https://app.musickh.com
NEXT_PUBLIC_STUDIO_URL=https://studio.musickh.com
NEXT_PUBLIC_ADMIN_URL=https://admin.musickh.com
API_PROXY_TARGET=https://api.musickh.com
```
*(Zero database credentials, zero OAuth client secrets, zero R2 keys.)*

### 1.2 Java API Gateway (`services/java/api-gateway` — `api.musickh.com`)
```dotenv
PORT=8080
LEGACY_API_BASE_URL=https://<internal-fastapi-host>
CORS_ORIGINS=https://app.musickh.com,https://studio.musickh.com,https://admin.musickh.com
REDIS_HOST=<upstash-host>.upstash.io
REDIS_PORT=6379
REDIS_PASSWORD=<upstash-password>
REDIS_SSL_ENABLED=true
GATEWAY_RATE_LIMIT_ENABLED=true
INTERNAL_SERVICE_TOKEN=<32-byte-hex>
```

### 1.3 Java Domain Microservices (10 services under `services/java/*`)
```dotenv
JAVA_DATABASE_JDBC_URL=jdbc:postgresql://<neon-host>/musickh_ai?sslmode=require
JAVA_DATABASE_USERNAME=<neon-user>
JAVA_DATABASE_PASSWORD=<neon-password>
INTERNAL_SERVICE_TOKEN=<32-byte-hex>
```

### 1.4 Python FastAPI (`apps/api`)
Start from `.env.production.example` and populate:
- `APP_ENV=production`, `DEBUG=false`, `COOKIE_SECURE=true`, `COOKIE_DOMAIN=.musickh.com`
- `API_PUBLIC_URL=https://api.musickh.com`, `FRONTEND_URL=https://studio.musickh.com`, `ADMIN_FRONTEND_URL=https://admin.musickh.com`
- `CORS_ORIGINS=https://app.musickh.com,https://studio.musickh.com,https://admin.musickh.com`
- `PYTHON_DATABASE_URL=postgresql+psycopg://<neon-user>:<neon-pass>@<neon-host>/musickh_ai?sslmode=require`
- `REDIS_URL=rediss://default:<upstash-pass>@<upstash-host>:6379`, `ALLOW_IN_MEMORY_FALLBACK=false`
- `STORAGE_BACKEND=r2`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME=musickh-ai-private-prod`, `R2_ENDPOINT_URL=https://<account-id>.r2.cloudflarestorage.com`
- `AI_MOCK_MODE=false`, `GPU_PROVIDER=runpod_pod`, `GPU_WORKER_URL=https://<pod-id>-8100.proxy.runpod.net`, `RUNPOD_API_KEY`
- `SECRET_KEY`, `CSRF_SECRET_KEY`, `PROVIDER_SECRETS_MASTER_KEY`, `INTERNAL_SERVICE_TOKEN`
- Studio OAuth credentials: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, plus Facebook/Apple when enabled.

### 1.5 GPU Workers (`apps/workers` & `services/python/*` on RunPod)
```dotenv
STORAGE_BACKEND=r2
R2_ACCESS_KEY_ID=<r2-key>
R2_SECRET_ACCESS_KEY=<r2-secret>
R2_BUCKET_NAME=musickh-ai-private-prod
R2_ENDPOINT_URL=https://<account-id>.r2.cloudflarestorage.com
REDIS_URL=rediss://default:<upstash-pass>@<upstash-host>:6379
INTERNAL_SERVICE_TOKEN=<32-byte-hex>
```

---

## 2. Pre-Flight Production Validation Checklist

Before starting production traffic:
1. Run `python -c "from app.core.config import get_settings; errs = get_settings().validate_production_config(); assert not errs, errs"` against the production environment.
2. Verify `GET https://api.musickh.com/health` returns `200 OK`.
3. Verify `GET https://api.musickh.com/api/v1/auth/oauth/google/status` reports `configured: true`.
4. Confirm `dev@rithratana.com` does **NOT** exist in production; only `admin@rithratana.com` (`SUPER_ADMIN`) and `support@rithratana.com` (`ADMIN`) exist as admin accounts.
5. Confirm a newly registered Studio user defaults to `PENDING_APPROVAL` and receives `403` on AI generation endpoints until approved by an Admin.
