# MusicKH AI — Local Development Guide

## Prerequisites
- Node.js 22+, Python 3.11+, Java 25 (OpenJDK 25), Maven 3.9+, PostgreSQL, Redis.

## Run Commands
- **Frontend**: `npm --prefix apps/web run dev` (`http://localhost:3000`, `http://admin.localhost:3000`)
- **Legacy FastAPI Monolith (Strangler-Fig upstream)**: `cd apps/api && APP_ENV=development DEBUG=false .venv/bin/uvicorn app.main:app --reload --port 8000`
- **Java Microservices (All 11 build & test)**: `cd services/java && mvn test`
- **Python AI Microservices (All 6 test)**: `for s in services/python/*; do (cd "$s" && PYTHONPATH=. ../../../apps/api/.venv/bin/pytest tests/ -q); done`
- **Docker Compose (when Docker is installed)**: `docker compose --env-file .env.development -f docker-compose.yml up --build`
- **Production Compose configuration check**: `docker compose --env-file .env.production -f docker-compose.prod.yml config -q`

## Database boundaries
- Local Customer API/worker processes use the existing `musickh` project's `develop` branch. Production uses its `production` branch.
- Local and Production Admin use `musickh-ai-admin` on its `production` branch. Local Admin writes therefore affect Production Admin data.
- Admin environment loading is allowlisted to Admin database/Redis and internal-service variables. Customer processes explicitly receive empty Admin database and Redis variables.
- The legacy local PostgreSQL container is opt-in (`--profile local-postgres`) and is not a Customer API fallback.
- Alembic and Flyway migrations are disabled on service startup by default. Enable them only after a backup and explicit migration approval.
- Do not pass either root environment file to the Next.js container. Frontend configuration is supplied through public, non-database variables only.
