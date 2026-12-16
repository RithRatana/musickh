# MusicKH AI — Central API Domain Routing (`api.musickh.com`)

**Date:** 2026-12-03

## 1. Domain Topology

| Surface | Production URL | Local Dev URL | Role |
| :--- | :--- | :--- | :--- |
| **Public Website** | `https://app.musickh.com` | `http://localhost:3000` | Public marketing, docs, discovery (no Google Login required) |
| **User Studio** | `https://studio.musickh.com` | `http://studio.localhost:3000` | Authenticated AI Music Production Workspace (Google OAuth + Email/Password) |
| **Admin Console** | `https://admin.musickh.com` | `http://admin.localhost:3000` | Isolated Internal Admin Console (Email/Password + TOTP MFA ONLY) |
| **Central API Domain** | `https://api.musickh.com` | `http://localhost:8000` *(proxied at `/api/v1/*`)* | Single public API edge for `/api/v1/*` |

## 2. Internal vs. Public Routing
- **Public Edge (`https://api.musickh.com/api/v1/*`):** Terminates HTTPS at Cloudflare / Reverse Proxy and routes to the authoritative business backend (currently `apps/api` FastAPI; Strangler-Fig target `services/java/api-gateway` on `:8080`).
- **Internal Python AI Services (`services/python/*` & GPU Workers `:8100–:8105`):** Kept **strictly private/internal** (never exposed directly to browsers). Authenticated via `X-Internal-Token` / `GPU_WORKER_SHARED_SECRET`.
- **Local Development Same-Origin Proxy:** `apps/web/next.config.ts` rewrites `/api/v1/*` on `http://studio.localhost:3000` to `http://127.0.0.1:8000/api/v1/*` so `kh_oauth_state` and `kh_session` cookies bind cleanly to `studio.localhost` with zero cross-host cookie drops.
