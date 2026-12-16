# MusicKH AI Studio — Complete 26-Page Read-Only Audit

**Audit Mode:** READ-ONLY (zero source files modified)  
**Target Surface:** `studio.musickh.com` (Local: `http://studio.localhost:3000`)  
**Date:** 2026-12-03

---

## 1. Summary Breakdown (26 Official Studio Pages)

| Classification | Count | Pages |
| :--- | :---: | :--- |
| **COMPLETE** | 12 | #2 Create New, #15 Audio Enhancer, #16 Audio Converter, #17 Audio Trimmer, #18 My Projects, #19 My Music Library, #20 Recent Activity, #21 Favorites, #22 Credits & Usage, #25 Help & Support, #26 User Profile *(plus #1 Home / Dashboard — see note below: classified `PARTIAL` due to missing Recent Projects/Notifications widgets)* — **11 COMPLETE** |
| **MOCK** *(real persistence/credits, simulated GPU inference in local CPU dev)* | 4 | #3 AI Music Generator, #5 Instrumental Generator, #10 Voice Conversion (RVC), #13 Vocal Separation |
| **PARTIAL** | 6 | #1 Home / Dashboard, #8 Music Cover Generator, #12 Voice Library, #14 Stem Separation, #23 My Subscription, #24 Settings |
| **UI ONLY** | 1 | #4 Lyrics Generator |
| **MISSING** | 4 | #6 Song Extension, #7 Music Remix, #9 Voice Cloning, #11 Text to Speech |
| **BROKEN** | 0 | None (all 22 existing routes compile cleanly and pass `next build` & `middleware.ts` auth guards) |

> **Backend Architecture Note:** Zero Studio pages currently call `services/java/` (Java Spring Boot 11-module backend) directly — all active Studio API calls route through Next.js `/api/v1/*` rewrites to `apps/api/` (FastAPI on `:8000`). Real FFmpeg audio DSP executes synchronously in `apps/api`; GPU inference (ACE-Step, RVC, Demucs) runs in `AI_MOCK_MODE=True` on local CPU.

---

## 2. Complete 26-Page Checklist & Evidence

| # | Official Page | Studio Route | Sidebar Item | Active API (`apps/api`) | Java API Wired | Python AI Wired | Classification | Evidence |
| :---: | :--- | :--- | :---: | :--- | :---: | :---: | :---: | :--- |
| 1 | **Home / Dashboard** | `/` → `/dashboard` | Yes | `/jobs/history`, `/jobs/music`, `/library/songs` | No | Mock GPU | **PARTIAL** | Real songs & jobs load (`496` lines, auth guard `307 -> /login`); lacks dedicated Recent Projects & Notifications widgets on dashboard. |
| 2 | **Create New** | `/projects/new` | Yes (CTA) | `POST /projects`, `POST /library/upload` | No | N/A | **COMPLETE** | Persistent project creation, optional artwork upload, draft vs. launch tool, full EN/KH, auth guard `307`. |
| 3 | **AI Music Generator** | `/create` | Yes | `POST /jobs/music`, `/jobs/history`, `/library/songs`, `/projects`, `/studio/runtime-config` | No | Mock GPU (`AI_MOCK_MODE=True`) | **MOCK** | Full 11-component Prompt Composer UI, real DB job/credit persistence, Cancel/Retry, server Control Plane policy enforcement; audio inference mocked on local CPU. |
| 4 | **Lyrics Generator** | `/dashboard/lyrics-studio` | Yes | None | No | No | **UI ONLY** | Structured client-side lyrics editor (`230` lines) with `sessionStorage` handoff to `/create`; no `/lyrics/generate` backend LLM endpoint. |
| 5 | **Instrumental Generator** | `/create?mode=instrumental` | Yes | `POST /jobs/music` (`instrumental: true`) | No | Mock GPU | **MOCK** | Deep-links into `/create` with Instrumental mode pre-enabled; shares ACE-Step mock worker locally. |
| 6 | **Song Extension** | *(None)* | Disabled (`Soon`) | None | No | No | **MISSING** | No Studio route or audio-continuation inference engine exists. Intentionally disabled in sidebar. |
| 7 | **Music Remix** | *(None)* | Disabled (`Soon`) | None | No | No | **MISSING** | No Studio route or music-remix inference engine exists. Intentionally disabled in sidebar. |
| 8 | **Music Cover Generator** | `/dashboard/cover-art-studio` | Yes | `/library/songs`, `/library/upload` | No | No | **PARTIAL** | Real cover-art upload & attachment (`278` lines); no AI artwork generation engine. Vocal song covers live separately at #10. |
| 9 | **Voice Cloning** | *(None)* | Disabled (`Soon`) | None | No | Scaffold only (`services/python`) | **MISSING** | No `/voice-cloning` endpoint or consent-verified training UI in Studio. Intentionally disabled in sidebar. |
| 10 | **Voice Conversion (RVC)** | `/dashboard/voice-studio/song-conversion` | Yes | `/song-conversion/models`, `/analyze-upload`, `/jobs`, `/abuse-report` | No | Mock GPU | **MOCK** | Full `992`-line RVC workflow with consent & abuse-report safeguards; GPU inference mocked locally. |
| 11 | **Text to Speech** | *(None)* | Disabled (`Soon`) | None | No | No | **MISSING** | No `/tts` endpoint or Studio TTS page exists. Intentionally disabled in sidebar. |
| 12 | **Voice Library** | `/dashboard/voice-studio` | Yes | `GET /song-conversion/models` | No | N/A | **PARTIAL** | Lists authorized system voice models (`180` lines); user-owned voice upload/rename/delete not implemented. |
| 13 | **Vocal Separation** | `/separation` | Yes | `POST /jobs/separation`, `/library/upload`, `/jobs/history` | No | Mock GPU | **MOCK** | Real upload, credit debit, and job tracking (`251` lines); Demucs inference mocked on local CPU. |
| 14 | **Stem Separation** | `/separation?mode=stems` | Yes | `POST /jobs/separation` | No | Mock GPU | **PARTIAL** | Shares `/separation` Demucs workspace; no dedicated 4-stem mixer UI yet. |
| 15 | **Audio Enhancer** | `/dashboard/audio-enhancement` | Yes | `POST /audio-dsp/enhance` | No | Real FFmpeg (`apps/api`) | **COMPLETE** | Real FFmpeg noise reduction/cleanup/normalization (`211` lines), auth guard `307`. |
| 16 | **Audio Converter** | `/convert-audio` | Yes | `POST /library/convert-audio` | No | Real FFmpeg (`apps/api`) | **COMPLETE** | Real FFmpeg transcode MP3/WAV/FLAC/OGG (`163` lines), server-side file validation, auth guard `307`. |
| 17 | **Audio Trimmer** | `/dashboard/music-editor` | Yes | `POST /audio-dsp/edit`, `/audio-dsp/effects` | No | Real FFmpeg (`apps/api`) | **COMPLETE** | Real FFmpeg trim & audio effects (`317` lines), auth guard `307`. |
| 18 | **My Projects** | `/projects`, `/projects/[id]` | Yes | `GET/POST/PATCH/DELETE /projects` | No | N/A | **COMPLETE** | Owner-scoped CRUD + file uploads (`151` + `187` lines), IDOR protected. |
| 19 | **My Music Library** | `/library` | Yes | `GET/PATCH/DELETE /library/songs` | No | N/A | **COMPLETE** | Search, filter, sort, play, download, favorite, metadata edit, delete (`442` lines). |
| 20 | **Recent Activity** | `/history` *(+ `/dashboard/queue`)* | Yes | `GET /jobs/history?limit=50` | No | N/A | **COMPLETE** | Real persisted job history (`114` lines) + live job queue (`167` lines). |
| 21 | **Favorites** | `/library?filter=favorites` | Yes | `GET /library/songs`, `PATCH /library/songs/{id}` | No | N/A | **COMPLETE** | Pre-filters favorite tracks via `?filter=favorites` with real toggle persistence. |
| 22 | **Credits & Usage** | `/credits` | Yes | `GET /users/credits`, `GET /jobs/history` | No | N/A | **COMPLETE** | Server-side credit balance, monthly/total spend, tool usage breakdown, immutable ledger. |
| 23 | **My Subscription** | `/subscription` | Yes | `GET /auth/me` | No | N/A | **PARTIAL** | Displays real account tier & balance; payment gateway/checkout honestly marked `Not Configured`. |
| 24 | **Settings** | `/settings` | Yes | `GET/PATCH /users/profile`, `POST /users/change-password` | No | N/A | **PARTIAL** | General profile, EN/KH, and password change work (`118` lines); active sessions list & audio/privacy tabs not backed by APIs. |
| 25 | **Help & Support** | `/support` | Yes | `POST /support/contact` | No | N/A | **COMPLETE** | Audit-logged `SUP-...` ticket submission + links to Help Center, Docs, Tutorials, FAQ. |
| 26 | **User Profile** | `/profile` | Yes | `GET/PATCH /users/profile`, `/users/credits`, `/users/notifications` | No | N/A | **COMPLETE** | Profile view/edit, credits summary, and live notifications (`158` lines). |

---

## 3. Authentication, Isolation & Localization Summary
- **Protected Routes (`middleware.ts`):** All 22 existing Studio routes verified returning `HTTP 307 -> http://studio.localhost:3000/login?callbackUrl=...` when unauthenticated.
- **Admin Isolation:** `http://admin.localhost:3000/admin` rejects Studio `kh_session` (`HTTP 307 -> /login`); verified by `tests/security/test_admin_auth_isolation.py`.
- **EN/KH Localization:** `en.json` and `km.json` have 100% key parity for `studioNav.*`; live browser visual check remains `NOT VERIFIED` due to macOS `EPERM` on Chrome `DevToolsActivePort`.
