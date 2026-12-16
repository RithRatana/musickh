# MusicKH AI — Admin-Managed Studio Options Reference

> **Purpose:** Quick reference showing which Admin Console controls dynamically configure User Studio behavior without frontend code changes.

---

## 1. Studio-Wide Controls (`AppShell.tsx`)
- **Navigation Tree, Labels (EN/KH), Icons, Ordering & Statuses (`ACTIVE` / `COMING_SOON` / `BETA` / `MAINTENANCE` / `DISABLED`):**
  - Managed in Admin: `Studio Management → Navigation Management` (`/admin/studio-management/navigation`)
  - Consumed via: `GET /api/v1/studio/navigation` and `GET /api/v1/studio/navigation/check-access`
- **Global Maintenance Mode Banner:**
  - Managed in Admin: `Studio Management → Tool Configuration` (`/admin/dashboard-tools/configuration` → `maintenance_mode`, `maintenance_message`)
  - Consumed via: `GET /api/v1/studio/runtime-config`
- **Quick Search (`⌘K`) Toggle:**
  - Managed in Admin: `feature_flags.studio_quick_search`

## 2. Create Music (`/create` & `AdvancedSettings`)
- **Available AI Music Engines:**
  - Managed in Admin: `Music Engines → Engine Management` (`/admin/music-engines/management`)
  - Consumed via: `GET /api/v1/studio/music-engines/available` (`StudioAiProviderSelector`)
- **Per-Mode Credit Cost (`ai_music_generator` vs `instrumental_generator`):**
  - Managed in Admin: `tools.<key>.credit_cost`
- **Maximum Duration Presets:**
  - Managed in Admin: `tools.<key>.max_duration_seconds` (presets exceeding this limit are automatically disabled and clamped)
- **Tool Enable / Maintenance Lock:**
  - Managed in Admin: `tools.<key>.enabled` and `tools.<key>.maintenance` (enforced both in Studio UI and backend `POST /api/v1/jobs/music`)

## 3. Credits & Usage (`/credits`)
- **Live Studio Credit Rate Schedule & Workspace Limits:**
  - Displays Admin-configured credit cost & max duration for `AI Music Generator`, `Instrumental Generator`, `Lyrics to Song`, and `AI Cover Generator`, plus `max_concurrent_jobs` and `max_upload_mb`.

## 4. Subscription (`/subscription`)
- **Active Subscription Plans Catalog:**
  - Managed in Admin: `Subscriptions → Plans & Pricing` (`/admin/subscriptions/plans`)
  - Consumed via: `GET /api/v1/studio/plans` (active plans only; displays monthly credits, concurrency limits, and USD price while honestly reporting self-serve checkout as `Not Configured`).
