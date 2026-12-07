# MusicKH AI — Local Development Guide

## Prerequisites
- Node.js 22+, Python 3.11+, Java 21 (OpenJDK 21), Maven 3.9+, PostgreSQL, Redis.

## Run Commands
- **Frontend**: `npm --prefix apps/web run dev` (`http://localhost:3000`, `http://admin.localhost:3000`)
- **Legacy FastAPI Monolith (Strangler-Fig upstream)**: `cd apps/api && DEBUG=false .venv/bin/uvicorn app.main:app --reload --port 8000`
- **Java Microservices (All 11 build & test)**: `cd services/java && mvn test`
- **Python AI Microservices (All 6 test)**: `for s in services/python/*; do (cd "$s" && PYTHONPATH=. ../../../apps/api/.venv/bin/pytest tests/ -q); done`
- **Docker Compose (when Docker is installed)**: `docker compose -f infrastructure/docker-compose/docker-compose.local.yml up --build`
