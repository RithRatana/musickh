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

@SpringBootTest(properties = "ADMIN_MFA_ENCRYPTION_KEY=dGVzdC1hZG1pbi1tZmEta2V5LWZvci10ZXN0cw==")
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@ActiveProfiles("test")
class AdminAiModelRegistryTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private DataSource dataSource;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private AdminAccountRepository accountRepository;
    @Autowired private AdminSessionRepository sessionRepository;
    @Autowired private AdminCryptoService adminCrypto;
    @Autowired private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setupV14() {
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator();
        populator.addScript(new ClassPathResource("db/migration/V9__admin_navigation_menu_30_groups.sql"));
        populator.addScript(new ClassPathResource("db/migration/V13__admin_ai_governance.sql"));
        populator.addScript(new ClassPathResource("db/migration/V14__admin_ai_model_registry.sql"));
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
        String rawSession = "aimodels-sess-" + UUID.randomUUID();
        String csrf = "aimodels-csrf-" + UUID.randomUUID();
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
    void enforcesRbacAndProtectedHeritageModelRegistryFlow() throws Exception {
        SessionTokens viewerOnly = createSession("model-viewer@musickh.test", "MODEL_VIEWER", "admin.ai_models.view");
        SessionTokens manager = createSession("model-mgr@musickh.test", "SUPER_ADMIN",
                "admin.ai_models.view", "admin.ai_models.manage");

        // Viewer can list seeded heritage models, cannot register (403)
        mockMvc.perform(get("/api/v1/admin/ai-models")
                        .cookie(new jakarta.servlet.http.Cookie("kh_admin_session", viewerOnly.sessionToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(4))));

        mockMvc.perform(post("/api/v1/admin/ai-models")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", viewerOnly.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", viewerOnly.csrfToken()))
                        .header("X-CSRF-Token", viewerOnly.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"modelSlug":"unauthorized-model","displayName":"No","providerSlug":"suno","modelType":"MUSIC_GEN"}
                                """))
                .andExpect(status().isForbidden());

        // Manager can register a model, configure it, record a test, inspect performance, and license it
        mockMvc.perform(post("/api/v1/admin/ai-models")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", manager.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", manager.csrfToken()))
                        .header("X-CSRF-Token", manager.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"modelSlug":"khmer-ballad-v3","displayName":"Khmer Ballad v3","providerSlug":"musickh-core","modelType":"MUSIC_GEN","runtimeTarget":"GPU_WORKER","status":"ACTIVE","description":"Khmer ballad synthesis model"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.modelSlug").value("khmer-ballad-v3"));

        mockMvc.perform(post("/api/v1/admin/ai-models/configurations")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", manager.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", manager.csrfToken()))
                        .header("X-CSRF-Token", manager.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"modelSlug":"khmer-ballad-v3","temperature":0.65,"maxTokens":4096,"maxDurationSec":240,"concurrencyLimit":6,"timeoutMs":25000,"fallbackModelSlug":"khmer-ballad-v2"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.concurrencyLimit").value(6));

        mockMvc.perform(post("/api/v1/admin/ai-models/tests")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", manager.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", manager.csrfToken()))
                        .header("X-CSRF-Token", manager.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"testKey":"test-khmer-ballad-v3-lat","modelSlug":"khmer-ballad-v3","versionTag":"v3.0","testType":"LATENCY","latencyMs":1420,"successRate":0.98,"passed":true,"notes":"Healthy GPU inference"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passed").value(true));

        mockMvc.perform(get("/api/v1/admin/ai-models/performance")
                        .cookie(new jakarta.servlet.http.Cookie("kh_admin_session", manager.sessionToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.modelSlug=='khmer-ballad-v3')].testRuns", contains(1)));

        mockMvc.perform(post("/api/v1/admin/ai-models/licenses")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", manager.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", manager.csrfToken()))
                        .header("X-CSRF-Token", manager.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"modelSlug":"khmer-ballad-v3","licenseType":"PROPRIETARY","attributionRequired":true,"commercialAllowed":true,"usageRestrictions":"MusicKH Studio commercial tier"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.commercialAllowed").value(true));

        // Protected Khmer heritage singer models cannot be modified (403)
        mockMvc.perform(post("/api/v1/admin/ai-models")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", manager.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", manager.csrfToken()))
                        .header("X-CSRF-Token", manager.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"modelSlug":"sinn-sisamouth","displayName":"Override","providerSlug":"x","modelType":"VOCAL_CLONE"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/admin/ai-models/licenses")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", manager.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", manager.csrfToken()))
                        .header("X-CSRF-Token", manager.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"modelSlug":"keo-sarath","licenseType":"OPEN_WEIGHTS","attributionRequired":false,"commercialAllowed":true}
                                """))
                .andExpect(status().isForbidden());
    }
}
