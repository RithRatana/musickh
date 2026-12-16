package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_ai_model_versions")
public class AdminAiModelVersionEntity {
    @Id
    private UUID id;

    @Column(name = "model_slug", nullable = false, length = 120)
    private String modelSlug;

    @Column(name = "version_tag", nullable = false, length = 64)
    private String versionTag;

    @Column(name = "provider_slug", nullable = false, length = 100)
    private String providerSlug;

    @Column(name = "lifecycle_stage", nullable = false, length = 32)
    private String lifecycleStage = "CANARY";

    @Column(name = "is_protected_heritage", nullable = false)
    private boolean isProtectedHeritage = false;

    @Column(nullable = false, length = 500)
    private String changelog = "";

    @Column(name = "approved_by")
    private UUID approvedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getModelSlug() { return modelSlug; }
    public void setModelSlug(String modelSlug) { this.modelSlug = modelSlug; }
    public String getVersionTag() { return versionTag; }
    public void setVersionTag(String versionTag) { this.versionTag = versionTag; }
    public String getProviderSlug() { return providerSlug; }
    public void setProviderSlug(String providerSlug) { this.providerSlug = providerSlug; }
    public String getLifecycleStage() { return lifecycleStage; }
    public void setLifecycleStage(String lifecycleStage) { this.lifecycleStage = lifecycleStage; }
    public boolean isProtectedHeritage() { return isProtectedHeritage; }
    public void setProtectedHeritage(boolean protectedHeritage) { isProtectedHeritage = protectedHeritage; }
    public String getChangelog() { return changelog; }
    public void setChangelog(String changelog) { this.changelog = changelog; }
    public UUID getApprovedBy() { return approvedBy; }
    public void setApprovedBy(UUID approvedBy) { this.approvedBy = approvedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
