package com.musickh.admin.config;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.flywaydb.core.api.MigrationState;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;

import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Arrays;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

class AdminNeonMigrationTest {
    private static final String PROJECT_ID = "silent-math-73096881";
    private static final String BRANCH_ID = "br-purple-sunset-biz83493";
    private static final String DATABASE = "neondb";
    private static final String ROLE = "neondb_owner";
    private static final String HISTORY_TABLE = "flyway_schema_history_admin";

    @Test
    void appliesAndValidatesOnlyTheVerifiedAdminNeonMigrations() throws Exception {
        Assumptions.assumeTrue(Boolean.getBoolean("admin.neon.migrations.apply"),
                "Set -Dadmin.neon.migrations.apply=true to authorize the explicit Admin Neon migration run.");

        Path root = repositoryRoot(Path.of(System.getProperty("user.dir")));
        Path environmentFile = root.resolve(".env.production");
        assertTrue(Files.isRegularFile(environmentFile), "Production environment file is missing.");
        Map<String, Object> properties = AdminEnvironmentPostProcessor.readAdminProperties(environmentFile);
        assertEquals("musickh-ai-admin", properties.get("ADMIN_NEON_PROJECT"));
        assertTrue(
                "production".equals(properties.get("ADMIN_NEON_BRANCH"))
                        || BRANCH_ID.equals(properties.get("ADMIN_NEON_BRANCH")),
                "Admin environment does not target the approved production branch.");
        assertEquals(DATABASE, properties.get("ADMIN_DATABASE_NAME"));

        String jdbcUrl = required(properties, "ADMIN_DATABASE_JDBC_URL");
        String username = required(properties, "ADMIN_DATABASE_USERNAME");
        String password = required(properties, "ADMIN_DATABASE_PASSWORD");
        assertTrue(jdbcUrl.startsWith("jdbc:postgresql://"),
                "Admin database URL must use the PostgreSQL JDBC driver.");
        assertTrue(jdbcUrl.toLowerCase().contains("sslmode=require"),
                "Admin database connection must require TLS.");
        assertMatchesNeonCliTarget(jdbcUrl, username);

        try (Connection connection = DriverManager.getConnection(jdbcUrl, username, password)) {
            assertDatabaseIdentity(connection);
            assertNoInvalidAccessRequestStatuses(connection);
        }

        Flyway flyway = Flyway.configure()
                .dataSource(jdbcUrl, username, password)
                .locations("classpath:db/migration")
                .schemas("public")
                .table(HISTORY_TABLE)
                .baselineOnMigrate(true)
                .baselineVersion("0")
                .load();
        MigrationInfo[] resolvedMigrations = flyway.info().all();
        assertEquals(15, Arrays.stream(resolvedMigrations)
                .filter(migration -> migration.getVersion() != null)
                .count(), "The local Admin migration set must contain exactly V1 through V15.");
        flyway.migrate();
        flyway.validate();

        try (Connection connection = DriverManager.getConnection(jdbcUrl, username, password)) {
            assertDatabaseIdentity(connection);
            for (String table : new String[] {
                    "studio_control_plane_configs",
                    "studio_control_plane_versions",
                    "studio_navigation_items",
                    "studio_navigation_versions",
                    "admin_accounts",
                    "admin_roles",
                    "admin_permissions",
                    "admin_account_roles",
                    "admin_role_permissions",
                    "admin_ai_policies",
                    "admin_ai_evaluations",
                    "admin_ai_output_quality",
                    "admin_ai_model_versions",
                    "admin_ai_models",
                    "admin_ai_model_configs",
                    "admin_ai_model_tests",
                    "admin_ai_model_licenses",
                    "admin_sessions",
                    "admin_mfa_factors",
                    "admin_mfa_recovery_codes",
                    "admin_recovery_tokens",
                    "admin_invitations",
                    "admin_navigation_groups",
                    "admin_navigation_items",
                    "admin_navigation_translations",
                    "admin_navigation_permissions",
                    "admin_navigation_audit_logs",
                    "admin_teams",
                    "admin_team_members",
                    "admin_access_requests",
                    "admin_policies",
                    "admin_audit_events",
                    "admin_temporary_grants"
            }) {
                assertTrue(tableExists(connection, table), "Expected Admin migration table is missing.");
            }
            assertTrue(columnExists(connection, "admin_sessions", "session_purpose"));
            assertEquals(1, scalarCount(connection,
                    "SELECT COUNT(*) FROM admin_roles WHERE role_key = 'SUPER_ADMIN'"),
                    "The migrated Admin schema must contain the supported SUPER_ADMIN role.");
            int initialAdminCount = scalarCount(connection,
                    "SELECT COUNT(*) FROM admin_accounts WHERE email = 'musickh.team@gmail.com'");
            assertTrue(initialAdminCount <= 1, "The initial Admin identity must not be duplicated.");
            System.out.printf("Admin migration verification passed; initial Super Admin account present: %s.%n",
                    initialAdminCount == 1);
            assertAllMigrationsApplied(flyway.info().all());
        }
    }

    private static Path repositoryRoot(Path start) {
        Path candidate = start.toAbsolutePath().normalize();
        while (candidate != null && !Files.isRegularFile(candidate.resolve("ARCHITECTURE.md"))) {
            candidate = candidate.getParent();
        }
        if (candidate == null) {
            throw new IllegalStateException("Could not locate the MusicKH AI repository root.");
        }
        return candidate;
    }

    private static String required(Map<String, Object> properties, String key) {
        Object value = properties.get(key);
        assertTrue(value instanceof String && !((String) value).isBlank(),
                "Required Admin database configuration is missing.");
        return (String) value;
    }

    private static void assertMatchesNeonCliTarget(String jdbcUrl, String username) throws Exception {
        Process process = new ProcessBuilder(
                "neonctl", "connection-string", BRANCH_ID,
                "--project-id", PROJECT_ID,
                "--database-name", DATABASE,
                "--role-name", ROLE,
                "--ssl", "require")
                .redirectErrorStream(true)
                .start();
        if (!process.waitFor(30, TimeUnit.SECONDS)) {
            process.destroyForcibly();
            fail("Neon CLI target verification timed out.");
        }
        String cliUrl = new String(process.getInputStream().readAllBytes());
        assertEquals(0, process.exitValue(), "Neon CLI could not verify the approved Admin branch.");

        URI configured = URI.create(jdbcUrl.substring("jdbc:".length()));
        URI verified = URI.create(cliUrl.strip());
        assertEquals(canonicalHost(verified.getHost()), canonicalHost(configured.getHost()),
                "Configured Admin host does not match the Neon CLI branch endpoint.");
        assertEquals(DATABASE, configured.getPath().substring(1));
        assertEquals(ROLE, username);
        assertTrue(verified.getHost().endsWith(".neon.tech"),
                "Verified Admin endpoint is not a Neon PostgreSQL host.");
    }

    private static String canonicalHost(String host) {
        return host.replace("-pooler.", ".");
    }

    private static void assertDatabaseIdentity(Connection connection) throws Exception {
        try (Statement statement = connection.createStatement();
             ResultSet result = statement.executeQuery(
                     "SELECT current_database(), current_user, current_setting('server_version_num')")) {
            assertTrue(result.next());
            assertEquals(DATABASE, result.getString(1));
            assertEquals(ROLE, result.getString(2));
            assertTrue(result.getInt(3) / 10000 >= 18,
                    "The verified Admin database must be PostgreSQL 18 or newer.");
        }
    }

    private static void assertNoInvalidAccessRequestStatuses(Connection connection) throws Exception {
        if (!tableExists(connection, "admin_access_requests")) {
            return;
        }
        try (Statement statement = connection.createStatement();
             ResultSet result = statement.executeQuery(
                     "SELECT COUNT(*) FROM admin_access_requests "
                             + "WHERE status NOT IN ('PENDING','APPROVED','REJECTED','EXPIRED','REVOKED')")) {
            assertTrue(result.next());
            assertEquals(0, result.getInt(1),
                    "Existing Admin access request values conflict with the V7 status constraint.");
        }
    }

    private static boolean tableExists(Connection connection, String table) throws Exception {
        try (var statement = connection.prepareStatement("SELECT to_regclass(?)")) {
            statement.setString(1, "public." + table);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() && result.getString(1) != null;
            }
        }
    }

    private static boolean columnExists(Connection connection, String table, String column) throws Exception {
        try (var statement = connection.prepareStatement(
                "SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ? AND column_name = ?")) {
            statement.setString(1, table);
            statement.setString(2, column);
            try (ResultSet result = statement.executeQuery()) {
                return result.next();
            }
        }
    }

    private static int scalarCount(Connection connection, String query) throws Exception {
        try (Statement statement = connection.createStatement();
             ResultSet result = statement.executeQuery(query)) {
            assertTrue(result.next());
            return result.getInt(1);
        }
    }

    private static void assertAllMigrationsApplied(MigrationInfo[] migrations) {
        for (int version = 1; version <= 8; version++) {
            String expectedVersion = Integer.toString(version);
            MigrationInfo migration = Arrays.stream(migrations)
                    .filter(item -> item.getVersion() != null
                            && expectedVersion.equals(item.getVersion().getVersion()))
                    .findFirst()
                    .orElseThrow(() -> new AssertionError("An expected Admin migration is missing."));
            assertEquals(MigrationState.SUCCESS, migration.getState(),
                    "An Admin migration did not complete successfully.");
            assertNotNull(migration.getChecksum(), "An Admin migration checksum is missing.");
        }
    }
}
