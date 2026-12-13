-- Additive, non-destructive Flyway migration for Admin Control Plane configuration & version history
-- Preserves all existing tables and data (zero resets)

CREATE TABLE IF NOT EXISTS studio_control_plane_configs (
    config_key VARCHAR(120) PRIMARY KEY,
    active_version INTEGER NOT NULL DEFAULT 1,
    config_json TEXT NOT NULL,
    updated_by VARCHAR(120),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS studio_control_plane_versions (
    id VARCHAR(64) PRIMARY KEY,
    config_key VARCHAR(120) NOT NULL,
    version_number INTEGER NOT NULL,
    config_json TEXT NOT NULL,
    change_reason VARCHAR(500) NOT NULL,
    changed_by VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_control_plane_versions_key_ver
    ON studio_control_plane_versions (config_key, version_number);
