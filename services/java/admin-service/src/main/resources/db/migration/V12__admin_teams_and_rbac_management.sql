-- V12__admin_teams_and_rbac_management.sql
-- Additive schema for Admin Teams & RBAC Management (Group 03: /admin-management*).
-- Preserves all existing admin_accounts, admin_roles, admin_permissions, and sessions.

CREATE TABLE IF NOT EXISTS admin_teams (
    id UUID PRIMARY KEY,
    team_key VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    description VARCHAR(400) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_team_members (
    team_id UUID NOT NULL REFERENCES admin_teams(id) ON DELETE CASCADE,
    admin_id UUID NOT NULL REFERENCES admin_accounts(id) ON DELETE CASCADE,
    team_role VARCHAR(64) NOT NULL DEFAULT 'MEMBER',
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (team_id, admin_id)
);

INSERT INTO admin_teams (id, team_key, name, description, is_active, created_at, updated_at) VALUES ('60000000-0000-4000-8000-000000000001', 'platform-security', 'Platform Security & Compliance', 'Zero-trust security operations, MFA enforcement, and audit review.', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_teams (id, team_key, name, description, is_active, created_at, updated_at) VALUES ('60000000-0000-4000-8000-000000000002', 'operations-support', 'Operations & Customer Review', 'Customer onboarding approvals, support escalations, and moderation.', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_teams (id, team_key, name, description, is_active, created_at, updated_at) VALUES ('60000000-0000-4000-8000-000000000003', 'ai-governance', 'AI & Studio Governance', 'AI model registry, audio quality benchmarks, and engine configuration.', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;

-- Update Group 03 (Admin & RBAC Management) to the 7 canonical /admin-management* routes
DELETE FROM admin_navigation_translations
WHERE resource_type = 'ITEM'
  AND resource_id IN (
    SELECT id FROM admin_navigation_items
    WHERE group_id = '10000000-0000-4000-8000-000000000003'
  );

DELETE FROM admin_navigation_items
WHERE group_id = '10000000-0000-4000-8000-000000000003';

INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000301', '10000000-0000-4000-8000-000000000003', 'admin-list', NULL, '/admin-management', 'UserCog', 1, TRUE, 'roles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000302', '10000000-0000-4000-8000-000000000003', 'create-admin', NULL, '/admin-management/create', 'UserPlus', 2, TRUE, 'roles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000303', '10000000-0000-4000-8000-000000000003', 'role-management', NULL, '/admin-management/roles', 'KeyRound', 3, TRUE, 'roles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000304', '10000000-0000-4000-8000-000000000003', 'permission-management', NULL, '/admin-management/permissions', 'ShieldCheck', 4, TRUE, 'roles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000305', '10000000-0000-4000-8000-000000000003', 'admin-teams', NULL, '/admin-management/teams', 'Users', 5, TRUE, 'roles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000306', '10000000-0000-4000-8000-000000000003', 'admin-activity-logs', NULL, '/admin-management/activity-logs', 'FileText', 6, TRUE, 'roles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000307', '10000000-0000-4000-8000-000000000003', 'admin-account-status', NULL, '/admin-management/account-status', 'ShieldAlert', 7, TRUE, 'roles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;

INSERT INTO admin_navigation_permissions (id, navigation_item_id, permission_key, required_role)
SELECT i.id, i.id, COALESCE(i.required_permission, 'roles'), NULL
FROM admin_navigation_items i
WHERE i.group_id = '10000000-0000-4000-8000-000000000003'
  AND NOT EXISTS (
    SELECT 1 FROM admin_navigation_permissions p
    WHERE p.navigation_item_id = i.id AND p.permission_key = COALESCE(i.required_permission, 'roles')
  );

INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000301', 'ITEM', '20000000-0000-4000-8000-000000000301', 'km', 'បញ្ជី Admin', 'Directory of internal Admin Console operators and MFA posture.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000302', 'ITEM', '20000000-0000-4000-8000-000000000301', 'en', 'Admin List', 'Directory of internal Admin Console operators and MFA posture.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000303', 'ITEM', '20000000-0000-4000-8000-000000000302', 'km', 'បង្កើត Admin', 'Invite or create new internal Admin accounts with mandatory MFA.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000304', 'ITEM', '20000000-0000-4000-8000-000000000302', 'en', 'Create Admin', 'Invite or create new internal Admin accounts with mandatory MFA.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000305', 'ITEM', '20000000-0000-4000-8000-000000000303', 'km', 'គ្រប់គ្រងតួនាទី', 'Manage Admin RBAC roles and privilege boundaries.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000306', 'ITEM', '20000000-0000-4000-8000-000000000303', 'en', 'Role Management', 'Manage Admin RBAC roles and privilege boundaries.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000307', 'ITEM', '20000000-0000-4000-8000-000000000304', 'km', 'គ្រប់គ្រងសិទ្ធិ', 'Inspect and assign granular Admin permissions.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000308', 'ITEM', '20000000-0000-4000-8000-000000000304', 'en', 'Permission Management', 'Inspect and assign granular Admin permissions.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000309', 'ITEM', '20000000-0000-4000-8000-000000000305', 'km', 'ក្រុម Admin', 'Organize Admin operators into operational teams.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000310', 'ITEM', '20000000-0000-4000-8000-000000000305', 'en', 'Admin Teams', 'Organize Admin operators into operational teams.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000311', 'ITEM', '20000000-0000-4000-8000-000000000306', 'km', 'កំណត់ត្រាសកម្មភាព Admin', 'Immutable Admin governance and RBAC audit logs.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000312', 'ITEM', '20000000-0000-4000-8000-000000000306', 'en', 'Admin Activity Logs', 'Immutable Admin governance and RBAC audit logs.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000313', 'ITEM', '20000000-0000-4000-8000-000000000307', 'km', 'ស្ថានភាពគណនី Admin', 'Activate, suspend, or disable internal Admin accounts.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000314', 'ITEM', '20000000-0000-4000-8000-000000000307', 'en', 'Admin Account Status', 'Activate, suspend, or disable internal Admin accounts.') ON CONFLICT DO NOTHING;
