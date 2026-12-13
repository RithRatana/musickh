#!/usr/bin/env bash
set -euo pipefail

echo "[KH MUSIC AI VOICE] Starting production deployment..."
git pull --ff-only origin main
docker compose -f docker-compose.prod.yml build --pull
docker compose -f docker-compose.prod.yml up -d
echo "[KH MUSIC AI VOICE] Waiting for API healthcheck..."
sleep 8
./infrastructure/scripts/healthcheck.sh
echo "[KH MUSIC AI VOICE] Deployment complete."
