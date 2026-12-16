# MusicKH AI — Environment Variables & Secrets Reference

**Security Rules:**
- Never commit `.env`, `.env.local`, `.dev.vars`, or real credentials to Git.
- Only `NEXT_PUBLIC_*` variables are exposed to the browser. **Never** put API keys, database URLs, or signing secrets in `NEXT_PUBLIC_*` variables.
- Configure Cloudflare Worker secrets via `wrangler secret put` (never in `wrangler*.jsonc` `vars`).

## 1. Frontend / Cloudflare Workers (`apps/web`)

| Variable | Exposure | Required (Phase 1) | Example / Purpose |
|---|---|---|---|
| `ENVIRONMENT` | Server / Worker | Yes | `production` \| `preview` \| `development` |
| `WORKER_SURFACE` | Server / Worker | Yes | `app` \| `studio` \| `admin` |
| `HOSTING_PROVIDER` | Server / Node | Optional | `cloudflare-workers` (auto) \| `hetzner-node` \| `local-node` |
| `NEXT_PUBLIC_APP_NAME` | Public | Yes | `MusicKH AI` |
| `NEXT_PUBLIC_BRAND_URL` | Public | Yes | `https://musickh.com` |
| `NEXT_PUBLIC_APP_URL` | Public | Yes | `https://app.musickh.com` |
| `NEXT_PUBLIC_STUDIO_URL` | Public | Yes | `https://studio.musickh.com` |
| `NEXT_PUBLIC_ADMIN_URL` | Public | Yes | `https://admin.musickh.com` |
| `NEXT_PUBLIC_API_URL` | Public | Yes | `https://api.musickh.com/api/v1` (or `http://localhost:8000/api/v1` in dev) |
| `API_INTERNAL_URL` | **Secret** | Yes (Workers) | `https://api.musickh.com/api/v1` (server-side middleware & queue consumer calls) |
| `NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED` | Public | Yes (Admin) | `true` only when Admin auth is served by Java |
| `NEXT_PUBLIC_ADMIN_JAVA_API_URL` | Public | Yes (Admin) | Java Admin API origin, e.g. `https://<admin-java-host>/api/v1`; never use the Customer API URL |
| `RUNPOD_API_KEY` | **Secret** | Queue Worker | RunPod API key (Phase 1 GPU dispatch) |
| `RUNPOD_WORKER_URL` | **Secret** | Queue Worker | RunPod Serverless/Pod endpoint URL |
| `GPU_WORKER_SHARED_SECRET` | **Secret** | Queue Worker | Shared HMAC secret for RunPod webhook & internal job status updates |

## 2. Backend API (`apps/api` — FastAPI + Neon + R2 + RunPod)

| Variable | Exposure | Required (Phase 1) | Example / Purpose |
|---|---|---|---|
| `APP_ENV` | Server | Yes | `production` \| `development` |
| `DEBUG` | Server | Yes | `false` in production |
| `AI_MOCK_MODE` | Server | Yes | `false` when RunPod is live; `true` for local UI testing without GPU |
| `BRAND_URL` | Server | Yes | `https://musickh.com` |
| `APP_URL` | Server | Yes | `https://app.musickh.com` |
| `STUDIO_URL` | Server | Yes | `https://studio.musickh.com` |
| `ADMIN_URL` | Server | Yes | `https://admin.musickh.com` |
| `API_PUBLIC_URL` | Server | Yes | `https://api.musickh.com` |
| `CORS_ORIGINS` | Server | Yes | `https://musickh.com,https://app.musickh.com,https://studio.musickh.com,https://admin.musickh.com` |
| `SECRET_KEY` | **Secret** | Yes | 64-char random hex string for session/JWT signing |
| `CSRF_SECRET_KEY` | **Secret** | Yes | 64-char random hex string for HMAC CSRF tokens |
| `COOKIE_SECURE` | Server | Yes | `true` in production (HTTPS only), `false` on localhost |
| `COOKIE_SAMESITE` | Server | Yes | `lax` |
| `USER_COOKIE_DOMAIN` | Server | Yes (Prod) | `.musickh.com` (empty on localhost); Admin cookie is always host-only |
| `DATABASE_URL` | **Secret** | Yes | `postgresql+psycopg://<user>:<pass>@<neon-host>/<db>?sslmode=require` |
| `REDIS_URL` | **Secret** | Optional (Phase 1) | Required when using Redis queue/rate-limit backend (Docker / Hetzner) |
| `STORAGE_BACKEND` | Server | Yes | `r2` in production, `local` in development |
| `R2_ACCOUNT_ID` | **Secret** | Yes (Prod) | Cloudflare Account ID |
| `R2_ACCESS_KEY_ID` | **Secret** | Yes (Prod) | R2 S3 API Access Key (scoped to `musickh-ai-media-private`) |
| `R2_SECRET_ACCESS_KEY` | **Secret** | Yes (Prod) | R2 S3 API Secret Key |
| `R2_BUCKET_NAME` | Server | Yes (Prod) | `musickh-ai-media-private` |
| `R2_ENDPOINT_URL` | Server | Yes (Prod) | `https://<account_id>.r2.cloudflarestorage.com` |
| `SIGNED_URL_EXPIRE_SECONDS` | Server | Yes | `900` (15 minutes) |
| `GPU_PROVIDER` | Server | Yes | `runpod_pod` (prod) \| `mock` (dev) |
| `RUNPOD_API_KEY` | **Secret** | Yes (Prod) | RunPod API key |
| `RUNPOD_WORKER_URL` | Server | Yes (Prod) | RunPod worker HTTPS endpoint |
| `GPU_WORKER_SHARED_SECRET` | **Secret** | Yes (Prod) | HMAC-SHA256 webhook verification secret |
| `GPU_IDLE_SHUTDOWN_SECONDS` | Server | Yes | `600` (auto-stop idle GPU pods to control trial spend) |
| `GPU_DAILY_SPEND_LIMIT_USD` | Server | Yes | `25.00` (Phase 1 budget guardrail) |
