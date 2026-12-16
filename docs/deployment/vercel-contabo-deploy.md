# MusicKH AI — Production Deployment Guide (Vercel + Contabo VPS + Neon + Cloudflare R2)

This guide covers deploying MusicKH AI using the approved production stack:

- **Frontend (`apps/web`)**: **Vercel** (`app.musickh.com`, `studio.musickh.com`, `admin.musickh.com`)
- **Backend (`apps/api`, `apps/workers`, `redis`, `caddy`)**: **Contabo VPS** (`api.musickh.com`)
- **Database**: **Neon PostgreSQL** (`sslmode=require`, zero resets)
- **Object Storage**: **Cloudflare R2** (S3-compatible bucket)

---

## 1. DNS Configuration (Cloudflare DNS)

Configure the following records in Cloudflare DNS (set **Proxy status = DNS only** while issuing initial SSL certificates):

| Type | Name | Target | Notes |
|---|---|---|---|
| `CNAME` | `app` | `cname.vercel-dns.com` | Public marketing & login |
| `CNAME` | `studio` | `cname.vercel-dns.com` | Protected Music Studio |
| `CNAME` | `admin` | `cname.vercel-dns.com` | Protected Admin Console |
| `A` | `api` | `<CONTABO_VPS_PUBLIC_IP>` | FastAPI backend via Caddy HTTPS |

---

## 2. Database (Neon PostgreSQL) & Storage (Cloudflare R2)

1. **Neon PostgreSQL**: Copy the pooled or direct PostgreSQL connection string (`postgresql+psycopg://...` with `?sslmode=require`). Never wipe or reset existing tables.
2. **Cloudflare R2**:
   - Create private bucket (e.g. `kh-music-ai-voice-private`).
   - Generate an R2 API Token with Read & Write permissions on that bucket.
   - Apply CORS rules from `infrastructure/storage/` if browser direct uploads are used.

---

## 3. Deploy Backend on Contabo VPS

SSH into your Contabo VPS (Ubuntu 22.04/24.04 with Docker + Docker Compose plugin installed):

```bash
# 1. Clone repository
git clone <YOUR_REPO_URL> musickh-ai
cd musickh-ai

# 2. Create production .env from template and fill in real secrets
cp infrastructure/deployment/.env.contabo.example .env
nano .env
chmod 600 .env

# 3. Start Caddy (Auto-HTTPS), Redis, FastAPI API, and RQ Worker
docker compose -f infrastructure/docker-compose/docker-compose.contabo.yml up -d --build

# 4. Check container health and logs
docker compose -f infrastructure/docker-compose/docker-compose.contabo.yml ps
curl -sS https://api.musickh.com/api/v1/health
```

> **Firewall**: Open only ports `22` (SSH), `80` (HTTP redirect), and `443` (HTTPS). Keep Redis (`6379`) and API (`8000`) private inside the Docker network.

---

## 4. Deploy Frontend on Vercel

1. Import the repository in **Vercel Dashboard**.
2. Set **Root Directory** to `apps/web` (uses `apps/web/vercel.json`).
3. Add **Environment Variables** (Production):

```env
API_INTERNAL_URL=https://api.musickh.com/api/v1
NEXT_PUBLIC_API_URL=/api/v1
NEXT_PUBLIC_APP_URL=https://app.musickh.com
NEXT_PUBLIC_STUDIO_URL=https://studio.musickh.com
NEXT_PUBLIC_ADMIN_URL=https://admin.musickh.com
```

> Keeping `NEXT_PUBLIC_API_URL=/api/v1` proxies API requests through Next.js rewrites (`apps/web/next.config.ts`) to `API_INTERNAL_URL`, so first-party cookies (`kh_session` and `__Host-kh_admin_session`) work reliably across `app`, `studio`, and `admin` subdomains.

4. Attach all 3 custom domains in **Vercel Project → Settings → Domains**:
   - `app.musickh.com`
   - `studio.musickh.com`
   - `admin.musickh.com`
5. Trigger deployment and verify:
   - `https://app.musickh.com` loads the public site.
   - `https://studio.musickh.com` redirects unauthenticated users to `https://app.musickh.com/login`.
   - `https://admin.musickh.com/login` loads the isolated Admin login portal.
