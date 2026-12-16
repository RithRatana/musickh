# MusicKH AI — Database-Driven Studio Navigation Architecture

> **Migration:** `services/java/admin-service/src/main/resources/db/migration/V3__studio_navigation_management.sql`  
> **ORM Models:** `apps/api/app/models/studio_navigation_models.py`  
> **Authoritative Service:** `apps/api/app/services/studio_navigation.py`

---

## 1. Entity Relationship & Versioning Design

```mermaid
erDiagram
    studio_navigation_items ||--o{ studio_navigation_items : "parent_id (max depth 2)"
    studio_navigation_items {
        uuid id PK
        varchar menu_key UK
        uuid parent_id FK
        varchar label_en
        varchar label_km
        text description_en
        text description_km
        varchar icon
        varchar route_path
        boolean is_external
        integer display_order
        boolean is_visible
        varchar visibility_scope
        varchar status
        varchar required_feature_key
        varchar required_permission
        varchar required_plan
        jsonb allowed_roles
        boolean is_archived
        uuid created_by
        uuid updated_by
        timestamptz created_at
        timestamptz updated_at
    }
    studio_navigation_versions {
        uuid id PK
        integer version UK
        boolean is_published
        jsonb snapshot_json
        varchar change_summary
        uuid published_by
        timestamptz created_at
    }
```

---

## 2. Integrity & Validation Guarantees
1. **Unique Keys:** `menu_key` is enforced unique (`409 Conflict` on duplicate) and validated against `^[a-z0-9][a-z0-9_-]{1,98}$`.
2. **Hierarchy & Cycle Protection:** Self-parenting, circular nesting, and >2-level nesting are rejected with `422 Unprocessable Entity` on both single-item mutations and batch reorders.
3. **Route & External URL Allowlist:** Internal routes must start with a single `/` and contain no `..`, `javascript:`, or `data:`. External URLs must use `https://` and match the approved `musickh.com` domain allowlist.
4. **Non-Destructive Additive Migration:** `V3__studio_navigation_management.sql` uses `CREATE TABLE IF NOT EXISTS` and never resets or modifies existing user/billing/music tables.
5. **Caching & Invalidation:** Published snapshots are cached in-process (30s TTL) and immediately invalidated upon `publish_navigation()` or `rollback_navigation_version()`.
6. **Control Plane Extensibility:** `required_feature_key` cleanly links navigation items to the broader Admin Control Plane (Feature Registry, AI Engine Registry, Subscription Plans, Maintenance Mode) without duplicating those modules.
