# MusicKH AI — Admin-to-Studio Integration Report

> **Scope:** Audit of existing Admin Console modules vs. User Studio consumption, followed by targeted integration of missing connections without redesigning the Admin Console or altering the approved 7-menu Studio structure.

---

## 1. Existing Admin Features Discovered & Audited
- **Studio Management (`08 · Studio Management`):** Navigation Management (`studio_navigation_items`), Control Plane Tool Policies (`tools.*`), Feature Flags (`feature_flags.*`), Global Maintenance Mode (`maintenance_mode`, `maintenance_message`), Upload & Concurrency Limits (`max_upload_mb`, `max_concurrent_jobs`).
- **Music Engines (`06 · Music Engines`):** Engine registry (`MusicEngine`), capability flags (`supports_vocals`, `supports_instrumental`, `supported_languages`, `max_duration_seconds`, `credits_per_generation`), and `/api/v1/studio/music-engines/available`.
- **AI Management (`05 · AI Management`):** AI Assistant Providers (`/api/v1/studio/assistants/available`).
- **Subscriptions & Credits (`04 · Subscriptions`):** `Plan` and `Subscription` ORM tables, immutable `CreditTransaction` ledger.

## 2. Gaps Identified & Integrated into Studio
1. **Shared Runtime Config Layer (`apps/web/src/lib/studio-runtime-config.ts`):**
   - Added typed client helper `fetchStudioRuntimeConfig()` (20s cache with force refresh) + `StudioPlansResponse` types.
2. **Global Maintenance Mode & Feature Flags (`apps/web/src/components/AppShell.tsx`):**
   - Previously ignored in Studio. Now displays Admin's live maintenance banner (`maintenance_mode` + custom `maintenance_message`) at the top of Studio and respects `feature_flags.studio_quick_search` for the Topbar `⌘K` search trigger.
3. **Create Music Tool Policy & Duration Enforcement (`apps/web/src/app/create/page.tsx`, `apps/web/src/components/composer/ComposerControls.tsx`):**
   - Previously read only `ai_music_generator.credit_cost` and ignored `instrumental_generator`, `max_duration_seconds`, `enabled`, and `maintenance`.
   - Now dynamically switches between `ai_music_generator` and `instrumental_generator` policies, disables duration presets above Admin's `max_duration_seconds` (and auto-clamps), and displays an honest maintenance/disabled block banner while disabling generation when Admin pauses the tool.
4. **Admin Subscription Plans Catalog (`apps/api/app/api/v1/admin_control_plane.py`, `apps/web/src/app/subscription/page.tsx`):**
   - Added authenticated `GET /api/v1/studio/plans` exposing ONLY `is_active=True` plans and the caller's active `Subscription` (zero secrets).
   - Connected `/subscription` to render the live Admin-configured plans catalog while honestly keeping self-serve checkout marked `Not Configured`.
5. **Admin Credit Rate Schedule & Workspace Limits (`apps/web/src/app/credits/page.tsx`):**
   - Connected `/credits` to display live Admin-managed per-tool credit rates, max duration limits, `max_concurrent_jobs`, and `max_upload_mb` alongside the user's real credit ledger.

## 3. Database Migrations
- **None required** for this integration step (reused existing `SystemSetting`, `Plan`, `Subscription`, `MusicEngine`, and `StudioNavigationItem` tables).

## 4. Security & Authorization Verification
- `GET /api/v1/studio/plans` requires `get_current_user` and filters strictly to `Plan.is_active == True`.
- No provider API keys, Admin secrets, internal endpoints, or inactive plans are exposed to Studio.
- Admin Control Plane mutations remain protected by `require_admin` + CSRF + `AuditLog`.

## 5. Verification Results (Actual Executions)
| Check | Command | Result |
| :--- | :--- | :---: |
| **Python API & Security Tests** | `npm run api:test` | **PASS — 68 passed, 0 failed** (including new `/studio/plans` active-only + active-subscription test in `tests/api/test_admin_control_plane.py`) |
| **Web ESLint** | `npm run web:lint` | **PASS — 0 errors, 0 warnings** |
| **Web TypeScript Check** | `npm run web:typecheck` | **PASS — 0 errors** |
| **Shared Packages Typecheck & Tests** | `npm run packages:typecheck && npm run packages:test` | **PASS — 14 passed, 0 failed** |
| **Next.js Production Build** | `npm --prefix apps/web run build` | **PASS — 196/196 routes compiled & built cleanly** |
