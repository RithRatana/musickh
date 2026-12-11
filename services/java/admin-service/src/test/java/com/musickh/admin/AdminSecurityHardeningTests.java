package com.musickh.admin;

import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.entity.AdminSessionEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.repository.AuditLogRepository;
import com.musickh.admin.security.TrustedProxyIpResolver;
import com.musickh.admin.service.AdminCryptoService;
import com.musickh.admin.service.AdminRbacGovernanceService;
import com.musickh.admin.service.AdminStepUpService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "ADMIN_MFA_ENCRYPTION_KEY=dGVzdC1hZG1pbi1tZmEta2V5LWZvci10ZXN0cw==")
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@ActiveProfiles("test")
class AdminSecurityHardeningTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private AdminAccountRepository accountRepository;
    @Autowired private AdminSessionRepository sessionRepository;
    @Autowired private AuditLogRepository auditLogRepository;
    @Autowired private AdminCryptoService adminCrypto;
    @Autowired private AdminStepUpService stepUpService;
    @Autowired private AdminRbacGovernanceService governanceService;
    @Autowired private TrustedProxyIpResolver ipResolver;
    @Autowired private PasswordEncoder passwordEncoder;

    private record TestAdmin(UUID id, String email, String sessionToken, String csrfToken, String totpSecret, UUID sessionId) {}

    @BeforeEach
    void ensureCorePermissions() {
        for (String role : new String[]{"SUPER_ADMIN", "ADMIN"}) {
            Integer roleExists = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM admin_roles WHERE role_key = ?", Integer.class, role);
            if (roleExists == null || roleExists == 0) {
                jdbc.update("INSERT INTO admin_roles (id, role_key, description, is_system_role) VALUES (?, ?, ?, TRUE)",
                        UUID.randomUUID(), role, role);
            }
        }
        for (String perm : new String[]{
                "admin.accounts.view", "admin.accounts.manage", "admin.roles.manage", "admin.audit.view"
        }) {
            Integer exists = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM admin_permissions WHERE permission_key = ?", Integer.class, perm);
            if (exists == null || exists == 0) {
                jdbc.update("INSERT INTO admin_permissions (id, permission_key, description) VALUES (?, ?, ?)",
                        UUID.randomUUID(), perm, perm);
            }
        }
    }

    private TestAdmin createAdminWithSession(
            String roleKey,
            boolean markStepUp,
            String ip,
            String userAgent,
            String... perms) {
        UUID adminId = UUID.randomUUID();
        String email = roleKey.toLowerCase() + "-" + adminId + "@musickh.test";
        AdminAccountEntity account = new AdminAccountEntity();
        account.setId(adminId);
        account.setEmail(email);
        account.setDisplayName(roleKey);
        account.setPasswordHash(passwordEncoder.encode("StrongAdminPass!2026"));
        account.setStatus("ACTIVE");
        account.setMfaRequired(true);
        account.setMfaEnrolledAt(Instant.now());
        account.setCreatedAt(Instant.now());
        account.setUpdatedAt(Instant.now());
        accountRepository.saveAndFlush(account);

        String totpSecret = adminCrypto.generateTotpSecret();
        jdbc.update("INSERT INTO admin_mfa_factors (id, admin_id, factor_type, secret_ciphertext, enrolled_at) VALUES (?, ?, 'TOTP', ?, CURRENT_TIMESTAMP)",
                UUID.randomUUID(), adminId, adminCrypto.encryptMfaSecret(totpSecret));

        UUID roleId = jdbc.query("SELECT id FROM admin_roles WHERE role_key = ?",
                (rs, n) -> UUID.fromString(rs.getString(1)), roleKey).stream().findFirst().orElseGet(() -> {
            UUID id = UUID.randomUUID();
            jdbc.update("INSERT INTO admin_roles (id, role_key, description, is_system_role) VALUES (?, ?, ?, TRUE)",
                    id, roleKey, roleKey);
            return id;
        });
        jdbc.update("INSERT INTO admin_account_roles (admin_id, role_id) VALUES (?, ?)", adminId, roleId);

        for (String perm : perms) {
            UUID permId = jdbc.query("SELECT id FROM admin_permissions WHERE permission_key = ?",
                    (rs, n) -> UUID.fromString(rs.getString(1)), perm).stream().findFirst().orElseThrow();
            Integer count = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM admin_role_permissions WHERE role_id = ? AND permission_id = ?",
                    Integer.class, roleId, permId);
            if (count == null || count == 0) {
                jdbc.update("INSERT INTO admin_role_permissions (role_id, permission_id) VALUES (?, ?)", roleId, permId);
            }
        }

        UUID sessionId = UUID.randomUUID();
        String rawToken = "sec-sess-" + UUID.randomUUID();
        String csrfToken = "sec-csrf-" + UUID.randomUUID();
        AdminSessionEntity session = new AdminSessionEntity();
        session.setId(sessionId);
        session.setAdminId(adminId);
        session.setTokenHash(adminCrypto.sha256(rawToken));
        session.setCsrfTokenHash(adminCrypto.sha256(csrfToken));
        session.setSessionPurpose(AdminSessionEntity.SessionPurpose.ADMIN);
        session.setIpAddress(ip);
        session.setUserAgent(userAgent);
        session.setCreatedAt(Instant.now());
        session.setExpiresAt(Instant.now().plusSeconds(3600));
        sessionRepository.saveAndFlush(session);

        if (markStepUp) {
            stepUpService.markVerified(sessionId);
        }
        return new TestAdmin(adminId, email, rawToken, csrfToken, totpSecret, sessionId);
    }

    private String currentTotp(String base32Secret) throws Exception {
        byte[] key = decodeBase32(base32Secret);
        long counter = Instant.now().getEpochSecond() / 30;
        byte[] msg = ByteBuffer.allocate(8).putLong(counter).array();
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(key, "HmacSHA1"));
        byte[] hash = mac.doFinal(msg);
        int offset = hash[hash.length - 1] & 0xf;
        int value = ((hash[offset] & 0x7f) << 24)
                | ((hash[offset + 1] & 0xff) << 16)
                | ((hash[offset + 2] & 0xff) << 8)
                | (hash[offset + 3] & 0xff);
        return "%06d".formatted(value % 1_000_000);
    }

    private byte[] decodeBase32(String value) {
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        String clean = value.replace("=", "").toUpperCase();
        byte[] out = new byte[clean.length() * 5 / 8];
        int buffer = 0;
        int bits = 0;
        int index = 0;
        for (char c : clean.toCharArray()) {
            buffer = (buffer << 5) | alphabet.indexOf(c);
            bits += 5;
            if (bits >= 8) {
                out[index++] = (byte) ((buffer >> (bits -= 8)) & 255);
            }
        }
        return out;
    }

    @Test
    void rejectsCustomerCookieAndUnauthenticatedAdminAccess() throws Exception {
        mockMvc.perform(get("/api/v1/admin/accounts")
                        .cookie(new Cookie("kh_session", "customer-jwt-token")))
                .andExpect(result -> assertTrue(
                        result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));

        mockMvc.perform(post("/api/v1/admin/accounts/create")
                        .cookie(new Cookie("kh_session", "customer-jwt-token"))
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"x@musickh.test\",\"displayName\":\"X\",\"password\":\"StrongPass!2026\",\"roleKey\":\"ADMIN\"}"))
                .andExpect(result -> assertTrue(
                        result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));
    }

    @Test
    void rejectsAdminWithoutRequiredPermissionsAndBlocksPrivilegeEscalation() throws Exception {
        TestAdmin viewOnlyAdmin = createAdminWithSession(
                "ADMIN", true, null, null, "admin.accounts.view");
        TestAdmin manageAccountsAdmin = createAdminWithSession(
                "ADMIN", true, null, null, "admin.accounts.view", "admin.accounts.manage");
        TestAdmin superAdmin = createAdminWithSession(
                "SUPER_ADMIN", true, null, null,
                "admin.accounts.view", "admin.accounts.manage", "admin.roles.manage", "admin.audit.view");

        // View-only admin cannot read audit logs
        mockMvc.perform(get("/api/v1/admin/audit-logs")
                        .cookie(new Cookie("kh_admin_session", viewOnlyAdmin.sessionToken())))
                .andExpect(status().isForbidden());

        // Standard ADMIN (even with admin.accounts.manage) cannot create Admin accounts or suspend SUPER_ADMIN
        mockMvc.perform(post("/api/v1/admin/accounts/create")
                        .cookie(new Cookie("kh_admin_session", manageAccountsAdmin.sessionToken()),
                                new Cookie("kh_admin_csrf", manageAccountsAdmin.csrfToken()))
                        .header("X-CSRF-Token", manageAccountsAdmin.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"rogue-admin@musickh.test\",\"displayName\":\"Rogue\",\"password\":\"StrongPass!2026\",\"roleKey\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/admin/accounts/" + superAdmin.id() + "/status")
                        .cookie(new Cookie("kh_admin_session", manageAccountsAdmin.sessionToken()),
                                new Cookie("kh_admin_csrf", manageAccountsAdmin.csrfToken()))
                        .header("X-CSRF-Token", manageAccountsAdmin.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"status\":\"SUSPENDED\"}"))
                .andExpect(status().isForbidden());

        // Standard ADMIN cannot self-escalate to SUPER_ADMIN
        mockMvc.perform(post("/api/v1/admin/rbac/accounts/" + manageAccountsAdmin.id() + "/role")
                        .cookie(new Cookie("kh_admin_session", manageAccountsAdmin.sessionToken()),
                                new Cookie("kh_admin_csrf", manageAccountsAdmin.csrfToken()))
                        .header("X-CSRF-Token", manageAccountsAdmin.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"roleKey\":\"SUPER_ADMIN\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void enforcesFreshMfaStepUpOnCriticalOperations() throws Exception {
        TestAdmin staleSuperAdmin = createAdminWithSession(
                "SUPER_ADMIN", false, null, null,
                "admin.accounts.view", "admin.accounts.manage", "admin.roles.manage", "admin.audit.view");

        // Without recent MFA step-up or X-Admin-MFA-Code -> 403
        mockMvc.perform(post("/api/v1/admin/accounts/create")
                        .cookie(new Cookie("kh_admin_session", staleSuperAdmin.sessionToken()),
                                new Cookie("kh_admin_csrf", staleSuperAdmin.csrfToken()))
                        .header("X-CSRF-Token", staleSuperAdmin.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"stepup-blocked@musickh.test\",\"displayName\":\"Blocked\",\"password\":\"StrongPass!2026\",\"roleKey\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());

        // With invalid X-Admin-MFA-Code -> 403
        mockMvc.perform(post("/api/v1/admin/accounts/create")
                        .cookie(new Cookie("kh_admin_session", staleSuperAdmin.sessionToken()),
                                new Cookie("kh_admin_csrf", staleSuperAdmin.csrfToken()))
                        .header("X-CSRF-Token", staleSuperAdmin.csrfToken())
                        .header("X-Admin-MFA-Code", "000000")
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"stepup-bad@musickh.test\",\"displayName\":\"Bad\",\"password\":\"StrongPass!2026\",\"roleKey\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());

        // With valid X-Admin-MFA-Code -> 200
        String code = currentTotp(staleSuperAdmin.totpSecret());
        mockMvc.perform(post("/api/v1/admin/accounts/create")
                        .cookie(new Cookie("kh_admin_session", staleSuperAdmin.sessionToken()),
                                new Cookie("kh_admin_csrf", staleSuperAdmin.csrfToken()))
                        .header("X-CSRF-Token", staleSuperAdmin.csrfToken())
                        .header("X-Admin-MFA-Code", code)
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"stepup-ok-" + UUID.randomUUID() + "@musickh.test\",\"displayName\":\"Allowed\",\"password\":\"StrongPass!2026\",\"roleKey\":\"ADMIN\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void enforcesCsrfAndOriginValidationAndRejectsStolenSessionIpDrift() throws Exception {
        TestAdmin superAdmin = createAdminWithSession(
                "SUPER_ADMIN", true, "127.0.0.1", "Mozilla/5.0 AdminTest",
                "admin.accounts.view", "admin.accounts.manage", "admin.roles.manage");

        // Missing CSRF header -> 403
        mockMvc.perform(post("/api/v1/admin/rbac/teams")
                        .cookie(new Cookie("kh_admin_session", superAdmin.sessionToken()),
                                new Cookie("kh_admin_csrf", superAdmin.csrfToken()))
                        .contentType(APPLICATION_JSON)
                        .content("{\"teamKey\":\"csrf-fail\",\"name\":\"Fail\",\"description\":\"Fail\"}"))
                .andExpect(status().isForbidden());

        // Evil Origin -> 403
        mockMvc.perform(post("/api/v1/admin/rbac/teams")
                        .cookie(new Cookie("kh_admin_session", superAdmin.sessionToken()),
                                new Cookie("kh_admin_csrf", superAdmin.csrfToken()))
                        .header("X-CSRF-Token", superAdmin.csrfToken())
                        .header("Origin", "https://attacker.example")
                        .contentType(APPLICATION_JSON)
                        .content("{\"teamKey\":\"origin-fail\",\"name\":\"Fail\",\"description\":\"Fail\"}"))
                .andExpect(status().isForbidden());

        // Evil Referer -> 403
        mockMvc.perform(post("/api/v1/admin/rbac/teams")
                        .cookie(new Cookie("kh_admin_session", superAdmin.sessionToken()),
                                new Cookie("kh_admin_csrf", superAdmin.csrfToken()))
                        .header("X-CSRF-Token", superAdmin.csrfToken())
                        .header("Referer", "https://attacker.example/phish")
                        .contentType(APPLICATION_JSON)
                        .content("{\"teamKey\":\"ref-fail\",\"name\":\"Fail\",\"description\":\"Fail\"}"))
                .andExpect(status().isForbidden());

        // Stolen session from different IP/User-Agent -> rejected & session revoked
        mockMvc.perform(get("/api/v1/admin/accounts")
                        .cookie(new Cookie("kh_admin_session", superAdmin.sessionToken()))
                        .header("User-Agent", "AttackerBot/1.0"))
                .andExpect(result -> assertTrue(
                        result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));

        var revoked = sessionRepository.findById(superAdmin.sessionId()).orElseThrow();
        assertNotNull(revoked.getRevokedAt());
    }

    @Test
    void enforcesMandatoryMfaEvenIfFlagIsFalseAndProtectsLastSuperAdmin() throws Exception {
        // 1. Even if mfaRequired=false in DB, login must force MFA enrollment
        UUID noMfaId = UUID.randomUUID();
        String noMfaEmail = "nomfa-" + noMfaId + "@musickh.test";
        AdminAccountEntity noMfaAccount = new AdminAccountEntity();
        noMfaAccount.setId(noMfaId);
        noMfaAccount.setEmail(noMfaEmail);
        noMfaAccount.setDisplayName("No MFA Flag");
        noMfaAccount.setPasswordHash(passwordEncoder.encode("StrongNoMfaPass!2026"));
        noMfaAccount.setStatus("ACTIVE");
        noMfaAccount.setMfaRequired(false);
        noMfaAccount.setCreatedAt(Instant.now());
        noMfaAccount.setUpdatedAt(Instant.now());
        accountRepository.saveAndFlush(noMfaAccount);

        mockMvc.perform(post("/api/v1/admin/auth/login")
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"" + noMfaEmail + "\",\"password\":\"StrongNoMfaPass!2026\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authenticated").value(false))
                .andExpect(jsonPath("$.mfaEnrollmentRequired").value(true));

        // 2. Last active SUPER_ADMIN cannot be demoted
        // Suspend any other active SUPER_ADMINs in the shared test DB so only one remains
        TestAdmin soleSuper = createAdminWithSession(
                "SUPER_ADMIN", true, null, null,
                "admin.accounts.view", "admin.accounts.manage", "admin.roles.manage");
        jdbc.update("UPDATE admin_accounts SET status = 'SUSPENDED' WHERE id <> ? AND id IN (" +
                "SELECT ar.admin_id FROM admin_account_roles ar JOIN admin_roles r ON r.id = ar.role_id WHERE r.role_key = 'SUPER_ADMIN')",
                soleSuper.id());

        mockMvc.perform(post("/api/v1/admin/rbac/accounts/" + soleSuper.id() + "/role")
                        .cookie(new Cookie("kh_admin_session", soleSuper.sessionToken()),
                                new Cookie("kh_admin_csrf", soleSuper.csrfToken()))
                        .header("X-CSRF-Token", soleSuper.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"roleKey\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());

        // 3. Audit log integrity check
        var auditEntry = governanceService.recordAudit(
                soleSuper.id(), "admin.security.verified", "admin_account", soleSuper.id().toString(), "127.0.0.1");
        assertTrue(governanceService.isAuditIntegrityValid(auditEntry));
        auditEntry.setAction("tampered.action");
        assertFalse(governanceService.isAuditIntegrityValid(auditEntry));
    }

    @Test
    void enforcesMakerCheckerIdorProtectionOnPrivilegedAccess() throws Exception {
        TestAdmin requester = createAdminWithSession(
                "SUPER_ADMIN", true, null, null,
                "admin.accounts.view", "admin.roles.manage");

        var reqResult = mockMvc.perform(post("/api/v1/admin/privileged-access/requests")
                        .cookie(new Cookie("kh_admin_session", requester.sessionToken()),
                                new Cookie("kh_admin_csrf", requester.csrfToken()))
                        .header("X-CSRF-Token", requester.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"permission\":\"admin.audit.view\",\"reason\":\"Incident review\",\"durationMinutes\":30}"))
                .andExpect(status().isOk())
                .andReturn();
        String requestId = com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
                .readTree(reqResult.getResponse().getContentAsString())
                .get("id").asText();

        // Self-approval must be blocked (403)
        mockMvc.perform(post("/api/v1/admin/privileged-access/requests/" + requestId + "/decision")
                        .cookie(new Cookie("kh_admin_session", requester.sessionToken()),
                                new Cookie("kh_admin_csrf", requester.csrfToken()))
                        .header("X-CSRF-Token", requester.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"approve\":true,\"durationMinutes\":30}"))
                .andExpect(status().isForbidden());

        // Another SUPER_ADMIN without fresh MFA step-up -> 403; with fresh MFA step-up -> 200
        TestAdmin approver = createAdminWithSession(
                "SUPER_ADMIN", false, null, null,
                "admin.accounts.view", "admin.roles.manage");
        mockMvc.perform(get("/api/v1/admin/privileged-access/requests")
                        .cookie(new Cookie("kh_admin_session", approver.sessionToken())))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/admin/privileged-access/requests/" + requestId + "/decision")
                        .cookie(new Cookie("kh_admin_session", approver.sessionToken()),
                                new Cookie("kh_admin_csrf", approver.csrfToken()))
                        .header("X-CSRF-Token", approver.csrfToken())
                        .contentType(APPLICATION_JSON)
                        .content("{\"approve\":true,\"durationMinutes\":30}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/admin/privileged-access/requests/" + requestId + "/decision")
                        .cookie(new Cookie("kh_admin_session", approver.sessionToken()),
                                new Cookie("kh_admin_csrf", approver.csrfToken()))
                        .header("X-CSRF-Token", approver.csrfToken())
                        .header("X-Admin-MFA-Code", currentTotp(approver.totpSecret()))
                        .contentType(APPLICATION_JSON)
                        .content("{\"approve\":true,\"durationMinutes\":30}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));
    }

    @Test
    void enforcesTrustedProxyIpResolutionAndPerClientRateLimiting() throws Exception {
        // Untrusted remoteAddr must ignore spoofed X-Forwarded-For and X-Forwarded-Proto
        var untrustedReq = new org.springframework.mock.web.MockHttpServletRequest();
        untrustedReq.setRemoteAddr("203.0.113.50");
        untrustedReq.addHeader("X-Forwarded-For", "198.51.100.1");
        untrustedReq.addHeader("X-Forwarded-Proto", "https");
        assertEquals("203.0.113.50", ipResolver.resolveClientIp(untrustedReq));
        assertFalse(ipResolver.isHttpsRequest(untrustedReq));

        // Trusted proxy remoteAddr (127.0.0.1) walks X-Forwarded-For right-to-left
        var trustedReq = new org.springframework.mock.web.MockHttpServletRequest();
        trustedReq.setRemoteAddr("127.0.0.1");
        trustedReq.addHeader("X-Forwarded-For", "192.0.2.10, 198.51.100.9, 127.0.0.1");
        trustedReq.addHeader("X-Forwarded-Proto", "https");
        assertEquals("198.51.100.9", ipResolver.resolveClientIp(trustedReq));
        assertTrue(ipResolver.isHttpsRequest(trustedReq));

        // Login rate limiter distinguishes clients behind trusted proxy (127.0.0.1)
        String rateLimitedIp = "198.51.100.20";
        String otherClientIp = "198.51.100.21";
        for (int i = 0; i < 20; i++) {
            mockMvc.perform(post("/api/v1/admin/auth/login")
                            .header("X-Forwarded-For", rateLimitedIp)
                            .contentType(APPLICATION_JSON)
                            .content("{\"email\":\"nobody@musickh.test\",\"password\":\"WrongPass123!\"}"))
                    .andExpect(status().isUnauthorized());
        }
        // 21st request from rateLimitedIp -> 429
        mockMvc.perform(post("/api/v1/admin/auth/login")
                        .header("X-Forwarded-For", rateLimitedIp)
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"nobody@musickh.test\",\"password\":\"WrongPass123!\"}"))
                .andExpect(status().isTooManyRequests());

        // Different client IP behind same trusted proxy is NOT blocked
        mockMvc.perform(post("/api/v1/admin/auth/login")
                        .header("X-Forwarded-For", otherClientIp)
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"nobody@musickh.test\",\"password\":\"WrongPass123!\"}"))
                .andExpect(status().isUnauthorized());
    }
}
