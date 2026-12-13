#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://localhost:8000/api/v1/health/ready}"
echo "Checking $API_URL ..."
curl -fsS "$API_URL" | python3 -m json.tool
