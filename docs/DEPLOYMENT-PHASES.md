# MusicKH AI — Deployment Phases Roadmap

This plan scales MusicKH AI from a **2–3 user private trial** to **global enterprise scale** without premature complexity or architectural rewrites.

## Phase 1 — Trial (2–3 Users) — **ACTIVE TARGET**

- **Goal:** Validate end-to-end AI music generation, RVC voice conversion, vocal separation, bilingual KH/EN UX, and admin operations at near-zero fixed cost.
- **Active Domains:**
  - `musickh.com` (Brand) + `www.musickh.com` (`308` redirect to `musickh.com`)
  - `app.musickh.com` (Public App & Auth)
  - `studio.musickh.com` (Authenticated Studio)
  - `admin.musickh.com` (Restricted Admin Console)
  - `api.musickh.com` (FastAPI Backend, when separately deployed)
- **Infrastructure:**
  - **Hosting:** Cloudflare Workers (OpenNext) for web surfaces; single lightweight container/instance for FastAPI `api.musickh.com`.
  - **Database:** Neon PostgreSQL (serverless autoscaling + scale-to-zero, SQLAlchemy + Alembic).
  - **Storage:** Cloudflare R2 private bucket (`musickh-ai-media-private`).
  - **Queue:** Cloudflare Queues (`musickh-ai-jobs` + `musickh-ai-jobs-dlq`).
  - **GPU:** RunPod on-demand/serverless GPU worker with `GPU_IDLE_SHUTDOWN_SECONDS=600` and `GPU_DAILY_SPEND_LIMIT_USD=25.00`.
  - **CI/CD:** GitHub Actions (typecheck, lint, pytest, build).
- **Explicitly Deferred:** No Hetzner provisioning, no separate `auth`/`media`/`cdn`/`hooks` services, no multi-region DB replicas, no billing gateway.

## Phase 2 — Public Launch (100–2,500 Users)

- **Newly Activated Domains:** `docs.musickh.com`, `support.musickh.com`, `status.musickh.com`, `blog.musickh.com`, `hooks.musickh.com`.
- **Additions:**
  - Transactional email service (verification, password reset, support confirmations).
  - Payment/credits billing integration with HMAC-verified webhooks on `hooks.musickh.com`.
  - Admin TOTP MFA enforcement (mandatory for `role=admin`).
  - Automated Neon daily logical backup verification + Cloudflare Analytics / Sentry error tracking + uptime alerting.
  - Cloudflare WAF custom rules + Turnstile bot protection on `/register`, `/login`, and `/help/contact`.

## Phase 3 — Growth (2,500–50,000 Users)

- **Newly Activated Domains:** `media.musickh.com`, `cdn.musickh.com`, `community.musickh.com`, optional `auth.musickh.com`.
- **Additions:**
  - Optional migration of compute from Cloudflare Workers to **Hetzner VPS** (or hybrid edge + Hetzner API/Queue cluster) via `HostingProvider` and `QueueProvider` (Redis + BullMQ).
  - Horizontal RunPod GPU worker pools separated by workload class (Music Gen pool vs RVC/Demucs pool).
  - Neon read replicas + PgBouncer connection pooling + query indexing audit.
  - R2 custom domain (`media.musickh.com`) with Cloudflare Worker edge-signed token validation and `cdn.musickh.com` for public Explore covers/previews.

## Phase 4 — Enterprise (50,000+ Users & Studio Teams)

- **Additions:**
  - Multi-region active-active edge + regional API clusters with automated failover.
  - Dedicated GPU reservations / private RunPod or bare-metal GPU nodes with SLA guarantees.
  - Enterprise SSO (SAML/OIDC), organization workspaces, granular RBAC, and immutable compliance audit exports.
  - Cross-region R2 replication + Neon Point-in-Time Recovery (PITR) with documented RPO <= 5 min, RTO <= 30 min.
  - Advanced usage telemetry, cost-per-track unit economics, and anomaly detection.
