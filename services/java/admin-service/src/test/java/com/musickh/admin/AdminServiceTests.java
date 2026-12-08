package com.musickh.admin;

import com.musickh.admin.service.AdminRbacGovernanceService;
import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.result.MockMvcResultHandlers.print;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminServiceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private AdminRbacGovernanceService governanceService;
    @Autowired private AdminAccountRepository accountRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/admin/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("admin-service"));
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
        assertEquals(64, saved.getEventHash().length());
        assertTrue(governanceService.isAuditIntegrityValid(saved));
    }

    @Test
    void auditAndGovernanceEndpointsRequireAuthenticationAndIgnoreRoleSpoofing() throws Exception {
        mockMvc.perform(get("/api/v1/admin/audit-logs"))
                .andExpect(result -> assertTrue(
                        result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));

        mockMvc.perform(get("/api/v1/admin/audit-logs")
                        .header("X-Internal-Token", "test-internal-token")
                        .header("X-Actor-Role", "SUPER_ADMIN"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/admin/audit-logs")
                        .header("X-Internal-Token", "test-internal-token")
                        .header("X-Actor-Role", "SUPER_ADMIN"))
                .andExpect(status().isMethodNotAllowed());
    }

    @Test
    void adminLoginCreatesIndependentSessionAndLogoutRevokesIt() throws Exception {
        var account = new AdminAccountEntity();
        account.setId(UUID.randomUUID());
        account.setEmail("java-admin@example.test");
        account.setDisplayName("Java Admin");
        account.setPasswordHash(passwordEncoder.encode("CorrectHorseBatteryStaple!"));
        account.setStatus("ACTIVE");
        account.setMfaRequired(false);
        account.setFailedLoginCount(0);
        account.setCreatedAt(java.time.Instant.now());
        account.setUpdatedAt(java.time.Instant.now());
        accountRepository.saveAndFlush(account);

        var login = mockMvc.perform(post("/api/v1/admin/auth/login")
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"java-admin@example.test\",\"password\":\"CorrectHorseBatteryStaple!\"}"))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("__Host-kh_admin_session"))
                .andReturn();
        var sessionCookie = login.getResponse().getCookie("__Host-kh_admin_session");
        var csrfCookie = login.getResponse().getCookie("kh_admin_csrf");
        assertNotNull(sessionCookie);
        assertNotNull(csrfCookie);

        mockMvc.perform(get("/api/v1/admin/auth/me").cookie(sessionCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("java-admin@example.test"));

        mockMvc.perform(post("/api/v1/admin/auth/logout").cookie(sessionCookie))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/admin/auth/logout").cookie(sessionCookie, csrfCookie).header("X-CSRF-Token", csrfCookie.getValue()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/admin/auth/me").cookie(sessionCookie))
                .andExpect(result -> assertTrue(result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));
    }
}
