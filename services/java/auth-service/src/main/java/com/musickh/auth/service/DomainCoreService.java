package com.musickh.auth.service;

import com.musickh.auth.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "auth-service",
                "UP",
                "1.0.0",
                List.of("users", "accounts", "sessions"),
                Instant.now()
        );
    }

    /**
     * Environment-scoped Super Admin guardrail:
     * - local: dev@rithratana.com -> SUPER_ADMIN allowed
     * - production: admin@rithratana.com -> SUPER_ADMIN; support@rithratana.com -> ADMIN only
     * Never grants privileges by email alone; requires verified DB role + environment match.
     */
    public boolean isSuperAdminEligible(String email, String environment, String dbRole) {
        if (email == null || environment == null || !"SUPER_ADMIN".equalsIgnoreCase(dbRole)) {
            return false;
        }
        String normEmail = email.trim().toLowerCase();
        String normEnv = environment.trim().toLowerCase();
        if ("production".equals(normEnv)) {
            return "admin@rithratana.com".equals(normEmail);
        }
        if ("local".equals(normEnv) || "development".equals(normEnv)) {
            return "dev@rithratana.com".equals(normEmail);
        }
        return false;
    }
}
