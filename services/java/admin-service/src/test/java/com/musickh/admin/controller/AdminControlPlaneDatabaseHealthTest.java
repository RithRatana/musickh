package com.musickh.admin.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminAiModelRepository;
import com.musickh.admin.repository.AuditLogRepository;
import com.musickh.admin.repository.StudioControlPlaneConfigRepository;
import com.musickh.admin.service.AdminCustomerBridgeService;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AdminControlPlaneDatabaseHealthTest {

    @Test
    void reportsQueryLatencyAndIdentifiesCachedResponses() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForMap(anyString())).thenReturn(Map.of(
                "db_name", "musickh_admin",
                "db_version", "PostgreSQL",
                "tbl_cnt", 17L));

        AdminControlPlaneController controller = new AdminControlPlaneController(
                mock(AdminAccountRepository.class),
                mock(AdminAiModelRepository.class),
                mock(AuditLogRepository.class),
                mock(StudioControlPlaneConfigRepository.class),
                jdbc,
                mock(StringRedisTemplate.class),
                new ObjectMapper(),
                mock(AdminCustomerBridgeService.class));

        Map<String, Object> freshResponse = controller.databaseHealth();
        Map<String, Object> cachedResponse = controller.databaseHealth();

        assertEquals(17L, freshResponse.get("public_tables_count"));
        assertInstanceOf(Number.class, freshResponse.get("query_latency_ms"));
        assertEquals(false, freshResponse.get("cache_hit"));
        assertEquals(true, cachedResponse.get("cache_hit"));
        assertEquals(false, freshResponse.get("cache_hit"));

        Map<String, Object> resources = controller.systemResources();
        assertInstanceOf(Number.class, resources.get("cpu_count"));
        assertInstanceOf(String.class, resources.get("java_version"));
        assertInstanceOf(Number.class, resources.get("memory_used_percent"));
        assertTrue(resources.containsKey("disk_used_percent"));
        assertTrue(resources.containsKey("uptime_seconds"));
        org.junit.jupiter.api.Assertions.assertTrue(resources.containsKey("host_memory_used_percent"));
        assertFalse(resources.containsKey("python_version"));
    }
}
