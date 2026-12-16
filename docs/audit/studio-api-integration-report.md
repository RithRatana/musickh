# MusicKH AI Studio — API & Backend Integration Report

**Date:** 2026-12-03

## 1. Active Studio API Upstream (`apps/api` on `:8000`)

The Next.js Studio frontend (`apps/web/src/lib/api.ts`) sends same-origin requests to `/api/v1/*`, rewritten by `apps/web/next.config.ts` to `http://127.0.0.1:8000/api/v1/*`.

| Domain | Verified Endpoints Used by Studio | Persistence / Engine | Status |
| :--- | :--- | :--- | :---: |
| **Authentication** | `POST /auth/login`, `POST /auth/register`, `POST /auth/logout`, `GET /auth/me` | PostgreSQL `users`, `sessions` (`kh_session` HttpOnly cookie) | **IMPLEMENTED** |
| **Users & Credits** | `GET/PATCH /users/profile`, `POST /users/change-password`, `GET /users/credits`, `GET /users/notifications` | PostgreSQL `user_profiles`, `credits`, `credit_transactions`, `notifications` | **IMPLEMENTED** |
| **Projects** | `GET/POST /projects`, `GET/PATCH/DELETE /projects/{id}` | PostgreSQL `projects` (owner-scoped) | **IMPLEMENTED** |
| **Library & Uploads** | `GET/PATCH/DELETE /library/songs`, `POST /library/upload`, `GET /library/files/{id}/download`, `POST /library/convert-audio` | PostgreSQL `songs`, `uploaded_files` + Local/R2 storage + real FFmpeg | **IMPLEMENTED** |
| **AI Jobs** | `POST /jobs/music`, `POST /jobs/separation`, `POST /jobs/batch`, `GET /jobs/history`, `POST /jobs/{type}/{id}/cancel`, `POST /jobs/{type}/{id}/retry` | PostgreSQL `generation_jobs`, `separation_jobs` + Redis/RQ (in-memory fallback) + Mock/RunPod GPU | **IMPLEMENTED** *(Mock GPU in local CPU dev)* |
| **Voice Conversion (RVC)** | `GET /song-conversion/models`, `POST /song-conversion/analyze-upload`, `POST/GET /song-conversion/jobs`, `POST /song-conversion/abuse-report` | PostgreSQL `voice_models`, `conversion_jobs`, `abuse_reports` | **IMPLEMENTED** *(Mock GPU in local CPU dev)* |
| **Audio DSP** | `POST /audio-dsp/enhance`, `POST /audio-dsp/effects`, `POST /audio-dsp/edit` | Real FFmpeg subprocesses (`apps.workers.audio.processor`) | **IMPLEMENTED** |
| **Support** | `POST /support/contact` | PostgreSQL `audit_logs` (`SUP-...` ticket reference; email delivery `Not Configured`) | **IMPLEMENTED** |

## 2. Java Spring Boot & Python AI Microservices (Phase 3 Strangler-Fig Status)

- **`services/java/` (11 Spring Boot services)**: Multi-module Maven build + Flyway `V1` schema ownership migrations + JUnit test suites exist; **not yet wired** as the live Studio frontend upstream.
- **`services/python/` (6 FastAPI AI services)**: `audio-enhancement` and `audio-processing` execute real FFmpeg; `music-generation`, `vocal-separation`, `voice-conversion`, and `ai-orchestrator` are queue/adapter boundaries awaiting GPU weights and live broker wiring.
- **Infrastructure**: PostgreSQL (active), Redis/RQ (with in-memory fallback), Local Storage (active; Cloudflare R2 adapter ready), RabbitMQ (defined in `infrastructure/message-broker/`, not installed in `apps/api`).
