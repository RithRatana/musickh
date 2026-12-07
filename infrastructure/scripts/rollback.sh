#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <git-commit-or-tag>"
  exit 1
fi

TARGET_REF="$1"
echo "[KH MUSIC AI VOICE] Rolling back to $TARGET_REF ..."
git checkout "$TARGET_REF"
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
./infrastructure/scripts/healthcheck.sh
echo "[KH MUSIC AI VOICE] Rollback complete."
