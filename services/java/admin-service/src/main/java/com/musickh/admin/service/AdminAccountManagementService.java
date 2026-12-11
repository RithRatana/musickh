package com.musickh.admin.service;

import com.musickh.admin.dto.AdminAuthDtos;
import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.time.Duration;
import java.util.*;

@Service
public class AdminAccountManagementService {
    private final AdminAccountRepository accounts;
    private final AdminSessionRepository sessions;
    private final PasswordEncoder passwords;
    private final AdminCryptoService crypto;
    private final AdminRbacGovernanceService audit;
    private final JdbcTemplate jdbc;

    public AdminAccountManagementService(AdminAccountRepository accounts, AdminSessionRepository sessions,
                                         PasswordEncoder passwords, AdminCryptoService crypto,
                                         AdminRbacGovernanceService audit, JdbcTemplate jdbc) {
        this.accounts = accounts; this.sessions = sessions; this.passwords = passwords; this.crypto = crypto; this.audit = audit; this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public List<AdminAuthDtos.AccountResponse> list() {
        return accounts.findAll().stream().map(a -> new AdminAuthDtos.AccountResponse(a.getId(), a.getEmail(), a.getDisplayName(), a.getStatus(), a.isMfaRequired())).toList();
    }

    private static final Set<String> ALLOWED_STATUSES = Set.of("ACTIVE", "SUSPENDED", "DISABLED");

    @Transactional
    public AdminAuthDtos.AccountResponse changeStatus(UUID actorId, String actorRole, UUID targetId, String status, String ip) {
        if (!"SUPER_ADMIN".equalsIgnoreCase(actorRole)) {
            throw new SecurityException("Only SUPER_ADMIN may change Admin account status.");
        }
        String normalizedStatus = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_STATUSES.contains(normalizedStatus)) {
            throw new IllegalArgumentException("Invalid Admin account status: " + status);
        }
        if (actorId != null && actorId.equals(targetId) && !"ACTIVE".equals(normalizedStatus)) {
            throw new SecurityException("Cannot suspend or disable your own Admin account.");
        }
        var account = accounts.findById(targetId).orElseThrow(() -> new NoSuchElementException("Admin account not found"));
        String targetRole = jdbc.query(
                "SELECT r.role_key FROM admin_roles r JOIN admin_account_roles ar ON ar.role_id = r.id WHERE ar.admin_id = ?",
                (rs, n) -> rs.getString(1),
                targetId).stream().findFirst().orElse("ADMIN");
        if ("SUPER_ADMIN".equalsIgnoreCase(targetRole) && !"ACTIVE".equals(normalizedStatus) && "ACTIVE".equalsIgnoreCase(account.getStatus())) {
            Long activeSuperAdmins = jdbc.queryForObject(
                    "SELECT COUNT(DISTINCT a.id) FROM admin_accounts a " +
                            "JOIN admin_account_roles ar ON ar.admin_id = a.id " +
                            "JOIN admin_roles r ON r.id = ar.role_id " +
                            "WHERE r.role_key = 'SUPER_ADMIN' AND a.status = 'ACTIVE'",
                    Long.class);
            if (activeSuperAdmins != null && activeSuperAdmins <= 1) {
                throw new SecurityException("Cannot suspend or disable the last active SUPER_ADMIN.");
            }
        }
        account.setStatus(normalizedStatus); account.setUpdatedAt(Instant.now());
        if ("ACTIVE".equals(normalizedStatus)) { account.setFailedLoginCount(0); account.setLockedUntil(null); }
        accounts.save(account);
        if (Set.of("SUSPENDED", "DISABLED").contains(normalizedStatus)) {
            sessions.revokeAllActiveForAdmin(targetId, Instant.now());
        }
        audit.recordAudit(actorId, "admin.account.status_changed", "admin_account", targetId.toString(), ip);
        return new AdminAuthDtos.AccountResponse(account.getId(), account.getEmail(), account.getDisplayName(), account.getStatus(), account.isMfaRequired());
    }

    @Transactional
    public AdminAuthDtos.AccountResponse createAdmin(
            UUID actorId, String actorRole, String email, String displayName, String rawPassword, String roleKey, String ip) {
        if (!"SUPER_ADMIN".equalsIgnoreCase(actorRole)) {
            throw new SecurityException("Only SUPER_ADMIN may create Admin accounts.");
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (accounts.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new IllegalArgumentException("Admin email already exists.");
        }
        String targetRole = (roleKey == null || roleKey.isBlank()) ? "ADMIN" : roleKey.trim().toUpperCase(Locale.ROOT);
        List<UUID> roleIds = jdbc.query(
                "SELECT id FROM admin_roles WHERE role_key = ?",
                (rs, n) -> UUID.fromString(rs.getString(1)),
                targetRole);
        if (roleIds.isEmpty()) {
            throw new IllegalArgumentException("Unknown Admin role: " + targetRole);
        }
        AdminAccountEntity account = new AdminAccountEntity();
        account.setId(UUID.randomUUID());
        account.setEmail(normalizedEmail);
        account.setDisplayName(displayName.trim());
        account.setPasswordHash(passwords.encode(rawPassword));
        account.setStatus("ACTIVE");
        account.setMfaRequired(true);
        account.setCreatedAt(Instant.now());
        account.setUpdatedAt(Instant.now());
        accounts.save(account);
        jdbc.update("INSERT INTO admin_account_roles (admin_id, role_id) VALUES (?, ?)", account.getId(), roleIds.get(0));
        audit.recordAudit(actorId, "admin.account.created", "admin_account", account.getId().toString(), ip);
        return new AdminAuthDtos.AccountResponse(account.getId(), account.getEmail(), account.getDisplayName(), account.getStatus(), account.isMfaRequired());
    }

    @Transactional
    public AdminAuthDtos.AccountResponse invite(UUID actorId, String actorRole, String email, String displayName, String ip) {
        if (!"SUPER_ADMIN".equalsIgnoreCase(actorRole)) {
            throw new SecurityException("Only SUPER_ADMIN may invite Admin accounts.");
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (accounts.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new IllegalArgumentException("Admin email already exists.");
        }
        AdminAccountEntity account = new AdminAccountEntity();
        account.setId(UUID.randomUUID()); account.setEmail(normalizedEmail); account.setDisplayName(displayName.trim());
        account.setPasswordHash(passwords.encode(crypto.randomToken())); account.setStatus("INVITED"); account.setMfaRequired(true); account.setCreatedAt(Instant.now()); account.setUpdatedAt(Instant.now());
        accounts.save(account);
        String invitation = crypto.randomToken();
        jdbc.update("INSERT INTO admin_invitations (id, email, invitation_token_hash, invited_by, expires_at) VALUES (?, ?, ?, ?, ?)", UUID.randomUUID(), account.getEmail(), crypto.sha256(invitation), actorId, Instant.now().plus(Duration.ofDays(2)));
        audit.recordAudit(actorId, "admin.account.invited", "admin_account", account.getId().toString(), ip);
        return new AdminAuthDtos.AccountResponse(account.getId(), account.getEmail(), account.getDisplayName(), account.getStatus(), account.isMfaRequired());
    }
}
