# Local Development Setup (macOS Apple Silicon M1 8GB)

This guide runs **KH MUSIC AI VOICE** locally on a MacBook Air M1 (8GB RAM) **without requiring an NVIDIA GPU**. Local development uses `AI_MOCK_MODE=true` so the worker generates real, playable audio using NumPy and FFmpeg.

## Prerequisites (macOS Apple Silicon)
1. **Homebrew**: `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"`
2. **Docker Desktop for Apple Silicon** (or OrbStack, which uses less RAM on 8GB M1).
3. **FFmpeg, Python 3.11+, Node.js 20+**:
   ```bash
   brew install ffmpeg python@3.11 node@20
   ```

## Option A: Run Everything with Docker Compose (Recommended)
```bash
cd kh-music-ai-voice
cp .env.example .env
# Edit .env and set SECRET_KEY and CSRF_SECRET_KEY:
# openssl rand -hex 32

docker compose up --build -d
docker compose exec api python3 /app/database/seeds/seed.py
```
- Frontend: `http://localhost:3000`
- Backend API & Swagger Docs: `http://localhost:8000/docs`
- Local Dev Admin: Set `LOCAL_ADMIN_EMAIL` and `LOCAL_ADMIN_PASSWORD` in your gitignored `.env.local` and run `python database/seeds/seed.py`.

## Option B: Run Native Dev Servers (Low-RAM M1 Mode)
Run only PostgreSQL and Redis in Docker, and run FastAPI, RQ Worker, and Next.js natively:
```bash
cp .env.example .env
docker compose up -d postgres redis

# Terminal 1: Backend API
cd apps/api
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python3 ../../database/seeds/seed.py
uvicorn app.main:app --reload --port 8000

# Terminal 2: AI Mock Worker
cd kh-music-ai-voice
source apps/api/.venv/bin/activate
pip install -r apps/workers/requirements.txt
PYTHONPATH=. python3 -m apps.workers.worker_runner

# Terminal 3: Frontend
cd apps/web
npm install
npm run dev
```
