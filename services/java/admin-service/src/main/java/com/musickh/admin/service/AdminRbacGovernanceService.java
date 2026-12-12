package com.musickh.admin.service;

import com.musickh.admin.entity.AuditLogEntity;
import com.musickh.admin.repository.AuditLogRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;
import java.util.UUID;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@Service
public class AdminRbacGovernanceService {
    private static final Set<String> PROTECTED_SECURITY_SETTINGS = Set.of(
            "super_admin_policy", "csrf_policy", "internal_service_token", "external_ai_budget_cap"
    );

    private final AuditLogRepository auditLogRepository;

    public AdminRbacGovernanceService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    /**
     * Enforces strict RBAC privilege escalation boundaries:
     * - ADMIN cannot promote themselves or others to SUPER_ADMIN
     * - ADMIN cannot modify or delete a SUPER_ADMIN
     * - ADMIN cannot modify protected system security settings
     */
    public void assertRoleChangeAllowed(String actorRbacRole, UUID actorId, UUID targetId, String targetCurrentRole, String requestedNewRole) {
        assertRoleChangeAllowed(actorRbacRole, actorId, targetId, targetCurrentRole, requestedNewRole, Long.MAX_VALUE);
    }

    public void assertRoleChangeAllowed(String actorRbacRole, UUID actorId, UUID targetId, String targetCurrentRole, String requestedNewRole, long activeSuperAdminCount) {
        if (!"SUPER_ADMIN".equalsIgnoreCase(actorRbacRole)) {
            if ("SUPER_ADMIN".equalsIgnoreCase(requestedNewRole)) {
                throw new SecurityException("Privilege escalation denied: ADMIN cannot grant SUPER_ADMIN.");
            }
            if ("SUPER_ADMIN".equalsIgnoreCase(targetCurrentRole)) {
                throw new SecurityException("Unauthorized: ADMIN cannot modify or delete a SUPER_ADMIN.");
            }
            if (actorId != null && actorId.equals(targetId)) {
                throw new SecurityException("Privilege escalation denied: ADMIN cannot modify own role.");
            }
            throw new SecurityException("Only SUPER_ADMIN may change administrator roles.");
        }
        if ("SUPER_ADMIN".equalsIgnoreCase(targetCurrentRole)
                && !"SUPER_ADMIN".equalsIgnoreCase(requestedNewRole)
                && activeSuperAdminCount <= 1) {
            throw new SecurityException("Cannot demote the last active SUPER_ADMIN.");
        }
    }

    public void assertSettingChangeAllowed(String actorRbacRole, String settingKey) {
        if (PROTECTED_SECURITY_SETTINGS.contains(settingKey) && !"SUPER_ADMIN".equalsIgnoreCase(actorRbacRole)) {
            throw new SecurityException("Only SUPER_ADMIN may modify protected security setting: " + settingKey);
        }
    }

    @Transactional
    public AuditLogEntity recordAudit(UUID actorId, String action, String targetType, String targetId, String ip) {
        AuditLogEntity log = new AuditLogEntity();
        log.setActorAdminId(actorId);
        log.setAction(action);
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setIpAddress(ip);
        log.setEventHash(hash(actorId, action, targetType, targetId, ip, log.getCreatedAt()));
        return auditLogRepository.save(log);
    }

    /**
     * Verifies the event's stored SHA-256 digest. This is integrity checking
     * for an individual event, not a claim of a chained tamper-proof ledger.
     */
    public boolean isAuditIntegrityValid(AuditLogEntity log) {
        if (log == null || log.getEventHash() == null) {
            return false;
        }
        return log.getEventHash().equals(hash(log.getActorAdminId(), log.getAction(), log.getTargetType(),
                log.getTargetId(), log.getIpAddress(), log.getCreatedAt()));
    }

    private String hash(UUID actorId, String action, String targetType, String targetId, String ip, java.time.Instant createdAt) {
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(String.join("|", String.valueOf(actorId), action, String.valueOf(targetType),
                    String.valueOf(targetId), String.valueOf(ip), createdAt.toString()).getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(bytes);
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is required for audit integrity", ex);
        }
    }

    @Transactional(readOnly = true)
    public Page<AuditLogEntity> listAuditLogs(Pageable pageable) {
        return auditLogRepository.findAllByOrderByCreatedAtDesc(pageable);
    }
}
