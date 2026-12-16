package com.musickh.admin.service;

import com.musickh.admin.repository.AdminMfaFactorRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Enforces fresh MFA (step-up) verification for critical Admin security operations
 * without requiring schema changes. Tracks recent MFA verification per sessionId
 * (5-minute TTL) and supports inline X-Admin-MFA-Code TOTP verification.
 */
@Service
public class AdminStepUpService {
    public static final Duration STEP_UP_WINDOW = Duration.ofMinutes(5);
    private static final String REDIS_KEY_PREFIX = "musickh:admin:mfa-step-up:";

    private final AdminMfaFactorRepository factors;
    private final AdminCryptoService crypto;
    private final AdminLoginRateLimiter rateLimiter;
    private final AdminRbacGovernanceService audit;
    private final StringRedisTemplate redis;
    private final Map<UUID, Instant> localVerifiedAt = new ConcurrentHashMap<>();

    public AdminStepUpService(
            AdminMfaFactorRepository factors,
            AdminCryptoService crypto,
            AdminLoginRateLimiter rateLimiter,
            AdminRbacGovernanceService audit,
            ObjectProvider<StringRedisTemplate> redisTemplates) {
        this.factors = factors;
        this.crypto = crypto;
        this.rateLimiter = rateLimiter;
        this.audit = audit;
        this.redis = redisTemplates.getIfAvailable();
    }

    public void markVerified(UUID sessionId) {
        if (sessionId == null) return;
        Instant now = Instant.now();
        localVerifiedAt.put(sessionId, now);
        if (redis != null) {
            try {
                redis.opsForValue().set(REDIS_KEY_PREFIX + sessionId, Long.toString(now.toEpochMilli()), STEP_UP_WINDOW);
            } catch (DataAccessException ignored) {
                // Fall back to local map when Redis is unavailable
            }
        }
    }

    public void clear(UUID sessionId) {
        if (sessionId == null) return;
        localVerifiedAt.remove(sessionId);
        if (redis != null) {
            try {
                redis.delete(REDIS_KEY_PREFIX + sessionId);
            } catch (DataAccessException ignored) {
                // Ignore
            }
        }
    }

    public boolean isRecentlyVerified(UUID sessionId) {
        if (sessionId == null) return false;
        Instant cutoff = Instant.now().minus(STEP_UP_WINDOW);
        if (redis != null) {
            try {
                String val = redis.opsForValue().get(REDIS_KEY_PREFIX + sessionId);
                if (val != null) {
                    return Instant.ofEpochMilli(Long.parseLong(val)).isAfter(cutoff);
                }
            } catch (DataAccessException | NumberFormatException ignored) {
                // Fall back to local map
            }
        }
        Instant verifiedAt = localVerifiedAt.get(sessionId);
        if (verifiedAt == null) return false;
        if (verifiedAt.isAfter(cutoff)) {
            return true;
        }
        localVerifiedAt.remove(sessionId);
        return false;
    }

    public void verifyStepUpCode(UUID adminId, UUID sessionId, String totpCode, String ip) {
        if (!rateLimiter.allowMfa(ip)) {
            throw new SecurityException("Too many MFA verification attempts.");
        }
        if (totpCode == null || totpCode.isBlank()) {
            throw new SecurityException("Fresh MFA verification code is required.");
        }
        var factor = factors.findFirstByAdminIdAndRevokedAtIsNull(adminId)
                .orElseThrow(() -> new SecurityException("Admin MFA factor is not enrolled."));
        String secret = crypto.decryptMfaSecret(factor.getSecretCiphertext());
        if (!crypto.verifyTotp(secret, totpCode.trim())) {
            audit.recordAudit(adminId, "admin.auth.mfa_step_up_failed", "admin_session",
                    sessionId == null ? null : sessionId.toString(), ip);
            throw new SecurityException("Invalid MFA code for step-up verification.");
        }
        markVerified(sessionId);
        audit.recordAudit(adminId, "admin.auth.mfa_step_up_verified", "admin_session",
                sessionId == null ? null : sessionId.toString(), ip);
    }

    public void requireFreshMfa(UUID adminId, UUID sessionId, String totpCodeHeader, String ip) {
        if (totpCodeHeader != null && !totpCodeHeader.isBlank()) {
            verifyStepUpCode(adminId, sessionId, totpCodeHeader, ip);
            return;
        }
        if (isRecentlyVerified(sessionId)) {
            return;
        }
        audit.recordAudit(adminId, "admin.auth.mfa_step_up_required", "admin_session",
                sessionId == null ? null : sessionId.toString(), ip);
        throw new SecurityException("Fresh MFA verification required for this critical security operation.");
    }
}
