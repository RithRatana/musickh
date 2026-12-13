package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "admin_navigation_translations")
public class AdminNavigationTranslationEntity {
    @Id
    private UUID id;

    @Column(name = "resource_type", nullable = false, length = 32)
    private String resourceType;

    @Column(name = "resource_id", nullable = false)
    private UUID resourceId;

    @Column(nullable = false, length = 16)
    private String locale;

    @Column(nullable = false, length = 200)
    private String label;

    @Column(nullable = false, length = 500)
    private String description = "";

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getResourceType() { return resourceType; }
    public void setResourceType(String resourceType) { this.resourceType = resourceType; }
    public UUID getResourceId() { return resourceId; }
    public void setResourceId(UUID resourceId) { this.resourceId = resourceId; }
    public String getLocale() { return locale; }
    public void setLocale(String locale) { this.locale = locale; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
