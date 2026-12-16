# MusicKH AI — Admin-to-Studio Feature Exposure Matrix

> **Audit Scope:** Verified against actual repository source code (`apps/api`, `apps/web`, `services/java`). No unverified capability is marked `PASS`.

---

## 1. Feature Exposure Matrix

| Admin Capability | Backend API & DB | Studio UI Exposure | Access Control | Result |
| :--- | :--- | :--- | :--- | :---: |
| **Studio Navigation Management** (`08 · Studio Management → Navigation Management`) | `GET /api/v1/studio/navigation`, `GET /studio/navigation/check-access`, `studio_navigation_items` + `versions` | `AppShell.tsx` loads live 7-menu DB tree, expandable groups, EN/KH labels, status badges | Server-filtered (`DISABLED`/hidden stripped); `check-access` blocks URL bypass; `403` on Admin APIs | **PASS** |
| **Global Maintenance Mode & Message** (`Control Plane`) | `GET /api/v1/studio/runtime-config` (`maintenance_mode`, `maintenance_message`) | `AppShell.tsx` global amber maintenance banner + `/create` generation lock | Admin-only mutation (`PUT /admin/control-plane/config`) + Audit Log | **PASS** |
| **Tool Enable / Disable & Maintenance** (`Control Plane`) | `enforce_studio_tool_policy()` + `assert_studio_feature_accessible()` | `/create` reads active `ai_music_generator` & `instrumental_generator` policies, shows honest block banner & disables submit | Backend enforces `403`/`503` even on direct API calls | **PASS** |
| **Per-Tool Credit Cost Configuration** (`Control Plane`) | `tools.<key>.credit_cost` in `/studio/runtime-config` + server debit in `jobs.py` | `/create` calculates real credit estimate per mode (`ai_music_generator` vs `instrumental_generator`); `/credits` shows live rate table | Credits debited strictly server-side from verified DB policy | **PASS** |
| **Max Duration & Workspace Limits** (`Control Plane`) | `max_duration_seconds`, `max_upload_mb`, `max_concurrent_jobs` in `/studio/runtime-config` | `AdvancedSettings` disables duration presets exceeding `max_duration_seconds` & auto-clamps; `/credits` shows workspace limits | Server validates duration & upload limits | **PASS** |
| **Studio Feature Flags** (`studio_quick_search`, `studio_projects`, `studio_favorites`, `studio_support_tickets`) | `feature_flags` in `/studio/runtime-config` | `AppShell.tsx` dynamically honors `studio_quick_search` in Topbar; other flags exposed via `fetchStudioRuntimeConfig()` | Admin-only mutation; forbidden secret key validator | **PASS** |
| **AI Music Engine Selection** (`06 · Music Engines`) | `GET /api/v1/studio/music-engines/available` + `select_music_engine()` | `StudioAiProviderSelector` inside `/create` `AdvancedSettings` (defaults to `AI MusicKH`, reveals Admin-enabled engines dynamically) | Server-side engine routing & budget cap (`$10.00`); never exposes API keys | **PASS** |
| **AI Assistant Provider Discovery** (`05 · AI Management`) | `GET /api/v1/studio/assistants/available` | `StudioAiProviderSelector (mode="assistant")` hides completely when no external provider is enabled | Encrypted secrets in `AiProviderSecret`; never exposed to Studio | **PASS** |
| **Subscription Plans Catalog** (`04 · Subscriptions → Plans & Pricing`) | `GET /api/v1/studio/plans` (`Plan` + `Subscription` tables) | `/subscription` renders active Admin-managed plans + user's active subscription tier | Requires `get_current_user`; filters `is_active=True` only; checkout honestly marked `Not Configured` | **PASS** |
| **User Account Approval Gate** (`03 · Users`) | `require_approved_user` on all protected AI/DSP endpoints | `/pending-approval` + `403` error handling | Server-enforced on every AI job/DSP/conversion route | **PASS** |
| **Notifications** (`01 · Dashboard → Notifications`) | `GET /api/v1/users/notifications` | `AppShell.tsx` Topbar unread badge & notifications view | Scoped strictly to `user.id` | **PASS** |
| **Localization (EN / KH)** | User preferences + i18n JSON + DB `label_en` / `label_km` | Topbar EN/KH switcher + dynamic DB nav labels with EN fallback | N/A (public UI preference) | **PASS** |
| **Song Extension / Music Remix Engines** | No dedicated continuation/remix inference backend yet | Visible in `Create Music` as `COMING_SOON` (disabled + URL-blocked) | Blocked by `check-access` & `COMING_SOON` status | **PARTIAL** *(honest `COMING_SOON`)* |
| **My Playlists CRUD** | No `playlists` / `playlist_tracks` backend tables or endpoints yet | Visible as `COMING_SOON` + `/playlists` fallback page | Blocked by `check-access` & `COMING_SOON` status | **PARTIAL** *(honest `COMING_SOON`)* |
| **Self-Serve Payment Checkout (Stripe / KHQR)** | Payment gateway webhooks/checkout not configured with live credentials | `/subscription` honestly reports `Not Configured` | Never fakes payment or stores cards | **MISSING** *(external credentials required)* |
| **Admin-Managed Prompt Presets / Genre Registry** | No dedicated Admin DB table for dynamic prompt presets/genres | `/create` uses curated Khmer/English studio presets locally | N/A | **NOT IMPLEMENTED** *(requires future DB table + Admin CRUD)* |
