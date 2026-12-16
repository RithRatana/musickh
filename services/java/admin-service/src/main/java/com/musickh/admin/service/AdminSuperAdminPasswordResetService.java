package com.musickh.admin.service;

import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class AdminSuperAdminPasswordResetService {
    public static final String TARGET_EMAIL = "musickh.team@gmail.com";

    private final AdminAccountRepository accounts;
    private final AdminSessionRepository sessions;
    private final AdminAuthSupport authSupport;
    private final AdminRbacGovernanceService audit;
    private final PasswordEncoder passwords;

    public AdminSuperAdminPasswordResetService(
            AdminAccountRepository accounts,
            AdminSessionRepository sessions,
            AdminAuthSupport authSupport,
            AdminRbacGovernanceService audit,
            PasswordEncoder passwords) {
        this.accounts = accounts;
        this.sessions = sessions;
        this.authSupport = authSupport;
        this.audit = audit;
        this.passwords = passwords;
    }

    public void verifyTargetAccount() {
        var account = accounts.findByEmailIgnoreCase(TARGET_EMAIL)
                .orElseThrow(() -> new IllegalStateException("The approved Admin account was not found."));
        if (!"ACTIVE".equals(account.getStatus())
                || !"SUPER_ADMIN".equals(authSupport.primaryRole(account.getId()))) {
            throw new IllegalStateException("The approved account is not an active SUPER_ADMIN; no changes were made.");
        }
    }

    @Transactional
    public int resetPassword(char[] newPassword) {
        if (newPassword == null || newPassword.length < 12 || newPassword.length > 200) {
            throw new IllegalArgumentException("The new Admin password must be between 12 and 200 characters.");
        }

        var account = accounts.findByEmailIgnoreCaseForUpdate(TARGET_EMAIL)
                .orElseThrow(() -> new IllegalStateException("The approved Admin account was not found."));
        if (!"ACTIVE".equals(account.getStatus())
                || !"SUPER_ADMIN".equals(authSupport.primaryRole(account.getId()))) {
            throw new IllegalStateException("The approved account is not an active SUPER_ADMIN; no changes were made.");
        }

        account.setPasswordHash(passwords.encode(new String(newPassword)));
        account.setFailedLoginCount(0);
        account.setLockedUntil(null);
        account.setUpdatedAt(Instant.now());
        accounts.saveAndFlush(account);

        Instant revokedAt = Instant.now();
        int revokedSessions = sessions.revokeAllActiveForAdmin(account.getId(), revokedAt);
        audit.recordAudit(null, "admin.account.password_reset", "admin_account", account.getId().toString(), null);

        if (!passwords.matches(new String(newPassword), account.getPasswordHash())) {
            throw new IllegalStateException("Password hash verification failed; the transaction was rolled back.");
        }
        return revokedSessions;
    }
}
