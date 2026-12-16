package com.musickh.admin;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.entity.AdminSessionEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.repository.AuditLogRepository;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.security.InternalServiceAuthFilter;
import com.musickh.admin.service.AdminCopyrightGatewayService;
import com.musickh.admin.service.AdminCryptoService;
import com.musickh.admin.service.AdminRbacGovernanceService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * End-to-end integration & security tests for AdminCopyrightController +
 * AdminCopyrightGatewayService using a real local HTTP upstream stub.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminCopyrightControllerTests {
    private static final UUID PROTECTED_VOICE_ID = UUID.fromString("0f2a6bf3-8ca4-4cc6-8df8-6da6cdd86501");

    private static HttpServer upstreamServer;
    private static final AtomicInteger upstreamCallCount = new AtomicInteger(0);
    private static final AtomicReference<String> lastInternalToken = new AtomicReference<>();
    private static final AtomicReference<String> lastActorEmail = new AtomicReference<>();

    @BeforeAll
    static void startUpstream() throws IOException {
        upstreamServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        upstreamServer.createContext("/api/v1/internal/copyright/takedowns", AdminCopyrightControllerTests::handleUpstream);
        upstreamServer.start();
    }

    @AfterAll
    static void stopUpstream() {
        if (upstreamServer != null) {
            upstreamServer.stop(0);
        }
    }

    @DynamicPropertySource
    static void registerProperties(DynamicPropertyRegistry registry) {
        registry.add("musickh.copyright.upstream-base-url",
                () -> "http://127.0.0.1:" + upstreamServer.getAddress().getPort());
    }

    private static void handleUpstream(HttpExchange exchange) throws IOException {
        upstreamCallCount.incrementAndGet();
        String token = exchange.getRequestHeaders().getFirst(InternalServiceAuthFilter.TOKEN_HEADER);
        lastInternalToken.set(token);
        lastActorEmail.set(exchange.getRequestHeaders().getFirst("X-Admin-Actor-Email"));

        if (!"test-internal-token".equals(token)) {
            writeJson(exchange, 403, "{\"detail\":\"Invalid internal service token.\"}");
            return;
        }

        String path = exchange.getRequestURI().getPath();
        String method = exchange.getRequestMethod();
        if ("GET".equals(method) && path.equals("/api/v1/internal/copyright/takedowns")) {
            String query = exchange.getRequestURI().getQuery();
            String status = (query != null && query.contains("status_filter=received")) ? "received" : "under_review";
            writeJson(exchange, 200,
                    "{\"items\":[{\"id\":\"11111111-1111-1111-1111-111111111111\",\"reporter_name\":\"Rights Holder\","
                            + "\"reporter_email\":\"rights@example.com\",\"target_type\":\"voice_model\","
                            + "\"target_reference\":\"custom-voice\",\"status\":\"" + status + "\","
                            + "\"target_voice_is_protected\":false}]}");
            return;
        }
        if ("GET".equals(method) && path.startsWith("/api/v1/internal/copyright/takedowns/")) {
            String id = path.substring("/api/v1/internal/copyright/takedowns/".length());
            writeJson(exchange, 200,
                    "{\"id\":\"" + id + "\",\"status\":\"received\",\"claim\":\"Unauthorized use claim\"}");
            return;
        }
        if ("POST".equals(method) && path.endsWith("/review")) {
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            if (body.contains(PROTECTED_VOICE_ID.toString())) {
                writeJson(exchange, 403, "{\"detail\":\"Protected voice models cannot be deactivated via takedown.\"}");
                return;
            }
            String id = path.substring("/api/v1/internal/copyright/takedowns/".length(), path.length() - "/review".length());
            String decision = body.contains("\"rejected\"") ? "rejected"
                    : body.contains("\"actioned\"") ? "actioned" : "under_review";
            writeJson(exchange, 200, "{\"takedown_id\":\"" + id + "\",\"status\":\"" + decision + "\",\"action_taken\":null}");
            return;
        }
        writeJson(exchange, 404, "{\"detail\":\"Not found\"}");
    }

    private static void writeJson(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        try (var os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private AdminAccountRepository accountRepository;
    @Autowired private AdminSessionRepository sessionRepository;
    @Autowired private AuditLogRepository auditLogRepository;
    @Autowired private AdminCryptoService cryptoService;
    @Autowired private AdminRbacGovernanceService governanceService;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ObjectMapper objectMapper;

    @BeforeEach
    void resetCounters() {
        upstreamCallCount.set(0);
        lastInternalToken.set(null);
        lastActorEmail.set(null);
    }

    private record SessionTokens(AdminAccountEntity account, Cookie sessionCookie, Cookie csrfCookie, String csrfValue) {}

    private SessionTokens createAdminWithSession(String roleKey) {
        var account = new AdminAccountEntity();
        account.setId(UUID.randomUUID());
        account.setEmail("copyright-" + UUID.randomUUID() + "@example.test");
        account.setDisplayName("Copyright Admin");
        account.setPasswordHash("$2a$10$dummyhashfordatabasetests012345678901234567890123456");
        account.setStatus("ACTIVE");
        account.setMfaRequired(false);
        account.setFailedLoginCount(0);
        account.setCreatedAt(Instant.now());
        account.setUpdatedAt(Instant.now());
        accountRepository.saveAndFlush(account);

        UUID roleId = jdbc.query(
                "SELECT id FROM admin_roles WHERE role_key = ?",
                rs -> rs.next() ? (UUID) rs.getObject(1) : null,
                roleKey
        );
        if (roleId == null) {
            roleId = UUID.randomUUID();
            jdbc.update(
                    "INSERT INTO admin_roles(id, role_key, description, is_system_role, is_active) VALUES (?, ?, ?, TRUE, TRUE)",
                    roleId, roleKey, "Test " + roleKey
            );
        }
        jdbc.update("INSERT INTO admin_account_roles(admin_id, role_id) VALUES (?, ?)", account.getId(), roleId);

        String rawSession = cryptoService.randomToken();
        String rawCsrf = cryptoService.randomToken();
        var session = new AdminSessionEntity();
        session.setId(UUID.randomUUID());
        session.setAdminId(account.getId());
        session.setTokenHash(cryptoService.sha256(rawSession));
        session.setCsrfTokenHash(cryptoService.sha256(rawCsrf));
        session.setExpiresAt(Instant.now().plusSeconds(3600));
        session.setCreatedAt(Instant.now());
        session.setSessionPurpose(AdminSessionEntity.SessionPurpose.ADMIN);
        sessionRepository.saveAndFlush(session);

        return new SessionTokens(
                account,
                new Cookie("__Host-kh_admin_session", rawSession),
                new Cookie("kh_admin_csrf", rawCsrf),
                rawCsrf
        );
    }

    @Test
    void unauthenticatedAndCustomerSessionCannotAccessAdminCopyrightEndpoints() throws Exception {
        UUID takedownId = UUID.randomUUID();

        // Unauthenticated
        mockMvc.perform(get("/api/v1/admin/copyright/takedowns"))
                .andExpect(status().isForbidden());

        // Customer kh_session cookie must NEVER authenticate Admin endpoints
        Cookie customerCookie = new Cookie("kh_session", "customer-jwt-token");
        mockMvc.perform(get("/api/v1/admin/copyright/takedowns").cookie(customerCookie))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/admin/copyright/takedowns/{id}/review", takedownId)
                        .cookie(customerCookie)
                        .contentType(APPLICATION_JSON)
                        .content("{\"status\":\"rejected\",\"review_notes\":\"attempt\"}"))
                .andExpect(status().isForbidden());

        assertEquals(0, upstreamCallCount.get(), "Blocked requests must never reach upstream gateway");
    }

    @Test
    void authenticatedAdminCanListAndViewTakedownDetailsThroughInternalGateway() throws Exception {
        var session = createAdminWithSession("ADMIN");
        UUID takedownId = UUID.randomUUID();

        mockMvc.perform(get("/api/v1/admin/copyright/takedowns")
                        .param("status_filter", "received")
                        .cookie(session.sessionCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].id").value("11111111-1111-1111-1111-111111111111"))
                .andExpect(jsonPath("$.items[0].status").value("received"));

        assertEquals("test-internal-token", lastInternalToken.get());
        assertEquals(session.account().getEmail(), lastActorEmail.get());

        mockMvc.perform(get("/api/v1/admin/copyright/takedowns/{id}", takedownId)
                        .cookie(session.sessionCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(takedownId.toString()))
                .andExpect(jsonPath("$.claim").value("Unauthorized use claim"));

        // Invalid status filter rejected with 400 before hitting upstream
        int callsBefore = upstreamCallCount.get();
        mockMvc.perform(get("/api/v1/admin/copyright/takedowns")
                        .param("status_filter", "invalid_status")
                        .cookie(session.sessionCookie()))
                .andExpect(status().isBadRequest());
        assertEquals(callsBefore, upstreamCallCount.get());
    }

    @Test
    void reviewRequiresCsrfAndValidatesStatusAndRecordsImmutableAudit() throws Exception {
        var session = createAdminWithSession("SUPER_ADMIN");
        UUID takedownId = UUID.randomUUID();

        // Missing CSRF token -> 403
        mockMvc.perform(post("/api/v1/admin/copyright/takedowns/{id}/review", takedownId)
                        .cookie(session.sessionCookie())
                        .contentType(APPLICATION_JSON)
                        .content("{\"status\":\"under_review\",\"review_notes\":\"Checking\"}"))
                .andExpect(status().isForbidden());

        // Invalid status -> 400
        mockMvc.perform(post("/api/v1/admin/copyright/takedowns/{id}/review", takedownId)
                        .cookie(session.sessionCookie(), session.csrfCookie())
                        .header("X-CSRF-Token", session.csrfValue())
                        .contentType(APPLICATION_JSON)
                        .content("{\"status\":\"approved_invalid\"}"))
                .andExpect(status().isBadRequest());

        assertEquals(0, upstreamCallCount.get());

        // Valid decisions: under_review, actioned, rejected
        for (String decision : List.of("under_review", "actioned", "rejected")) {
            mockMvc.perform(post("/api/v1/admin/copyright/takedowns/{id}/review", takedownId)
                            .cookie(session.sessionCookie(), session.csrfCookie())
                            .header("X-CSRF-Token", session.csrfValue())
                            .contentType(APPLICATION_JSON)
                            .content("{\"status\":\"" + decision + "\",\"review_notes\":\"Reviewed: " + decision + "\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.takedown_id").value(takedownId.toString()))
                    .andExpect(jsonPath("$.status").value(decision));
        }

        var logs = auditLogRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 20)).getContent();
        var matching = logs.stream()
                .filter(l -> "copyright.takedown_review".equals(l.getAction()) && takedownId.toString().equals(l.getTargetId()))
                .toList();
        assertEquals(3, matching.size());
        for (var log : matching) {
            assertEquals(session.account().getId(), log.getActorAdminId());
            assertTrue(governanceService.isAuditIntegrityValid(log), "Audit SHA-256 integrity must be valid");
        }
    }

    @Test
    void protectedVoiceBlockFromUpstreamPropagates403WithoutAuditSuccess() throws Exception {
        var session = createAdminWithSession("SUPER_ADMIN");
        UUID takedownId = UUID.randomUUID();

        mockMvc.perform(post("/api/v1/admin/copyright/takedowns/{id}/review", takedownId)
                        .cookie(session.sessionCookie(), session.csrfCookie())
                        .header("X-CSRF-Token", session.csrfValue())
                        .contentType(APPLICATION_JSON)
                        .content("{\"status\":\"actioned\",\"deactivate_voice_model_id\":\"" + PROTECTED_VOICE_ID + "\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Protected voice models cannot be deactivated via takedown."));

        var logs = auditLogRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 20)).getContent();
        assertTrue(logs.stream().noneMatch(l -> takedownId.toString().equals(l.getTargetId())));
    }

    @Test
    void unconfiguredGatewayFailsClosedWith503() {
        var unconfigured = new AdminCopyrightGatewayService("", "", 2000, 2000, objectMapper);
        var actor = new AdminPrincipal(UUID.randomUUID(), "admin@example.test", "Admin", "ADMIN", Set.of(), UUID.randomUUID(), AdminSessionEntity.SessionPurpose.ADMIN);
        var ex = assertThrows(ResponseStatusException.class, () -> unconfigured.listTakedowns(null, null, actor));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatusCode());
    }
}
