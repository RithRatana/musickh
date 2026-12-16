# MusicKH AI

**MusicKH AI** is a bilingual (**Khmer · ភាសាខ្មែរ** & **English**) AI music creation, consent-first voice conversion, and studio audio processing platform built for modern creators and producers.

---

## Core Capabilities

- **AI Music Creation:** Full-track music generation, lyrics structuring, instrumental-only synthesis, song extension, and genre remixing.
- **Consent-First Voice Studio:** Authorized RVC vocal conversion and voice library workflows built around mandatory voice-owner consent and verification.
- **Studio Audio Processing:** 2-stem and 4-stem vocal/instrumental separation, audio enhancement, format conversion, and waveform trimming.
- **Bilingual Experience:** Native Khmer and English localization across the public web platform and authenticated creator workspace.

---

## Platform Surfaces

| Surface | URL | Purpose |
| --- | --- | --- |
| **Public Website** | `https://app.musickh.com` | Tool discovery, documentation, tutorials, and account onboarding |
| **Creator Studio** | `https://studio.musickh.com` | Authenticated music generation, voice studio, and audio processing workspace |

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| **Backend API** | FastAPI, Python 3.11+, SQLAlchemy 2, Alembic |
| **Async Processing** | Redis, RQ Workers, FFmpeg |
| **Data & Storage** | PostgreSQL, S3-Compatible Private Object Storage |
| **AI Inference** | Modular Music, Vocal Separation, and Authorized RVC Adapters |

---

## Repository Structure

```text
musickh-ai/
├── apps/
│   ├── web/            # Next.js frontend application
│   ├── api/            # FastAPI backend & Alembic migrations
│   └── workers/        # Background audio & AI job workers
├── packages/           # Shared workspace packages & types
├── database/           # Database schemas & local development seeds
├── infrastructure/     # Containerization & deployment configurations
├── docs/               # Internal technical documentation
└── tests/              # Automated backend and integration test suites
```

---

## Local Development

### Prerequisites
- Node.js 22+
- Python 3.11+
- Docker & Docker Compose

### Quick Start
1. Copy the environment template and configure local values:
   ```bash
   cp .env.example .env
   ```
2. Start local services:
   ```bash
   docker compose up --build -d
   ```
3. Run database migrations and open the local web app at `http://localhost:3000`.

---

## Quality Checks & Testing

All commits are validated through automated CI checks:

```bash
# Frontend typecheck and lint
npm run web:typecheck
npm run web:lint

# Backend automated tests
PYTHONPATH=.:apps/api pytest tests/ -q
```

---

## Security & Confidentiality

- This repository is **private and proprietary**. Do not commit secrets, API keys, credentials, or production environment files.
- All voice synthesis and conversion features strictly enforce voice-owner authorization and consent safeguards.
- See [SECURITY.md](SECURITY.md) for security policies and responsible disclosure guidelines.
