package com.musickh.admin.service;

import com.musickh.admin.dto.AdminAuthDtos;
import com.musickh.admin.entity.*;
import com.musickh.admin.entity.AdminSessionEntity.SessionPurpose;
import com.musickh.admin.repository.*;
import com.musickh.admin.security.AdminSessionAuthFilter;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
public class AdminAuthService {
    private static final Logger log = LoggerFactory.getLogger(AdminAuthService.class);
    private static final int MAX_FAILURES = 5;
    private static final Duration LOCK_DURATION = Duration.ofMinutes(15);
    private static final Duration MFA_ENROLLMENT_DURATION = Duration.ofMinutes(10);
    private static final Duration RECOVERY_TOKEN_DURATION = Duration.ofMinutes(15);
    private static final Duration RECOVERY_EMAIL_WINDOW = Duration.ofMinutes(15);
    private static final int MAX_RECOVERY_EMAILS_PER_ACCOUNT = 3;

    private final AdminAccountRepository accounts;
    private final AdminSessionRepository sessions;
    private final AdminMfaFactorRepository factors;
    private final AdminMfaRecoveryCodeRepository recoveryCodes;
    private final AdminAuthSupport support;
    private final AdminCryptoService crypto;
    private final PasswordEncoder passwords;
    private final AdminRbacGovernanceService audit;
    private final JdbcTemplate jdbc;
    private final AdminLoginRateLimiter loginRateLimiter;
    private final AdminEmailService emailService;
    private final AdminStepUpService stepUpService;

    public AdminAuthService(AdminAccountRepository accounts, AdminSessionRepository sessions,
                            AdminMfaFactorRepository factors, AdminMfaRecoveryCodeRepository recoveryCodes,
                            AdminAuthSupport support, AdminCryptoService crypto, PasswordEncoder passwords,
                            AdminRbacGovernanceService audit, JdbcTemplate jdbc,
                            AdminLoginRateLimiter loginRateLimiter, AdminEmailService emailService,
                            AdminStepUpService stepUpService) {
        this.accounts = accounts; this.sessions = sessions; this.factors = factors; this.recoveryCodes = recoveryCodes;
        this.support = support; this.crypto = crypto; this.passwords = passwords; this.audit = audit; this.jdbc = jdbc;
        this.loginRateLimiter = loginRateLimiter;
        this.emailService = emailService;
        this.stepUpService = stepUpService;
    }

    @Transactional(noRollbackFor = BadCredentialsException.class)
    public LoginResult login(AdminAuthDtos.LoginRequest request, String ip, String userAgent) {
        if (!loginRateLimiter.allow(ip)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many Admin login attempts");
        }
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        AdminAccountEntity account = accounts.findByEmailIgnoreCaseForUpdate(email).orElse(null);
        if (account == null || !passwords.matches(request.password(), account.getPasswordHash())) {
            registerFailure(account, ip);
            throw new BadCredentialsException("Invalid Admin credentials");
        }
        Instant now = Instant.now();
        if (!"ACTIVE".equals(account.getStatus()) || (account.getLockedUntil() != null && account.getLockedUntil().isAfter(now))) {
            throw new BadCredentialsException("Invalid Admin credentials");
        }

        var factor = factors.findFirstByAdminIdAndRevokedAtIsNull(account.getId()).orElse(null);
        if (factor == null || account.getMfaEnrolledAt() == null) {
            String rawToken = crypto.randomToken();
            String csrfToken = crypto.randomToken();
            AdminSessionEntity session = new AdminSessionEntity();
            Instant expiresAt = now.plus(MFA_ENROLLMENT_DURATION);
            session.setId(UUID.randomUUID());
            session.setAdminId(account.getId());
            session.setTokenHash(crypto.sha256(rawToken));
            session.setCsrfTokenHash(crypto.sha256(csrfToken));
            session.setSessionPurpose(SessionPurpose.MFA_ENROLLMENT);
            session.setIpAddress(ip);
            session.setUserAgent(userAgent == null ? null : userAgent.substring(0, Math.min(512, userAgent.length())));
            session.setCreatedAt(now);
            session.setExpiresAt(expiresAt);
            sessions.save(session);
            audit.recordAudit(account.getId(), "admin.auth.mfa_enrollment_started",
                    "admin_account", account.getId().toString(), ip);
            return LoginResult.mfaEnrollmentRequired(account, rawToken, csrfToken, expiresAt);
        }
        if (factor != null) {
            boolean hasTotp = request.totpCode() != null && !request.totpCode().isBlank();
            boolean hasRecovery = request.recoveryCode() != null && !request.recoveryCode().isBlank();
            if (!hasTotp && !hasRecovery) {
                return LoginResult.mfaRequired(account);
            }
            if (!verifySecondFactor(account.getId(), factor, request.totpCode(), request.recoveryCode(), ip)) {
                registerFailure(account, ip);
                throw new BadCredentialsException("Invalid Admin credentials");
            }
        }
        account.setFailedLoginCount(0); account.setLockedUntil(null); account.setUpdatedAt(now); accounts.save(account);
        String rawToken = crypto.randomToken();
        AdminSessionEntity session = new AdminSessionEntity();
        String csrfToken = crypto.randomToken();
        session.setId(UUID.randomUUID()); session.setAdminId(account.getId()); session.setTokenHash(crypto.sha256(rawToken)); session.setCsrfTokenHash(crypto.sha256(csrfToken));
        session.setSessionPurpose(SessionPurpose.ADMIN);
        session.setIpAddress(ip); session.setUserAgent(userAgent == null ? null : userAgent.substring(0, Math.min(512, userAgent.length())));
        session.setCreatedAt(now);
        session.setExpiresAt(now.plus(request.rememberSession() ? Duration.ofDays(30) : Duration.ofHours(8)));
        sessions.save(session);
        stepUpService.markVerified(session.getId());
        audit.recordAudit(account.getId(), "admin.auth.login", "admin_account", account.getId().toString(), ip);
        String role = support.primaryRole(account.getId());
        return LoginResult.authenticated(account, role, rawToken, csrfToken, session.getExpiresAt());
    }

    private boolean verifySecondFactor(UUID adminId, AdminMfaFactorEntity factor, String totpCode, String recoveryCode, String ip) {
        if (totpCode != null && crypto.verifyTotp(crypto.decryptMfaSecret(factor.getSecretCiphertext()), totpCode)) return true;
        if (recoveryCode == null || recoveryCode.isBlank()) return false;
        for (var candidate : recoveryCodes.findByAdminIdAndUsedAtIsNull(adminId)) {
            if (passwords.matches(recoveryCode, candidate.getCodeHash())) {
                candidate.setUsedAt(Instant.now()); recoveryCodes.save(candidate);
                audit.recordAudit(adminId, "admin.auth.mfa_recovery_used", "admin_mfa_recovery_code", candidate.getId().toString(), ip);
                return true;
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
        String tokenHash = crypto.sha256(token);
        AdminSessionAuthFilter.evictTokenHash(tokenHash);
        sessions.findActive(tokenHash, Instant.now()).ifPresent(session -> {
            sessions.revoke(session.getId(), Instant.now());
            stepUpService.clear(session.getId());
            audit.recordAudit(adminId, "admin.auth.logout", "admin_session", session.getId().toString(), ip);
        });
    }

    @Transactional
    public AdminAuthDtos.MfaEnrollmentResponse beginMfa(UUID adminId, String email) {
        var account = accounts.findById(adminId).orElseThrow(() -> new NoSuchElementException("Admin account not found"));
        var existingFactor = factors.findFirstByAdminIdAndRevokedAtIsNull(adminId);
        if (existingFactor.isPresent() && account.getMfaEnrolledAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Admin MFA is already enrolled");
        }

        String secret;
        AdminMfaFactorEntity factor;
        if (existingFactor.isPresent()) {
            factor = existingFactor.get();
            secret = crypto.decryptMfaSecret(factor.getSecretCiphertext());
        } else {
            secret = crypto.generateTotpSecret();
            factor = new AdminMfaFactorEntity();
            factor.setId(UUID.randomUUID());
            factor.setAdminId(adminId);
            factor.setFactorType("TOTP");
            factor.setEnrolledAt(Instant.now());
            factor.setSecretCiphertext(crypto.encryptMfaSecret(secret));
            factors.save(factor);
        }
        return new AdminAuthDtos.MfaEnrollmentResponse(secret, "otpauth://totp/MusicKH%20Admin:" + email + "?secret=" + secret + "&issuer=MusicKH%20Admin");
    }

    @Transactional(noRollbackFor = BadCredentialsException.class)
    public MfaConfirmation confirmMfa(UUID adminId, String code, UUID sessionId, SessionPurpose sessionPurpose, String ip) {
        if (!loginRateLimiter.allowMfa(ip)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many MFA verification attempts");
        }
        Instant now = Instant.now();
        var account = accounts.findById(adminId).orElseThrow(() -> new BadCredentialsException("Invalid MFA enrollment"));
        if (!"ACTIVE".equals(account.getStatus()) || (account.getLockedUntil() != null && account.getLockedUntil().isAfter(now))) {
            throw new BadCredentialsException("Invalid MFA enrollment");
        }

        AdminSessionEntity enrollmentSession = null;
        if (sessionPurpose == SessionPurpose.MFA_ENROLLMENT) {
            enrollmentSession = sessions.findById(sessionId).filter(session ->
                    session.getAdminId().equals(adminId)
                            && session.getSessionPurpose() == SessionPurpose.MFA_ENROLLMENT
                            && session.getRevokedAt() == null
                            && session.getExpiresAt().isAfter(now))
                    .orElseThrow(() -> new BadCredentialsException("Invalid MFA enrollment session"));
        }

        var factor = factors.findFirstByAdminIdAndRevokedAtIsNull(adminId).orElseThrow(() -> new IllegalStateException("MFA enrollment not started"));
        if (!crypto.verifyTotp(crypto.decryptMfaSecret(factor.getSecretCiphertext()), code)) {
            registerFailure(account, ip);
            throw new BadCredentialsException("Invalid MFA code");
        }
        account.setMfaEnrolledAt(now);
        account.setUpdatedAt(now);
        accounts.save(account);

        Instant sessionExpiresAt = null;
        String rotatedRawToken = null;
        String rotatedCsrfToken = null;
        if (enrollmentSession != null) {
            enrollmentSession.setRevokedAt(now);
            sessions.save(enrollmentSession);

            rotatedRawToken = crypto.randomToken();
            rotatedCsrfToken = crypto.randomToken();
            sessionExpiresAt = now.plus(Duration.ofHours(8));
            AdminSessionEntity rotatedSession = new AdminSessionEntity();
            rotatedSession.setId(UUID.randomUUID());
            rotatedSession.setAdminId(adminId);
            rotatedSession.setTokenHash(crypto.sha256(rotatedRawToken));
            rotatedSession.setCsrfTokenHash(crypto.sha256(rotatedCsrfToken));
            rotatedSession.setSessionPurpose(SessionPurpose.ADMIN);
            rotatedSession.setIpAddress(ip != null ? ip : enrollmentSession.getIpAddress());
            rotatedSession.setUserAgent(enrollmentSession.getUserAgent());
            rotatedSession.setCreatedAt(now);
            rotatedSession.setExpiresAt(sessionExpiresAt);
            sessions.save(rotatedSession);
            stepUpService.markVerified(rotatedSession.getId());
        } else {
            stepUpService.markVerified(sessionId);
        }

        List<String> raw = new ArrayList<>();
        for (int i = 0; i < 10; i++) { String value = crypto.randomToken().substring(0, 10).toUpperCase(Locale.ROOT); raw.add(value); AdminMfaRecoveryCodeEntity row = new AdminMfaRecoveryCodeEntity(); row.setId(UUID.randomUUID()); row.setAdminId(adminId); row.setCodeHash(passwords.encode(value)); row.setCreatedAt(Instant.now()); recoveryCodes.save(row); }
        audit.recordAudit(adminId, "admin.auth.mfa_enrolled", "admin_account", adminId.toString(), ip);
        return new MfaConfirmation(raw, sessionExpiresAt, rotatedRawToken, rotatedCsrfToken);
    }

    public record CsrfRefreshResult(String csrfToken, Instant expiresAt, boolean rotated) {}

    @Transactional
    public Optional<CsrfRefreshResult> ensureCsrfToken(String rawSessionToken, String existingCsrfCookie) {
        if (rawSessionToken == null || rawSessionToken.isBlank()) {
            return Optional.empty();
        }
        return sessions.findActive(crypto.sha256(rawSessionToken), Instant.now()).map(session -> {
            if (existingCsrfCookie != null && !existingCsrfCookie.isBlank() && session.getCsrfTokenHash() != null) {
                String expectedHash = crypto.sha256(existingCsrfCookie);
                if (java.security.MessageDigest.isEqual(session.getCsrfTokenHash().getBytes(), expectedHash.getBytes())) {
                    return new CsrfRefreshResult(existingCsrfCookie, session.getExpiresAt(), false);
                }
            }
            String freshCsrf = crypto.randomToken();
            session.setCsrfTokenHash(crypto.sha256(freshCsrf));
            sessions.save(session);
            return new CsrfRefreshResult(freshCsrf, session.getExpiresAt(), true);
        });
    }

    public record MfaConfirmation(List<String> recoveryCodes, Instant sessionExpiresAt, String rotatedRawToken, String rotatedCsrfToken) {}

    @Transactional
    public String requestRecovery(String email, String ip) {
        String response = "If the Admin account exists, password reset instructions will be sent if email recovery is configured.";
        if (!loginRateLimiter.allowRecovery(ip) || !emailService.isConfigured()) {
            return response;
        }
        accounts.findByEmailIgnoreCaseForUpdate(email.trim().toLowerCase(Locale.ROOT)).ifPresent(account -> {
            Integer recentRequests = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM admin_recovery_tokens WHERE admin_id = ? AND created_at > ?",
                    Integer.class, account.getId(), Instant.now().minus(RECOVERY_EMAIL_WINDOW));
            if (recentRequests != null && recentRequests >= MAX_RECOVERY_EMAILS_PER_ACCOUNT) {
                return;
            }

            String raw = crypto.randomToken();
            Instant now = Instant.now();
            jdbc.update("UPDATE admin_recovery_tokens SET used_at = ? WHERE admin_id = ? AND used_at IS NULL",
                    now, account.getId());
            jdbc.update("INSERT INTO admin_recovery_tokens (id, admin_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
                    UUID.randomUUID(), account.getId(), crypto.sha256(raw), now.plus(RECOVERY_TOKEN_DURATION));
            audit.recordAudit(account.getId(), "admin.auth.recovery_requested",
                    "admin_account", account.getId().toString(), ip);
            try {
                emailService.sendPasswordReset(account.getEmail(), emailService.resetPageUrl(raw));
            } catch (AdminEmailService.EmailDeliveryException exception) {
                jdbc.update("UPDATE admin_recovery_tokens SET used_at = ? WHERE admin_id = ? AND token_hash = ?",
                        Instant.now(), account.getId(), crypto.sha256(raw));
                audit.recordAudit(account.getId(), "admin.auth.recovery_delivery_failed",
                        "admin_account", account.getId().toString(), ip);
                log.warn("Admin password recovery email delivery failed.");
            }
        });
        return response;
    }

    @Transactional
    public void resetPassword(String token, String password) {
        resetPassword(token, password, null);
    }

    @Transactional
    public void resetPassword(String token, String password, String ip) {
        var rows = jdbc.query("SELECT id, admin_id FROM admin_recovery_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP FOR UPDATE",
                (rs, n) -> Map.entry((UUID) rs.getObject("id"), (UUID) rs.getObject("admin_id")),
                crypto.sha256(token));
        if (rows.isEmpty()) throw new BadCredentialsException("Invalid or expired recovery token");
        UUID tokenId = rows.getFirst().getKey(); UUID adminId = rows.getFirst().getValue();
        accounts.findById(adminId).ifPresent(account -> {
            account.setPasswordHash(passwords.encode(password));
            account.setFailedLoginCount(0);
            account.setLockedUntil(null);
            account.setUpdatedAt(Instant.now());
            accounts.save(account);
        });
        jdbc.update("UPDATE admin_recovery_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?", tokenId);
        jdbc.update("UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE admin_id = ? AND revoked_at IS NULL", adminId);
        AdminSessionAuthFilter.evictAdminId(adminId);
        audit.recordAudit(adminId, "admin.auth.password_reset", "admin_account", adminId.toString(), ip);
    }

    public record LoginResult(boolean authenticated, boolean mfaRequired, boolean mfaEnrollmentRequired,
                              String rawToken, AdminAccountEntity account, String role, String csrfToken, Instant expiresAt) {
        static LoginResult mfaEnrollmentRequired(AdminAccountEntity a, String token, String csrfToken, Instant expiresAt) {
            return new LoginResult(false, true, true, token, a, null, csrfToken, expiresAt);
        }
        static LoginResult mfaRequired(AdminAccountEntity a) {
            return new LoginResult(false, true, false, null, a, null, null, null);
        }
        static LoginResult authenticated(AdminAccountEntity a, String role, String token, String csrfToken, Instant expiresAt) { return new LoginResult(true, false, false, token, a, role, csrfToken, expiresAt); }
    }
}
