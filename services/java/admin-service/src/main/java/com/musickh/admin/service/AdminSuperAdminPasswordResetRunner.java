package com.musickh.admin.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.io.Console;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;

@Component
@ConditionalOnProperty(name = "musickh.admin.password-reset.enabled", havingValue = "true")
public class AdminSuperAdminPasswordResetRunner implements ApplicationRunner {
    private final AdminSuperAdminPasswordResetService resetService;
    private final Environment environment;
    private final JdbcTemplate jdbc;
    private final ConfigurableApplicationContext context;

    public AdminSuperAdminPasswordResetRunner(
            AdminSuperAdminPasswordResetService resetService,
            Environment environment,
            JdbcTemplate jdbc,
            ConfigurableApplicationContext context) {
        this.resetService = resetService;
        this.environment = environment;
        this.jdbc = jdbc;
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) {
        Console console = System.console();
        if (console == null) {
            throw new IllegalStateException("A local interactive terminal is required for hidden password input.");
        }

        verifyProductionAdminDatabase();
        resetService.verifyTargetAccount();
        console.printf("Admin production database and active SUPER_ADMIN verified for %s.%n",
                AdminSuperAdminPasswordResetService.TARGET_EMAIL);

        char[] password = null;
        char[] confirmation = null;
        try {
            password = console.readPassword("Enter a new Admin password (12-200 characters): ");
            confirmation = console.readPassword("Confirm the new password: ");
            if (password == null || confirmation == null || !Arrays.equals(password, confirmation)) {
                throw new IllegalArgumentException("Password confirmation did not match.");
            }
            int revokedSessions = resetService.resetPassword(password);
            console.printf("Password reset succeeded. Revoked %d active Admin session(s). Mandatory MFA remains required.%n",
                    revokedSessions);
            context.close();
        } finally {
            if (password != null) Arrays.fill(password, '\0');
            if (confirmation != null) Arrays.fill(confirmation, '\0');
        }
    }

    private void verifyProductionAdminDatabase() {
        String env = System.getenv("APP_ENV");
        String envFile = System.getenv("MUSICKH_ENV_FILE");
        String jdbcUrl = environment.getProperty("spring.datasource.url", "").toLowerCase(Locale.ROOT);
        if (!"production".equalsIgnoreCase(env)
                || !".env.production".equals(envFile)
                || !"musickh-ai-admin".equals(environment.getProperty("ADMIN_NEON_PROJECT"))
                || !"production".equals(environment.getProperty("ADMIN_NEON_BRANCH"))
                || !"neondb".equals(environment.getProperty("ADMIN_DATABASE_NAME"))
                || !"neondb_owner".equals(environment.getProperty("ADMIN_DATABASE_USERNAME"))
                || !jdbcUrl.contains(".neon.tech")
                || !jdbcUrl.contains("sslmode=require")) {
            throw new IllegalStateException("Production Admin database configuration verification failed; no changes were made.");
        }

        Map<String, Object> identity = jdbc.queryForMap(
                "SELECT current_database() AS database_name, current_user AS role_name");
        if (!"neondb".equals(identity.get("database_name"))
                || !"neondb_owner".equals(identity.get("role_name"))) {
            throw new IllegalStateException("Connected database identity verification failed; no changes were made.");
        }
    }
}
