-- V14__admin_ai_model_registry.sql
-- Additive schema for Main Menu 05: AI Model Registry (/ai-models*).
-- Reuses admin_ai_model_versions from V13 and preserves all existing tables and data.

CREATE TABLE IF NOT EXISTS admin_ai_models (
    id UUID PRIMARY KEY,
    model_slug VARCHAR(120) NOT NULL UNIQUE,
    display_name VARCHAR(200) NOT NULL,
    provider_slug VARCHAR(100) NOT NULL,
    model_type VARCHAR(64) NOT NULL,
    runtime_target VARCHAR(64) NOT NULL DEFAULT 'CLOUD_API',
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    is_protected_heritage BOOLEAN NOT NULL DEFAULT FALSE,
    description VARCHAR(500) NOT NULL DEFAULT '',
    created_by UUID REFERENCES admin_accounts(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_ai_model_configs (
    id UUID PRIMARY KEY,
    model_slug VARCHAR(120) NOT NULL UNIQUE,
    temperature DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    max_tokens INTEGER NOT NULL DEFAULT 2048,
    max_duration_sec INTEGER NOT NULL DEFAULT 240,
    concurrency_limit INTEGER NOT NULL DEFAULT 4,
    timeout_ms INTEGER NOT NULL DEFAULT 30000,
    fallback_model_slug VARCHAR(120) NOT NULL DEFAULT '',
    config_json TEXT NOT NULL DEFAULT '{}',
    updated_by UUID REFERENCES admin_accounts(id),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_ai_model_tests (
    id UUID PRIMARY KEY,
    test_key VARCHAR(120) NOT NULL UNIQUE,
    model_slug VARCHAR(120) NOT NULL,
    version_tag VARCHAR(64) NOT NULL DEFAULT 'v1.0',
    test_type VARCHAR(64) NOT NULL,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    success_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    passed BOOLEAN NOT NULL DEFAULT TRUE,
    notes VARCHAR(500) NOT NULL DEFAULT '',
    tested_by UUID REFERENCES admin_accounts(id),
    tested_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_ai_model_licenses (
    id UUID PRIMARY KEY,
    model_slug VARCHAR(120) NOT NULL UNIQUE,
    license_type VARCHAR(64) NOT NULL,
    attribution_required BOOLEAN NOT NULL DEFAULT TRUE,
    commercial_allowed BOOLEAN NOT NULL DEFAULT FALSE,
    usage_restrictions VARCHAR(500) NOT NULL DEFAULT '',
    expires_at TIMESTAMP WITH TIME ZONE,
    verified_by UUID REFERENCES admin_accounts(id),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_admin_ai_model_tests_tested_at ON admin_ai_model_tests (tested_at DESC);

-- Seed RBAC permissions for AI Model Registry
INSERT INTO admin_permissions (id, permission_key, description) VALUES ('70000000-0000-4000-8000-000000000501', 'admin.ai_models.view', 'View AI model registry, versions, configurations, tests, performance, and licensing.') ON CONFLICT DO NOTHING;
INSERT INTO admin_permissions (id, permission_key, description) VALUES ('70000000-0000-4000-8000-000000000502', 'admin.ai_models.manage', 'Register AI models, update configurations, record tests, and manage model licensing.') ON CONFLICT DO NOTHING;

INSERT INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM admin_roles r
JOIN admin_permissions p ON p.permission_key IN ('admin.ai_models.view', 'admin.ai_models.manage')
WHERE r.role_key IN ('SUPER_ADMIN', 'ADMIN')
  AND NOT EXISTS (
    SELECT 1 FROM admin_role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Seed protected Khmer heritage singer models & baseline licenses
INSERT INTO admin_ai_models (id, model_slug, display_name, provider_slug, model_type, runtime_target, status, is_protected_heritage, description, created_at, updated_at)
VALUES ('73000000-0000-4000-8000-000000000001', 'keo-sarath', 'Keo Sarath (Protected Heritage)', 'musickh-vocal-core', 'VOCAL_CLONE', 'GPU_WORKER', 'ACTIVE', TRUE, 'Protected Khmer Golden Era vocal model — immutable.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_models (id, model_slug, display_name, provider_slug, model_type, runtime_target, status, is_protected_heritage, description, created_at, updated_at)
VALUES ('73000000-0000-4000-8000-000000000002', 'pen-ran', 'Pen Ran (Protected Heritage)', 'musickh-vocal-core', 'VOCAL_CLONE', 'GPU_WORKER', 'ACTIVE', TRUE, 'Protected Khmer Golden Era vocal model — immutable.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_models (id, model_slug, display_name, provider_slug, model_type, runtime_target, status, is_protected_heritage, description, created_at, updated_at)
VALUES ('73000000-0000-4000-8000-000000000003', 'sinn-sisamouth', 'Sinn Sisamouth (Protected Heritage)', 'musickh-vocal-core', 'VOCAL_CLONE', 'GPU_WORKER', 'ACTIVE', TRUE, 'Protected Khmer Golden Era vocal model — immutable.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_models (id, model_slug, display_name, provider_slug, model_type, runtime_target, status, is_protected_heritage, description, created_at, updated_at)
VALUES ('73000000-0000-4000-8000-000000000004', 'in-yeng', 'In Yeng (Protected Heritage)', 'musickh-vocal-core', 'VOCAL_CLONE', 'GPU_WORKER', 'ACTIVE', TRUE, 'Protected Khmer Golden Era vocal model — immutable.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_model_licenses (id, model_slug, license_type, attribution_required, commercial_allowed, usage_restrictions, updated_at)
VALUES ('74000000-0000-4000-8000-000000000001', 'keo-sarath', 'HERITAGE_PROTECTED', TRUE, FALSE, 'Protected Khmer heritage vocal model. Non-modifiable; attribution required.', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_model_licenses (id, model_slug, license_type, attribution_required, commercial_allowed, usage_restrictions, updated_at)
VALUES ('74000000-0000-4000-8000-000000000002', 'pen-ran', 'HERITAGE_PROTECTED', TRUE, FALSE, 'Protected Khmer heritage vocal model. Non-modifiable; attribution required.', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_model_licenses (id, model_slug, license_type, attribution_required, commercial_allowed, usage_restrictions, updated_at)
VALUES ('74000000-0000-4000-8000-000000000003', 'sinn-sisamouth', 'HERITAGE_PROTECTED', TRUE, FALSE, 'Protected Khmer heritage vocal model. Non-modifiable; attribution required.', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_model_licenses (id, model_slug, license_type, attribution_required, commercial_allowed, usage_restrictions, updated_at)
VALUES ('74000000-0000-4000-8000-000000000004', 'in-yeng', 'HERITAGE_PROTECTED', TRUE, FALSE, 'Protected Khmer heritage vocal model. Non-modifiable; attribution required.', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

-- Update Group 05 (AI Model Registry) to the 7 canonical /ai-models* routes
DELETE FROM admin_navigation_translations
WHERE resource_type = 'ITEM'
  AND resource_id IN (
    SELECT id FROM admin_navigation_items
    WHERE group_id = '10000000-0000-4000-8000-000000000005'
  );

DELETE FROM admin_navigation_items
WHERE group_id = '10000000-0000-4000-8000-000000000005';

INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000501', '10000000-0000-4000-8000-000000000005', 'model-list', NULL, '/ai-models', 'Cpu', 1, TRUE, 'ai_models', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000502', '10000000-0000-4000-8000-000000000005', 'register-model', NULL, '/ai-models/register', 'PlusCircle', 2, TRUE, 'ai_models', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000503', '10000000-0000-4000-8000-000000000005', 'model-versions', NULL, '/ai-models/versions', 'GitBranch', 3, TRUE, 'ai_models', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000504', '10000000-0000-4000-8000-000000000005', 'model-configuration', NULL, '/ai-models/configuration', 'Sliders', 4, TRUE, 'ai_models', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000505', '10000000-0000-4000-8000-000000000005', 'model-testing', NULL, '/ai-models/testing', 'FlaskConical', 5, TRUE, 'ai_models', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000506', '10000000-0000-4000-8000-000000000005', 'model-performance', NULL, '/ai-models/performance', 'Gauge', 6, TRUE, 'ai_models', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000507', '10000000-0000-4000-8000-000000000005', 'model-licensing', NULL, '/ai-models/licensing', 'FileCheck2', 7, TRUE, 'ai_models', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;

INSERT INTO admin_navigation_permissions (id, navigation_item_id, permission_key, required_role)
SELECT i.id, i.id, COALESCE(i.required_permission, 'ai_models'), NULL
FROM admin_navigation_items i
WHERE i.group_id = '10000000-0000-4000-8000-000000000005'
  AND NOT EXISTS (
    SELECT 1 FROM admin_navigation_permissions p
    WHERE p.navigation_item_id = i.id AND p.permission_key = COALESCE(i.required_permission, 'ai_models')
  );

INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000501', 'ITEM', '20000000-0000-4000-8000-000000000501', 'km', 'បញ្ជីគំរូ AI', 'Catalog of registered AI music, vocal, and assistant models.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000502', 'ITEM', '20000000-0000-4000-8000-000000000501', 'en', 'Model List', 'Catalog of registered AI music, vocal, and assistant models.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000503', 'ITEM', '20000000-0000-4000-8000-000000000502', 'km', 'ចុះបញ្ជីគំរូ AI', 'Register a new AI model into the Admin registry.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000504', 'ITEM', '20000000-0000-4000-8000-000000000502', 'en', 'Register Model', 'Register a new AI model into the Admin registry.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000505', 'ITEM', '20000000-0000-4000-8000-000000000503', 'km', 'កំណែគំរូ AI', 'Manage model release versions and lifecycle stages.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000506', 'ITEM', '20000000-0000-4000-8000-000000000503', 'en', 'Model Versions', 'Manage model release versions and lifecycle stages.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000507', 'ITEM', '20000000-0000-4000-8000-000000000504', 'km', 'កំណត់រចនាសម្ព័ន្ធគំរូ', 'Configure runtime concurrency, timeouts, and fallback models.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000508', 'ITEM', '20000000-0000-4000-8000-000000000504', 'en', 'Model Configuration', 'Configure runtime concurrency, timeouts, and fallback models.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000509', 'ITEM', '20000000-0000-4000-8000-000000000505', 'km', 'ការធ្វើតេស្តគំរូ AI', 'Record and inspect latency, Khmer vocal, and audio quality tests.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000510', 'ITEM', '20000000-0000-4000-8000-000000000505', 'en', 'Model Testing', 'Record and inspect latency, Khmer vocal, and audio quality tests.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000511', 'ITEM', '20000000-0000-4000-8000-000000000506', 'km', 'ប្រសិទ្ធភាពគំរូ AI', 'Analyze measured model latency, success rates, and evaluation scores.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000512', 'ITEM', '20000000-0000-4000-8000-000000000506', 'en', 'Model Performance', 'Analyze measured model latency, success rates, and evaluation scores.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000513', 'ITEM', '20000000-0000-4000-8000-000000000507', 'km', 'អាជ្ញាបណ្ណគំរូ AI', 'Track commercial rights, attribution, and heritage protections.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000514', 'ITEM', '20000000-0000-4000-8000-000000000507', 'en', 'Model Licensing', 'Track commercial rights, attribution, and heritage protections.') ON CONFLICT DO NOTHING;
