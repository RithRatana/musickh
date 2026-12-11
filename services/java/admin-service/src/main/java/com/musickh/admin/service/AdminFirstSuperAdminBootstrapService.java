package com.musickh.admin.service;

import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
public class AdminFirstSuperAdminBootstrapService {
    public static final String INITIAL_ADMIN_EMAIL = "musickh.team@gmail.com";

    private final AdminAccountRepository accounts;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;

    public AdminFirstSuperAdminBootstrapService(AdminAccountRepository accounts, JdbcTemplate jdbc,
                                                PasswordEncoder passwords) {
        this.accounts = accounts;
        this.jdbc = jdbc;
        this.passwords = passwords;
    }

    @Transactional(readOnly = true)
    public boolean accountExists() {
        return accounts.findByEmailIgnoreCase(INITIAL_ADMIN_EMAIL).isPresent();
    }

    @Transactional
    public BootstrapResult createIfAbsent(char[] password) {
        if (accounts.findByEmailIgnoreCase(INITIAL_ADMIN_EMAIL).isPresent()) {
            return BootstrapResult.ALREADY_EXISTS;
        }
        if (password == null || password.length < 12 || password.length > 200) {
            throw new IllegalArgumentException("The initial Admin password must be between 12 and 200 characters.");
        }

        UUID roleId = jdbc.query(
                "SELECT id FROM admin_roles WHERE role_key = 'SUPER_ADMIN'",
                resultSet -> resultSet.next() ? resultSet.getObject("id", UUID.class) : null);
        if (roleId == null) {
            throw new IllegalStateException("SUPER_ADMIN role is missing; apply the approved Admin Flyway migrations first.");
        }

        String normalizedEmail = INITIAL_ADMIN_EMAIL.toLowerCase(Locale.ROOT);
        String plaintext = new String(password);
        AdminAccountEntity account = new AdminAccountEntity();
        account.setId(UUID.randomUUID());
        account.setEmail(normalizedEmail);
        account.setDisplayName("MusicKH Super Admin");
        account.setPasswordHash(passwords.encode(plaintext));
        account.setStatus("ACTIVE");
        account.setMfaRequired(true);
        account.setFailedLoginCount(0);
        account.setCreatedAt(Instant.now());
        account.setUpdatedAt(Instant.now());
        accounts.saveAndFlush(account);
        jdbc.update("INSERT INTO admin_account_roles (admin_id, role_id) VALUES (?, ?)", account.getId(), roleId);
        return BootstrapResult.CREATED;
    }

    public enum BootstrapResult {
        CREATED,
        ALREADY_EXISTS
    }
}
