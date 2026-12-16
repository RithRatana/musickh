# MusicKH AI — Admin Console: Studio Navigation Management

> **Admin Path:** `Studio Management → Navigation Management` (`/admin/studio-management/navigation`)  
> **Component:** `apps/web/src/components/AdminStudioNavigationManager.tsx`

---

## 1. Capabilities

### Menu & Submenu Management
- **Create / Edit:** Add new top-level menus or submenus (up to 2 levels deep) with stable `menu_key`, EN/KH labels, EN/KH descriptions, curated Lucide icon picker (26 icons), internal route (`/path`) or approved external URL (`https://*.musickh.com`), display order, and required feature/plan/role rules.
- **Drag-and-Drop Reordering:** Reorder sibling items via HTML5 drag-and-drop or Up/Down quick buttons (`POST /api/v1/admin/studio-navigation/reorder`).
- **Safe Archiving:** Archive and restore items without hard-deleting historical audit references (`DELETE /api/v1/admin/studio-navigation/items/{id}`).

### Status Management (EN/KH Localized)
| Status | EN Label | KH Label | Studio Behavior |
| :--- | :--- | :--- | :--- |
| `ACTIVE` | Active | សកម្ម | Visible and clickable if authorized |
| `COMING_SOON` | Coming Soon | មកដល់ឆាប់ៗ | Visible with localized badge; disabled & URL-blocked |
| `BETA` | Beta | សាកល្បង | Visible with Beta badge; access-controlled |
| `MAINTENANCE` | Maintenance | កំពុងថែទាំ | Visible with maintenance badge; disabled, URL-blocked, and API returns `503` |
| `DISABLED` | Disabled | បានបិទ | Completely hidden from Studio payload & URL/API-blocked (`403`) |

### Preview, Publish & Super Admin Rollback
- **Draft vs. Live Separation:** All edits save to draft first so admins can preview changes safely.
- **Live Studio Sidebar Preview:** Calls `GET /api/v1/admin/studio-navigation/preview` with role (`user` / `admin`), plan (`free` / `pro` / `studio`), and language (`EN` / `KH`) toggles.
- **Atomic Publish:** Creates an immutable versioned snapshot (`v2`, `v3`, ...), invalidates the runtime cache, and records an Audit Log entry.
- **Super Admin Rollback:** Restricted strictly to `SUPER_ADMIN` (`require_super_admin`), restores a prior snapshot in-place, publishes a new rollback version, and records the audit reason.
