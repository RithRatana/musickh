#!/usr/bin/env bash
set -euo pipefail

PID_FILE="/tmp/musickh-local.pids"
if [ ! -f "$PID_FILE" ]; then
  echo "No PID file found at $PID_FILE"
  exit 0
fi

# shellcheck disable=SC1090
source "$PID_FILE"

for var in API_PID ADMIN_PID WEB_PID; do
  pid="${!var:-}"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    echo "Stopping $var ($pid)..."
    kill "$pid" 2>/dev/null || true
  fi
done

rm -f "$PID_FILE"
echo "Stopped local MusicKH AI services."
