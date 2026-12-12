package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_ai_models")
public class AdminAiModelEntity {
    @Id
    private UUID id;

    @Column(name = "model_slug", nullable = false, unique = true, length = 120)
    private String modelSlug;

    @Column(name = "display_name", nullable = false, length = 200)
    private String displayName;

    @Column(name = "provider_slug", nullable = false, length = 100)
    private String providerSlug;

    @Column(name = "model_type", nullable = false, length = 64)
    private String modelType;

    @Column(name = "runtime_target", nullable = false, length = 64)
    private String runtimeTarget = "CLOUD_API";

    @Column(nullable = false, length = 32)
    private String status = "ACTIVE";

    @Column(name = "is_protected_heritage", nullable = false)
    private boolean isProtectedHeritage = false;

    @Column(nullable = false, length = 500)
    private String description = "";

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getModelSlug() { return modelSlug; }
    public void setModelSlug(String modelSlug) { this.modelSlug = modelSlug; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getProviderSlug() { return providerSlug; }
    public void setProviderSlug(String providerSlug) { this.providerSlug = providerSlug; }
    public String getModelType() { return modelType; }
    public void setModelType(String modelType) { this.modelType = modelType; }
    public String getRuntimeTarget() { return runtimeTarget; }
    public void setRuntimeTarget(String runtimeTarget) { this.runtimeTarget = runtimeTarget; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public boolean isProtectedHeritage() { return isProtectedHeritage; }
    public void setProtectedHeritage(boolean protectedHeritage) { isProtectedHeritage = protectedHeritage; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public UUID getCreatedBy() { return createdBy; }
    public void setCreatedBy(UUID createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
