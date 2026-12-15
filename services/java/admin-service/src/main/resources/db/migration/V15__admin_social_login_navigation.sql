-- V15__admin_social_login_navigation.sql
-- Seeds default social_login_providers in studio_control_plane_configs and adds
-- Admin Management -> Authentication & Login Settings -> Social Login Providers.

INSERT INTO studio_control_plane_configs (config_key, active_version, config_json, updated_by, updated_at)
VALUES (
    'social_login_providers',
    1,
    '{"google":{"enabled":true,"showButton":true,"allowLogin":true,"allowSignUp":true},"apple":{"enabled":true,"showButton":true,"allowLogin":true,"allowSignUp":true}}',
    'system-seed',
    CURRENT_TIMESTAMP
)
ON CONFLICT DO NOTHING;

INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at)
VALUES ('20000000-0000-4000-8000-000000000308', '10000000-0000-4000-8000-000000000003', 'social-login-providers', NULL, '/admin-management/social-login', 'KeyRound', 8, TRUE, 'roles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO admin_navigation_permissions (id, navigation_item_id, permission_key, required_role)
SELECT '20000000-0000-4000-8000-000000000308', '20000000-0000-4000-8000-000000000308', 'roles', NULL
WHERE NOT EXISTS (
    SELECT 1 FROM admin_navigation_permissions
    WHERE navigation_item_id = '20000000-0000-4000-8000-000000000308' AND permission_key = 'roles'
);

INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description)
VALUES ('31000000-0000-4000-8000-000000000315', 'ITEM', '20000000-0000-4000-8000-000000000308', 'km', 'ការចូលប្រើតាមបណ្ដាញសង្គម', 'Enable, disable, and configure Google and Apple login buttons for customers.')
ON CONFLICT DO NOTHING;

INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description)
VALUES ('31000000-0000-4000-8000-000000000316', 'ITEM', '20000000-0000-4000-8000-000000000308', 'en', 'Social Login Providers', 'Enable, disable, and configure Google and Apple login buttons for customers.')
ON CONFLICT DO NOTHING;
