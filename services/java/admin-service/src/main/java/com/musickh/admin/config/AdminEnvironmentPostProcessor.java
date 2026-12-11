package com.musickh.admin.config;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

public final class AdminEnvironmentPostProcessor implements EnvironmentPostProcessor {
    private static final Set<String> ALLOWED_KEYS = Set.of(
            "ADMIN_DATABASE_JDBC_URL",
            "ADMIN_DATABASE_USERNAME",
            "ADMIN_DATABASE_PASSWORD",
            "ADMIN_DATABASE_NAME",
            "ADMIN_NEON_PROJECT",
            "ADMIN_NEON_BRANCH",
            "ADMIN_URL",
            "ADMIN_FLYWAY_ENABLED",
            "ADMIN_REDIS_URL",
            "ADMIN_MFA_ENCRYPTION_KEY",
            "RESEND_API_KEY",
            "EMAIL_FROM",
            "INTERNAL_SERVICE_TOKEN");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        Path envFile = findEnvironmentFile(Path.of(System.getProperty("user.dir")));
        if (envFile == null) {
            return;
        }

        Map<String, Object> properties = readAdminProperties(envFile);
        if (!properties.isEmpty()) {
            environment.getPropertySources().addLast(
                    new MapPropertySource("musickhAdminEnvironmentFile", properties));
        }
    }

    static Path findEnvironmentFile(Path workingDirectory) {
        return findEnvironmentFile(
                workingDirectory,
                System.getenv().get("APP_ENV"),
                System.getenv().get("MUSICKH_ENV_FILE"));
    }

    static Path findEnvironmentFile(Path workingDirectory, String appEnv, String requestedFile) {
        Path repositoryRoot = workingDirectory.toAbsolutePath().normalize();
        while (repositoryRoot != null
                && !Files.isRegularFile(repositoryRoot.resolve("ARCHITECTURE.md"))) {
            repositoryRoot = repositoryRoot.getParent();
        }
        if (repositoryRoot == null) {
            return null;
        }

        String fileName;
        if (requestedFile != null && !requestedFile.isBlank()) {
            if (!requestedFile.equals(".env.development") && !requestedFile.equals(".env.production")) {
                throw new IllegalArgumentException(
                        "MUSICKH_ENV_FILE must be .env.development or .env.production.");
            }
            fileName = requestedFile;
        } else {
            String environment = appEnv == null ? "development" : appEnv.toLowerCase().strip();
            if (environment.equals("production") || environment.equals("prod")) {
                fileName = ".env.production";
            } else if (environment.equals("development") || environment.equals("dev")) {
                fileName = ".env.development";
            } else {
                return null;
            }
        }

        Path candidate = repositoryRoot.resolve(fileName);
        return Files.isRegularFile(candidate) ? candidate : null;
    }

    static Map<String, Object> readAdminProperties(Path envFile) {
        Map<String, Object> properties = new LinkedHashMap<>();
        try {
            for (String line : Files.readAllLines(envFile)) {
                String entry = line.strip();
                if (entry.isEmpty() || entry.startsWith("#")) {
                    continue;
                }
                if (entry.startsWith("export ")) {
                    entry = entry.substring("export ".length()).stripLeading();
                }

                int separator = entry.indexOf('=');
                if (separator <= 0) {
                    continue;
                }
                String key = entry.substring(0, separator).strip();
                if (!ALLOWED_KEYS.contains(key)) {
                    continue;
                }
                properties.put(key, unquote(entry.substring(separator + 1).strip()));
            }
        } catch (IOException exception) {
            throw new UncheckedIOException("Unable to read the selected Admin environment file.", exception);
        }
        return properties;
    }

    private static String unquote(String value) {
        if (value.length() >= 2) {
            char quote = value.charAt(0);
            if ((quote == '"' || quote == '\'') && value.charAt(value.length() - 1) == quote) {
                String unquoted = value.substring(1, value.length() - 1);
                if (quote == '"') {
                    return unquoted.replace("\\\"", "\"").replace("\\\\", "\\");
                }
                return unquoted;
            }
        }
        return value;
    }
}
