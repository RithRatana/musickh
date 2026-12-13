# MusicKH AI — Official Domain Registry

This document is the single source of truth for all `musickh.com` domains and subdomains across Phases 1–4.
**Rule:** Do **not** provision DNS records, Cloudflare Workers, or TLS certificates for reserved domains until their target phase is reached.

## 1. Domain Registry Table

| Domain | Category | Role | Status | Target Phase |
|---|---|---|---|---|
| `musickh.com` | Main Brand | Primary brand website & canonical apex domain | **Active** | Phase 1 (Trial) |
| `www.musickh.com` | Redirect | Permanent `308` redirect to `https://musickh.com` | **Active** | Phase 1 (Trial) |
| `app.musickh.com` | Core App | Public web application, Explore, Features, Help/Contact, Login & Register | **Active** | Phase 1 (Trial) |
| `studio.musickh.com` | Core App | Authenticated 10-tool AI Music Studio workspace | **Active** | Phase 1 (Trial) |
| `admin.musickh.com` | Core App | Restricted Company Admin Console (isolated host-only session) | **Active** | Phase 1 (Trial) |
| `api.musickh.com` | Platform Service | Central versioned FastAPI Backend (`/api/v1/*`), when separately deployed | **Conditional** | Phase 1 (Trial) |
| `hooks.musickh.com` | Platform Service | Dedicated webhook ingestion endpoint (RunPod callbacks, billing) | **Reserved** | Phase 2 (Public Launch) |
| `docs.musickh.com` | Docs & Support | Public developer & user documentation portal | **Reserved** | Phase 2 (Public Launch) |
| `support.musickh.com` | Docs & Support | Help desk & support ticket portal | **Reserved** | Phase 2 (Public Launch) |
| `status.musickh.com` | Docs & Support | Public uptime & incident status page | **Reserved** | Phase 2 (Public Launch) |
| `blog.musickh.com` | Docs & Support | Product announcements & engineering blog | **Reserved** | Phase 2 (Public Launch) |
| `auth.musickh.com` | Platform Service | Optional dedicated authentication service / IdP | **Reserved** | Phase 3 (Growth) |
| `media.musickh.com` | Platform Service | Signed private media delivery custom domain (R2) | **Reserved** | Phase 3 (Growth) |
| `cdn.musickh.com` | Platform Service | Public static asset & cover-art CDN custom domain | **Reserved** | Phase 3 (Growth) |
| `community.musickh.com` | Docs & Support | Creator showcase & community forum | **Reserved** | Phase 3 (Growth) |

## 2. Canonical Redirect Rules

- `http://musickh.com/*` -> `301/308` -> `https://musickh.com/*` (Cloudflare Always Use HTTPS)
- `https://www.musickh.com/*` -> `308 Permanent Redirect` -> `https://musickh.com/*`
  - Enforced in both Cloudflare Redirect Rules and `apps/web/src/middleware.ts`.
- Unauthenticated request to `https://studio.musickh.com/*` -> `307` -> `https://app.musickh.com/login?callbackUrl=<encoded-studio-url>`
- Request to `/admin*` on `app.musickh.com` or `studio.musickh.com` -> redirect to `https://admin.musickh.com/admin`.

## 3. Code Reference

The canonical TypeScript registry and redirect allowlist live in:
- `apps/web/src/lib/site-url.ts` (`OFFICIAL_DOMAINS`, `DOMAIN_REGISTRY`, `isAllowedRedirectUrl`, `resolveSafeStudioCallback`)
- `apps/web/src/middleware.ts` (host boundary & `www.musickh.com` 308 redirect)
- `apps/api/app/core/config.py` (`BRAND_URL`, `APP_URL`, `STUDIO_URL`, `ADMIN_URL`, `CORS_ORIGINS`)

## 4. Zero-Domain-Change Migration Guarantee

When migrating compute from **Cloudflare Workers (Phase 1)** to **Hetzner VPS (Phase 3/4)**, **zero user-facing domains change**. Only Cloudflare DNS origin targets (proxied A/AAAA/CNAME records behind Cloudflare WAF/TLS) are switched.
