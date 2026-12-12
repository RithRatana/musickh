# MusicKH AI — Deployment Targets & Environment Configuration Map

**Date:** 2026-12-03

---

## 1. Deployment Target Compatibility Matrix

> **CRITICAL ARCHITECTURAL WARNING:** Do **NOT** attempt to deploy Java 25 Spring Boot or Python 3.11 AI/FFmpeg workloads onto Cloudflare Workers — Cloudflare Workers is a V8 JavaScript/Wasm isolate runtime and cannot run JVM binaries, FFmpeg subprocesses, PyTorch, or CUDA GPU models.

| Application / Service | Recommended Production Hosting | Runtime | Compatible with Cloudflare Workers? | Exact Env Variables Needed |
| :--- | :--- | :--- | :---: | :--- |
| **Public Website** (`https://app.musickh.com`) | Cloudflare Pages / Workers (via `apps/web/wrangler.jsonc`) or Node 20 Container | Next.js 16 (Node / Edge) | **Yes** | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_STUDIO_URL`, `NEXT_PUBLIC_ADMIN_URL`, `NEXT_PUBLIC_API_URL`, `API_INTERNAL_URL`, `NODE_ENV=production` |
| **User Studio** (`https://studio.musickh.com`) | Cloudflare Pages / Workers (`wrangler.studio.jsonc`) or Node 20 Container | Next.js 16 | **Yes** | Same 6 variables as Public Website (no DB credentials or backend secrets!) |
| **Admin Console** (`https://admin.musickh.com`) | Cloudflare Pages / Workers (`wrangler.admin.jsonc`) or Node 20 Container | Next.js 16 | **Yes** | Same 6 variables as Public Website (strictly isolated `kh_admin_session` cookie) |
| **Active Backend API (`apps/api`)** (`https://api.musickh.com`) | Dedicated Container Host (Hetzner VPS / Google Cloud Run / Railway / Fly.io) | Python 3.11 + FastAPI + FFmpeg | **No** (needs Python + FFmpeg + persistent TCP to Postgres/Redis) | `APP_ENV=production`, `DEBUG=false`, `DATABASE_URL`, `REDIS_URL`, `SECRET_KEY`, `CSRF_SECRET_KEY`, `PROVIDER_SECRETS_MASTER_KEY`, `COOKIE_SECURE=true`, `USER_COOKIE_DOMAIN=.musickh.com`, `ADMIN_COOKIE_NAME=__Host-kh_admin_session`, `CORS_ORIGINS`, `STORAGE_BACKEND=r2`, `R2_*`, `AI_MOCK_MODE=false`, `GPU_PROVIDER=runpod_pod`, `RUNPOD_*`, `GPU_WORKER_SHARED_SECRET` |
| **Java Business Microservices (`services/java`)** *(Phase 3 cutover)* | Container Host (Hetzner / Cloud Run / Kubernetes) | Java 25 (Eclipse Temurin) + Spring Boot 3.5 | **No** (JVM runtime required) | `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DB_POOL_MAX`, `INTERNAL_SERVICE_TOKEN`, `REDIS_HOST`, `REDIS_PORT`, `CORS_ORIGINS` |
| **Python AI GPU Workers (`apps/workers` & `services/python`)** | NVIDIA GPU Host (RunPod Pod / Dedicated RTX 4090 / L40S Node) | Python 3.11 + CUDA + PyTorch + FFmpeg | **No** (NVIDIA GPU + VRAM + multi-GB model weights required) | `GPU_WORKER_SHARED_SECRET`, `INTERNAL_SERVICE_TOKEN`, `REDIS_URL`, `S3_ENDPOINT`, `S3_BUCKET`, `ACESTEP_MODEL_PATH`, `DEMUCS_MODEL_DIR`, `RVC_MODELS_DIR`, `TTS_MODEL_PATH`, `MAX_CONCURRENCY` |

---

## 2. Recommended Environment File Locations

| File | Tracked in Git? | Purpose |
| :--- | :---: | :--- |
| `.env.example` | **Yes** | Local development template (safe defaults, zero real secrets) |
| `.env.production.example` | **Yes** | Production deployment template (`__SET_IN_DEPLOYMENT_SECRET_MANAGER__` placeholders only) |
| `apps/web/.env.example` | **Yes** | Local frontend-only template |
| `.env` / `.env.local` / `apps/web/.env.local` | **NO (`.gitignore`)** | Local developer machine overrides only |
| Production Secrets | **NO (Never on disk in Git)** | Stored in Cloudflare Workers Secrets, Cloud Run Secret Manager, or Hetzner/Docker `.env` injected by deployment vault |

---

## 3. Production Readiness Verdict
- **Frontend (`apps/web`), Active API (`apps/api`), Neon DB, Cloudflare R2, Managed Redis:** Ready for production configuration once you supply real credentials in your Secret Manager.
- **Live GPU AI Music / RVC / Demucs:** **Not Production Ready** until a RunPod/NVIDIA GPU worker with ACE-Step, RVC, and Demucs weights is deployed (`AI_MOCK_MODE=false`).
- **Google OAuth & Self-Serve Billing:** **Not Production Ready** until `/api/v1/auth/oauth/google/callback`, `users.approval_status`, and payment provider integration are completed.
