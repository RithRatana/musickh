package com.musickh.admin.config;

import com.musickh.admin.AdminServiceApplication;
import jakarta.persistence.EntityManagerFactory;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.MapPropertySource;

import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

class AdminNeonSchemaValidationTest {
    private static final String PROJECT_ID = "silent-math-73096881";
    private static final String BRANCH_ID = "br-purple-sunset-biz83493";
    private static final String DATABASE = "neondb";
    private static final String ROLE = "neondb_owner";
    private static final Set<String> ADMIN_ENTITY_TABLES = Set.of(
            "admin_accounts",
            "admin_account_roles",
            "admin_access_requests",
            "admin_mfa_factors",
            "admin_mfa_recovery_codes",
            "admin_permissions",
            "admin_roles",
            "admin_role_permissions",
            "admin_sessions",
            "admin_temporary_grants",
            "admin_audit_events");

    @Test
    void validatesProductionAdminJpaSchemaUsingReadOnlyConnection() throws Exception {
        Assumptions.assumeTrue(Boolean.getBoolean("admin.neon.schema.validate"),
                "Set -Dadmin.neon.schema.validate=true to run read-only Admin Neon schema validation.");

        Path root = repositoryRoot(Path.of(System.getProperty("user.dir")));
        Map<String, Object> adminProperties = AdminEnvironmentPostProcessor.readAdminProperties(
                root.resolve(".env.production"));
        assertEquals("musickh-ai-admin", adminProperties.get("ADMIN_NEON_PROJECT"));
        assertTrue("production".equals(adminProperties.get("ADMIN_NEON_BRANCH"))
                        || BRANCH_ID.equals(adminProperties.get("ADMIN_NEON_BRANCH")));
        assertEquals(DATABASE, adminProperties.get("ADMIN_DATABASE_NAME"));
        assertEquals(ROLE, adminProperties.get("ADMIN_DATABASE_USERNAME"));
        assertMatchesNeonTarget((String) adminProperties.get("ADMIN_DATABASE_JDBC_URL"));

        Map<String, Object> validationProperties = new HashMap<>(adminProperties);
        validationProperties.put("spring.flyway.enabled", "false");
        validationProperties.put("spring.jpa.hibernate.ddl-auto", "validate");
        validationProperties.put("spring.datasource.hikari.read-only", "true");
        validationProperties.put("musickh.bootstrap.super-admin.enabled", "false");
        validationProperties.put("spring.main.banner-mode", "off");

        SpringApplication application = new SpringApplication(AdminServiceApplication.class);
        application.setWebApplicationType(WebApplicationType.NONE);
        application.setLogStartupInfo(false);
        application.addInitializers(context -> context.getEnvironment().getPropertySources()
                .addFirst(new MapPropertySource("adminNeonSchemaValidation", validationProperties)));

        try (ConfigurableApplicationContext context = application.run()) {
            assertNotNull(context.getBean(EntityManagerFactory.class),
                    "Hibernate schema validation must complete before bootstrap is allowed.");
            try (Connection connection = context.getBean(javax.sql.DataSource.class).getConnection()) {
                connection.setReadOnly(true);
                connection.setAutoCommit(false);
                try {
                    assertEquals(DATABASE, scalarString(connection,
                            "SELECT current_database()"));
                    assertEquals(ROLE, scalarString(connection,
                            "SELECT current_user"));
                    Set<String> actualTables = queryPublicTables(connection);
                    assertTrue(actualTables.containsAll(ADMIN_ENTITY_TABLES),
                            "One or more Admin JPA entity tables are missing from the Admin Neon schema.");
                    boolean placeholderExists = actualTables.contains("service_ownership_registry");
                    assertFalse(placeholderExists,
                            "The unused cross-service placeholder should not be required by Admin JPA.");
                    assertTrue(actualTables.contains("flyway_schema_history_admin"));
                    System.out.printf(
                            "Read-only Admin schema check passed: all %d mapped tables present; "
                                    + "service_ownership_registry present: %s.%n",
                            ADMIN_ENTITY_TABLES.size(), placeholderExists);
                } finally {
                    connection.rollback();
                }
            }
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

    private static void assertMatchesNeonTarget(String jdbcUrl) throws Exception {
        assertNotNull(jdbcUrl);
        assertTrue(jdbcUrl.startsWith("jdbc:postgresql://"));
        assertTrue(jdbcUrl.toLowerCase().contains("sslmode=require"));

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
        String cliUrl = new String(process.getInputStream().readAllBytes()).strip();
        assertEquals(0, process.exitValue(), "Neon CLI could not verify the Admin production branch.");
        URI configured = URI.create(jdbcUrl.substring("jdbc:".length()));
        URI verified = URI.create(cliUrl);
        assertEquals(canonicalHost(verified.getHost()), canonicalHost(configured.getHost()));
    }

    private static String canonicalHost(String host) {
        return host.replace("-pooler.", ".");
    }

    private static String scalarString(Connection connection, String query) throws Exception {
        try (Statement statement = connection.createStatement();
             ResultSet result = statement.executeQuery(query)) {
            assertTrue(result.next());
            return result.getString(1);
        }
    }

    private static Set<String> queryPublicTables(Connection connection) throws Exception {
        try (Statement statement = connection.createStatement();
             ResultSet result = statement.executeQuery(
                     "SELECT table_name FROM information_schema.tables "
                             + "WHERE table_schema = 'public' AND table_type = 'BASE TABLE'")) {
            var tables = new java.util.HashSet<String>();
            while (result.next()) {
                tables.add(result.getString(1));
            }
            return tables;
        }
    }
}
