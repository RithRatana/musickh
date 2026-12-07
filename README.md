# KH MUSIC AI VOICE

**KH MUSIC AI VOICE** is a production-oriented AI music creation, authorized RVC voice conversion, and vocal/instrumental stem separation platform built with a bilingual **Khmer (ភាសាខ្មែរ) & English** studio interface.

## Core Capabilities
- **AI Music Generation**: Prompt-to-music synthesis via modular `MusicEngineAdapter` (`ACEStepRemoteAdapter` for NVIDIA GPU, `MockMusicAdapter` for local Apple Silicon / CPU development).
- **RVC Voice Conversion**: Isolated Retrieval-based Voice Conversion worker supporting only authorized, consented studio voice models.
- **Vocal / Instrumental Separation**: Demucs / UVR stem separation with FFmpeg-validated audio pipelines.
- **Full Studio Control Plane**: Next.js 16 + React 19 + Tailwind CSS 4 frontend, FastAPI + SQLAlchemy 2 + Alembic backend, PostgreSQL (local Docker / Neon), Redis + RQ job queue, Local / Cloudflare R2 private storage, and RunPod Pod GPU lifecycle manager.

## Quick Start (macOS Apple Silicon M1 8GB)
```bash
cp .env.example .env
docker compose up --build -d
docker compose exec api python3 /app/database/seeds/seed.py
```
Open `http://localhost:3000` (Web) and `http://localhost:8000/docs` (OpenAPI).
See [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md) for full macOS and native dev instructions.

## Documentation Index
- [Local Setup (macOS M1)](docs/LOCAL_SETUP.md)
- [Environment Variables](docs/ENVIRONMENT_VARIABLES.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema & Migrations](docs/DATABASE.md)
- [AI Workers & Mock vs GPU Mode](docs/AI_WORKERS.md)
- [RunPod GPU Deployment](docs/RUNPOD_DEPLOYMENT.md)
- [Cloudflare R2 Setup](docs/CLOUDFLARE_R2_SETUP.md)
- [Neon PostgreSQL Setup](docs/NEON_SETUP.md)
- [Production Deployment (Hetzner + Caddy)](docs/PRODUCTION_DEPLOYMENT.md)
- [Backup & Restore](docs/BACKUP_AND_RESTORE.md)
- [Security Policy](SECURITY.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
