# MusicKH AI Studio — Missing Features & Backend Gaps

**Audit Mode:** READ-ONLY  
**Date:** 2026-12-03

---

## 1. Missing Studio Pages & Engines (`MISSING`)

| # | Feature | Missing Frontend | Missing Backend / AI Engine |
| :---: | :--- | :--- | :--- |
| 6 | **Song Extension** | No Studio waveform-position extension page | No audio-continuation inference endpoint or job type in `apps/api` or `services/python/music-generation` |
| 7 | **Music Remix** | No Studio remix workspace page | No audio-conditioned remix inference endpoint or job type |
| 9 | **Voice Cloning (TTS)** | No sample-upload & consent-verified voice training UI | No `/voice-cloning` endpoint in `apps/api` (`tts_adapter.py` exists only as an unwired scaffold in `services/python/voice-conversion`) |
| 11 | **Text to Speech** | No Studio TTS editor/player page | No `/tts` synthesis endpoint in `apps/api` |

---

## 2. UI-Only & Partial Feature Gaps (`UI ONLY` / `PARTIAL`)

| # | Feature | Current State | Specific Missing Capability |
| :---: | :--- | :---: | :--- |
| 1 | **Home / Dashboard** | `PARTIAL` | Missing Recent Projects summary card, Credits/Usage overview card, and Notifications widget on the main dashboard view. |
| 4 | **Lyrics Generator** | `UI ONLY` | No `/api/v1/lyrics/generate` LLM endpoint for AI lyrics generation, section rewriting, or mood shifting. |
| 8 | **Music Cover Generator** | `PARTIAL` | Supports cover-art upload/attachment only; no AI image-generation endpoint. |
| 12 | **Voice Library** | `PARTIAL` | Read-only browsing of authorized system models; missing user-owned custom voice upload, rename, and delete. |
| 14 | **Stem Separation** | `PARTIAL` | Shares `/separation` page; no dedicated 4-stem individual mute/solo mixer UI. |
| 23 | **My Subscription** | `PARTIAL` | No Stripe/KHQR payment gateway, checkout flow, invoices, or user-facing `/subscriptions` router in `apps/api`. |
| 24 | **Settings** | `PARTIAL` | Missing active-sessions management list, audio playback preference persistence, and privacy data-export/deletion controls. |

---

## 3. Platform & Architecture Gaps
1. **Java Spring Boot Cutover:** None of the 26 Studio pages currently call `services/java/` (11 Spring Boot microservices) — all live Studio requests still go to `apps/api/` (FastAPI monolith).
2. **Real GPU Workers:** `AI_MOCK_MODE=True` in local CPU dev; ACE-Step, RVC v2, and Demucs require configured RunPod/GPU worker endpoints (`RUNPOD_WORKER_URL`) for real audio inference.
3. **User Account Approval Status:** `User` model currently enforces `is_active: bool` without a dedicated `approval_status` (`PENDING_APPROVAL` / `APPROVED`) workflow.
4. **Prompt Enhancement LLM:** No `/api/v1/prompts/enhance` endpoint for AI-assisted prompt rewriting inside `/create`.
