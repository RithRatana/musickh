# MusicKH AI — Local Development Guide

**Date:** 2026-12-03

## 1. Local Application URLs

| Surface | Local URL | Backing Process |
| :--- | :--- | :--- |
| **Public Website** | `http://localhost:3000` | `apps/web` (Next.js 16 on `:3000`) |
| **User Studio** | `http://studio.localhost:3000` | `apps/web` (host-routed via `middleware.ts`) |
| **Admin Console** | `http://admin.localhost:3000` | `apps/web` (host-routed via `middleware.ts`) |
| **Active Backend API** | `http://localhost:8000` | `apps/api` (FastAPI `uvicorn` on `:8000`) |

*(See also `docs/development/local-development-urls.md` for detailed hostname, cookie, and CORS troubleshooting.)*

## 2. Independent Build & Test Commands

```bash
# Shared TypeScript packages
npm run packages:typecheck
npm run packages:test

# Frontend (Next.js 16)
npm run web:lint
npm run web:typecheck
npm run web:build

# Active FastAPI Backend & Security Tests (57 tests)
npm run api:test

# Java 21+ Spring Boot Services (11 Maven modules)
cd services/java && mvn test -q

# Python AI Microservices
PYTHONPATH="services/python" apps/api/.venv/bin/pytest services/python/ -q
```

## 3. Local Startup Commands

```bash
# Terminal 1 — FastAPI Backend (:8000)
cd apps/api
DEBUG=false PYTHONPATH="$(cd ../.. && pwd)" .venv/bin/uvicorn app.main:app --reload --port 8000

# Terminal 2 — Next.js Frontend (:3000)
cd apps/web
npm run dev
```

## 4. Environment Variables (Local Dev — Never Commit Secrets)

- **Root `.env` / `apps/api/.env`**: Copy from `.env.example`. Ensure `CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://studio.localhost:3000,http://admin.localhost:3000`, `COOKIE_SECURE=false`, `USER_COOKIE_DOMAIN=`.
- **Frontend `apps/web/.env.local`**: Copy from `apps/web/.env.example`. Set `NEXT_PUBLIC_APP_URL=http://localhost:3000`, `NEXT_PUBLIC_STUDIO_URL=http://studio.localhost:3000`, `NEXT_PUBLIC_ADMIN_URL=http://admin.localhost:3000`, `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`.
- Production domains (`https://app.musickh.com`, `https://studio.musickh.com`, `https://admin.musickh.com`) are configured exclusively in production deployment environments.
