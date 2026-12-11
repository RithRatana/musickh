package com.musickh.admin;

import com.musickh.admin.service.AdminRbacGovernanceService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "musickh.security.admin-gateway-token=test-admin-gateway-token")
class AdminServiceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private AdminRbacGovernanceService governanceService;

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/admin/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("admin-service"));
    }


    @Test
    void rejectsProtectedAdminEndpointWithoutDedicatedGatewayCredential() throws Exception {
        mockMvc.perform(get("/api/v1/admin/audit-logs"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("invalid_internal_gateway_credential"));
    }

    @Test
    void rejectsNonAdminActorEvenWithValidGatewayCredential() throws Exception {
        mockMvc.perform(get("/api/v1/admin/audit-logs")
                        .header("X-Internal-Token", "test-admin-gateway-token")
                        .header("X-Actor-Id", "customer-123")
                        .header("X-Actor-Role", "user")
                        .header("X-Actor-Rbac-Role", "super_admin"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("verified_admin_identity_required"));
    }

    @Test
    void acceptsGatewayVerifiedAdminForProtectedAuditEndpoint() throws Exception {
        mockMvc.perform(get("/api/v1/admin/audit-logs")
                        .header("X-Internal-Token", "test-admin-gateway-token")
                        .header("X-Actor-Id", "admin-123")
                        .header("X-Actor-Role", "admin")
                        .header("X-Actor-Rbac-Role", "super_admin"))
                .andExpect(status().isOk());
    }

    @Test
    void blocksAdminPrivilegeEscalationAndProtectedSecurityEdits() {
        UUID adminId = UUID.randomUUID();
        UUID superAdminId = UUID.randomUUID();

        // ADMIN cannot self-promote to SUPER_ADMIN
        assertThrows(SecurityException.class, () ->
                governanceService.assertRoleChangeAllowed("ADMIN", adminId, adminId, "ADMIN", "SUPER_ADMIN"));
        // ADMIN cannot modify SUPER_ADMIN
        assertThrows(SecurityException.class, () ->
                governanceService.assertRoleChangeAllowed("ADMIN", adminId, superAdminId, "SUPER_ADMIN", "ADMIN"));
        // ADMIN cannot alter protected security setting
        assertThrows(SecurityException.class, () ->
                governanceService.assertSettingChangeAllowed("ADMIN", "external_ai_budget_cap"));
        // SUPER_ADMIN is allowed and audit log persists
        assertDoesNotThrow(() -> governanceService.assertSettingChangeAllowed("SUPER_ADMIN", "external_ai_budget_cap"));
        var saved = governanceService.recordAudit(superAdminId, "security.policy.checked", "setting", "external_ai_budget_cap", "127.0.0.1");
        assertNotNull(saved.getId());
    }
}
