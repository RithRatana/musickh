# MusicKH AI Studio — Complete Phase 0 Feature Audit

**Date:** 2026-12-03  
**Target Surface:** `studio.musickh.com` (Local: `http://studio.localhost:3000`)  
**Scope:** Full monorepo audit prior to Studio implementation (`apps/web`, `apps/api`, `services/java`, `services/python`, database models, infrastructure, and test suites).

---

## 1. Architecture Reality Summary

| Layer | Location | Current Operational State |
| :--- | :--- | :--- |
| **Frontend** | `apps/web/` (Next.js 16 + React 19 + TypeScript) | **IMPLEMENTED** — 189 routes, single Next.js app serving `app`, `studio`, and `admin` via host-based `middleware.ts`. |
| **Active Studio Backend** | `apps/api/` (FastAPI + SQLAlchemy) | **IMPLEMENTED** — Active backend on `:8000` serving `/api/v1/*` for Auth, Users, Credits, Notifications, Projects, Library, Jobs, Song Conversion, Audio DSP (FFmpeg), Support, and Admin. |
| **Java Microservices** | `services/java/` (11 Spring Boot 3.4 modules) | **PARTIAL** — Maven parent + 11 services + Flyway `V1` baselines + JUnit tests exist, but are **not yet wired** as the live Studio frontend upstream (Phase 3 Strangler-Fig migration in progress). |
| **Python AI Microservices** | `services/python/` (6 FastAPI services + `common/`) | **PARTIAL** — `audio-enhancement` and `audio-processing` execute real FFmpeg; `music-generation`, `vocal-separation`, `voice-conversion`, and `ai-orchestrator` are queue/adapter scaffolds not yet wired to `apps/api`. |
| **Database** | PostgreSQL / Neon (38 SQLAlchemy models across `all_models.py`, `ai_agent_models.py`, `music_engine_models.py`) | **IMPLEMENTED** — Preserved with zero resets. |
| **Queue / Broker** | Redis + RQ (`apps/api/app/services/queue.py`) with in-memory fallback | **PARTIAL** — Redis Streams/RQ implemented with fallback; RabbitMQ not installed in `apps/api`. |
| **Object Storage** | `LocalStorageAdapter` (`./storage_data`) + `R2StorageAdapter` (`boto3`) | **PARTIAL** — Local storage active in dev; Cloudflare R2 adapter implemented and awaits production credentials. |
| **AI GPU Workers** | `apps/workers/` (`ace_step_adapter`, `rvc_adapter`, `demucs_adapter`) + `RunPodPodAdapter` | **MOCKED** *(in local dev)* — `AI_MOCK_MODE=True` by default on CPU MacBook; production guard blocks mock mode when `APP_ENV=production`. FFmpeg DSP (`/audio-dsp/*`, `/library/convert-audio`) is **REAL**. |

---

## 2. Page-by-Page Classification (All 26 Studio Pages)

| # | Page / Feature | Current Route | Backend API / Engine | Pre-Implementation Status |
| :---: | :--- | :--- | :--- | :---: |
| 1 | **Home / Dashboard** | `/` → `/dashboard` | `/jobs/history`, `/jobs/music`, `/library/songs` | **PARTIAL** *(missing Recent Projects, Credits/Usage overview, and Notifications widgets)* |
| 2 | **Create New** | *(None — jumped to `/create`)* | `POST /projects`, `POST /library/upload` | **MISSING** *(no dedicated project-creation wizard page)* |
| 3 | **AI Music Generator** | `/create` | `POST /jobs/music`, `/jobs/history`, `/library/songs`, `/projects` | **IMPLEMENTED** *(mock worker in local CPU dev; real job/credit/DB persistence)* |
| 4 | **Lyrics Generator** | `/dashboard/lyrics-studio` | None *(client-side structured lyrics editor)* | **UI ONLY** *(no backend `/lyrics` LLM generation endpoint)* |
| 5 | **Instrumental Generator** | `/create?mode=instrumental` | `POST /jobs/music` (`instrumental: true`) | **PARTIAL** *(supported inside `/create`; no separate instrument-category engine filter)* |
| 6 | **Song Extension** | *(None in Studio)* | None | **MISSING** *(no backend audio-extension engine or route)* |
| 7 | **Music Remix** | *(None in Studio)* | None | **MISSING** *(no backend music-remix engine or route)* |
| 8 | **Music Cover Generator** | `/dashboard/cover-art-studio` & `/dashboard/voice-studio/song-conversion` | `/library/songs`, `/library/upload`, `/song-conversion/*` | **PARTIAL** *(cover art upload/attachment + vocal song cover conversion exist; no AI image-generation cover engine)* |
| 9 | **Voice Cloning** | *(None in Studio)* | None in `apps/api` *(XTTS adapter exists in `services/python/voice-conversion` only)* | **MISSING** |
| 10 | **Voice Conversion (RVC)** | `/dashboard/voice-studio/song-conversion` | `/song-conversion/models`, `/analyze-upload`, `/jobs`, `/abuse-report` | **IMPLEMENTED** *(with consent/authorization safeguards; mock inference in CPU dev)* |
| 11 | **Text to Speech** | *(None in Studio)* | None in `apps/api` | **MISSING** |
| 12 | **Voice Library** | `/dashboard/voice-studio` | `GET /song-conversion/models`, `GET /library/voice-models` | **IMPLEMENTED** *(read/browse authorized models; user-owned model upload/rename/delete not implemented)* |
| 13 | **Vocal Separation** | `/separation` | `POST /jobs/separation`, `POST /library/upload`, `/jobs/history` | **IMPLEMENTED** *(mock inference in CPU dev; real job lifecycle & credit deduction)* |
| 14 | **Stem Separation** | `/separation?mode=stems` | `POST /jobs/separation` | **PARTIAL** *(shares Demucs separation route; multi-stem mixer UI not separate)* |
| 15 | **Audio Enhancer** | `/dashboard/audio-enhancement` | `POST /audio-dsp/enhance` *(real FFmpeg)* | **IMPLEMENTED** |
| 16 | **Audio Converter** | `/convert-audio` | `POST /library/convert-audio` *(real FFmpeg)* | **IMPLEMENTED** |
| 17 | **Audio Trimmer** | `/dashboard/music-editor` | `POST /audio-dsp/edit`, `POST /audio-dsp/effects` *(real FFmpeg)* | **IMPLEMENTED** |
| 18 | **My Projects** | `/projects`, `/projects/[id]` | `GET/POST/PATCH/DELETE /projects` | **IMPLEMENTED** |
| 19 | **My Music Library** | `/library` | `GET/PATCH/DELETE /library/songs` | **IMPLEMENTED** |
| 20 | **Recent Activity** | `/history`, `/dashboard/queue` | `GET /jobs/history` | **IMPLEMENTED** |
| 21 | **Favorites** | `/library?filter=favorites` | `GET /library/songs`, `PATCH /library/songs/{id}` | **IMPLEMENTED** |
| 22 | **Credits & Usage** | `/profile#credits` *(no dedicated page)* | `GET /users/credits`, `GET /jobs/history` | **PARTIAL** *(embedded in Profile; dedicated Credits & Usage page missing)* |
| 23 | **My Subscription** | *(None)* | `Plan`/`Subscription` DB models exist; no user-facing `/subscriptions` API in `apps/api` | **MISSING** |
| 24 | **Settings** | `/settings` | `GET/PATCH /users/profile`, `POST /users/change-password` | **PARTIAL** *(general + password exist; audio/privacy/sessions sections incomplete)* |
| 25 | **Help & Support** | External link to `/help` | `POST /support/contact` *(creates `SUP-...` audit ticket)* | **PARTIAL** *(no in-Studio `/support` workspace page)* |
| 26 | **User Profile** | `/profile` | `GET/PATCH /users/profile`, `/users/credits`, `/users/notifications` | **IMPLEMENTED** |

---

## 3. Security & Authorization Audit Findings

| Control | Status | Details |
| :--- | :---: | :--- |
| Server-side session verification (`middleware.ts` + `/auth/me`) | **IMPLEMENTED** | Every Studio route verifies `kh_session` server-side via FastAPI `/auth/me`. |
| Admin vs. User isolation | **IMPLEMENTED** | Separate `kh_admin_session` cookie, separate `/admin/auth/*` endpoints, host boundary enforcement. |
| Object ownership / IDOR protection | **IMPLEMENTED** | Projects, songs, files, and jobs filter by `current_user.id` in FastAPI routers. |
| Account Active / Suspension check | **IMPLEMENTED** | `User.is_active` enforced server-side in `auth.py` and `deps.py`. |
| Explicit `PENDING_APPROVAL` user workflow | **MISSING** | `User` model has `is_active: bool` only — no `approval_status` column or pending-approval holding screen exists yet. |
| CSRF & Upload validation | **IMPLEMENTED** | CSRF token validation on cookie-authenticated mutations; file size/type validation in `library.py` and `audio_dsp.py`. |
| Server-side Credit Integrity | **IMPLEMENTED** | Credits are calculated, deducted, and refunded exclusively server-side in `CreditService`. |
