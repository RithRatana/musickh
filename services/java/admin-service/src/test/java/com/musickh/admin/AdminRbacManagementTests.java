package com.musickh.admin;

import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.entity.AdminSessionEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.service.AdminCryptoService;
import com.musickh.admin.service.AdminStepUpService;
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
class AdminRbacManagementTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private DataSource dataSource;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private AdminAccountRepository accountRepository;
    @Autowired private AdminSessionRepository sessionRepository;
    @Autowired private AdminCryptoService adminCrypto;
    @Autowired private AdminStepUpService stepUpService;
    @Autowired private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setupV12() {
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator();
        populator.addScript(new ClassPathResource("db/migration/V9__admin_navigation_menu_30_groups.sql"));
        populator.addScript(new ClassPathResource("db/migration/V12__admin_teams_and_rbac_management.sql"));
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
        String rawSession = "rbac-sess-" + UUID.randomUUID();
        String csrf = "rbac-csrf-" + UUID.randomUUID();
        AdminSessionEntity session = new AdminSessionEntity();
        session.setId(UUID.randomUUID());
        session.setAdminId(adminId);
        session.setTokenHash(adminCrypto.sha256(rawSession));
        session.setCsrfTokenHash(adminCrypto.sha256(csrf));
        session.setSessionPurpose(AdminSessionEntity.SessionPurpose.ADMIN);
        session.setCreatedAt(Instant.now());
        session.setExpiresAt(Instant.now().plusSeconds(3600));
        sessionRepository.save(session);
        stepUpService.markVerified(session.getId());
        return new SessionTokens(adminId, rawSession, csrf);
    }

    @Test
    void enforcesRbacBoundariesForRolesTeamsAndAdminCreation() throws Exception {
        SessionTokens superAdmin = createSession("super-rbac@musickh.com", "SUPER_ADMIN",
                "admin.accounts.view", "admin.accounts.manage", "admin.roles.manage", "admin.audit.view");
        SessionTokens standardAdmin = createSession("std-rbac@musickh.com", "ADMIN",
                "admin.accounts.view", "admin.audit.view");

        // Standard ADMIN cannot create roles or create admins
        mockMvc.perform(post("/api/v1/admin/rbac/roles")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", standardAdmin.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", standardAdmin.csrfToken()))
                        .header("X-CSRF-Token", standardAdmin.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"roleKey\":\"ROGUE\",\"description\":\"Blocked\",\"permissionKeys\":[]}"))
                .andExpect(status().isForbidden());

        // SUPER_ADMIN can list seeded teams, create a role, and create a new MFA-required Admin
        mockMvc.perform(get("/api/v1/admin/rbac/teams")
                        .cookie(new jakarta.servlet.http.Cookie("kh_admin_session", superAdmin.sessionToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))));

        mockMvc.perform(post("/api/v1/admin/rbac/roles")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", superAdmin.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", superAdmin.csrfToken()))
                        .header("X-CSRF-Token", superAdmin.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"roleKey\":\"AUDITOR\",\"description\":\"Read-only Auditor\",\"permissionKeys\":[\"admin.audit.view\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roleKey").value("AUDITOR"));

        mockMvc.perform(post("/api/v1/admin/accounts/create")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", superAdmin.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", superAdmin.csrfToken()))
                        .header("X-CSRF-Token", superAdmin.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"new-auditor@musickh.com\",\"displayName\":\"New Auditor\",\"password\":\"StrongAuditorPass!2026\",\"roleKey\":\"AUDITOR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("new-auditor@musickh.com"))
                .andExpect(jsonPath("$.mfaRequired").value(true));

        // Self-suspension is blocked
        mockMvc.perform(patch("/api/v1/admin/accounts/" + superAdmin.adminId() + "/status")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", superAdmin.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", superAdmin.csrfToken()))
                        .header("X-CSRF-Token", superAdmin.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"status\":\"SUSPENDED\"}"))
                .andExpect(status().isForbidden());
    }
}
