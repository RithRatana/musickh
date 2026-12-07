package com.musickh.aiorchestrator.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ai_provider_usage_ledger")
public class AiUsageLedgerEntity {
    @Id
    private UUID id = UUID.randomUUID();

    @Column(nullable = false, length = 32)
    private String domain = "music";

    @Column(name = "provider_slug", nullable = false, length = 80)
    private String providerSlug;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "job_id", length = 128)
    private String jobId;

    @Column(name = "idempotency_key", length = 128, unique = true)
    private String idempotencyKey;

    @Column(name = "reserved_usd", nullable = false)
    private double reservedUsd = 0.0;

    @Column(name = "actual_usd", nullable = false)
    private double actualUsd = 0.0;

    @Column(name = "credits_charged", nullable = false)
    private int creditsCharged = 0;

    @Column(nullable = false, length = 32)
    private String status = "RESERVED";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public String getDomain() { return domain; }
    public void setDomain(String domain) { this.domain = domain; }
    public String getProviderSlug() { return providerSlug; }
    public void setProviderSlug(String providerSlug) { this.providerSlug = providerSlug; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getJobId() { return jobId; }
    public void setJobId(String jobId) { this.jobId = jobId; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    public double getReservedUsd() { return reservedUsd; }
    public void setReservedUsd(double reservedUsd) { this.reservedUsd = reservedUsd; }
    public double getActualUsd() { return actualUsd; }
    public void setActualUsd(double actualUsd) { this.actualUsd = actualUsd; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
