# MusicKH AI Studio — Feature Gap Analysis

**Date:** 2026-12-03

## 1. Missing Features Requiring Backend / AI Engine Investment

| Feature | Classification | Missing Backend / Infrastructure Dependency | Recommended Next Step |
| :--- | :---: | :--- | :--- |
| **Song Extension** | **MISSING** | No audio-continuation inference endpoint or timeline extension job type in `apps/api` or `services/python/music-generation`. | Add ACE-Step continuation job type + waveform range selector once GPU weights are deployed. |
| **Music Remix** | **MISSING** | No audio-conditioned remix inference endpoint in `apps/api` or `services/python/music-generation`. | Implement remix job schema in `contracts/asyncapi/` and GPU worker adapter. |
| **Voice Cloning (TTS)** | **MISSING** | `services/python/voice-conversion/app/adapters/tts_adapter.py` exists, but no user-facing voice-sample training/cloning API or consent-record table workflow is mounted in `apps/api`. | Wire consent-verified voice-cloning endpoints behind explicit owner authorization before exposing UI. |
| **Text to Speech** | **MISSING** | No `/tts` endpoint in `apps/api`. | Mount TTS inference route backed by Coqui XTTS GPU worker. |
| **Payment & Self-Serve Billing** | **MISSING** | `Plan`, `Subscription`, and `Payment` DB tables exist, but no Stripe/KHQR checkout or user-facing `/subscriptions` router is wired in `apps/api`. | Connect `services/java/subscription-service` and `payment-service` with verified HMAC webhooks. |
| **Explicit `PENDING_APPROVAL` User Workflow** | **MISSING** | `User` model currently enforces `is_active: bool` (active vs. suspended) without a dedicated `approval_status` enum or pending-approval screen. | Add non-destructive Flyway migration for `approval_status` if manual user-approval onboarding is required. |

## 2. Partial Features

| Feature | Classification | What Works Today | Remaining Gap |
| :--- | :---: | :--- | :--- |
| **Lyrics Generator** | **UI ONLY** | Structured lyrics editor with section tags (`[Intro]`, `[Verse]`, `[Chorus]`, `[Bridge]`, `[Outro]`). | No backend LLM `/lyrics/generate` endpoint yet. |
| **Music Cover Generator** | **PARTIAL** | Real cover-art upload & attachment to songs/projects (`/dashboard/cover-art-studio`) + RVC vocal cover workflow (`/dashboard/voice-studio/song-conversion`). | No AI image-generation endpoint for artwork. |
| **Stem Separation** | **PARTIAL** | Shares Demucs `/separation` route (`/separation?mode=stems`). | Separate multi-stem waveform mixer UI not yet split out. |
| **Voice Library** | **PARTIAL** | Lists authorized system voice models from `/song-conversion/models`. | User-owned custom voice upload/rename/delete not yet implemented. |
| **Settings** | **PARTIAL** | General profile, EN/KH language, and change-password work via `/users/profile` & `/users/change-password`. | Active-sessions list, audio playback defaults, and privacy export controls not yet backed by APIs. |
| **GPU AI Inference** | **MOCKED** *(local dev)* | Full job lifecycle, credits, and persistence work; FFmpeg DSP is real. | `AI_MOCK_MODE=True` on local CPU; RunPod GPU worker endpoint required for real ACE-Step/RVC/Demucs inference. |

## 3. Risks & Recommendations
- **Never expose unconfigured engines as operational**: All 4 missing AI tools remain disabled (`Soon`) in `AppShell.tsx`.
- **Complete Strangler-Fig routing gradually**: Keep `apps/api` as the verified Studio upstream until Java `api-gateway` + domain services cover 100% of Studio mutations.
