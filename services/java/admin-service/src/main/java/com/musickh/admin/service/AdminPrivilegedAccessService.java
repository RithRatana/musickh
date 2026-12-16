package com.musickh.admin.service;

import com.musickh.admin.entity.AdminAccessRequestEntity;
import com.musickh.admin.entity.AdminTemporaryGrantEntity;
import com.musickh.admin.repository.AdminAccessRequestRepository;
import com.musickh.admin.repository.AdminTemporaryGrantRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class AdminPrivilegedAccessService {
    private final AdminAccessRequestRepository requests;
    private final AdminTemporaryGrantRepository grants;
    private final AdminRbacGovernanceService audit;

    public AdminPrivilegedAccessService(AdminAccessRequestRepository requests,
                                        AdminTemporaryGrantRepository grants,
                                        AdminRbacGovernanceService audit) {
        this.requests = requests;
        this.grants = grants;
        this.audit = audit;
    }

    @Transactional
    public AdminAccessRequestEntity request(UUID actorId, String permission, String reason, long durationMinutes) {
        if (durationMinutes < 1 || durationMinutes > 480) throw new IllegalArgumentException("Duration must be 1-480 minutes");
        AdminAccessRequestEntity row = new AdminAccessRequestEntity();
        row.setId(UUID.randomUUID()); row.setAdminId(actorId); row.setRequestedPermission(permission.trim());
        row.setReason(reason.trim()); row.setStatus("PENDING"); row.setCreatedAt(Instant.now());
        return requests.save(row);
    }

    @Transactional
    public AdminAccessRequestEntity approve(UUID approverId, UUID requestId, long durationMinutes, String ip) {
        AdminAccessRequestEntity row = requests.findById(requestId).orElseThrow();
        if (!"PENDING".equals(row.getStatus())) throw new IllegalStateException("Request is not pending");
        if (approverId.equals(row.getAdminId())) throw new SecurityException("Maker-checker separation forbids self-approval");
        if (durationMinutes < 1 || durationMinutes > 480) throw new IllegalArgumentException("Duration must be 1-480 minutes");
        Instant expiry = Instant.now().plus(Duration.ofMinutes(durationMinutes));
        row.setStatus("APPROVED"); row.setApprovedBy(approverId); row.setExpiresAt(expiry); requests.save(row);
        AdminTemporaryGrantEntity grant = new AdminTemporaryGrantEntity();
        grant.setId(UUID.randomUUID()); grant.setAdminId(row.getAdminId()); grant.setPermissionKey(row.getRequestedPermission());
        grant.setReason(row.getReason()); grant.setGrantedBy(approverId); grant.setExpiresAt(expiry); grant.setCreatedAt(Instant.now()); grants.save(grant);
        audit.recordAudit(approverId, "admin.privileged_access.approved", "admin_access_request", requestId.toString(), ip);
        return row;
    }

    @Transactional
    public AdminAccessRequestEntity decide(UUID actorId, UUID requestId, boolean approve, long durationMinutes, String ip) {
        if (approve) return approve(actorId, requestId, durationMinutes, ip);
        AdminAccessRequestEntity row = requests.findById(requestId).orElseThrow();
        if (!"PENDING".equals(row.getStatus())) throw new IllegalStateException("Request is not pending");
        if (actorId.equals(row.getAdminId())) throw new SecurityException("Requester cannot decide own request");
        row.setStatus("REJECTED"); requests.save(row);
        audit.recordAudit(actorId, "admin.privileged_access.rejected", "admin_access_request", requestId.toString(), ip);
        return row;
    }

    @Transactional
    public void revoke(UUID actorId, UUID grantId, String ip) {
        AdminTemporaryGrantEntity grant = grants.findById(grantId).orElseThrow();
        if (grant.getRevokedAt() == null) { grant.setRevokedAt(Instant.now()); grants.save(grant); }
        audit.recordAudit(actorId, "admin.privileged_access.revoked", "admin_temporary_grant", grantId.toString(), ip);
    }

    @Transactional(readOnly = true)
    public List<AdminAccessRequestEntity> pending() { return requests.findByStatusOrderByCreatedAtDesc("PENDING"); }
}
