# MusicKH AI — Studio Navigation Access Control & Security Model

---

## 1. Account & Session Isolation (Preserved)
- **Studio Users (`role="user"`):** Authenticated via Studio cookie (`kh_session`) or user Bearer token. Calling any `/api/v1/admin/studio-navigation/**` endpoint returns **`403 Forbidden`**.
- **Regular Admins (`ADMIN`):** Authenticated via isolated Admin cookie (`kh_admin_session`) + TOTP MFA. Permitted to manage draft menus, preview, and publish. Calling `/rollback/{version}` returns **`403 Forbidden`**.
- **Super Admins (`SUPER_ADMIN`):** Verified strictly from server-side DB RBAC assignment (`rbac_assign:<user_id>`) subject to environment ceilings (`dev@rithratana.com` local-only; `admin@rithratana.com` prod-only; `support@rithratana.com` never `SUPER_ADMIN`). Permitted to execute version rollbacks.

---

## 2. Server-Side Enforcement (Hiding a Menu Is Not Security)
1. **Payload Filtering:** `GET /api/v1/studio/navigation` strips all `DISABLED`, archived, and `is_visible=false` items on the server so hidden items never leak into client-side state.
2. **Route Bypass Prevention:** `AppShell` invokes `GET /api/v1/studio/navigation/check-access?route=...` on route load. Manually entering `/song-extension`, `/music-remix`, `/playlists`, or any `MAINTENANCE`/`DISABLED` route renders a server-confirmed blocked state.
3. **API Execution Guard:** `assert_studio_feature_accessible(db, feature_key, user)` is wired into `POST /api/v1/jobs/music`:
   - `MAINTENANCE` → **`503 Service Unavailable`**
   - `COMING_SOON` or `DISABLED` → **`403 Forbidden`**
4. **Input & URL Hardening:** Rejects `javascript:`, `data:`, `..`, protocol-relative `//`, and unapproved external domains; restricts icons to the curated Lucide allowlist; blocks self-parenting, circular nesting, and >2-level trees.
5. **Immutable Audit Trail:** Every create, update, archive/restore, reorder, publish, and rollback writes an `AuditLog` record (`actor_user_id`, `action`, `target_type="studio_navigation"`, `target_id`, `details_json`).
