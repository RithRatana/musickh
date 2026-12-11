package com.musickh.admin;

import com.musickh.admin.service.AdminRbacGovernanceService;
import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.entity.AdminSessionEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.service.AdminAuthSupport;
import com.musickh.admin.service.AdminAuthService;
import com.musickh.admin.service.AdminCryptoService;
import com.musickh.admin.service.AdminEmailService;
import com.musickh.admin.service.AdminFirstSuperAdminBootstrapService;
import com.musickh.admin.service.AdminLoginRateLimiter;
import com.musickh.admin.service.AdminSuperAdminPasswordResetService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.UUID;
import java.time.Instant;
import java.nio.ByteBuffer;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = "ADMIN_MFA_ENCRYPTION_KEY=dGVzdC1hZG1pbi1tZmEta2V5LWZvci10ZXN0cw==")
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@ActiveProfiles("test")
class AdminServiceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private AdminRbacGovernanceService governanceService;
    @Autowired private AdminAccountRepository accountRepository;
    @Autowired private AdminSessionRepository sessionRepository;
    @Autowired private AdminAuthSupport authSupport;
    @Autowired private AdminAuthService authService;
    @Autowired private AdminCryptoService adminCrypto;
    @Autowired private AdminLoginRateLimiter loginRateLimiter;
    @Autowired private AdminFirstSuperAdminBootstrapService superAdminBootstrap;
    @Autowired private AdminSuperAdminPasswordResetService superAdminPasswordReset;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private PasswordEncoder passwordEncoder;
    @MockitoBean private AdminEmailService emailService;

    @BeforeEach
    void prepareRecoveryTestSchema() {
        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS admin_recovery_tokens (
                    id UUID PRIMARY KEY,
                    admin_id UUID NOT NULL,
                    token_hash VARCHAR(128) NOT NULL UNIQUE,
                    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
                    used_at TIMESTAMP WITH TIME ZONE NULL,
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """);
        reset(emailService);
        when(emailService.isConfigured()).thenReturn(true);
        when(emailService.resetPageUrl(anyString())).thenAnswer(invocation ->
                "http://admin.localhost:3000/admin/login/reset-password?token=" + invocation.getArgument(0));
    }

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/admin/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("admin-service"));
    }

    @Test
    void blocksAdminPrivilegeEscalationAndProtectedSecurityEdits() {
        UUID adminId = UUID.randomUUID();
        UUID superAdminId = UUID.randomUUID();

        // ADMIN cannot self-promote to SUPER_ADMIN
        assertThrows(SecurityException.class, () ->
                governanceService.assertRoleChangeAllowed("ADMIN", adminId, adminId, "ADMIN", "SUPER_ADMIN"));
        // ADMIN cannot modify SUPER_ADMIN
        assertThrows(SecurityException.class, () ->
                governanceService.assertRoleChangeAllowed("ADMIN", adminId, superAdminId, "SUPER_ADMIN", "ADMIN"));
        // ADMIN cannot alter protected security setting
        assertThrows(SecurityException.class, () ->
                governanceService.assertSettingChangeAllowed("ADMIN", "external_ai_budget_cap"));
        // SUPER_ADMIN is allowed and audit log persists
        assertDoesNotThrow(() -> governanceService.assertSettingChangeAllowed("SUPER_ADMIN", "external_ai_budget_cap"));
        var saved = governanceService.recordAudit(superAdminId, "security.policy.checked", "setting", "external_ai_budget_cap", "127.0.0.1");
        assertNotNull(saved.getId());
        assertEquals(64, saved.getEventHash().length());
        assertTrue(governanceService.isAuditIntegrityValid(saved));
    }

    @Test
    void auditAndGovernanceEndpointsRequireAuthenticationAndIgnoreRoleSpoofing() throws Exception {
        mockMvc.perform(get("/api/v1/admin/audit-logs"))
                .andExpect(result -> assertTrue(
                        result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));

        mockMvc.perform(get("/api/v1/admin/audit-logs")
                        .header("X-Internal-Token", "test-internal-token")
                        .header("X-Actor-Role", "SUPER_ADMIN"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/admin/audit-logs")
                        .header("X-Internal-Token", "test-internal-token")
                        .header("X-Actor-Role", "SUPER_ADMIN"))
                .andExpect(result -> assertTrue(
                        result.getResponse().getStatus() == 403 || result.getResponse().getStatus() == 405));
    }

    @Test
    void adminLoginCreatesIndependentSessionAndLogoutRevokesIt() throws Exception {
        var account = new AdminAccountEntity();
        account.setId(UUID.randomUUID());
        account.setEmail("java-admin@example.test");
        account.setDisplayName("Java Admin");
        account.setPasswordHash(passwordEncoder.encode("CorrectHorseBatteryStaple!"));
        account.setStatus("ACTIVE");
        account.setMfaRequired(true);
        account.setMfaEnrolledAt(Instant.now());
        account.setFailedLoginCount(0);
        account.setCreatedAt(java.time.Instant.now());
        account.setUpdatedAt(java.time.Instant.now());
        accountRepository.saveAndFlush(account);
        String totpSecret = adminCrypto.generateTotpSecret();
        jdbc.update("INSERT INTO admin_mfa_factors (id, admin_id, factor_type, secret_ciphertext, enrolled_at) VALUES (?, ?, 'TOTP', ?, CURRENT_TIMESTAMP)",
                UUID.randomUUID(), account.getId(), adminCrypto.encryptMfaSecret(totpSecret));
        UUID roleId = jdbc.query(
                "SELECT id FROM admin_roles WHERE role_key = 'ADMIN'",
                resultSet -> resultSet.next() ? resultSet.getObject("id", UUID.class) : null);
        if (roleId == null) {
            roleId = UUID.randomUUID();
            jdbc.update("INSERT INTO admin_roles (id, role_key, description, is_system_role) VALUES (?, 'ADMIN', ?, TRUE)",
                    roleId, "Admin test role");
        }
        jdbc.update("INSERT INTO admin_account_roles (admin_id, role_id) VALUES (?, ?)", account.getId(), roleId);

        var login = mockMvc.perform(post("/api/v1/admin/auth/login")
                        .header("X-Forwarded-Proto", "https")
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"java-admin@example.test\",\"password\":\"CorrectHorseBatteryStaple!\",\"totpCode\":\"" + currentTotp(totpSecret) + "\"}"))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("__Host-kh_admin_session"))
                .andExpect(header().exists("X-CSRF-Token"))
                .andExpect(jsonPath("$.csrfToken").isNotEmpty())
                .andReturn();
        var sessionCookie = login.getResponse().getCookie("__Host-kh_admin_session");
        var csrfCookie = login.getResponse().getCookie("kh_admin_csrf");
        assertNotNull(sessionCookie);
        assertTrue(sessionCookie.getSecure());
        assertNotNull(csrfCookie);

        mockMvc.perform(get("/api/v1/admin/auth/me").cookie(sessionCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("java-admin@example.test"));

        mockMvc.perform(post("/api/v1/admin/auth/logout").cookie(sessionCookie))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/admin/auth/logout").cookie(sessionCookie, csrfCookie).header("X-CSRF-Token", csrfCookie.getValue()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/admin/auth/me").cookie(sessionCookie))
                .andExpect(result -> assertTrue(result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));
    }

    @Test
    void firstAdminLoginAllowsOnlyMfaEnrollmentUntilTotpPromotesSession() throws Exception {
        UUID adminId = UUID.randomUUID();
        UUID roleId = jdbc.query(
                "SELECT id FROM admin_roles WHERE role_key = 'SUPER_ADMIN'",
                resultSet -> resultSet.next() ? resultSet.getObject("id", UUID.class) : null);
        if (roleId == null) {
            roleId = UUID.randomUUID();
            jdbc.update("INSERT INTO admin_roles (id, role_key, description, is_system_role) VALUES (?, 'SUPER_ADMIN', ?, TRUE)",
                    roleId, "Full Admin control-plane governance");
        }
        String email = "first-login-" + adminId + "@example.test";

        UUID accountViewPermissionId = jdbc.query(
                "SELECT id FROM admin_permissions WHERE permission_key = 'admin.accounts.view'",
                resultSet -> resultSet.next() ? resultSet.getObject("id", UUID.class) : null);
        if (accountViewPermissionId == null) {
            accountViewPermissionId = UUID.randomUUID();
            jdbc.update("INSERT INTO admin_permissions (id, permission_key, description) VALUES (?, 'admin.accounts.view', ?)",
                    accountViewPermissionId, "View Admin accounts");
        }
        UUID auditViewPermissionId = jdbc.query(
                "SELECT id FROM admin_permissions WHERE permission_key = 'admin.audit.view'",
                resultSet -> resultSet.next() ? resultSet.getObject("id", UUID.class) : null);
        if (auditViewPermissionId == null) {
            auditViewPermissionId = UUID.randomUUID();
            jdbc.update("INSERT INTO admin_permissions (id, permission_key, description) VALUES (?, 'admin.audit.view', ?)",
                    auditViewPermissionId, "View Admin audit logs");
        }

        var account = new AdminAccountEntity();
        account.setId(adminId);
        account.setEmail(email);
        account.setDisplayName("First Super Admin");
        account.setPasswordHash(passwordEncoder.encode("FirstLoginPassword!23"));
        account.setStatus("ACTIVE");
        account.setMfaRequired(true);
        account.setFailedLoginCount(0);
        account.setCreatedAt(Instant.now());
        account.setUpdatedAt(Instant.now());
        accountRepository.saveAndFlush(account);
        jdbc.update("INSERT INTO admin_account_roles (admin_id, role_id) VALUES (?, ?)", adminId, roleId);
        jdbc.update("""
                INSERT INTO admin_role_permissions (role_id, permission_id)
                SELECT ?, ? WHERE NOT EXISTS (
                    SELECT 1 FROM admin_role_permissions WHERE role_id = ? AND permission_id = ?
                )
                """, roleId, accountViewPermissionId, roleId, accountViewPermissionId);
        jdbc.update("""
                INSERT INTO admin_role_permissions (role_id, permission_id)
                SELECT ?, ? WHERE NOT EXISTS (
                    SELECT 1 FROM admin_role_permissions WHERE role_id = ? AND permission_id = ?
                )
                """, roleId, auditViewPermissionId, roleId, auditViewPermissionId);

        var login = mockMvc.perform(post("/api/v1/admin/auth/login")
                        .header("X-Forwarded-Proto", "https")
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"FirstLoginPassword!23\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authenticated").value(false))
                .andExpect(jsonPath("$.mfaRequired").value(true))
                .andExpect(jsonPath("$.mfaEnrollmentRequired").value(true))
                .andExpect(jsonPath("$.csrfToken").isNotEmpty())
                .andExpect(cookie().exists("__Host-kh_admin_session"))
                .andReturn();

        var sessionCookie = login.getResponse().getCookie("__Host-kh_admin_session");
        var csrfCookie = login.getResponse().getCookie("kh_admin_csrf");
        assertNotNull(sessionCookie);
        assertNotNull(csrfCookie);
        var challenge = sessionRepository.findActive(
                adminCrypto.sha256(sessionCookie.getValue()), Instant.now()).orElseThrow();
        assertEquals(AdminSessionEntity.SessionPurpose.MFA_ENROLLMENT, challenge.getSessionPurpose());

        mockMvc.perform(get("/api/v1/admin/accounts").cookie(sessionCookie))
                .andExpect(result -> assertTrue(
                        result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));

        var enrollment = mockMvc.perform(post("/api/v1/admin/auth/mfa/enroll")
                        .cookie(sessionCookie, csrfCookie)
                        .header("X-CSRF-Token", csrfCookie.getValue()))
                .andExpect(status().isOk())
                .andReturn();
        String secret = com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
                .readTree(enrollment.getResponse().getContentAsString())
                .get("secret").asText();
        assertFalse(secret.isBlank());

        var verification = mockMvc.perform(post("/api/v1/admin/auth/mfa/verify")
                        .header("X-Forwarded-Proto", "https")
                        .cookie(sessionCookie, csrfCookie)
                        .header("X-CSRF-Token", csrfCookie.getValue())
                        .contentType(APPLICATION_JSON)
                        .content("{\"code\":\"" + currentTotp(secret) + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recovery_codes.length()").value(10))
                .andExpect(header().exists("X-CSRF-Token"))
                .andReturn();
        var rotatedCookie = verification.getResponse().getCookie("__Host-kh_admin_session");
        assertNotNull(rotatedCookie);
        assertTrue(rotatedCookie.getSecure());
        assertNotEquals(sessionCookie.getValue(), rotatedCookie.getValue());

        // Old enrollment session must be revoked after rotation
        var oldSession = sessionRepository.findById(challenge.getId()).orElseThrow();
        assertNotNull(oldSession.getRevokedAt());
        mockMvc.perform(get("/api/v1/admin/accounts").cookie(sessionCookie))
                .andExpect(result -> assertTrue(
                        result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));

        var activeSession = sessionRepository.findActive(
                adminCrypto.sha256(rotatedCookie.getValue()), Instant.now()).orElseThrow();
        assertEquals(AdminSessionEntity.SessionPurpose.ADMIN, activeSession.getSessionPurpose());
        assertTrue(activeSession.getExpiresAt().isAfter(Instant.now().plusSeconds(7 * 60 * 60)));
        assertNotNull(accountRepository.findById(adminId).orElseThrow().getMfaEnrolledAt());

        mockMvc.perform(get("/api/v1/admin/accounts").cookie(rotatedCookie))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString(email)));
        mockMvc.perform(get("/api/v1/admin/audit-logs").cookie(rotatedCookie))
                .andExpect(status().isOk());
    }

    @Test
    void localHttpMfaEnrollmentAndSubsequentMfaChallengeFlow() throws Exception {
        UUID adminId = UUID.randomUUID();
        UUID roleId = jdbc.query(
                "SELECT id FROM admin_roles WHERE role_key = 'SUPER_ADMIN'",
                resultSet -> resultSet.next() ? resultSet.getObject("id", UUID.class) : null);
        if (roleId == null) {
            roleId = UUID.randomUUID();
            jdbc.update("INSERT INTO admin_roles (id, role_key, description, is_system_role) VALUES (?, 'SUPER_ADMIN', ?, TRUE)",
                    roleId, "Full Admin control-plane governance");
        }
        String email = "local-http-mfa-" + adminId + "@example.test";
        var account = new AdminAccountEntity();
        account.setId(adminId);
        account.setEmail(email);
        account.setDisplayName("Local HTTP Admin");
        account.setPasswordHash(passwordEncoder.encode("LocalHttpAdmin!234"));
        account.setStatus("ACTIVE");
        account.setMfaRequired(true);
        account.setFailedLoginCount(0);
        account.setCreatedAt(Instant.now());
        account.setUpdatedAt(Instant.now());
        accountRepository.saveAndFlush(account);
        jdbc.update("INSERT INTO admin_account_roles (admin_id, role_id) VALUES (?, ?)", adminId, roleId);

        // 1. First login over local HTTP issues non-Secure kh_admin_session + kh_admin_csrf + X-CSRF-Token
        var step1 = mockMvc.perform(post("/api/v1/admin/auth/login")
                        .header("X-Forwarded-Proto", "http")
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"LocalHttpAdmin!234\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authenticated").value(false))
                .andExpect(jsonPath("$.mfaRequired").value(true))
                .andExpect(jsonPath("$.mfaEnrollmentRequired").value(true))
                .andExpect(jsonPath("$.csrfToken").isNotEmpty())
                .andExpect(header().exists("X-CSRF-Token"))
                .andExpect(cookie().exists("kh_admin_session"))
                .andExpect(cookie().doesNotExist("__Host-kh_admin_session"))
                .andReturn();

        var sessionCookie = step1.getResponse().getCookie("kh_admin_session");
        var csrfCookie = step1.getResponse().getCookie("kh_admin_csrf");
        String csrfHeader = step1.getResponse().getHeader("X-CSRF-Token");
        assertNotNull(sessionCookie);
        assertNotNull(csrfCookie);
        assertNotNull(csrfHeader);
        assertFalse(sessionCookie.getSecure());
        assertTrue(sessionCookie.isHttpOnly());
        assertFalse(csrfCookie.getSecure());

        // 2. MFA enrollment & verification succeed using the returned CSRF token over HTTP
        var enroll = mockMvc.perform(post("/api/v1/admin/auth/mfa/enroll")
                        .header("X-Forwarded-Proto", "http")
                        .cookie(sessionCookie, csrfCookie)
                        .header("X-CSRF-Token", csrfHeader))
                .andExpect(status().isOk())
                .andReturn();
        String secret = com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
                .readTree(enroll.getResponse().getContentAsString())
                .get("secret").asText();

        var verify = mockMvc.perform(post("/api/v1/admin/auth/mfa/verify")
                        .header("X-Forwarded-Proto", "http")
                        .cookie(sessionCookie, csrfCookie)
                        .header("X-CSRF-Token", csrfHeader)
                        .contentType(APPLICATION_JSON)
                        .content("{\"code\":\"" + currentTotp(secret) + "\"}"))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("kh_admin_session"))
                .andExpect(cookie().doesNotExist("__Host-kh_admin_session"))
                .andReturn();
        assertFalse(verify.getResponse().getCookie("kh_admin_session").getSecure());

        // 3. Subsequent login with valid password and NO TOTP returns mfaRequired=true without failing or locking
        mockMvc.perform(post("/api/v1/admin/auth/login")
                        .header("X-Forwarded-Proto", "http")
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"LocalHttpAdmin!234\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authenticated").value(false))
                .andExpect(jsonPath("$.mfaRequired").value(true))
                .andExpect(jsonPath("$.mfaEnrollmentRequired").value(false))
                .andExpect(cookie().doesNotExist("kh_admin_session"))
                .andExpect(cookie().doesNotExist("__Host-kh_admin_session"));
        assertEquals(0, accountRepository.findById(adminId).orElseThrow().getFailedLoginCount());

        // 4. Subsequent login WITH valid TOTP issues full authenticated session
        var fullLogin = mockMvc.perform(post("/api/v1/admin/auth/login")
                        .header("X-Forwarded-Proto", "http")
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"LocalHttpAdmin!234\",\"totpCode\":\"" + currentTotp(secret) + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authenticated").value(true))
                .andExpect(jsonPath("$.mfaRequired").value(false))
                .andExpect(cookie().exists("kh_admin_session"))
                .andReturn();
        assertFalse(fullLogin.getResponse().getCookie("kh_admin_session").getSecure());
    }

    @Test
    void missingAdminRoleFailsClosedAndLoginRateLimitIsBounded() {
        assertThrows(IllegalStateException.class, () -> authSupport.primaryRole(UUID.randomUUID()));
        String remoteAddress = "rate-limit-test-" + UUID.randomUUID();
        for (int attempt = 0; attempt < 20; attempt++) {
            assertTrue(loginRateLimiter.allow(remoteAddress));
        }
        assertFalse(loginRateLimiter.allow(remoteAddress));
    }

    @Test
    void recoveryUsesHashedFifteenMinuteSingleUseTokenAndRevokesSessions() throws Exception {
        UUID adminId = UUID.randomUUID();
        var account = new AdminAccountEntity();
        account.setId(adminId);
        account.setEmail("recovery-" + adminId + "@example.test");
        account.setDisplayName("Recovery Test Admin");
        account.setPasswordHash(passwordEncoder.encode("OldPassword!123"));
        account.setStatus("SUSPENDED");
        account.setMfaRequired(true);
        account.setFailedLoginCount(4);
        account.setLockedUntil(Instant.now().plusSeconds(120));
        account.setCreatedAt(Instant.now());
        account.setUpdatedAt(Instant.now());
        accountRepository.saveAndFlush(account);

        var session = new AdminSessionEntity();
        session.setId(UUID.randomUUID());
        session.setAdminId(adminId);
        session.setTokenHash(adminCrypto.sha256("existing-reset-test-session"));
        session.setCsrfTokenHash(adminCrypto.sha256("existing-reset-test-csrf"));
        session.setSessionPurpose(AdminSessionEntity.SessionPurpose.ADMIN);
        session.setCreatedAt(Instant.now());
        session.setExpiresAt(Instant.now().plusSeconds(3600));
        sessionRepository.saveAndFlush(session);

        mockMvc.perform(post("/api/v1/admin/auth/recovery/request")
                        .with(remoteAddress("198.51.100.61"))
                        .contentType(APPLICATION_JSON)
                        .content("{\"email\":\"" + account.getEmail() + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value(
                        "If the Admin account exists, password reset instructions will be sent if email recovery is configured."));

        var resetLink = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(emailService).sendPasswordReset(eq(account.getEmail()), resetLink.capture());
        String rawToken = java.net.URI.create(resetLink.getValue()).getQuery().substring("token=".length());
        String storedHash = jdbc.queryForObject(
                "SELECT token_hash FROM admin_recovery_tokens WHERE admin_id = ?",
                String.class, adminId);
        assertEquals(adminCrypto.sha256(rawToken), storedHash);
        var expiry = jdbc.queryForObject(
                "SELECT expires_at FROM admin_recovery_tokens WHERE admin_id = ?",
                java.sql.Timestamp.class, adminId).toInstant();
        assertTrue(expiry.isAfter(Instant.now()));
        assertTrue(expiry.isBefore(Instant.now().plusSeconds(16 * 60)));

        authService.resetPassword(rawToken, "NewPassword!456");
        var updatedAccount = accountRepository.findById(adminId).orElseThrow();
        assertTrue(passwordEncoder.matches("NewPassword!456", updatedAccount.getPasswordHash()));
        assertEquals("SUSPENDED", updatedAccount.getStatus());
        assertTrue(updatedAccount.isMfaRequired());
        assertEquals(0, updatedAccount.getFailedLoginCount());
        assertNull(updatedAccount.getLockedUntil());
        assertNotNull(sessionRepository.findById(session.getId()).orElseThrow().getRevokedAt());
        assertNotNull(jdbc.queryForObject(
                "SELECT used_at FROM admin_recovery_tokens WHERE admin_id = ?",
                java.sql.Timestamp.class, adminId));
        assertThrows(org.springframework.security.authentication.BadCredentialsException.class,
                () -> authService.resetPassword(rawToken, "AnotherPassword!789"));
    }

    private static RequestPostProcessor remoteAddress(String address) {
        return request -> {
            request.setRemoteAddr(address);
            return request;
        };
    }

    @Test
    void firstSuperAdminBootstrapUsesBcryptAndDoesNotDuplicateAccounts() {
        UUID roleId = jdbc.query(
                "SELECT id FROM admin_roles WHERE role_key = 'SUPER_ADMIN'",
                resultSet -> resultSet.next() ? resultSet.getObject("id", UUID.class) : null);
        if (roleId == null) {
            roleId = UUID.randomUUID();
            jdbc.update("INSERT INTO admin_roles (id, role_key, description, is_system_role) VALUES (?, 'SUPER_ADMIN', ?, TRUE)",
                    roleId, "Full Admin control-plane governance");
        }

        char[] password = "TestOnlyBootstrapPassword!42".toCharArray();
        assertEquals(AdminFirstSuperAdminBootstrapService.BootstrapResult.CREATED,
                superAdminBootstrap.createIfAbsent(password));
        var account = accountRepository.findByEmailIgnoreCase(
                AdminFirstSuperAdminBootstrapService.INITIAL_ADMIN_EMAIL).orElseThrow();
        assertTrue(passwordEncoder.matches("TestOnlyBootstrapPassword!42", account.getPasswordHash()));
        assertNotEquals("TestOnlyBootstrapPassword!42", account.getPasswordHash());
        assertTrue(account.isMfaRequired());
        assertEquals("ACTIVE", account.getStatus());
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM admin_account_roles WHERE admin_id = ? AND role_id = ?",
                Integer.class, account.getId(), roleId));

        String originalHash = account.getPasswordHash();
        assertEquals(AdminFirstSuperAdminBootstrapService.BootstrapResult.ALREADY_EXISTS,
                superAdminBootstrap.createIfAbsent("IgnoredReplacementPassword!42".toCharArray()));
        assertEquals(originalHash, accountRepository.findById(account.getId()).orElseThrow().getPasswordHash());
        assertEquals(1, accountRepository.findAll().stream()
                .filter(existing -> AdminFirstSuperAdminBootstrapService.INITIAL_ADMIN_EMAIL.equalsIgnoreCase(existing.getEmail()))
                .count());

        account.setFailedLoginCount(4);
        account.setLockedUntil(Instant.now().plusSeconds(600));
        accountRepository.saveAndFlush(account);

        AdminSessionEntity activeSession = new AdminSessionEntity();
        activeSession.setId(UUID.randomUUID());
        activeSession.setAdminId(account.getId());
        activeSession.setTokenHash(UUID.randomUUID().toString().replace("-", "").repeat(2));
        activeSession.setExpiresAt(Instant.now().plusSeconds(3600));
        activeSession.setCreatedAt(Instant.now());
        sessionRepository.saveAndFlush(activeSession);

        char[] replacementPassword = "TestOnlyResetPassword!43".toCharArray();
        assertEquals(1, superAdminPasswordReset.resetPassword(replacementPassword));
        var resetAccount = accountRepository.findById(account.getId()).orElseThrow();
        assertTrue(passwordEncoder.matches("TestOnlyResetPassword!43", resetAccount.getPasswordHash()));
        assertFalse(passwordEncoder.matches("TestOnlyBootstrapPassword!42", resetAccount.getPasswordHash()));
        assertEquals("ACTIVE", resetAccount.getStatus());
        assertTrue(resetAccount.isMfaRequired());
        assertNull(resetAccount.getMfaEnrolledAt());
        assertEquals(0, resetAccount.getFailedLoginCount());
        assertNull(resetAccount.getLockedUntil());
        assertNotNull(sessionRepository.findById(activeSession.getId()).orElseThrow().getRevokedAt());
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM admin_account_roles WHERE admin_id = ? AND role_id = ?",
                Integer.class, resetAccount.getId(), roleId));
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM admin_audit_events WHERE action = ? AND target_id = ?",
                Integer.class, "admin.account.password_reset", resetAccount.getId().toString()));
        java.util.Arrays.fill(replacementPassword, '\0');
    }

    private static String currentTotp(String secret) throws Exception {
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        byte[] key = new byte[secret.length() * 5 / 8];
        int buffer = 0;
        int bits = 0;
        int index = 0;
        for (char character : secret.toCharArray()) {
            buffer = (buffer << 5) | alphabet.indexOf(character);
            bits += 5;
            if (bits >= 8) key[index++] = (byte) ((buffer >> (bits -= 8)) & 0xff);
        }

        long counter = Instant.now().getEpochSecond() / 30;
        byte[] message = ByteBuffer.allocate(Long.BYTES).putLong(counter).array();
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(key, "HmacSHA1"));
        byte[] hash = mac.doFinal(message);
        int offset = hash[hash.length - 1] & 0x0f;
        int value = ((hash[offset] & 0x7f) << 24) | ((hash[offset + 1] & 0xff) << 16)
                | ((hash[offset + 2] & 0xff) << 8) | (hash[offset + 3] & 0xff);
        return "%06d".formatted(value % 1_000_000);
    }
}
