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

    @Transactional
    public AdminAuthDtos.AccountResponse changeStatus(UUID actorId, UUID targetId, String status) {
        var account = accounts.findById(targetId).orElseThrow(() -> new NoSuchElementException("Admin account not found"));
        account.setStatus(status); account.setUpdatedAt(Instant.now());
        if ("ACTIVE".equals(status)) { account.setFailedLoginCount(0); account.setLockedUntil(null); }
        accounts.save(account);
        if (Set.of("SUSPENDED", "DISABLED").contains(status)) jdbc.update("UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE admin_id = ? AND revoked_at IS NULL", targetId);
        audit.recordAudit(actorId, "admin.account.status_changed", "admin_account", targetId.toString(), null);
        return new AdminAuthDtos.AccountResponse(account.getId(), account.getEmail(), account.getDisplayName(), account.getStatus(), account.isMfaRequired());
    }

    @Transactional
    public AdminAuthDtos.AccountResponse invite(UUID actorId, String email, String displayName) {
        AdminAccountEntity account = new AdminAccountEntity();
        account.setId(UUID.randomUUID()); account.setEmail(email.trim().toLowerCase(Locale.ROOT)); account.setDisplayName(displayName.trim());
        account.setPasswordHash(passwords.encode(crypto.randomToken())); account.setStatus("INVITED"); account.setMfaRequired(true); account.setCreatedAt(Instant.now()); account.setUpdatedAt(Instant.now());
        accounts.save(account);
        String invitation = crypto.randomToken();
        jdbc.update("INSERT INTO admin_invitations (id, email, invitation_token_hash, invited_by, expires_at) VALUES (?, ?, ?, ?, ?)", UUID.randomUUID(), account.getEmail(), crypto.sha256(invitation), actorId, Instant.now().plus(Duration.ofDays(2)));
        audit.recordAudit(actorId, "admin.account.invited", "admin_account", account.getId().toString(), null);
        return new AdminAuthDtos.AccountResponse(account.getId(), account.getEmail(), account.getDisplayName(), account.getStatus(), account.isMfaRequired());
    }
}
