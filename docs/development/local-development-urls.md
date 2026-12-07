# MusicKH AI — Local Development URLs Guide

This document defines the standardized local development URLs, host-based routing architecture, environment variables, authentication/cookie isolation, and troubleshooting steps for **MusicKH AI**.

---

## 1. Required Local Development URLs

All three application surfaces run on **port `3000`** through the single Next.js 16 frontend application (`apps/web`):

| Application Surface | Local Development URL | Production URL (Unchanged) | Auth Cookie |
| :--- | :--- | :--- | :--- |
| **Public Website** | `http://localhost:3000` | `https://app.musickh.com` | Public (no session required) |
| **User Studio** | `http://studio.localhost:3000` | `https://studio.musickh.com` | `kh_session` (host-only locally) |
| **Admin Console** | `http://admin.localhost:3000` | `https://admin.musickh.com` | `kh_admin_session` (host-only) |
| **FastAPI Backend** | `http://localhost:8000` | `https://api.musickh.com` *(reserved)* | Proxied via `/api/v1/*` |

---

## 2. Architecture & Host-Based Routing

MusicKH AI uses **one Next.js 16 application** (`apps/web`) rather than three separate frontend dev servers, so no local reverse proxy or second port-3000 process is needed.

### How Requests Are Routed (`apps/web/src/middleware.ts`)

1. **`http://localhost:3000`** (Public Website):
   - Serves public marketing, tool overview, explore, pricing, and legal pages (`/` and public routes).
   - Accessing Studio routes (e.g. `/dashboard`, `/create`, `/library`) redirects to `http://studio.localhost:3000/<path>`.
   - Accessing `/admin` redirects to `http://admin.localhost:3000/admin`.
   - Public CTA and navbar links use `useStudioHref()` (`apps/web/src/lib/use-site-urls.ts`) and `getStudioDestination()` (`apps/web/src/lib/site-url.ts`), resolving to `http://studio.localhost:3000` locally and `https://studio.musickh.com` in production.

2. **`http://studio.localhost:3000`** (User Studio):
   - Unauthenticated requests to `/` or any protected Studio path (e.g. `/create`, `/library`) redirect to `http://studio.localhost:3000/login?callbackUrl=<encoded-path>`.
   - Authenticated requests (valid `kh_session` cookie) rewrite `/` to the internal `/dashboard` workspace.
   - Public-only routes or `/admin` routes on `studio.localhost:3000` are redirected to their owning host (`localhost:3000` or `admin.localhost:3000`).

3. **`http://admin.localhost:3000`** (Admin Console):
   - `/` redirects to `/admin`.
   - Unauthenticated requests to `/admin` or `/admin/*` redirect to `/login` (internally rewritten to `/admin/login`).
   - Authenticated requests require the dedicated `kh_admin_session` cookie; normal Studio users (`kh_session`) are rejected.

4. **API Proxy (`apps/web/next.config.ts` & `apps/web/src/lib/api.ts`)**:
   - On `localhost` and `*.localhost`, `apiFetch()` sends requests to same-origin `/api/v1/*`, which Next.js rewrites to `http://127.0.0.1:8000/api/v1/*`.
   - `allowedDevOrigins` in `apps/web/next.config.ts` explicitly permits `localhost`, `127.0.0.1`, `studio.localhost`, and `admin.localhost`.

---

## 3. Startup Commands

Start the FastAPI backend (`:8000`) and the single Next.js frontend (`:3000`) in separate terminals:

```bash
# Terminal 1 — FastAPI Backend (port 8000)
cd apps/api
DEBUG=false PYTHONPATH="$(cd ../.. && pwd)" .venv/bin/uvicorn app.main:app --reload --port 8000

# Terminal 2 — Next.js Frontend (port 3000)
cd apps/web
npm run dev
```

Once both servers are running, open:
- Public Website: `http://localhost:3000`
- User Studio: `http://studio.localhost:3000`
- Admin Console: `http://admin.localhost:3000`

---

## 4. Environment Variables

Local development configuration must never hardcode production domains (`*.musickh.com`). Production defaults remain in code and production deployment environments.

### Frontend (`apps/web/.env.local`)

```env
NEXT_PUBLIC_APP_NAME="MusicKH AI"
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_STUDIO_URL=http://studio.localhost:3000
NEXT_PUBLIC_ADMIN_URL=http://admin.localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
```

### Backend & Root (`.env` / `apps/api/.env`)

```env
APP_ENV=development
FRONTEND_URL=http://localhost:3000
APP_URL=http://localhost:3000
STUDIO_URL=http://studio.localhost:3000
ADMIN_URL=http://admin.localhost:3000
API_PUBLIC_URL=http://localhost:8000
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://studio.localhost:3000,http://admin.localhost:3000
COOKIE_SECURE=false
COOKIE_SAMESITE=lax
USER_COOKIE_DOMAIN=
```

> **Note:** Keep `USER_COOKIE_DOMAIN=` empty in local development. Only set `USER_COOKIE_DOMAIN=.musickh.com` and `COOKIE_SECURE=true` in production HTTPS environments.

---

## 5. Authentication, Cookies & CORS Isolation

- **Separate Cookies & Auth Domains**:
  - **User Studio** authenticates via `/api/v1/auth/login` and sets `kh_session` (HttpOnly, `SameSite=Lax`, **host-only** on `studio.localhost` in local dev).
  - **Admin Console** authenticates via `/api/v1/admin/auth/login` and sets `kh_admin_session` (HttpOnly, `SameSite=Lax`, **always host-only** on `admin.localhost` / `admin.musickh.com`).
  - A Studio `kh_session` cookie cannot access `http://admin.localhost:3000/admin` or `/api/v1/admin/*` (returns `307 -> /login` on pages and `401` on admin APIs).
  - An Admin `kh_admin_session` cookie cannot silently authenticate into `http://studio.localhost:3000`.
- **Safe Redirect Validation**:
  - `resolveSafeStudioCallback()` in `apps/web/src/lib/site-url.ts` restricts post-login callbacks to relative Studio paths or `http://studio.localhost:3000` (local) / `https://studio.musickh.com` (production), preventing open redirects.
- **CORS**:
  - Both FastAPI (`apps/api/app/core/config.py`, `.env`, `apps/api/.env`) and the Java API Gateway (`services/java/api-gateway`) allow `http://localhost:3000`, `http://127.0.0.1:3000`, `http://studio.localhost:3000`, and `http://admin.localhost:3000` with `Access-Control-Allow-Credentials: true`.

---

## 6. Troubleshooting

### 1. `studio.localhost` or `admin.localhost` Does Not Resolve
Modern macOS, Linux (`systemd-resolved`), Chrome, Safari, Edge, and Firefox natively resolve `*.localhost` to `127.0.0.1` / `::1` per **RFC 6761**, so editing `/etc/hosts` is normally **not** required.

Verify resolution with:
```bash
python3 -c 'import socket; print([socket.getaddrinfo(h, 3000)[0][4][0] for h in ("localhost", "studio.localhost", "admin.localhost")])'
```
If an older tool or VPN blocks `*.localhost` resolution, add these lines to `/etc/hosts`:
```text
127.0.0.1 studio.localhost admin.localhost
::1       studio.localhost admin.localhost
```

### 2. CORS `400 Bad Request` on `studio.localhost:3000`
Ensure `CORS_ORIGINS` in both `.env` and `apps/api/.env` includes `http://studio.localhost:3000` and restart the FastAPI server (`uvicorn`).

### 3. Stale Cookies or Redirect Loops After Switching Environments
Clear cookies for `localhost`, `studio.localhost`, and `admin.localhost` in browser DevTools → Application → Cookies, and verify `COOKIE_SECURE=false` and `USER_COOKIE_DOMAIN=` in `.env`.

### 4. Next.js Cross-Origin Dev Warning
If Next.js logs a cross-origin dev warning for `studio.localhost` or `admin.localhost`, verify `allowedDevOrigins` in `apps/web/next.config.ts` contains `"studio.localhost"` and `"admin.localhost"`, then restart `npm run dev`.
