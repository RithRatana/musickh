package com.musickh.admin.service;

import com.musickh.admin.entity.AuditLogEntity;
import com.musickh.admin.repository.AuditLogRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;
import java.util.UUID;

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
    }

    public void assertSettingChangeAllowed(String actorRbacRole, String settingKey) {
        if (PROTECTED_SECURITY_SETTINGS.contains(settingKey) && !"SUPER_ADMIN".equalsIgnoreCase(actorRbacRole)) {
            throw new SecurityException("Only SUPER_ADMIN may modify protected security setting: " + settingKey);
        }
    }

    @Transactional
    public AuditLogEntity recordAudit(UUID actorId, String action, String targetType, String targetId, String ip) {
        AuditLogEntity log = new AuditLogEntity();
        log.setActorUserId(actorId);
        log.setAction(action);
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setIpAddress(ip);
        return auditLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public Page<AuditLogEntity> listAuditLogs(Pageable pageable) {
        return auditLogRepository.findAllByOrderByCreatedAtDesc(pageable);
    }
}
