# MusicKH AI — Future Migration Guide (Cloudflare Workers -> Hetzner VPS)

> **Status:** Prepared for **Phase 3 (Growth)**. **Do NOT provision or deploy Hetzner during Phase 1.**

## 1. Zero-Domain-Change Guarantee

Because Cloudflare remains the authoritative DNS, WAF, and TLS edge in front of MusicKH AI, migrating compute from Cloudflare Workers to Hetzner VPS requires **zero changes to user-facing domains**:
- `musickh.com` (`www.musickh.com` -> `308` -> `musickh.com`)
- `app.musickh.com`
- `studio.musickh.com`
- `admin.musickh.com`
- `api.musickh.com`

## 2. Services That Stay Unchanged (Zero Data Migration)

| Service | Stays Unchanged? | Notes |
|---|---|---|
| **Neon PostgreSQL** | Yes | Same `DATABASE_URL`; zero schema or data migration |
| **Cloudflare R2** | Yes | Same S3-compatible bucket & presigned URLs (`$0` egress) |
| **RunPod GPU Workers** | Yes | Same `RunPodAIProvider` & HMAC-signed callbacks |
| **Cloudflare DNS/WAF** | Yes | Switch Worker routes to proxied A/AAAA records pointing to Hetzner reverse proxy |

## 3. Provider Abstraction Swaps (`apps/web/src/lib/platform/`)

| Abstraction | Phase 1 (Cloudflare) | Future (Hetzner VPS) |
|---|---|---|
| `HostingProvider` | `CloudflareWorkersHostingProvider` | `NodeHostingProvider("hetzner-node")` (`HOSTING_PROVIDER=hetzner-node`) |
| `QueueProvider` | `CloudflareQueueProvider` | Redis + BullMQ / RQ worker (already scaffolded in `apps/api/app/services/queue.py`) |
| `StorageProvider` | `R2StorageProvider` (Workers binding) | S3/R2 SDK adapter (`R2StorageAdapter` in `apps/api/app/services/storage.py`) |
| `AIProvider` | `RunPodAIProvider` | `RunPodAIProvider` (unchanged) |
| `JobRepository` | `ApiJobRepository` | `ApiJobRepository` (unchanged, over localhost/private VPC) |

## 4. Target Hetzner VPS Topology (Phase 3)

- **Reverse Proxy:** Caddy or Nginx with Cloudflare Origin Certificate + Authenticated Origin Pulls (only accept traffic from Cloudflare IP ranges on ports 80/443).
- **Containers (`docker-compose.prod.yml`):**
  - `web` (Next.js standalone Node.js server serving `musickh.com`, `app.`, `studio.`, `admin.`)
  - `api` (FastAPI `uvicorn` / `gunicorn` workers behind `api.musickh.com`)
  - `redis` (internal queue + rate-limit store, bound to `127.0.0.1` only)
  - `worker` (queue dispatcher calling RunPod GPU endpoints)
- **Firewall:** Hetzner Cloud Firewall allowing SSH (key-only, non-root, restricted IP) and HTTPS from Cloudflare IPv4/IPv6 ranges only.

## 5. Cutover & Rollback Runbook

1. Provision Hetzner VPS and deploy containers pointing to staging Neon branch & preview R2 bucket.
2. Run smoke tests for KH/EN switching, `app` -> `studio` cross-subdomain login, `admin` host-only login, R2 signed upload/download, and RunPod job dispatch.
3. Point Hetzner containers to production Neon & R2.
4. Flip Cloudflare DNS/Worker routes per subdomain with low TTL (`60s`), starting with `api.musickh.com`, then `app.`, `studio.`, `admin.`.
5. **Instant Rollback:** Re-enable the existing Cloudflare Worker routes in the Cloudflare dashboard (< 60 seconds) since Neon, R2, and RunPod are shared.
