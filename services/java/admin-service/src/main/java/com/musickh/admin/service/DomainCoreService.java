package com.musickh.admin.service;

import com.musickh.admin.dto.ServiceStatusResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    private final JdbcTemplate jdbc;

    public DomainCoreService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public ServiceStatusResponse getStatus() {
        boolean dbOk = false;
        try {
            Integer one = jdbc.queryForObject("SELECT 1", Integer.class);
            dbOk = one != null && one == 1;
        } catch (Exception ignored) {
            dbOk = false;
        }
        return new ServiceStatusResponse(
                "admin-service",
                dbOk ? "UP" : "DEGRADED_DB_OFFLINE",
                "1.0.0",
                List.of("admin_accounts", "admin_roles", "admin_permissions", "admin_sessions",
                        "admin_mfa_factors", "admin_invitations", "admin_access_requests", "admin_policies",
                        "admin_audit_events"),
                Instant.now()
        );
    }
}
