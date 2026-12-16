package com.musickh.analytics;

import com.musickh.analytics.service.ReadOnlyAnalyticsService;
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
class AnalyticsServiceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private ReadOnlyAnalyticsService analyticsService;

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("analytics-service"));
    }

    @Test
    void analyticsSummaryIsStrictlyReadOnly() {
        var summary = analyticsService.getPlatformSummary();
        assertEquals(true, summary.get("readOnlyEnforced"));
        assertEquals(true, summary.get("verifiedRevenueOnly"));
    }
}
