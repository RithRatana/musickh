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
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "ADMIN_MFA_ENCRYPTION_KEY=dGVzdC1hZG1pbi1tZmEta2V5LWZvci10ZXN0cw==")
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@ActiveProfiles("test")
class AdminNavigationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private DataSource dataSource;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private AdminAccountRepository accountRepository;
    @Autowired private AdminSessionRepository sessionRepository;
    @Autowired private AdminCryptoService adminCrypto;
    @Autowired private PasswordEncoder passwordEncoder;

    @BeforeEach
    void seedMigrationAndRbac() {
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator();
        populator.addScript(new ClassPathResource("db/migration/V9__admin_navigation_menu_30_groups.sql"));
        populator.addScript(new ClassPathResource("db/migration/V10__admin_executive_dashboard_routes.sql"));
        populator.addScript(new ClassPathResource("db/migration/V11__admin_user_management_routes.sql"));
        populator.addScript(new ClassPathResource("db/migration/V12__admin_teams_and_rbac_management.sql"));
        populator.execute(dataSource);
    }

    private SessionTokens createAdminSession(String email, String roleKey, String... permissions) {
        UUID adminId = UUID.randomUUID();
        AdminAccountEntity account = new AdminAccountEntity();
        account.setId(adminId);
        account.setEmail(email);
        account.setDisplayName(roleKey + " User");
        account.setPasswordHash(passwordEncoder.encode("StrongAdminPass!2026"));
        account.setStatus("ACTIVE");
        account.setMfaRequired(false);
        account.setCreatedAt(Instant.now());
        account.setUpdatedAt(Instant.now());
        accountRepository.save(account);

        UUID roleId = jdbc.query(
                "SELECT id FROM admin_roles WHERE role_key = ?",
                (rs, n) -> UUID.fromString(rs.getString(1)),
                roleKey
        ).stream().findFirst().orElseGet(() -> {
            UUID created = UUID.randomUUID();
            jdbc.update("INSERT INTO admin_roles (id, role_key, description, is_system_role) VALUES (?, ?, ?, TRUE)",
                    created, roleKey, roleKey);
            return created;
        });

        jdbc.update("INSERT INTO admin_account_roles (admin_id, role_id) VALUES (?, ?)", adminId, roleId);
        for (String permKey : permissions) {
            UUID permId = jdbc.query(
                    "SELECT id FROM admin_permissions WHERE permission_key = ?",
                    (rs, n) -> UUID.fromString(rs.getString(1)),
                    permKey
            ).stream().findFirst().orElseGet(() -> {
                UUID created = UUID.randomUUID();
                jdbc.update("INSERT INTO admin_permissions (id, permission_key, description) VALUES (?, ?, ?)",
                        created, permKey, permKey);
                return created;
            });
            Integer count = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM admin_role_permissions WHERE role_id = ? AND permission_id = ?",
                    Integer.class, roleId, permId);
            if (count == null || count == 0) {
                jdbc.update("INSERT INTO admin_role_permissions (role_id, permission_id) VALUES (?, ?)", roleId, permId);
            }
        }

        String rawSession = "nav-sess-" + UUID.randomUUID();
        String csrfToken = "nav-csrf-" + UUID.randomUUID();
        AdminSessionEntity session = new AdminSessionEntity();
        session.setId(UUID.randomUUID());
        session.setAdminId(adminId);
        session.setTokenHash(adminCrypto.sha256(rawSession));
        session.setCsrfTokenHash(adminCrypto.sha256(csrfToken));
        session.setSessionPurpose(AdminSessionEntity.SessionPurpose.ADMIN);
        session.setCreatedAt(Instant.now());
        session.setExpiresAt(Instant.now().plusSeconds(3600));
        sessionRepository.save(session);
        return new SessionTokens(rawSession, csrfToken);
    }

    private record SessionTokens(String sessionToken, String csrfToken) {}

    @Test
    void v9MigrationSeedsExactly30BilingualGroupsIdempotently() {
        // Re-execute V9 to prove idempotency
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator();
        populator.addScript(new ClassPathResource("db/migration/V9__admin_navigation_menu_30_groups.sql"));
        populator.execute(dataSource);

        Integer groupCount = jdbc.queryForObject("SELECT COUNT(*) FROM admin_navigation_groups", Integer.class);
        Integer kmGroupTrans = jdbc.queryForObject(
                "SELECT COUNT(*) FROM admin_navigation_translations WHERE resource_type = 'GROUP' AND locale = 'km'",
                Integer.class);
        Integer enGroupTrans = jdbc.queryForObject(
                "SELECT COUNT(*) FROM admin_navigation_translations WHERE resource_type = 'GROUP' AND locale = 'en'",
                Integer.class);

        assertEquals(30, groupCount);
        assertEquals(30, kmGroupTrans);
        assertEquals(30, enGroupTrans);
    }

    @Test
    void navigationMeEnforcesAuthRbacAndReturns30GroupsForSuperAdmin() throws Exception {
        mockMvc.perform(get("/api/v1/admin/navigation/me"))
                .andExpect(status().isForbidden());

        SessionTokens superTokens = createAdminSession("super-nav@musickh.com", "SUPER_ADMIN", "admin.navigation.manage");
        mockMvc.perform(get("/api/v1/admin/navigation/me")
                        .cookie(new jakarta.servlet.http.Cookie("kh_admin_session", superTokens.sessionToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("SUPER_ADMIN"))
                .andExpect(jsonPath("$.groups", hasSize(30)))
                .andExpect(jsonPath("$.groups[0].groupKey").value("executive-dashboard"))
                .andExpect(jsonPath("$.groups[0].translations.km.label").value("ផ្ទាំងគ្រប់គ្រងប្រតិបត្តិការ"))
                .andExpect(jsonPath("$.groups[0].translations.en.label").value("Executive Dashboard"))
                .andExpect(jsonPath("$.groups[0].items", hasSize(6)))
                .andExpect(jsonPath("$.groups[0].items[0].route").value("/dashboard"))
                .andExpect(jsonPath("$.groups[0].items[1].route").value("/dashboard/system-statistics"))
                .andExpect(jsonPath("$.groups[0].items[2].route").value("/dashboard/user-activity"))
                .andExpect(jsonPath("$.groups[0].items[3].route").value("/dashboard/ai-service-status"))
                .andExpect(jsonPath("$.groups[0].items[4].route").value("/dashboard/server-status"))
                .andExpect(jsonPath("$.groups[0].items[5].route").value("/dashboard/recent-activities"))
                .andExpect(jsonPath("$.groups[1].groupKey").value("user-management"))
                .andExpect(jsonPath("$.groups[1].translations.km.label").value("គ្រប់គ្រងអ្នកប្រើប្រាស់ និងអតិថិជន"))
                .andExpect(jsonPath("$.groups[1].items", hasSize(8)))
                .andExpect(jsonPath("$.groups[1].items[0].route").value("/users"))
                .andExpect(jsonPath("$.groups[1].items[7].route").value("/users/sessions"))
                .andExpect(jsonPath("$.groups[2].groupKey").value("admin-rbac"))
                .andExpect(jsonPath("$.groups[2].items", hasSize(7)))
                .andExpect(jsonPath("$.groups[2].items[0].route").value("/admin-management"))
                .andExpect(jsonPath("$.groups[2].items[6].route").value("/admin-management/account-status"));

        // Standard ADMIN without admin.roles.manage / admin.navigation.manage cannot see admin-menu-management or manage groups
        SessionTokens adminTokens = createAdminSession("ops-nav@musickh.com", "ADMIN", "admin.accounts.view", "admin.audit.view");
        mockMvc.perform(get("/api/v1/admin/navigation/groups")
                        .cookie(new jakarta.servlet.http.Cookie("kh_admin_session", adminTokens.sessionToken())))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/admin/navigation/groups/10000000-0000-4000-8000-000000000001")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", adminTokens.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", adminTokens.csrfToken()))
                        .header("X-CSRF-Token", adminTokens.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"isActive\":false}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void superAdminCanUpdateGroupAndAuditLogIsRecorded() throws Exception {
        SessionTokens superTokens = createAdminSession("super-edit@musickh.com", "SUPER_ADMIN", "admin.navigation.manage");

        mockMvc.perform(patch("/api/v1/admin/navigation/groups/10000000-0000-4000-8000-000000000001")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", superTokens.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", superTokens.csrfToken()))
                        .header("X-CSRF-Token", superTokens.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"sortOrder\":1,\"isActive\":true,\"labelKm\":\"ផ្ទាំងគ្រប់គ្រងប្រតិបត្តិការ\",\"labelEn\":\"Executive Dashboard\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groupKey").value("executive-dashboard"))
                .andExpect(jsonPath("$.translations.km.label").value("ផ្ទាំងគ្រប់គ្រងប្រតិបត្តិការ"));

        mockMvc.perform(get("/api/v1/admin/navigation/audit-logs")
                        .cookie(new jakarta.servlet.http.Cookie("kh_admin_session", superTokens.sessionToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].action").value("NAV_GROUP_UPDATED"))
                .andExpect(jsonPath("$[0].resourceType").value("GROUP"));
    }
}
