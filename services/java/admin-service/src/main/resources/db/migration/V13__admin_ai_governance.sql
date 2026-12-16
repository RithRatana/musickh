-- V13__admin_ai_governance.sql
-- Additive schema for Main Menu 04: AI Governance & Intelligence (/ai-governance*).
-- Preserves all existing admin_accounts, admin_roles, admin_permissions, and sessions.

CREATE TABLE IF NOT EXISTS admin_ai_policies (
    id UUID PRIMARY KEY,
    policy_key VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(64) NOT NULL,
    enforcement_mode VARCHAR(32) NOT NULL DEFAULT 'ENFORCE',
    description VARCHAR(500) NOT NULL DEFAULT '',
    rules_json TEXT NOT NULL DEFAULT '{}',
    version INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by UUID REFERENCES admin_accounts(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_ai_evaluations (
    id UUID PRIMARY KEY,
    evaluation_key VARCHAR(120) NOT NULL UNIQUE,
    model_identifier VARCHAR(160) NOT NULL,
    provider_slug VARCHAR(100) NOT NULL,
    benchmark_suite VARCHAR(64) NOT NULL,
    score DOUBLE PRECISION NOT NULL,
    pass_threshold DOUBLE PRECISION NOT NULL DEFAULT 0.80,
    status VARCHAR(32) NOT NULL DEFAULT 'PASSED',
    sample_count INTEGER NOT NULL DEFAULT 0,
    notes VARCHAR(500) NOT NULL DEFAULT '',
    evaluated_by UUID REFERENCES admin_accounts(id),
    evaluated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_ai_output_quality (
    id UUID PRIMARY KEY,
    job_reference VARCHAR(160) NOT NULL,
    model_identifier VARCHAR(160) NOT NULL,
    provider_slug VARCHAR(100) NOT NULL,
    quality_score DOUBLE PRECISION NOT NULL,
    khmer_pronunciation_score DOUBLE PRECISION,
    artifact_severity VARCHAR(32) NOT NULL DEFAULT 'NONE',
    review_status VARCHAR(32) NOT NULL DEFAULT 'APPROVED',
    reviewer_notes VARCHAR(500) NOT NULL DEFAULT '',
    reviewed_by UUID REFERENCES admin_accounts(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_ai_model_versions (
    id UUID PRIMARY KEY,
    model_slug VARCHAR(120) NOT NULL,
    version_tag VARCHAR(64) NOT NULL,
    provider_slug VARCHAR(100) NOT NULL,
    lifecycle_stage VARCHAR(32) NOT NULL DEFAULT 'CANARY',
    is_protected_heritage BOOLEAN NOT NULL DEFAULT FALSE,
    changelog VARCHAR(500) NOT NULL DEFAULT '',
    approved_by UUID REFERENCES admin_accounts(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (model_slug, version_tag)
);

CREATE INDEX IF NOT EXISTS idx_admin_ai_evals_evaluated_at ON admin_ai_evaluations (evaluated_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_ai_quality_created_at ON admin_ai_output_quality (created_at DESC);

-- Seed AI Governance RBAC permissions
INSERT INTO admin_permissions (id, permission_key, description) VALUES ('70000000-0000-4000-8000-000000000401', 'admin.ai_governance.view', 'View AI governance policies, evaluations, quality tracking, and model versions.') ON CONFLICT DO NOTHING;
INSERT INTO admin_permissions (id, permission_key, description) VALUES ('70000000-0000-4000-8000-000000000402', 'admin.ai_governance.manage', 'Manage AI governance policies, record evaluations, review output quality, and govern model versions.') ON CONFLICT DO NOTHING;

INSERT INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM admin_roles r
JOIN admin_permissions p ON p.permission_key IN ('admin.ai_governance.view', 'admin.ai_governance.manage')
WHERE r.role_key IN ('SUPER_ADMIN', 'ADMIN')
  AND NOT EXISTS (
    SELECT 1 FROM admin_role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Seed baseline AI Governance policies
INSERT INTO admin_ai_policies (id, policy_key, title, category, enforcement_mode, description, rules_json, version, is_active, created_at, updated_at)
VALUES ('71000000-0000-4000-8000-000000000001', 'khmer-heritage-singer-protection', 'Khmer Heritage Singer Model Protection', 'KHMER_HERITAGE', 'ENFORCE', 'Protects Keo Sarath, Pen Ran, Sinn Sisamouth, and In Yeng voice models from unauthorized mutation, deletion, or commercial misuse.', '{"protected_models":["keo-sarath","pen-ran","sinn-sisamouth","in-yeng"],"immutable":true}', 1, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_policies (id, policy_key, title, category, enforcement_mode, description, rules_json, version, is_active, created_at, updated_at)
VALUES ('71000000-0000-4000-8000-000000000002', 'khmer-lyrical-safety-guardrail', 'Khmer & English Lyrical Safety Guardrail', 'SAFETY', 'ENFORCE', 'Blocks hate speech, defamatory impersonation, and policy-violating prompts prior to GPU music generation.', '{"block_hate_speech":true,"block_impersonation":true}', 1, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_policies (id, policy_key, title, category, enforcement_mode, description, rules_json, version, is_active, created_at, updated_at)
VALUES ('71000000-0000-4000-8000-000000000003', 'provider-cost-circuit-breaker', 'AI Provider Cost & Latency Circuit Breaker', 'COST_GUARDRAIL', 'AUDIT', 'Monitors per-job provider spend and latency spikes across configured AI providers and triggers fallback routing.', '{"max_job_usd":2.50,"latency_warn_ms":12000}', 1, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

-- Seed protected heritage singer model-version governance entries (read-only protected)
INSERT INTO admin_ai_model_versions (id, model_slug, version_tag, provider_slug, lifecycle_stage, is_protected_heritage, changelog, created_at, updated_at)
VALUES ('72000000-0000-4000-8000-000000000001', 'keo-sarath', 'v1.0-heritage', 'musickh-vocal-core', 'PRODUCTION', TRUE, 'Protected Khmer Heritage voice model — immutable governance lock.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_model_versions (id, model_slug, version_tag, provider_slug, lifecycle_stage, is_protected_heritage, changelog, created_at, updated_at)
VALUES ('72000000-0000-4000-8000-000000000002', 'pen-ran', 'v1.0-heritage', 'musickh-vocal-core', 'PRODUCTION', TRUE, 'Protected Khmer Heritage voice model — immutable governance lock.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_model_versions (id, model_slug, version_tag, provider_slug, lifecycle_stage, is_protected_heritage, changelog, created_at, updated_at)
VALUES ('72000000-0000-4000-8000-000000000003', 'sinn-sisamouth', 'v1.0-heritage', 'musickh-vocal-core', 'PRODUCTION', TRUE, 'Protected Khmer Heritage voice model — immutable governance lock.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_ai_model_versions (id, model_slug, version_tag, provider_slug, lifecycle_stage, is_protected_heritage, changelog, created_at, updated_at)
VALUES ('72000000-0000-4000-8000-000000000004', 'in-yeng', 'v1.0-heritage', 'musickh-vocal-core', 'PRODUCTION', TRUE, 'Protected Khmer Heritage voice model — immutable governance lock.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

-- Update Group 04 (AI Governance & Intelligence) to the 6 canonical /ai-governance* routes
DELETE FROM admin_navigation_translations
WHERE resource_type = 'ITEM'
  AND resource_id IN (
    SELECT id FROM admin_navigation_items
    WHERE group_id = '10000000-0000-4000-8000-000000000004'
  );

DELETE FROM admin_navigation_items
WHERE group_id = '10000000-0000-4000-8000-000000000004';

INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000401', '10000000-0000-4000-8000-000000000004', 'ai-governance-overview', NULL, '/ai-governance', 'ShieldCheck', 1, TRUE, 'ai_governance', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000402', '10000000-0000-4000-8000-000000000004', 'ai-governance-policies', NULL, '/ai-governance/policies', 'Scale', 2, TRUE, 'ai_governance', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000403', '10000000-0000-4000-8000-000000000004', 'ai-governance-evaluations', NULL, '/ai-governance/evaluations', 'FlaskConical', 3, TRUE, 'ai_governance', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000404', '10000000-0000-4000-8000-000000000004', 'ai-governance-output-quality', NULL, '/ai-governance/output-quality', 'Sparkles', 4, TRUE, 'ai_governance', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000405', '10000000-0000-4000-8000-000000000004', 'ai-governance-monitoring', NULL, '/ai-governance/monitoring', 'Activity', 5, TRUE, 'ai_governance', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000406', '10000000-0000-4000-8000-000000000004', 'ai-governance-model-versions', NULL, '/ai-governance/model-versions', 'GitBranch', 6, TRUE, 'ai_governance', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;

INSERT INTO admin_navigation_permissions (id, navigation_item_id, permission_key, required_role)
SELECT i.id, i.id, COALESCE(i.required_permission, 'ai_governance'), NULL
FROM admin_navigation_items i
WHERE i.group_id = '10000000-0000-4000-8000-000000000004'
  AND NOT EXISTS (
    SELECT 1 FROM admin_navigation_permissions p
    WHERE p.navigation_item_id = i.id AND p.permission_key = COALESCE(i.required_permission, 'ai_governance')
  );

INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000401', 'ITEM', '20000000-0000-4000-8000-000000000401', 'km', 'ទិដ្ឋភាពទូទៅអភិបាលកិច្ច AI', 'Live AI intelligence, policy compliance, quality averages, and provider readiness.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000402', 'ITEM', '20000000-0000-4000-8000-000000000401', 'en', 'AI Governance Overview', 'Live AI intelligence, policy compliance, quality averages, and provider readiness.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000403', 'ITEM', '20000000-0000-4000-8000-000000000402', 'km', 'គោលការណ៍ និងការការពារ AI', 'Manage safety, copyright, heritage protection, and cost guardrail policies.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000404', 'ITEM', '20000000-0000-4000-8000-000000000402', 'en', 'AI Policies & Guardrails', 'Manage safety, copyright, heritage protection, and cost guardrail policies.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000405', 'ITEM', '20000000-0000-4000-8000-000000000403', 'km', 'ការវាយតម្លៃគំរូ AI', 'Track Khmer vocal, lyrics alignment, fidelity, and red-team evaluations.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000406', 'ITEM', '20000000-0000-4000-8000-000000000403', 'en', 'AI Evaluations', 'Track Khmer vocal, lyrics alignment, fidelity, and red-team evaluations.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000407', 'ITEM', '20000000-0000-4000-8000-000000000404', 'km', 'តាមដានគុណភាពលទ្ធផល', 'Audit generated music quality scores, Khmer pronunciation, and flagged artifacts.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000408', 'ITEM', '20000000-0000-4000-8000-000000000404', 'en', 'Output Quality Tracking', 'Audit generated music quality scores, Khmer pronunciation, and flagged artifacts.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000409', 'ITEM', '20000000-0000-4000-8000-000000000405', 'km', 'ការត្រួតពិនិត្យ AI និងការប្រើប្រាស់', 'Real-time AI provider usage ledger, agent executions, and music engine health.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000410', 'ITEM', '20000000-0000-4000-8000-000000000405', 'en', 'AI Monitoring & Usage', 'Real-time AI provider usage ledger, agent executions, and music engine health.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000411', 'ITEM', '20000000-0000-4000-8000-000000000406', 'km', 'អភិបាលកិច្ចកំណែគំរូ AI', 'Govern model release stages while locking protected Khmer heritage singers.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000412', 'ITEM', '20000000-0000-4000-8000-000000000406', 'en', 'Model-Version Governance', 'Govern model release stages while locking protected Khmer heritage singers.') ON CONFLICT DO NOTHING;
