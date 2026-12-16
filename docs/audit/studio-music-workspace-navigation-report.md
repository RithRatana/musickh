# MusicKH AI Studio — AI Music Production Workspace Navigation Report

**Target:** `studio.musickh.com` (Local dev: `http://studio.localhost:3000`)  
**Primary Component:** `apps/web/src/components/AppShell.tsx`  
**Date:** 2026-12-03

---

## 1. Architecture & Navigation Redesign Summary

The Studio shell (`AppShell.tsx`) was transformed from a flat 3-group dashboard sidebar (`WORKSPACE`, `MANAGEMENT`, `ACCOUNT`) into a structured **6-section AI Music Production Workspace** with a collapsible sidebar, mobile drawer, and full top production utility bar — reusing all existing operational Studio pages and backend integrations with zero duplicate routes.

---

## 2. Implemented Items (Verified Operational)

### Sidebar Navigation (6 Production Sections)

| Section | Item | Destination Route | Live Verification | Status |
| :--- | :--- | :--- | :--- | :---: |
| **1. MAIN** | Home / Dashboard | `/` (rewritten to `/dashboard`) | `HTTP 200 OK` (authed) | **IMPLEMENTED** |
| **1. MAIN** | Create New *(Primary CTA)* | `/create` | `HTTP 200 OK` | **IMPLEMENTED** |
| **2. MUSIC CREATION** | AI Music Generator | `/create` | `HTTP 200 OK` | **IMPLEMENTED** |
| **2. MUSIC CREATION** | Lyrics Generator | `/dashboard/lyrics-studio` | `HTTP 200 OK` | **IMPLEMENTED** |
| **2. MUSIC CREATION** | Instrumental Generator | `/create?mode=instrumental` *(pre-enables `instrumentalOnly`)* | `HTTP 200 OK` | **IMPLEMENTED** |
| **2. MUSIC CREATION** | Music Cover Generator | `/dashboard/cover-art-studio` | `HTTP 200 OK` | **IMPLEMENTED** |
| **2. MUSIC CREATION** | Batch Studio *(preserved)* | `/batch` | `HTTP 200 OK` | **IMPLEMENTED** |
| **3. VOICE PRODUCTION** | Voice Conversion (RVC) | `/dashboard/voice-studio/song-conversion` | `HTTP 200 OK` | **IMPLEMENTED** |
| **3. VOICE PRODUCTION** | Voice Library | `/dashboard/voice-studio` | `HTTP 200 OK` | **IMPLEMENTED** |
| **4. AUDIO WORKSHOP** | Vocal Separation | `/separation` | `HTTP 200 OK` | **IMPLEMENTED** |
| **4. AUDIO WORKSHOP** | Stem Separation | `/separation?mode=stems` | `HTTP 200 OK` | **IMPLEMENTED** |
| **4. AUDIO WORKSHOP** | Audio Enhancer | `/dashboard/audio-enhancement` | `HTTP 200 OK` | **IMPLEMENTED** |
| **4. AUDIO WORKSHOP** | Audio Converter | `/convert-audio` | `HTTP 200 OK` | **IMPLEMENTED** |
| **4. AUDIO WORKSHOP** | Audio Trimmer | `/dashboard/music-editor` | `HTTP 200 OK` | **IMPLEMENTED** |
| **5. YOUR MUSIC** | My Projects | `/projects` | `HTTP 200 OK` | **IMPLEMENTED** |
| **5. YOUR MUSIC** | My Music Library | `/library` | `HTTP 200 OK` | **IMPLEMENTED** |
| **5. YOUR MUSIC** | Recent Activity | `/history` | `HTTP 200 OK` | **IMPLEMENTED** |
| **5. YOUR MUSIC** | Job Queue *(preserved)* | `/dashboard/queue` | `HTTP 200 OK` | **IMPLEMENTED** |
| **5. YOUR MUSIC** | Favorites | `/library?filter=favorites` *(pre-filters favorites)* | `HTTP 200 OK` | **IMPLEMENTED** |
| **6. ACCOUNT** | Credits & Usage | `/profile#credits` | `HTTP 200 OK` | **IMPLEMENTED** |
| **6. ACCOUNT** | Settings | `/settings` | `HTTP 200 OK` | **IMPLEMENTED** |
| **6. ACCOUNT** | Help & Support | `getAppDestination("/help")` (`localhost:3000/help` / `app.musickh.com/help`) | `HTTP 200 OK` | **IMPLEMENTED** |
| **6. ACCOUNT** | User Profile | `/profile` | `HTTP 200 OK` | **IMPLEMENTED** |

### Top Navigation Bar (All 7 Required Controls)

| Control | Implementation | Status |
| :--- | :--- | :---: |
| **Sidebar collapse / expand** | Desktop toggle (`PanelLeftClose` / `PanelLeftOpen`, `w-64` ↔ `w-[72px]` compact icon rail, persisted via `localStorage`) + responsive mobile drawer | **IMPLEMENTED** |
| **Breadcrumb** | Live `Section › Active Tool` breadcrumb synced to active route & EN/KH locale | **IMPLEMENTED** |
| **Search** | Top-bar trigger + `⌘K` / `Ctrl+K` Quick Studio Search modal filtering all operational tools | **IMPLEMENTED** |
| **Notifications** | Bell button with live `unreadCount` badge from `/users/notifications` | **IMPLEMENTED** |
| **Credits balance** | Live `user.credits_balance` pill with `#EC168C` accent linking to `/profile#credits` | **IMPLEMENTED** |
| **EN / KH language switcher** | Toggle button (`Globe` + `KH` / `EN`) switching all `studioNav.*` labels, breadcrumbs, search items, and dropdown menus | **IMPLEMENTED** |
| **User avatar & dropdown** | Accessible menu (`role="menu"`) with User Profile, Credits & Usage, Settings, Help & Support, Public Website, and Log Out | **IMPLEMENTED** |

### Existing Music Production Workspace Features Preserved
- Project management (`/projects`, `/projects/[id]`)
- AI generation controls, duration/BPM/genre/instrumental settings, and live job queue (`/create`, `/dashboard/queue`)
- Persistent bottom Audio Preview Player (`AudioPlayer.tsx` + `usePlayer()`)
- History, audio export/download, and library metadata editing (`/library`, `/history`)
- Strict server-side auth & Admin Console isolation (`middleware.ts` + `/auth/me`)

---

## 3. Partial / Missing / Non-Operational Tools (Honest Status)

Per project rules, tools without an operational Studio backend or UI workflow are **NOT** presented as operational — they are rendered as non-clickable disabled items (`aria-disabled="true"`) with an explicit `Soon` (`ឆាប់ៗ`) badge:

| Section | Item | Status | Reason |
| :--- | :--- | :---: | :--- |
| **MUSIC CREATION** | Song Extension | **MISSING / DISABLED (`Soon`)** | No operational Studio song-extension route or backend job pipeline exists yet. |
| **MUSIC CREATION** | Music Remix | **MISSING / DISABLED (`Soon`)** | No operational Studio remix route or backend job pipeline exists yet. |
| **VOICE PRODUCTION** | Voice Cloning (TTS) | **MISSING / DISABLED (`Soon`)** | No operational TTS voice-cloning engine route exists in Studio yet (RVC singing conversion is separate and operational). |
| **VOICE PRODUCTION** | Text to Speech | **MISSING / DISABLED (`Soon`)** | No operational TTS synthesis route exists in Studio yet. |
| **ACCOUNT** | My Subscription | **MISSING / DISABLED (`Soon`)** | No live user billing/subscription management UI route exists yet (Credits & Usage is operational on `/profile`). |
| **AUDIO WORKSHOP** | Stem Separation | **PARTIAL** | Shares the existing Demucs `/separation` workspace (`/separation?mode=stems`); dedicated multi-stem timeline controls are not separated into a distinct route. |

---

## 4. Verification Results

| Check | Result | Status |
| :--- | :--- | :---: |
| `npm run web:lint` (`eslint src`) | Exit `0` (0 errors, 0 warnings) | **PASS** |
| `npm run web:typecheck` (`tsc --noEmit`) | Exit `0` (0 errors) | **PASS** |
| `npm run web:build` (`next build`) | Exit `0` — compiled in `5.1s`, `189/189` routes built cleanly | **PASS** |
| Authenticated Studio routes (`http://studio.localhost:3000`) | `20/20` operational routes returned `HTTP 200 OK` with `kh_session` | **PASS** |
| Unauthenticated Studio protection | `5/5` sampled routes returned `HTTP 307 -> /login?callbackUrl=...` | **PASS** |
| Admin Console isolation | `studio.localhost:3000/admin` → `307 -> http://admin.localhost:3000/admin`; `admin.localhost:3000/admin` with Studio `kh_session` → `307 -> /login` | **PASS** |
| EN / KH translation completeness | All `studioNav.*` keys added to `en.json` and `km.json` with exact parity | **PASS** |
| Automated Chrome visual screenshot capture (Desktop & Mobile) | Blocked by macOS `EPERM` on Chrome `DevToolsActivePort` | **NOT VERIFIED** |

---

## 5. Files Changed

- `apps/web/src/components/AppShell.tsx` — Redesigned into the 6-section collapsible AI Music Production Workspace sidebar, mobile drawer, and 7-control top bar with `⌘K` search and avatar dropdown.
- `apps/web/src/i18n/en.json` — Added `studioNav.*` English translations.
- `apps/web/src/i18n/km.json` — Added `studioNav.*` Khmer translations.
- `apps/web/src/app/create/page.tsx` — Added `?mode=instrumental` query param sync to pre-enable Instrumental mode.
- `apps/web/src/app/library/page.tsx` — Added `?filter=favorites` query param sync to pre-select the Favorites view.
- `docs/audit/studio-music-workspace-navigation-report.md` — Created this report.
