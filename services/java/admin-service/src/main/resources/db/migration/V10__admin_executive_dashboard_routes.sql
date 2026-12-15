-- V10__admin_executive_dashboard_routes.sql
-- Updates Group 01 (Executive Dashboard) to the canonical 6 /dashboard routes with km/en labels.

DELETE FROM admin_navigation_translations
WHERE resource_type = 'ITEM'
  AND resource_id IN (
    SELECT id FROM admin_navigation_items
    WHERE group_id = '10000000-0000-4000-8000-000000000001'
      AND item_key IN ('system-overview', 'notifications-alerts')
  );

DELETE FROM admin_navigation_items
WHERE group_id = '10000000-0000-4000-8000-000000000001'
  AND item_key IN ('system-overview', 'notifications-alerts');

INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'overview', NULL, '/dashboard', 'LayoutDashboard', 1, TRUE, 'dashboard', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000102', '10000000-0000-4000-8000-000000000001', 'system-statistics', NULL, '/dashboard/system-statistics', 'Activity', 2, TRUE, 'dashboard', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000103', '10000000-0000-4000-8000-000000000001', 'user-activity', NULL, '/dashboard/user-activity', 'Users', 3, TRUE, 'dashboard', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000104', '10000000-0000-4000-8000-000000000001', 'ai-service-status', NULL, '/dashboard/ai-service-status', 'Cpu', 4, TRUE, 'dashboard', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000105', '10000000-0000-4000-8000-000000000001', 'server-status', NULL, '/dashboard/server-status', 'Server', 5, TRUE, 'dashboard', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_items (id, group_id, item_key, parent_id, route, icon, sort_order, is_active, required_permission, created_at, updated_at) VALUES ('20000000-0000-4000-8000-000000000106', '10000000-0000-4000-8000-000000000001', 'recent-activities', NULL, '/dashboard/recent-activities', 'History', 6, TRUE, 'dashboard', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;

INSERT INTO admin_navigation_permissions (id, navigation_item_id, permission_key, required_role)
SELECT i.id, i.id, COALESCE(i.required_permission, 'dashboard'), NULL
FROM admin_navigation_items i
WHERE i.group_id = '10000000-0000-4000-8000-000000000001'
  AND NOT EXISTS (
    SELECT 1 FROM admin_navigation_permissions p
    WHERE p.navigation_item_id = i.id AND p.permission_key = COALESCE(i.required_permission, 'dashboard')
  );

INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000103', 'ITEM', '20000000-0000-4000-8000-000000000102', 'km', 'ស្ថិតិប្រព័ន្ធ', 'Database health, system resources, and platform KPIs.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000104', 'ITEM', '20000000-0000-4000-8000-000000000102', 'en', 'System Statistics', 'Database health, system resources, and platform KPIs.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000105', 'ITEM', '20000000-0000-4000-8000-000000000103', 'km', 'សកម្មភាពអ្នកប្រើប្រាស់', 'Customer activity metrics, logins, and usage sessions.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000106', 'ITEM', '20000000-0000-4000-8000-000000000103', 'en', 'User Activity', 'Customer activity metrics, logins, and usage sessions.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000107', 'ITEM', '20000000-0000-4000-8000-000000000104', 'km', 'ស្ថានភាពសេវាកម្ម AI', 'Live status of AI providers, inference engines, and models.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000108', 'ITEM', '20000000-0000-4000-8000-000000000104', 'en', 'AI Service Status', 'Live status of AI providers, inference engines, and models.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000109', 'ITEM', '20000000-0000-4000-8000-000000000105', 'km', 'ស្ថានភាព Server', 'Runtime health of backend services, workers, and infrastructure.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000110', 'ITEM', '20000000-0000-4000-8000-000000000105', 'en', 'Server Status', 'Runtime health of backend services, workers, and infrastructure.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000111', 'ITEM', '20000000-0000-4000-8000-000000000106', 'km', 'សកម្មភាពថ្មីៗ', 'Recent administrative actions and operational audit events.') ON CONFLICT DO NOTHING;
INSERT INTO admin_navigation_translations (id, resource_type, resource_id, locale, label, description) VALUES ('31000000-0000-4000-8000-000000000112', 'ITEM', '20000000-0000-4000-8000-000000000106', 'en', 'Recent Activities', 'Recent administrative actions and operational audit events.') ON CONFLICT DO NOTHING;
