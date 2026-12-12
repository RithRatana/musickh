package com.musickh.admin.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class AdminEnvironmentPostProcessorTests {
    @TempDir
    Path tempDir;

    @Test
    void selectsOnlyApprovedRootEnvironmentFiles() throws IOException {
        Path root = tempDir.resolve("workspace");
        Path nested = root.resolve("services/java/admin-service");
        Files.createDirectories(nested);
        Files.writeString(root.resolve("ARCHITECTURE.md"), "");
        Files.writeString(root.resolve(".env.development"), "");
        Files.writeString(root.resolve(".env.production"), "");

        assertEquals(root.resolve(".env.development"),
                AdminEnvironmentPostProcessor.findEnvironmentFile(nested, "development", null));
        assertEquals(root.resolve(".env.production"),
                AdminEnvironmentPostProcessor.findEnvironmentFile(nested, "production", null));
        assertNull(AdminEnvironmentPostProcessor.findEnvironmentFile(nested, "test", null));
    }

    @Test
    void loadsOnlyAdminScopedProperties() throws IOException {
        Path envFile = tempDir.resolve(".env.development");
        Files.writeString(envFile, """
                ADMIN_DATABASE_JDBC_URL=jdbc:postgresql://admin.example/neondb?sslmode=require
                ADMIN_DATABASE_USERNAME=neondb_owner
                ADMIN_DATABASE_PASSWORD="test value"
                ADMIN_MFA_ENCRYPTION_KEY=dGVzdC1tZmEta2V5LTMyLWJ5dGVzLXNlY3JldC1kZXY=
                RESEND_API_KEY=test-only-key
                EMAIL_FROM="MusicKH AI <noreply@example.test>"
                ADMIN_URL=http://admin.localhost:3000
                DATABASE_URL=postgresql://customer.example/neondb
                PYTHON_DATABASE_URL=postgresql+psycopg://customer.example/neondb
                """);

        Map<String, Object> properties = AdminEnvironmentPostProcessor.readAdminProperties(envFile);

        assertEquals("jdbc:postgresql://admin.example/neondb?sslmode=require",
                properties.get("ADMIN_DATABASE_JDBC_URL"));
        assertEquals("test value", properties.get("ADMIN_DATABASE_PASSWORD"));
        assertTrue(properties.containsKey("ADMIN_DATABASE_USERNAME"));
        assertTrue(properties.containsKey("ADMIN_MFA_ENCRYPTION_KEY"));
        assertTrue(properties.containsKey("RESEND_API_KEY"));
        assertTrue(properties.containsKey("EMAIL_FROM"));
        assertTrue(properties.containsKey("ADMIN_URL"));
        assertFalse(properties.containsKey("DATABASE_URL"));
        assertFalse(properties.containsKey("PYTHON_DATABASE_URL"));
    }
}
