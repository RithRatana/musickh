package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_ai_model_licenses")
public class AdminAiModelLicenseEntity {
    @Id
    private UUID id;

    @Column(name = "model_slug", nullable = false, unique = true, length = 120)
    private String modelSlug;

    @Column(name = "license_type", nullable = false, length = 64)
    private String licenseType;

    @Column(name = "attribution_required", nullable = false)
    private boolean attributionRequired = true;

    @Column(name = "commercial_allowed", nullable = false)
    private boolean commercialAllowed = false;

    @Column(name = "usage_restrictions", nullable = false, length = 500)
    private String usageRestrictions = "";

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "verified_by")
    private UUID verifiedBy;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getModelSlug() { return modelSlug; }
    public void setModelSlug(String modelSlug) { this.modelSlug = modelSlug; }
    public String getLicenseType() { return licenseType; }
    public void setLicenseType(String licenseType) { this.licenseType = licenseType; }
    public boolean isAttributionRequired() { return attributionRequired; }
    public void setAttributionRequired(boolean attributionRequired) { this.attributionRequired = attributionRequired; }
    public boolean isCommercialAllowed() { return commercialAllowed; }
    public void setCommercialAllowed(boolean commercialAllowed) { this.commercialAllowed = commercialAllowed; }
    public String getUsageRestrictions() { return usageRestrictions; }
    public void setUsageRestrictions(String usageRestrictions) { this.usageRestrictions = usageRestrictions; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public UUID getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(UUID verifiedBy) { this.verifiedBy = verifiedBy; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
