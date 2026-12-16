-- V3__studio_navigation_management.sql
-- Safe, additive schema for database-driven Studio Navigation Management & Versioning.
-- Preserves all existing tables and user data.

CREATE TABLE IF NOT EXISTS studio_navigation_items (
    id UUID PRIMARY KEY,
    menu_key VARCHAR(100) NOT NULL UNIQUE,
    parent_id UUID NULL REFERENCES studio_navigation_items(id) ON DELETE SET NULL,
    label_en VARCHAR(120) NOT NULL,
    label_km VARCHAR(160) NOT NULL,
    description_en TEXT NOT NULL DEFAULT '',
    description_km TEXT NOT NULL DEFAULT '',
    icon VARCHAR(64) NOT NULL DEFAULT 'LayoutDashboard',
    route_path VARCHAR(255) NULL,
    is_external BOOLEAN NOT NULL DEFAULT FALSE,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    visibility_scope VARCHAR(32) NOT NULL DEFAULT 'authenticated',
    status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    required_feature_key VARCHAR(100) NULL,
    required_permission VARCHAR(100) NULL,
    required_plan VARCHAR(64) NULL,
    allowed_roles JSONB NOT NULL DEFAULT '["user", "admin"]'::jsonb,
    is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID NULL,
    updated_by UUID NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_studio_nav_status CHECK (
        status IN ('ACTIVE', 'COMING_SOON', 'BETA', 'MAINTENANCE', 'DISABLED')
    ),
    CONSTRAINT chk_studio_nav_visibility_scope CHECK (
        visibility_scope IN ('authenticated', 'role', 'plan', 'feature')
    )
);

CREATE INDEX IF NOT EXISTS idx_studio_nav_parent_order
    ON studio_navigation_items (parent_id, display_order);

CREATE INDEX IF NOT EXISTS idx_studio_nav_status_visible
    ON studio_navigation_items (status, is_visible, is_archived);

CREATE TABLE IF NOT EXISTS studio_navigation_versions (
    id UUID PRIMARY KEY,
    version INTEGER NOT NULL UNIQUE,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    snapshot_json JSONB NOT NULL,
    change_summary VARCHAR(400) NOT NULL DEFAULT '',
    published_by UUID NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_studio_nav_versions_published
    ON studio_navigation_versions (is_published, version DESC);
