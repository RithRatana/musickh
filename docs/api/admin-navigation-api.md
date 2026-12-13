# MusicKH AI — Admin & Studio Navigation API Reference

> **Router:** `apps/api/app/api/v1/studio_navigation.py` (registered under `/api/v1`)  
> **Service:** `apps/api/app/services/studio_navigation.py`

---

## 1. Studio Runtime Endpoints (Authenticated Studio Users)

| Method | Path | Auth | Description |
| :---: | :--- | :---: | :--- |
| `GET` | `/api/v1/studio/navigation` | `get_current_user` | Returns published navigation tree filtered for the caller's role & plan, localized EN/KH status labels, and version number. Never returns `DISABLED`, hidden, or archived items. |
| `GET` | `/api/v1/studio/navigation/check-access?route=/...` | `get_current_user` | Server-side route check returning `{ allowed, status, menu_key, label_en, label_km, reason }` to block manual URL bypass of `COMING_SOON`, `MAINTENANCE`, or `DISABLED` routes. |

---

## 2. Admin Navigation Management Endpoints (Isolated Admin Auth)

All mutating endpoints enforce `verify_csrf` (for cookie sessions), validate Pydantic request schemas, and write immutable `AuditLog` entries under `target_type="studio_navigation"`.

| Method | Path | Auth | Audit Action | Description |
| :---: | :--- | :---: | :--- | :--- |
| `GET` | `/api/v1/admin/studio-navigation` | `require_admin` | — | Returns draft flat list, draft tree, published version metadata, `has_unpublished_changes`, icon allowlist, status list, and version history. |
| `GET` | `/api/v1/admin/studio-navigation/preview` | `require_admin` | — | Simulates how the current draft will render in Studio (`?role=user|admin&plan=free|pro|studio`). |
| `POST` | `/api/v1/admin/studio-navigation/items` | `require_admin` + CSRF | `studio_navigation.item.create` | Creates a new main menu or submenu in draft. Enforces unique `menu_key`, approved Lucide icon, safe route/allowlisted HTTPS URL, and max 2-level hierarchy. |
| `PUT` | `/api/v1/admin/studio-navigation/items/{item_id}` | `require_admin` + CSRF | `studio_navigation.item.update` | Updates labels, descriptions, icon, parent, route, order, visibility, status, or access rules. |
| `PATCH` | `/api/v1/admin/studio-navigation/items/{item_id}/status` | `require_admin` + CSRF | `studio_navigation.item.update` | Quick status transition (`ACTIVE`, `COMING_SOON`, `BETA`, `MAINTENANCE`, `DISABLED`). |
| `PATCH` | `/api/v1/admin/studio-navigation/items/{item_id}/visibility` | `require_admin` + CSRF | `studio_navigation.item.update` | Quick show/hide and visibility scope update. |
| `DELETE` | `/api/v1/admin/studio-navigation/items/{item_id}` | `require_admin` + CSRF | `studio_navigation.item.archive` / `restore` | Soft-archives (`is_archived=true`, `status=DISABLED`, `is_visible=false`) or restores (`?restore=true`). |
| `POST` | `/api/v1/admin/studio-navigation/reorder` | `require_admin` + CSRF | `studio_navigation.reorder` | Bulk drag-and-drop reorder with circular-nesting and depth-limit validation. |
| `POST` | `/api/v1/admin/studio-navigation/publish` | `require_admin` + CSRF | `studio_navigation.publish` | Atomically snapshots current draft as version `N+1`, marks it live, and invalidates runtime cache. |
| `POST` | `/api/v1/admin/studio-navigation/rollback/{version}` | **`require_super_admin`** + CSRF | `studio_navigation.rollback` | **Super Admin ONLY.** Restores items from snapshot `version`, publishes a new version, and invalidates cache. |
