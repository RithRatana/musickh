package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_audit_events")
public class AuditLogEntity {
    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "actor_admin_id")
    private UUID actorAdminId;

    @Column(nullable = false, length = 120)
    private String action;

    @Column(name = "target_type", length = 80)
    private String targetType;

    @Column(name = "target_id", length = 120)
    private String targetId;

    @Column(name = "ip_address", length = 64)
    private String ipAddress;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "event_hash", nullable = false, updatable = false, length = 64)
    private String eventHash;
    @Column(name = "correlation_id", length = 128) private String correlationId;
    @Column(nullable = false, length = 32) private String outcome = "SUCCESS";
    @Column(name = "metadata_json") private String metadataJson;

    public UUID getId() { return id; }
    public UUID getActorAdminId() { return actorAdminId; }
    public void setActorAdminId(UUID actorAdminId) { this.actorAdminId = actorAdminId; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
    public String getTargetType() { return targetType; }
    public void setTargetType(String targetType) { this.targetType = targetType; }
    public String getTargetId() { return targetId; }
    public void setTargetId(String targetId) { this.targetId = targetId; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }
    public Instant getCreatedAt() { return createdAt; }
    public String getEventHash() { return eventHash; }
    public void setEventHash(String eventHash) { this.eventHash = eventHash; }
    public String getCorrelationId() { return correlationId; }
    public void setCorrelationId(String correlationId) { this.correlationId = correlationId; }
    public String getOutcome() { return outcome; }
    public void setOutcome(String outcome) { this.outcome = outcome; }
    public String getMetadataJson() { return metadataJson; }
    public void setMetadataJson(String metadataJson) { this.metadataJson = metadataJson; }
}
