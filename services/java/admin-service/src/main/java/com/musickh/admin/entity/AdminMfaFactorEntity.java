package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_mfa_factors")
public class AdminMfaFactorEntity {
    @Id private UUID id;
    @Column(name = "admin_id", nullable = false) private UUID adminId;
    @Column(name = "factor_type", nullable = false, length = 32) private String factorType;
    @Column(name = "secret_ciphertext", nullable = false) private String secretCiphertext;
    @Column(name = "enrolled_at", nullable = false) private Instant enrolledAt;
    @Column(name = "revoked_at") private Instant revokedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getAdminId() { return adminId; }
    public void setAdminId(UUID adminId) { this.adminId = adminId; }
    public String getFactorType() { return factorType; }
    public void setFactorType(String factorType) { this.factorType = factorType; }
    public String getSecretCiphertext() { return secretCiphertext; }
    public void setSecretCiphertext(String secretCiphertext) { this.secretCiphertext = secretCiphertext; }
    public Instant getEnrolledAt() { return enrolledAt; }
    public void setEnrolledAt(Instant enrolledAt) { this.enrolledAt = enrolledAt; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
}
