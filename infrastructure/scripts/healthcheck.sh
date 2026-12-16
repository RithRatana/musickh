#!/usr/bin/env bash
set -euo pipefail

echo "[MusicKH AI] Checking container health..."
for container in docker-compose-api-1 musickh-admin-admin-service-1; do
  if ! docker ps --format '{{.Names}}' | grep -qx "$container"; then
    echo "ERROR: Container $container is not running."
    exit 1
  fi
  for attempt in $(seq 1 24); do
    status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container")"
    if [ "$status" = "healthy" ] || [ "$status" = "running" ]; then
      echo "OK: $container is $status"
      break
    fi
    if [ "$attempt" -eq 24 ]; then
      echo "ERROR: $container failed healthcheck (status=$status)"
      docker logs --tail 30 "$container" || true
      exit 1
    fi
    sleep 5
  done
done

docker ps --format "table {{.Names}}\t{{.Status}}"
