# MusicKH AI — Final Studio Navigation Specification

> **Status:** Implemented & Database-Driven (`GET /api/v1/studio/navigation`)  
> **Frontend Location:** `apps/web/src/components/AppShell.tsx` + `apps/web/src/lib/studio-nav-icons.ts` (note: MusicKH AI serves Public Web, User Studio, and Admin Console from the unified Next.js `apps/web` host-routed monorepo app rather than separate `apps/studio-web` / `apps/admin-web` folders).

---

## 1. Canonical 7 Main Menus (Default Seed)

| # | Main Menu (EN) | Main Menu (KH) | Key | Route / Group | Default Status |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 01 | **Home** | ទំព័រដើម | `home` | `/dashboard` | `ACTIVE` |
| 02 | **Create Music** | បង្កើតតន្ត្រី | `create_music` | Expandable Group (6 items) | `ACTIVE` |
| 03 | **My Music** | តន្ត្រីរបស់ខ្ញុំ | `my_music` | Expandable Group (4 items) | `ACTIVE` |
| 04 | **My Playlists** | បញ្ជីចាក់របស់ខ្ញុំ | `my_playlists` | `/playlists` | `COMING_SOON` |
| 05 | **Credits & Usage** | ក្រេឌីត និងការប្រើប្រាស់ | `credits_usage` | `/credits` | `ACTIVE` |
| 06 | **Subscription** | ការជាវគម្រោង | `subscription` | `/subscription` | `ACTIVE` |
| 07 | **Settings** | ការកំណត់ | `settings` | `/settings` | `ACTIVE` |

### Submenus under `02 · Create Music`
1. **AI Music Generator** (`ai_music_generator`) → `/create` (`ACTIVE`)
2. **Lyrics to Song** (`lyrics_to_song`) → `/dashboard/lyrics-studio` (`ACTIVE`)
3. **Instrumental Generator** (`instrumental_generator`) → `/create?mode=instrumental` (`ACTIVE`)
4. **Song Extension** (`song_extension`) → `/song-extension` (`COMING_SOON` — backend extension engine not yet implemented)
5. **Music Remix** (`music_remix`) → `/music-remix` (`COMING_SOON` — backend remix engine not yet implemented)
6. **AI Cover Generator** (`ai_cover_generator`) → `/dashboard/cover-art-studio` (`ACTIVE`)

### Submenus under `03 · My Music`
1. **All Songs** (`all_songs`) → `/library` (`ACTIVE`)
2. **Projects** (`projects`) → `/projects` (`ACTIVE`)
3. **Favorites** (`favorites`) → `/library?filter=favorites` (`ACTIVE`)
4. **Recently Played** (`recently_played`) → `/history` (`ACTIVE`)

---

## 2. Preserved Legacy & Internal Routes
Voice Cloning, Text to Speech, Audio Converter, Vocal Separation, Stem Separation, Audio Enhancer, and Audio Trimmer are **excluded from the default 7-menu Studio sidebar** to keep Studio focused on AI Music Creation, while their existing routes remain intact for backward compatibility and internal workflows.

---

## 3. Studio UX & Runtime Behavior
- **Database-Driven Loading:** Loaded after authentication via `GET /api/v1/studio/navigation` with skeleton loading, retryable error state, and empty state.
- **No Frontend Rebuild Required:** Publishing updates in Admin Console invalidates the backend cache and updates Studio on next navigation fetch.
- **Expandable Groups:** `Create Music` and `My Music` collapse/expand cleanly and persist open/closed state in `localStorage`.
- **Topbar:** Sidebar toggle (desktop collapse + mobile drawer), live Breadcrumb, Search (`⌘K`), Credits balance, EN/KH language selector, Notifications, and User profile menu.
- **Persistent Music Player:** Powered by real tracks via `AudioPlayer` (no simulated playback or fake tracks).
- **URL Bypass Protection:** `AppShell` checks `GET /api/v1/studio/navigation/check-access?route=...` and blocks manual URL access to `COMING_SOON`, `MAINTENANCE`, and `DISABLED` routes.
