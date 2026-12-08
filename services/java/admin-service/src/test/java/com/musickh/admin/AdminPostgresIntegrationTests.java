package com.musickh.admin;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Assumptions;
import java.sql.*;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Runs only when ADMIN_TEST_POSTGRES_JDBC_URL points at a disposable isolated
 * PostgreSQL test database. It never uses Customer credentials or Production.
 */
class AdminPostgresIntegrationTests {
    @Test
    void postgresMigrationAndAuditTriggerAreEnforcedWhenConfigured() throws Exception {
        String url = System.getenv("ADMIN_TEST_POSTGRES_JDBC_URL");
        Assumptions.assumeTrue(url != null && !url.isBlank(), "ADMIN_TEST_POSTGRES_JDBC_URL is not configured");
        String user = System.getenv("ADMIN_TEST_POSTGRES_USERNAME");
        String password = System.getenv("ADMIN_TEST_POSTGRES_PASSWORD");
        Assumptions.assumeTrue(user != null && password != null, "isolated Admin test credentials are not configured");

        Flyway.configure().dataSource(url, user, password).locations("classpath:db/migration").load().migrate();
        try (Connection connection = DriverManager.getConnection(url, user, password)) {
            assertTrue(tableExists(connection, "admin_accounts"));
            assertTrue(tableExists(connection, "admin_audit_events"));
            UUID id = UUID.randomUUID();
            try (PreparedStatement insert = connection.prepareStatement("INSERT INTO admin_audit_events (id, action, event_hash) VALUES (?, ?, ?)");
                 PreparedStatement update = connection.prepareStatement("UPDATE admin_audit_events SET action = 'tampered' WHERE id = ?");
                 PreparedStatement delete = connection.prepareStatement("DELETE FROM admin_audit_events WHERE id = ?")) {
                insert.setObject(1, id); insert.setString(2, "integration.test"); insert.setString(3, "test"); insert.executeUpdate();
                update.setObject(1, id); assertThrows(SQLException.class, update::executeUpdate);
                delete.setObject(1, id); assertThrows(SQLException.class, delete::executeUpdate);
            }
        }
    }

    private boolean tableExists(Connection connection, String table) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement("SELECT to_regclass(?)")) {
            statement.setString(1, table);
            try (ResultSet result = statement.executeQuery()) { return result.next() && result.getString(1) != null; }
        }
    }
}
