# MusicKH AI — Phase 1 Cloudflare Deployment Guide

This guide covers deploying **Phase 1 (2–3 user Trial)** on Cloudflare Workers (OpenNext), Neon PostgreSQL, Cloudflare R2, Cloudflare Queues, and RunPod GPU Workers.

## 1. Phase 1 Active Domains & Workers

| Worker Name | Wrangler Config | Custom Domain(s) |
|---|---|---|
| `musickh-ai-app` | `apps/web/wrangler.jsonc` | `musickh.com`, `www.musickh.com` (308 -> `musickh.com`), `app.musickh.com` |
| `musickh-ai-studio` | `apps/web/wrangler.studio.jsonc` | `studio.musickh.com` |
| `musickh-ai-admin` | `apps/web/wrangler.admin.jsonc` | `admin.musickh.com` |
| `musickh-ai-queue-consumer` | `apps/web/wrangler.queue.jsonc` | *(Queue consumer only — no public route)* |

> **Do NOT create Workers or DNS records for reserved domains** (`auth.`, `media.`, `cdn.`, `hooks.`, `docs.`, `support.`, `status.`, `blog.`, `community.`) in Phase 1.

## 2. One-Time Cloudflare Resource Provisioning

Run these commands once after `npx wrangler login`:

```bash
# 1. Create private R2 buckets (public access MUST stay disabled)
npx wrangler r2 bucket create musickh-ai-media-private
npx wrangler r2 bucket create musickh-ai-media-preview

# 2. Create Cloudflare Queues + Dead Letter Queues
npx wrangler queues create musickh-ai-jobs
npx wrangler queues create musickh-ai-jobs-dlq
npx wrangler queues create musickh-ai-jobs-preview
npx wrangler queues create musickh-ai-jobs-preview-dlq
```

## 3. Configure Secrets (Never Commit to Git)

```bash
cd apps/web

# Studio & Queue Consumer shared secrets
npx wrangler secret put API_INTERNAL_URL --config wrangler.studio.jsonc
npx wrangler secret put RUNPOD_API_KEY --config wrangler.queue.jsonc
npx wrangler secret put RUNPOD_WORKER_URL --config wrangler.queue.jsonc
npx wrangler secret put GPU_WORKER_SHARED_SECRET --config wrangler.queue.jsonc
```

## 4. Build & Deploy Commands

```bash
cd apps/web
npm ci

# Build OpenNext bundle for Cloudflare Workers
npm run cf:build

# Deploy the 3 web Workers + 1 Queue Consumer Worker
npx wrangler deploy --config wrangler.jsonc
npx wrangler deploy --config wrangler.studio.jsonc
npx wrangler deploy --config wrangler.admin.jsonc
npx wrangler deploy --config wrangler.queue.jsonc
```

## 5. DNS, TLS & Edge Security Checklist

1. **SSL/TLS Mode:** `Full (Strict)` + **Always Use HTTPS: On** + **Minimum TLS 1.2**.
2. **Canonical `www` Redirect Rule:** `www.musickh.com/*` -> `308 Permanent Redirect` -> `https://musickh.com/$1` (also enforced in `apps/web/src/middleware.ts`).
3. **Admin Protection:** Attach a **Cloudflare Access** Zero Trust policy (Email OTP / Passkey) to `admin.musickh.com/*` for Phase 1 Admin MFA.
4. **Backend API (`api.musickh.com`):** Deploy `apps/api` (FastAPI) on a single lightweight container with `DATABASE_URL` pointing to Neon PostgreSQL, `COOKIE_SECURE=true`, `USER_COOKIE_DOMAIN=.musickh.com`, and `CORS_ORIGINS=https://musickh.com,https://app.musickh.com,https://studio.musickh.com,https://admin.musickh.com`.
