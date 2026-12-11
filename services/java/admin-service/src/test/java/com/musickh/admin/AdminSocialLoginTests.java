package com.musickh.admin;

import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.entity.AdminMfaFactorEntity;
import com.musickh.admin.entity.AdminSessionEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminMfaFactorRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.service.AdminCryptoService;
import com.musickh.admin.service.AdminSocialLoginService;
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

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import javax.sql.DataSource;
import java.nio.ByteBuffer;
import java.time.Instant;
import java.util.UUID;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "ADMIN_MFA_ENCRYPTION_KEY=dGVzdC1hZG1pbi1tZmEta2V5LWZvci10ZXN0cw==")
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@ActiveProfiles("test")
class AdminSocialLoginTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private DataSource dataSource;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private AdminAccountRepository accountRepository;
    @Autowired private AdminSessionRepository sessionRepository;
    @Autowired private AdminMfaFactorRepository mfaFactorRepository;
    @Autowired private AdminCryptoService adminCrypto;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private AdminSocialLoginService socialLoginService;

    @BeforeEach
    void setupV15() {
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator();
        populator.addScript(new ClassPathResource("db/migration/V9__admin_navigation_menu_30_groups.sql"));
        populator.addScript(new ClassPathResource("db/migration/V12__admin_teams_and_rbac_management.sql"));
        populator.addScript(new ClassPathResource("db/migration/V15__admin_social_login_navigation.sql"));
        populator.execute(dataSource);
        socialLoginService.evictCache();
    }

    private record SessionTokens(UUID adminId, String sessionToken, String csrfToken, String totpSecret) {}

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

        String totpSecret = adminCrypto.generateTotpSecret();
        AdminMfaFactorEntity factor = new AdminMfaFactorEntity();
        factor.setId(UUID.randomUUID());
        factor.setAdminId(adminId);
        factor.setFactorType("TOTP");
        factor.setSecretCiphertext(adminCrypto.encryptMfaSecret(totpSecret));
        factor.setEnrolledAt(Instant.now());
        mfaFactorRepository.save(factor);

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
        String rawSession = "social-sess-" + UUID.randomUUID();
        String csrf = "social-csrf-" + UUID.randomUUID();
        AdminSessionEntity session = new AdminSessionEntity();
        session.setId(UUID.randomUUID());
        session.setAdminId(adminId);
        session.setTokenHash(adminCrypto.sha256(rawSession));
        session.setCsrfTokenHash(adminCrypto.sha256(csrf));
        session.setSessionPurpose(AdminSessionEntity.SessionPurpose.ADMIN);
        session.setCreatedAt(Instant.now());
        session.setExpiresAt(Instant.now().plusSeconds(3600));
        sessionRepository.save(session);
        return new SessionTokens(adminId, rawSession, csrf, totpSecret);
    }

    private static String generateTotp(String base32Secret) throws Exception {
        byte[] key = decodeBase32(base32Secret);
        long step = Instant.now().getEpochSecond() / 30L;
        byte[] msg = ByteBuffer.allocate(8).putLong(step).array();
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(key, "HmacSHA1"));
        byte[] hash = mac.doFinal(msg);
        int offset = hash[hash.length - 1] & 0x0F;
        int binary = ((hash[offset] & 0x7F) << 24)
                | ((hash[offset + 1] & 0xFF) << 16)
                | ((hash[offset + 2] & 0xFF) << 8)
                | (hash[offset + 3] & 0xFF);
        return String.format("%06d", binary % 1_000_000);
    }

    private static byte[] decodeBase32(String input) {
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        String clean = input.trim().toUpperCase().replace("=", "");
        byte[] out = new byte[(clean.length() * 5) / 8];
        int buffer = 0, bitsLeft = 0, idx = 0;
        for (char c : clean.toCharArray()) {
            int val = alphabet.indexOf(c);
            if (val < 0) continue;
            buffer = (buffer << 5) | val;
            bitsLeft += 5;
            if (bitsLeft >= 8) {
                out[idx++] = (byte) ((buffer >> (bitsLeft - 8)) & 0xFF);
                bitsLeft -= 8;
            }
        }
        return out;
    }

    @Test
    void enforcesRbacFreshMfaAndPersistsSocialLoginSettings() throws Exception {
        SessionTokens viewer = createSession("social-viewer@musickh.test", "VIEWER", "admin.accounts.view");
        SessionTokens superAdmin = createSession("social-super@musickh.test", "SUPER_ADMIN",
                "admin.roles.manage", "admin.accounts.view");

        // Viewer cannot update (403)
        mockMvc.perform(put("/api/v1/admin/auth-settings/social-login")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", viewer.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", viewer.csrfToken()))
                        .header("X-CSRF-Token", viewer.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"google":{"enabled":false,"showButton":false,"allowLogin":false,"allowSignUp":false},"apple":{"enabled":true,"showButton":true,"allowLogin":true,"allowSignUp":true},"reason":"Unauthorized"}
                                """))
                .andExpect(status().isForbidden());

        // SuperAdmin without fresh MFA fails (403)
        mockMvc.perform(put("/api/v1/admin/auth-settings/social-login")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", superAdmin.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", superAdmin.csrfToken()))
                        .header("X-CSRF-Token", superAdmin.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"google":{"enabled":true,"showButton":true,"allowLogin":true,"allowSignUp":false},"apple":{"enabled":false,"showButton":false,"allowLogin":false,"allowSignUp":false},"reason":"Missing MFA"}
                                """))
                .andExpect(status().isForbidden());

        // SuperAdmin with valid fresh TOTP succeeds and updates public availability
        String totp = generateTotp(superAdmin.totpSecret());
        mockMvc.perform(put("/api/v1/admin/auth-settings/social-login")
                        .cookie(
                                new jakarta.servlet.http.Cookie("kh_admin_session", superAdmin.sessionToken()),
                                new jakarta.servlet.http.Cookie("kh_admin_csrf", superAdmin.csrfToken()))
                        .header("X-CSRF-Token", superAdmin.csrfToken())
                        .header("X-Admin-MFA-Code", totp)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"google":{"enabled":true,"showButton":true,"allowLogin":true,"allowSignUp":false},"apple":{"enabled":false,"showButton":true,"allowLogin":true,"allowSignUp":true},"reason":"Login-only Google, disable Apple"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.google.enabled").value(true))
                .andExpect(jsonPath("$.google.allowLogin").value(true))
                .andExpect(jsonPath("$.google.allowSignUp").value(false))
                .andExpect(jsonPath("$.apple.enabled").value(false))
                .andExpect(jsonPath("$.apple.showButton").value(false))
                .andExpect(jsonPath("$.version").value(2));

        // Evict cache to confirm DB persistence across restart
        socialLoginService.evictCache();
        mockMvc.perform(get("/api/v1/public/auth-settings/social-login"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.google.allowSignUp").value(false))
                .andExpect(jsonPath("$.apple.enabled").value(false));
    }
}
