package com.musickh.auth;

import com.musickh.auth.service.DomainCoreService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthServiceTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private DomainCoreService domainCoreService;

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/auth/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("auth-service"))
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void enforcesEnvironmentScopedSuperAdminPolicy() {
        assertTrue(domainCoreService.isSuperAdminEligible("dev@rithratana.com", "local", "SUPER_ADMIN"));
        assertFalse(domainCoreService.isSuperAdminEligible("dev@rithratana.com", "production", "SUPER_ADMIN"));
        assertTrue(domainCoreService.isSuperAdminEligible("admin@rithratana.com", "production", "SUPER_ADMIN"));
        assertFalse(domainCoreService.isSuperAdminEligible("admin@rithratana.com", "local", "SUPER_ADMIN"));
        assertFalse(domainCoreService.isSuperAdminEligible("support@rithratana.com", "production", "SUPER_ADMIN"));
        assertFalse(domainCoreService.isSuperAdminEligible("dev@rithratana.com", "local", "USER"));
    }
}
