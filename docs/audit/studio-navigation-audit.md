# MusicKH AI Studio — Navigation & Layout Audit

**Audit Mode:** READ-ONLY  
**Inspected Files:** `apps/web/src/components/AppShell.tsx`, `apps/web/src/middleware.ts`, `apps/web/src/i18n/{en,km}.json`  
**Date:** 2026-12-03

---

## 1. Sidebar Comparison vs. Official 26-Page Scope

| Group | Official Items | Present in `AppShell.tsx` | Extra Preserved Items | Status |
| :--- | :---: | :---: | :--- | :---: |
| **1. MAIN** | 2 (`Home / Dashboard`, `Create New`) | 2/2 | None | **COMPLETE** |
| **2. MUSIC CREATION** | 6 (`AI Music`, `Lyrics`, `Instrumental`, `Song Extension`, `Music Remix`, `Music Cover`) | 6/6 *(4 active, 2 disabled `Soon`)* | `Batch Studio` (`/batch`) | **PARTIAL** *(2 missing engines honestly disabled)* |
| **3. VOICE PRODUCTION** | 4 (`Voice Cloning`, `Voice Conversion (RVC)`, `Text to Speech`, `Voice Library`) | 4/4 *(2 active, 2 disabled `Soon`)* | None | **PARTIAL** *(2 missing engines honestly disabled)* |
| **4. AUDIO WORKSHOP** | 5 (`Vocal Separation`, `Stem Separation`, `Audio Enhancer`, `Audio Converter`, `Audio Trimmer`) | 5/5 active | None | **COMPLETE** |
| **5. YOUR MUSIC** | 4 (`My Projects`, `My Music Library`, `Recent Activity`, `Favorites`) | 4/4 active | `Job Queue` (`/dashboard/queue`) | **COMPLETE** |
| **6. ACCOUNT** | 5 (`Credits & Usage`, `My Subscription`, `Settings`, `Help & Support`, `User Profile`) | 5/5 active | None | **COMPLETE** |

---

## 2. Route Integrity & Duplicate Detection
- **Broken Routes:** `0` — all 22 active Studio routes resolve cleanly in `next build` (`193/193` routes) and are guarded by `middleware.ts`.
- **Shared-Route Deep Links (Intentional, Not Broken Duplicates):**
  - `Instrumental Generator` → `/create?mode=instrumental` (pre-enables `instrumentalOnly` inside `/create`).
  - `Stem Separation` → `/separation?mode=stems` (shares Demucs `/separation` page).
  - `Favorites` → `/library?filter=favorites` (pre-filters favorites inside `/library`).
- **Missing Routes (Honestly Disabled):** `/song-extension`, `/music-remix`, `/voice-cloning`, `/text-to-speech` are intentionally disabled (`aria-disabled="true"` + `Soon` badge) in Studio so users are never routed to fake tools or public marketing pages.

---

## 3. Top Navigation, Active States & Responsive Behavior
- **Top Bar Controls Verified in `AppShell.tsx`:** Sidebar collapse/expand (`w-64` ↔ `w-[72px]`, persisted in `localStorage`), live `Section › Page` breadcrumb, `⌘K` Quick Studio Search modal, Credits balance pill (`/credits`), EN/KH language switcher, Notifications bell (`unreadCount`), and User avatar dropdown menu.
- **Active State Precision:** Query-param items (`/create?mode=instrumental`, `/separation?mode=stems`, `/library?filter=favorites`) currently return `false` in `isItemActive()` so only the canonical route highlights; this avoids double-highlighting but means query-filtered sub-views highlight their parent route.
- **Mobile Navigation:** Responsive drawer (`w-72 max-w-[85vw]`) with backdrop click-to-close and `overflow-x-clip` protection.
- **Visual Desktop/Mobile Verification:** `NOT VERIFIED` via automated Chrome due to macOS `EPERM` on `DevToolsActivePort`.
