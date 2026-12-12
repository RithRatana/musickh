package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_sessions")
public class AdminSessionEntity {
    public enum SessionPurpose {
        ADMIN,
        MFA_ENROLLMENT
    }

    @Id private UUID id;
    @Column(name = "admin_id", nullable = false) private UUID adminId;
    @Column(name = "token_hash", nullable = false, unique = true, length = 128) private String tokenHash;
    @Column(name = "csrf_token_hash", length = 128) private String csrfTokenHash;
    @Enumerated(EnumType.STRING)
    @Column(name = "session_purpose", nullable = false, length = 24)
    private SessionPurpose sessionPurpose = SessionPurpose.ADMIN;
    @Column(name = "ip_address", length = 64) private String ipAddress;
    @Column(name = "user_agent", length = 512) private String userAgent;
    @Column(name = "expires_at", nullable = false) private Instant expiresAt;
    @Column(name = "revoked_at") private Instant revokedAt;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getAdminId() { return adminId; }
    public void setAdminId(UUID adminId) { this.adminId = adminId; }
    public String getTokenHash() { return tokenHash; }
    public void setTokenHash(String tokenHash) { this.tokenHash = tokenHash; }
    public String getCsrfTokenHash() { return csrfTokenHash; }
    public void setCsrfTokenHash(String csrfTokenHash) { this.csrfTokenHash = csrfTokenHash; }
    public SessionPurpose getSessionPurpose() { return sessionPurpose; }
    public void setSessionPurpose(SessionPurpose sessionPurpose) { this.sessionPurpose = sessionPurpose; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }
    public String getUserAgent() { return userAgent; }
    public void setUserAgent(String userAgent) { this.userAgent = userAgent; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
