#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="${REPO_DIR:-/home/rithratana/projects/music-ai/musickh-release}"
APP_DIR="${APP_DIR:-/home/rithratana/projects/music-ai/app}"
COMPOSE_DIR="$APP_DIR/infrastructure/docker-compose"

echo "[MusicKH AI] Syncing repository ($REPO_DIR)..."
cd "$REPO_DIR"
git config remote.origin.fetch "+refs/heads/*:refs/remotes/origin/*"
git fetch origin main
git checkout -B main origin/main
git reset --hard origin/main

if [ "$REPO_DIR" != "$APP_DIR" ]; then
  echo "[MusicKH AI] Syncing release files to $APP_DIR (preserving .env*)..."
  rsync -a --delete --exclude=".env*" --exclude="target" \
    services/java/admin-service/ "$APP_DIR/services/java/admin-service/"
  rsync -a --exclude=".git" --exclude=".env*" --exclude="node_modules" --exclude="__pycache__" \
    apps infrastructure "$APP_DIR/"
fi

if [ -f "$APP_DIR/.env.production" ] && [ ! -L "$APP_DIR/.env.production" ]; then
  export CUSTOMER_ENV_FILE="../../.env.production"
else
  export CUSTOMER_ENV_FILE="../../.env"
fi

echo "[MusicKH AI] Using CUSTOMER_ENV_FILE=$CUSTOMER_ENV_FILE"
cd "$COMPOSE_DIR"
docker compose -p docker-compose -f docker-compose.contabo.yml up -d --build api worker

if [ -f "docker-compose.admin.yml" ]; then
  docker compose -p musickh-admin -f docker-compose.admin.yml up -d --build admin-service
fi

echo "[MusicKH AI] Running healthcheck..."
"$APP_DIR/infrastructure/scripts/healthcheck.sh"
echo "[MusicKH AI] Deployment complete."
