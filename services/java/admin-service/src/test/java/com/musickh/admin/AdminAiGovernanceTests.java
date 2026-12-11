package com.musickh.admin;

import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.entity.AdminSessionEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.service.AdminCryptoService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@ActiveProfiles("test")
class AdminAiGovernanceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private DataSource dataSource;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private AdminAccountRepository accountRepository;
    @Autowired private AdminSessionRepository sessionRepository;
    @Autowired private AdminCryptoService adminCrypto;
    @Autowired private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setupV13() {
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator();
        populator.addScript(new ClassPathResource("db/migration/V9__admin_navigation_menu_30_groups.sql"));
        populator.addScript(new ClassPathResource("db/migration/V13__admin_ai_governance.sql"));
        populator.execute(dataSource);
    }

    private record SessionTokens(UUID adminId, String sessionToken, String csrfToken) {}

    private SessionTokens createSession(String email, String roleKey, String... perms) {
        UUID adminId = UUID.randomUUID();
        AdminAccountEntity account = new AdminAccountEntity();
        account.setId(adminId);
        account.setEmail(email);
        account.setDisplayName(roleKey);
        account.setPasswordHash(passwordEncoder.encode("StrongAdminPass!2026"));
        account.setStatus("ACTIVE");
        account.setMfaRequired(true);
        account.setCreatedAt(Instant.now());
        account.setUpdatedAt(Instant.now());
        accountRepository.save(account);

        UUID roleId = jdbc.query("SELECT id FROM admin_roles WHERE role_key = ?",
                (rs, n) -> UUID.fromString(rs.getString(1)), roleKey).stream().findFirst().orElseGet(() -> {
            UUID id = UUID.randomUUID();
            jdbc.update("INSERT INTO admin_roles (id, role_key, description, is_system_role) VALUES (?, ?, ?, TRUE)", id, roleKey, roleKey);
            return id;
        });
        jdbc.update("INSERT INTO admin_account_roles (admin_id, role_id) VALUES (?, ?)", adminId, roleId);
        for (String perm : perms) {
            UUID permId = jdbc.query("SELECT id FROM admin_permissions WHERE permission_key = ?",
                    (rs, n) -> UUID.fromString(rs.getString(1)), perm).stream().findFirst().orElseGet(() -> {
                UUID id = UUID.randomUUID();
                jdbc.update("INSERT INTO admin_permissions (id, permission_key, description) VALUES (?, ?, ?)", id, perm, perm);
                return id;
            });
            Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM admin_role_permissions WHERE role_id = ? AND permission_id = ?",
                    Integer.class, roleId, permId);
            if (count == null || count == 0) {
                jdbc.update("INSERT INTO admin_role_permissions (role_id, permission_id) VALUES (?, ?)", roleId, permId);
            }
        }
        String rawSession = "aigov-sess-" + UUID.randomUUID();
        String csrf = "aigov-csrf-" + UUID.randomUUID();
        AdminSessionEntity session = new AdminSessionEntity();
        session.setId(UUID.randomUUID());
        session.setAdminId(adminId);
        session.setTokenHash(adminCrypto.sha256(rawSession));
        session.setCsrfTokenHash(adminCrypto.sha256(csrf));
        session.setSessionPurpose(AdminSessionEntity.SessionPurpose.ADMIN);
        session.setCreatedAt(Instant.now());
        session.setExpiresAt(Instant.now().plusSeconds(3600));
        sessionRepository.save(session);
        return new SessionTokens(adminId, rawSession, csrf);
    }

    @Test
    void enforcesRbacAndProtectedHeritageSingerImmutability() throws Exception {
        SessionTokens viewerOnly = createSession("viewer@musickh.test", "VIEWER_ONLY", "admin.ai_governance.view");
        SessionTokens governor = createSession("governor@musickh.test", "SUPER_ADMIN",
                "admin.ai_governance.view", "admin.ai_governance.manage");

        // Viewer can read overview, cannot mutate policy (403)
        mockMvc.perform(get("/api/v1/admin/ai-governance/overview")
                        .cookie(new jakarta.servlet.http.Cookie("kh_admin_session", viewerOnly.sessionToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalPolicies", greaterThanOrEqualTo(3)))
                .andExpect(jsonPath("$.protectedHeritageModels", greaterThanOrEqualTo(4)));

        mockMvc.perform(post("/api/v1/admin/ai-governance/policies")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", viewerOnly.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", viewerOnly.csrfToken()))
                        .header("X-CSRF-Token", viewerOnly.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"policyKey":"test-policy","title":"Test","category":"SAFETY","enforcementMode":"AUDIT"}
                                """))
                .andExpect(status().isForbidden());

        // Governor can create policy, record evaluation, record output quality, and register non-heritage model
        mockMvc.perform(post("/api/v1/admin/ai-governance/policies")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", governor.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", governor.csrfToken()))
                        .header("X-CSRF-Token", governor.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"policyKey":"khmer-bpm-consistency","title":"Khmer Tempo Guardrail","category":"PROVIDER_ROUTING","enforcementMode":"AUDIT","description":"Checks BPM drift","isActive":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.policyKey").value("khmer-bpm-consistency"))
                .andExpect(jsonPath("$.version").value(1));

        mockMvc.perform(post("/api/v1/admin/ai-governance/evaluations")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", governor.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", governor.csrfToken()))
                        .header("X-CSRF-Token", governor.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"evaluationKey":"eval-khmer-v1","modelIdentifier":"khmer-synth-v2","providerSlug":"suno-proxy","benchmarkSuite":"KHMER_VOCAL","score":0.91,"passThreshold":0.80,"sampleCount":48,"notes":"Strong Khmer syllable clarity"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PASSED"));

        mockMvc.perform(post("/api/v1/admin/ai-governance/output-quality")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", governor.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", governor.csrfToken()))
                        .header("X-CSRF-Token", governor.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"jobReference":"job-8821","modelIdentifier":"khmer-synth-v2","providerSlug":"suno-proxy","qualityScore":0.89,"khmerPronunciationScore":0.92,"artifactSeverity":"NONE","reviewStatus":"APPROVED","reviewerNotes":"Clean mix"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewStatus").value("APPROVED"));

        mockMvc.perform(post("/api/v1/admin/ai-governance/model-versions")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", governor.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", governor.csrfToken()))
                        .header("X-CSRF-Token", governor.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"modelSlug":"khmer-synth-pro","versionTag":"v2.1.0","providerSlug":"musickh-core","lifecycleStage":"CANARY","changelog":"Improved Khmer ballad phrasing"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lifecycleStage").value("CANARY"));

        // Protected Khmer heritage singer models cannot be modified (403)
        mockMvc.perform(post("/api/v1/admin/ai-governance/model-versions")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", governor.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", governor.csrfToken()))
                        .header("X-CSRF-Token", governor.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"modelSlug":"sinn-sisamouth","versionTag":"v2.0.0","providerSlug":"musickh-vocal-core","lifecycleStage":"DEPRECATED","changelog":"Attempted override"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/admin/ai-governance/model-versions/72000000-0000-4000-8000-000000000001/stage")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", governor.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", governor.csrfToken()))
                        .header("X-CSRF-Token", governor.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"lifecycleStage":"DEPRECATED"}
                                """))
                .andExpect(status().isForbidden());
    }
}
