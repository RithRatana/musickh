package com.musickh.admin.service;

import com.musickh.admin.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "admin-service",
                "UP",
                "1.0.0",
                List.of("admin_accounts", "admin_roles", "admin_permissions", "admin_sessions",
                        "admin_mfa_factors", "admin_invitations", "admin_access_requests", "admin_policies",
                        "admin_audit_events"),
                Instant.now()
        );
    }
}
