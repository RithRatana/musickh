-- V11__admin_user_management_routes.sql
-- Updates Group 02 (User & Customer Management) to the canonical 8 /users* routes with km/en labels.

DELETE FROM admin_navigation_translations
WHERE resource_type = 'ITEM'
  AND resource_id IN (
    SELECT id FROM admin_navigation_items
    WHERE group_id = '10000000-0000-4000-8000-000000000002'
  );

DELETE FROM admin_navigation_items
WHERE group_id = '10000000-0000-4000-8000-000000000002';

INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000201', '10000000-0000-4000-8000-000000000002', 'user-list', NULL, '/users', 'Users', 1, TRUE, 'users', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000202', '10000000-0000-4000-8000-000000000002', 'pending-approvals', NULL, '/users/pending-approvals', 'Clock', 2, TRUE, 'users', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000203', '10000000-0000-4000-8000-000000000002', 'user-profiles', NULL, '/users/profiles', 'UserCheck', 3, TRUE, 'users', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000204', '10000000-0000-4000-8000-000000000002', 'account-management', NULL, '/users/accounts', 'UserCog', 4, TRUE, 'users', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000205', '10000000-0000-4000-8000-000000000002', 'verified-accounts', NULL, '/users/verified', 'BadgeCheck', 5, TRUE, 'users', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000206', '10000000-0000-4000-8000-000000000002', 'suspended-accounts', NULL, '/users/suspended', 'ShieldBan', 6, TRUE, 'users', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000207', '10000000-0000-4000-8000-000000000002', 'user-activity-history', NULL, '/users/activity', 'Activity', 7, TRUE, 'users', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000208', '10000000-0000-4000-8000-000000000002', 'devices-sessions', NULL, '/users/sessions', 'MonitorCheck', 8, TRUE, 'users', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;

INSERT INTO admin_navigation_permissions (id, navigation_item_id, permission_key, required_role)
SELECT i.id, i.id, COALESCE(i.required_permission, 'users'), NULL
FROM admin_navigation_items i
WHERE i.group_id = '10000000-0000-4000-8000-000000000002'
  AND NOT EXISTS (
    SELECT 1 FROM admin_navigation_permissions p
    WHERE p.navigation_item_id = i.id AND p.permission_key = COALESCE(i.required_permission, 'users')
  );

INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000201', 'ITEM', '20000000-0000-4000-8000-000000000201', 'km', 'បញ្ជីអ្នកប្រើប្រាស់', 'Complete directory of Studio customer accounts, approval status, and credits.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000202', 'ITEM', '20000000-0000-4000-8000-000000000201', 'en', 'User List', 'Complete directory of Studio customer accounts, approval status, and credits.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000203', 'ITEM', '20000000-0000-4000-8000-000000000202', 'km', 'សំណើចុះឈ្មោះរង់ចាំ', 'Review, approve, or reject new customer registrations.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000204', 'ITEM', '20000000-0000-4000-8000-000000000202', 'en', 'Pending Approvals', 'Review, approve, or reject new customer registrations.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000205', 'ITEM', '20000000-0000-4000-8000-000000000203', 'km', 'ព័ត៌មានអ្នកប្រើប្រាស់', 'Inspect detailed customer profile metadata and usage.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000206', 'ITEM', '20000000-0000-4000-8000-000000000203', 'en', 'User Profiles', 'Inspect detailed customer profile metadata and usage.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000207', 'ITEM', '20000000-0000-4000-8000-000000000204', 'km', 'គ្រប់គ្រងគណនី', 'Manage customer account lifecycle, suspension, and status.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000208', 'ITEM', '20000000-0000-4000-8000-000000000204', 'en', 'Account Management', 'Manage customer account lifecycle, suspension, and status.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000209', 'ITEM', '20000000-0000-4000-8000-000000000205', 'km', 'គណនីបានផ្ទៀងផ្ទាត់', 'Customer accounts that have been verified and approved.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000210', 'ITEM', '20000000-0000-4000-8000-000000000205', 'en', 'Verified Accounts', 'Customer accounts that have been verified and approved.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000211', 'ITEM', '20000000-0000-4000-8000-000000000206', 'km', 'គណនីត្រូវបានផ្អាក', 'Suspended or rejected customer accounts requiring review.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000212', 'ITEM', '20000000-0000-4000-8000-000000000206', 'en', 'Suspended Accounts', 'Suspended or rejected customer accounts requiring review.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000213', 'ITEM', '20000000-0000-4000-8000-000000000207', 'km', 'ប្រវត្តិសកម្មភាព', 'Audit trail of customer authentication and operational activity.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000214', 'ITEM', '20000000-0000-4000-8000-000000000207', 'en', 'User Activity History', 'Audit trail of customer authentication and operational activity.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000215', 'ITEM', '20000000-0000-4000-8000-000000000208', 'km', 'ឧបករណ៍ និង Sessions', 'Inspect and revoke active customer device sessions.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000216', 'ITEM', '20000000-0000-4000-8000-000000000208', 'en', 'Devices & Sessions', 'Inspect and revoke active customer device sessions.') ON CONFLICT DO NOTHING;
