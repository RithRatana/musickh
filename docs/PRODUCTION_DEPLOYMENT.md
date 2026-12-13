# Production Deployment (Hetzner Ubuntu 24.04 LTS + Caddy + Cloudflare)

## 1. Server Preparation (Hetzner CPU VPS)
```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git ufw
sudo ufw allow 22/tcp && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw --force enable
```

## 2. Configure DNS & Domain
- In Cloudflare DNS, point `A` record for `khmusic.example.com` to your Hetzner VPS IP (Proxied, SSL/TLS set to **Full (strict)**).
- Update `infrastructure/caddy/Caddyfile` with your real domain and email.

## 3. Deploy
```bash
git clone <your-repo-url> kh-music-ai-voice && cd kh-music-ai-voice
cp .env.example .env
# Fill in Neon DATABASE_URL, Cloudflare R2, RunPod API Key, SECRET_KEY, CSRF_SECRET_KEY, COOKIE_SECURE=true
chmod +x infrastructure/scripts/*.sh
./infrastructure/scripts/deploy.sh
```

## 4. Rollback
```bash
./infrastructure/scripts/rollback.sh <previous-git-commit-sha>
```
