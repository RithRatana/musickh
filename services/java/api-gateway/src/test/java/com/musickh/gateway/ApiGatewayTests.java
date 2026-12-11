package com.musickh.gateway;

import com.musickh.gateway.config.GatewayProperties;
import com.musickh.gateway.service.RedisRateLimiterService;
import com.sun.net.httpserver.HttpServer;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiGatewayTests {

    private static HttpServer mockLegacyApi;
    private static int mockPort;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private GatewayProperties gatewayProperties;

    @Autowired
    private RedisRateLimiterService rateLimiterService;

    @BeforeAll
    static void startMockLegacyApi() throws Exception {
        mockLegacyApi = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        mockPort = mockLegacyApi.getAddress().getPort();

        mockLegacyApi.createContext("/api/v1/health", ex -> {
            byte[] body = "{\"status\":\"ok\",\"source\":\"legacy-api\"}".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, body.length);
            try (OutputStream os = ex.getResponseBody()) { os.write(body); }
        });

        mockLegacyApi.createContext("/api/v1/auth/me", ex -> {
            String cookie = ex.getRequestHeaders().getFirst("Cookie");
            if (cookie != null && cookie.contains("kh_session=valid-user-token")) {
                byte[] body = "{\"id\":\"u-1\",\"role\":\"user\",\"csrf_token\":\"csrf-user-123\"}".getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(200, body.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(body); }
            } else {
                byte[] body = "{\"detail\":\"Session expired\"}".getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(401, body.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(body); }
            }
        });

        mockLegacyApi.createContext("/api/v1/admin/auth/me", ex -> {
            String cookie = ex.getRequestHeaders().getFirst("Cookie");
            if (cookie != null && cookie.contains("kh_admin_session=missing-rbac-token")) {
                byte[] body = "{\"id\":\"a-1\",\"role\":\"admin\",\"csrf_token\":\"csrf-admin-999\"}".getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(200, body.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(body); }
            } else if (cookie != null && cookie.contains("kh_admin_session=wrong-role-token")) {
                byte[] body = "{\"id\":\"a-1\",\"role\":\"user\",\"rbac_role\":\"super_admin\",\"csrf_token\":\"csrf-admin-999\"}".getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(200, body.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(body); }
            } else if (cookie != null && cookie.contains("kh_admin_session=valid-admin-token")) {
                byte[] body = "{\"id\":\"a-1\",\"role\":\"admin\",\"rbac_role\":\"admin\",\"csrf_token\":\"csrf-admin-999\"}".getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(200, body.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(body); }
            } else {
                byte[] body = "{\"detail\":\"Admin session expired\"}".getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(401, body.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(body); }
            }
        });

        mockLegacyApi.createContext("/api/v1/projects", ex -> {
            String corr = ex.getRequestHeaders().getFirst("X-Correlation-Id");
            byte[] body = ("{\"items\":[],\"echoCorr\":\"" + (corr == null ? "" : corr) + "\"}").getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, body.length);
            try (OutputStream os = ex.getResponseBody()) { os.write(body); }
        });

        mockLegacyApi.createContext("/api/v1/admin/overview", ex -> {
            byte[] body = "{\"total_users\":1,\"source\":\"legacy-admin\"}".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, body.length);
            try (OutputStream os = ex.getResponseBody()) { os.write(body); }
        });

        mockLegacyApi.createContext("/java/api/v1/admin/audit-logs", ex -> {
            String token = ex.getRequestHeaders().getFirst("X-Internal-Token");
            String actorId = ex.getRequestHeaders().getFirst("X-Actor-Id");
            String actorRole = ex.getRequestHeaders().getFirst("X-Actor-Role");
            String rbacRole = ex.getRequestHeaders().getFirst("X-Actor-Rbac-Role");
            String bodyText = "{\"hasDedicatedToken\":" + "test-admin-gateway-token".equals(token)
                    + ",\"actorId\":\"" + (actorId == null ? "" : actorId)
                    + "\",\"actorRole\":\"" + (actorRole == null ? "" : actorRole)
                    + "\",\"rbacRole\":\"" + (rbacRole == null ? "" : rbacRole) + "\"}";
            byte[] body = bodyText.getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, body.length);
            try (OutputStream os = ex.getResponseBody()) { os.write(body); }
        });

        mockLegacyApi.start();
    }

    @AfterAll
    static void stopMockLegacyApi() {
        if (mockLegacyApi != null) mockLegacyApi.stop(0);
    }

    @BeforeEach
    void configureTarget() {
        gatewayProperties.setLegacyApiBaseUrl("http://127.0.0.1:" + mockPort);
        gatewayProperties.setGeneralLimitPerMin(120);
        gatewayProperties.setAdminGatewayInternalToken("test-admin-gateway-token");
        gatewayProperties.setRouteOverrides(new LinkedHashMap<>());
        rateLimiterService.resetFallbackCounters();
    }

    @Test
    void statusAndReadyEndpointsWork() throws Exception {
        mockMvc.perform(get("/api/v1/gateway/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("api-gateway"));

        mockMvc.perform(get("/api/v1/gateway/ready"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.legacyUpstreamHealthy").value(true));
    }

    @Test
    void proxiesPublicLegacyHealthWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/health").header("X-Correlation-Id", "corr-health-1"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Correlation-Id", "corr-health-1"))
                .andExpect(jsonPath("$.source").value("legacy-api"));
    }

    @Test
    void rejectsUnauthenticatedAndExpiredSessions() throws Exception {
        mockMvc.perform(get("/api/v1/projects"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/projects").cookie(new Cookie("kh_session", "expired-token")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void enforcesStrictAdminVsUserCookieIsolation() throws Exception {
        // Customer cookie on Admin route -> 403 Forbidden
        mockMvc.perform(get("/api/v1/admin/overview").cookie(new Cookie("kh_session", "valid-user-token")))
                .andExpect(status().isForbidden());

        // Admin cookie on normal User route -> 403 Forbidden
        mockMvc.perform(get("/api/v1/projects").cookie(new Cookie("kh_admin_session", "valid-admin-token")))
                .andExpect(status().isForbidden());

        // Valid Admin cookie on Admin route -> 200 OK
        mockMvc.perform(get("/api/v1/admin/overview").cookie(new Cookie("kh_admin_session", "valid-admin-token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("legacy-admin"));
    }


    @Test
    void preservesLegacyAdminSessionsWithLeastPrivilegeRbacFallback() throws Exception {
        mockMvc.perform(get("/api/v1/admin/overview")
                        .cookie(new Cookie("kh_admin_session", "missing-rbac-token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("legacy-admin"));

        mockMvc.perform(get("/api/v1/admin/overview")
                        .cookie(new Cookie("kh_admin_session", "wrong-role-token")))
                .andExpect(status().isForbidden());
    }

    @Test
    void forwardsVerifiedAdminIdentityAndDedicatedTokenToOptInJavaRoute() throws Exception {
        gatewayProperties.setRouteOverrides(Map.of(
                "/api/v1/admin/audit-logs",
                "http://127.0.0.1:" + mockPort + "/java"
        ));

        mockMvc.perform(get("/api/v1/admin/audit-logs")
                        .cookie(new Cookie("kh_admin_session", "valid-admin-token"))
                        .header("X-Internal-Token", "attacker-token")
                        .header("X-Actor-Id", "attacker-id")
                        .header("X-Actor-Role", "super_admin")
                        .header("X-Actor-Rbac-Role", "super_admin"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasDedicatedToken").value(true))
                .andExpect(jsonPath("$.actorId").value("a-1"))
                .andExpect(jsonPath("$.actorRole").value("admin"))
                .andExpect(jsonPath("$.rbacRole").value("admin"));
    }

    @Test
    void enforcesCsrfOnCookieAuthenticatedMutations() throws Exception {
        // Missing CSRF -> 403
        mockMvc.perform(post("/api/v1/projects")
                        .cookie(new Cookie("kh_session", "valid-user-token"))
                        .contentType("application/json")
                        .content("{\"name\":\"Song 1\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("csrf_failed"));

        // Invalid CSRF -> 403
        mockMvc.perform(post("/api/v1/projects")
                        .cookie(new Cookie("kh_session", "valid-user-token"))
                        .header("X-CSRF-Token", "wrong-csrf")
                        .contentType("application/json")
                        .content("{\"name\":\"Song 1\"}"))
                .andExpect(status().isForbidden());

        // Valid session + valid CSRF -> 200 OK proxied with Correlation ID
        mockMvc.perform(post("/api/v1/projects")
                        .cookie(new Cookie("kh_session", "valid-user-token"))
                        .header("X-CSRF-Token", "csrf-user-123")
                        .header("X-Correlation-Id", "corr-proj-1")
                        .contentType("application/json")
                        .content("{\"name\":\"Song 1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.echoCorr").value("corr-proj-1"));
    }

    @Test
    void enforcesRateLimitingReturning429() throws Exception {
        gatewayProperties.setGeneralLimitPerMin(2);
        rateLimiterService.resetFallbackCounters();

        mockMvc.perform(get("/api/v1/health").header("X-Forwarded-For", "10.0.0.99")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/health").header("X-Forwarded-For", "10.0.0.99")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/health").header("X-Forwarded-For", "10.0.0.99"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "60"));
    }
}
