package com.musickh.aiorchestrator;

import com.musickh.aiorchestrator.service.DomainCoreService;
import com.musickh.aiorchestrator.service.ExternalBudgetGuardService;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AiOrchestratorServiceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private DomainCoreService domainCoreService;
    @Autowired private ExternalBudgetGuardService budgetGuard;

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/ai-orchestrator/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("ai-orchestrator-service"));
    }

    @Test
    void enforcesStudioVisibilityAndAtomicHardTenDollarCap() {
        assertTrue(domainCoreService.isEngineVisibleInStudio("ai-musickh"));
        assertFalse(domainCoreService.isEngineVisibleInStudio("google-lyria"));

        UUID userId = UUID.randomUUID();
        // Local AI MusicKH does not consume external USD budget
        var local = budgetGuard.reserveExternalBudget("ai-musickh", userId, "j-loc", "idem-loc-1", 0.0);
        assertEquals("LOCAL_EXEMPT", local.getStatus());

        // External spend up to $10.00 succeeds; exceeding $10.00 is rejected atomically
        budgetGuard.reserveExternalBudget("google-lyria", userId, "j-ext-1", "idem-ext-1", 6.00);
        budgetGuard.reserveExternalBudget("eleven-music", userId, "j-ext-2", "idem-ext-2", 4.00);
        assertThrows(IllegalStateException.class, () ->
                budgetGuard.reserveExternalBudget("google-lyria", userId, "j-ext-3", "idem-ext-3", 0.50));
        assertEquals(10.00, budgetGuard.getCommittedExternalUsd(), 0.001);
    }
}
