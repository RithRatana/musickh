package com.musickh.admin.service;

import com.musickh.admin.dto.AdminAuthDtos;
import com.musickh.admin.entity.*;
import com.musickh.admin.repository.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
public class AdminAuthService {
    private static final int MAX_FAILURES = 5;
    private static final Duration LOCK_DURATION = Duration.ofMinutes(15);

    private final AdminAccountRepository accounts;
    private final AdminSessionRepository sessions;
    private final AdminMfaFactorRepository factors;
    private final AdminMfaRecoveryCodeRepository recoveryCodes;
    private final AdminAuthSupport support;
    private final AdminCryptoService crypto;
    private final PasswordEncoder passwords;
    private final AdminRbacGovernanceService audit;
    private final JdbcTemplate jdbc;

    public AdminAuthService(AdminAccountRepository accounts, AdminSessionRepository sessions,
                            AdminMfaFactorRepository factors, AdminMfaRecoveryCodeRepository recoveryCodes,
                            AdminAuthSupport support, AdminCryptoService crypto, PasswordEncoder passwords,
                            AdminRbacGovernanceService audit, JdbcTemplate jdbc) {
        this.accounts = accounts; this.sessions = sessions; this.factors = factors; this.recoveryCodes = recoveryCodes;
        this.support = support; this.crypto = crypto; this.passwords = passwords; this.audit = audit; this.jdbc = jdbc;
    }

    @Transactional
    public LoginResult login(AdminAuthDtos.LoginRequest request, String ip, String userAgent) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        AdminAccountEntity account = accounts.findByEmailIgnoreCase(email).orElse(null);
        if (account == null || !passwords.matches(request.password(), account.getPasswordHash())) {
            registerFailure(account, ip);
            throw new BadCredentialsException("Invalid Admin credentials");
        }
        Instant now = Instant.now();
        if (!"ACTIVE".equals(account.getStatus()) || (account.getLockedUntil() != null && account.getLockedUntil().isAfter(now))) {
            throw new BadCredentialsException("Invalid Admin credentials");
        }

        var factor = factors.findFirstByAdminIdAndRevokedAtIsNull(account.getId()).orElse(null);
        if (account.isMfaRequired() && factor == null) {
            return LoginResult.mfaEnrollmentRequired(account);
        }
        if (factor != null && !verifySecondFactor(account.getId(), factor, request.totpCode(), request.recoveryCode())) {
            registerFailure(account, ip);
            throw new BadCredentialsException("Invalid Admin credentials");
        }
        account.setFailedLoginCount(0); account.setLockedUntil(null); account.setUpdatedAt(now); accounts.save(account);
        String rawToken = crypto.randomToken();
        AdminSessionEntity session = new AdminSessionEntity();
        String csrfToken = crypto.randomToken();
        session.setId(UUID.randomUUID()); session.setAdminId(account.getId()); session.setTokenHash(crypto.sha256(rawToken)); session.setCsrfTokenHash(crypto.sha256(csrfToken));
        session.setIpAddress(ip); session.setUserAgent(userAgent == null ? null : userAgent.substring(0, Math.min(512, userAgent.length())));
        session.setCreatedAt(now); session.setExpiresAt(now.plus(request.rememberSession() ? Duration.ofDays(30) : Duration.ofHours(8)));
        sessions.save(session);
        audit.recordAudit(account.getId(), "admin.auth.login", "admin_account", account.getId().toString(), ip);
        String role = support.primaryRole(account.getId());
        return LoginResult.authenticated(account, role, rawToken, csrfToken, session.getExpiresAt());
    }

    private boolean verifySecondFactor(UUID adminId, AdminMfaFactorEntity factor, String totpCode, String recoveryCode) {
        if (totpCode != null && crypto.verifyTotp(crypto.decryptMfaSecret(factor.getSecretCiphertext()), totpCode)) return true;
        if (recoveryCode == null || recoveryCode.isBlank()) return false;
        for (var candidate : recoveryCodes.findByAdminIdAndUsedAtIsNull(adminId)) {
            if (passwords.matches(recoveryCode, candidate.getCodeHash())) {
                candidate.setUsedAt(Instant.now()); recoveryCodes.save(candidate); return true;
            }
        }
        return false;
    }

    private void registerFailure(AdminAccountEntity account, String ip) {
        if (account == null) return;
        int failures = account.getFailedLoginCount() + 1; account.setFailedLoginCount(failures);
        if (failures >= MAX_FAILURES) account.setLockedUntil(Instant.now().plus(LOCK_DURATION));
        account.setUpdatedAt(Instant.now()); accounts.save(account);
        audit.recordAudit(account.getId(), "admin.auth.login_failed", "admin_account", account.getId().toString(), ip);
    }

    @Transactional
    public void logout(UUID adminId, String token, String ip) {
        if (token == null || token.isBlank()) return;
        sessions.findActive(crypto.sha256(token), Instant.now()).ifPresent(session -> {
            sessions.revoke(session.getId(), Instant.now());
            audit.recordAudit(adminId, "admin.auth.logout", "admin_session", session.getId().toString(), ip);
        });
    }

    @Transactional
    public AdminAuthDtos.MfaEnrollmentResponse beginMfa(UUID adminId, String email) {
        String secret = crypto.generateTotpSecret();
        AdminMfaFactorEntity factor = factors.findFirstByAdminIdAndRevokedAtIsNull(adminId).orElseGet(() -> {
            AdminMfaFactorEntity created = new AdminMfaFactorEntity(); created.setId(UUID.randomUUID()); created.setAdminId(adminId); created.setFactorType("TOTP"); created.setEnrolledAt(Instant.now()); return created;
        });
        factor.setSecretCiphertext(crypto.encryptMfaSecret(secret)); factors.save(factor);
        return new AdminAuthDtos.MfaEnrollmentResponse(secret, "otpauth://totp/MusicKH%20Admin:" + email + "?secret=" + secret + "&issuer=MusicKH%20Admin");
    }

    @Transactional
    public List<String> confirmMfa(UUID adminId, String code) {
        var factor = factors.findFirstByAdminIdAndRevokedAtIsNull(adminId).orElseThrow(() -> new IllegalStateException("MFA enrollment not started"));
        if (!crypto.verifyTotp(crypto.decryptMfaSecret(factor.getSecretCiphertext()), code)) throw new BadCredentialsException("Invalid MFA code");
        var account = accounts.findById(adminId).orElseThrow(); account.setMfaEnrolledAt(Instant.now()); account.setUpdatedAt(Instant.now()); accounts.save(account);
        List<String> raw = new ArrayList<>();
        for (int i = 0; i < 10; i++) { String value = crypto.randomToken().substring(0, 10).toUpperCase(Locale.ROOT); raw.add(value); AdminMfaRecoveryCodeEntity row = new AdminMfaRecoveryCodeEntity(); row.setId(UUID.randomUUID()); row.setAdminId(adminId); row.setCodeHash(passwords.encode(value)); row.setCreatedAt(Instant.now()); recoveryCodes.save(row); }
        audit.recordAudit(adminId, "admin.auth.mfa_enrolled", "admin_account", adminId.toString(), null);
        return raw;
    }

    @Transactional
    public String requestRecovery(String email) {
        accounts.findByEmailIgnoreCase(email.trim().toLowerCase(Locale.ROOT)).ifPresent(account -> {
            String raw = crypto.randomToken();
            jdbc.update("INSERT INTO admin_recovery_tokens (id, admin_id, token_hash, expires_at) VALUES (?, ?, ?, ?)", UUID.randomUUID(), account.getId(), crypto.sha256(raw), Instant.now().plus(Duration.ofMinutes(30)));
            audit.recordAudit(account.getId(), "admin.auth.recovery_requested", "admin_account", account.getId().toString(), null);
        });
        return "If the Admin account exists, recovery instructions will be delivered through the configured Admin channel.";
    }

    @Transactional
    public void resetPassword(String token, String password) {
        var rows = jdbc.query("SELECT id, admin_id FROM admin_recovery_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP", (rs, n) -> Map.entry((UUID) rs.getObject("id"), (UUID) rs.getObject("admin_id")), crypto.sha256(token));
        if (rows.isEmpty()) throw new BadCredentialsException("Invalid or expired recovery token");
        UUID tokenId = rows.getFirst().getKey(); UUID adminId = rows.getFirst().getValue();
        accounts.findById(adminId).ifPresent(account -> { account.setPasswordHash(passwords.encode(password)); account.setStatus("ACTIVE"); account.setUpdatedAt(Instant.now()); accounts.save(account); });
        jdbc.update("UPDATE admin_recovery_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?", tokenId);
        jdbc.update("UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE admin_id = ? AND revoked_at IS NULL", adminId);
        audit.recordAudit(adminId, "admin.auth.password_reset", "admin_account", adminId.toString(), null);
    }

    public record LoginResult(boolean authenticated, boolean mfaRequired, boolean mfaEnrollmentRequired,
                              String rawToken, AdminAccountEntity account, String role, String csrfToken, Instant expiresAt) {
        static LoginResult mfaEnrollmentRequired(AdminAccountEntity a) { return new LoginResult(false, true, true, null, a, null, null, null); }
        static LoginResult authenticated(AdminAccountEntity a, String role, String token, String csrfToken, Instant expiresAt) { return new LoginResult(true, false, false, token, a, role, csrfToken, expiresAt); }
    }
}
