"""Static contract tests for the independent Java Admin runtime.

These tests deliberately do not connect to a database, Redis, Docker, or
production infrastructure. Runtime connection proofs require owner-provided
dedicated test instances and are tracked separately as not tested.
"""

from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
ADMIN = ROOT / "services/java/admin-service"


def test_admin_datasource_has_no_customer_fallback():
    config = (ADMIN / "src/main/resources/application.yml").read_text()
    assert "ADMIN_DATABASE_JDBC_URL" in config
    assert "DATABASE_URL}" not in config
    assert "DATABASE_USERNAME}" not in config
    assert "DATABASE_PASSWORD}" not in config
    assert "ADMIN_REDIS_URL" in config
    assert "ADMIN_NEON_PROJECT" in config
    assert "music-ai-admin" in config
    assert "REDIS_URL}" not in config


def test_admin_redis_connection_is_conditional_and_admin_scoped():
    source = (ADMIN / "src/main/java/com/musickh/admin/config/AdminRedisConfiguration.java").read_text()
    assert "musickh.isolation.redis-url" in source
    assert "System.getenv" not in source
    assert "redis://localhost" not in source
    assert "RedisURI.create(redisUrl)" in source


def test_admin_schema_owns_only_admin_security_tables():
    migration = (ADMIN / "src/main/resources/db/migration/V4__dedicated_admin_security_domain.sql").read_text()
    for forbidden in ("CREATE TABLE users", "CREATE TABLE user_profiles", "CREATE TABLE sessions", "CREATE TABLE audit_logs", "CREATE TABLE system_settings"):
        assert forbidden not in migration
    for required in ("admin_accounts", "admin_sessions", "admin_mfa_factors", "admin_access_requests", "admin_audit_events"):
        assert required in migration


def test_internal_auth_does_not_accept_actor_role_header():
    source = (ADMIN / "src/main/java/com/musickh/admin/security/InternalServiceAuthFilter.java").read_text()
    assert "X-Actor-Role" not in source
    assert "ROLE_INTERNAL_SERVICE" in source


def test_navigation_contract_has_exact_order():
    navigation = (ROOT / "apps/web/src/lib/admin-navigation.ts").read_text()
    # The current canonical navigation groups replace the legacy seven-item
    # Admin & RBAC submenu. Keep the top-level governance areas in this order.
    expected = [
        "Dashboard & Telemetry",
        "Users & Customers",
        "Admin & RBAC",
        "Website Control",
        "Studio Control",
    ]
    positions = [navigation.index(f'label: "{label}"') for label in expected]
    assert positions == sorted(positions)
    assert navigation.count('label: "Admin & RBAC"') == 1
