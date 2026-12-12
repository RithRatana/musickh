package com.musickh.admin.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.Console;
import java.util.Arrays;

@Component
@ConditionalOnProperty(name = "musickh.bootstrap.super-admin.enabled", havingValue = "true")
public class AdminFirstSuperAdminBootstrapRunner implements ApplicationRunner {
    private final AdminFirstSuperAdminBootstrapService bootstrap;

    public AdminFirstSuperAdminBootstrapRunner(AdminFirstSuperAdminBootstrapService bootstrap) {
        this.bootstrap = bootstrap;
    }

    @Override
    public void run(ApplicationArguments args) {
        Console console = System.console();
        if (console == null) {
            throw new IllegalStateException("A local interactive terminal is required for hidden password input.");
        }
        if (bootstrap.accountExists()) {
            console.printf("The initial Admin account already exists; no changes were made.%n");
            return;
        }

        char[] password = null;
        char[] confirmation = null;
        try {
            password = console.readPassword("Enter a new password for %s: ", AdminFirstSuperAdminBootstrapService.INITIAL_ADMIN_EMAIL);
            confirmation = console.readPassword("Confirm the new password: ");
            if (password == null || confirmation == null || !Arrays.equals(password, confirmation)) {
                throw new IllegalArgumentException("Password confirmation did not match.");
            }
            if (bootstrap.createIfAbsent(password) == AdminFirstSuperAdminBootstrapService.BootstrapResult.CREATED) {
                console.printf("Initial SUPER_ADMIN account created. Mandatory MFA enrollment is required at first login.%n");
            } else {
                console.printf("The initial Admin account already exists; no changes were made.%n");
            }
        } finally {
            if (password != null) Arrays.fill(password, '\0');
            if (confirmation != null) Arrays.fill(confirmation, '\0');
        }
    }
}
