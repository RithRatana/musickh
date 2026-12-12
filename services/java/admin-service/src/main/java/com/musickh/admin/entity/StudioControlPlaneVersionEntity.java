package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "studio_control_plane_versions")
public class StudioControlPlaneVersionEntity {
    @Id
    @Column(nullable = false, length = 64)
    private String id;

    @Column(name = "config_key", nullable = false, length = 120)
    private String configKey;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "config_json", nullable = false, columnDefinition = "TEXT")
    private String configJson;

    @Column(name = "change_reason", nullable = false, length = 500)
    private String changeReason;

    @Column(name = "changed_by", nullable = false, length = 120)
    private String changedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getConfigKey() { return configKey; }
    public void setConfigKey(String configKey) { this.configKey = configKey; }
    public int getVersionNumber() { return versionNumber; }
    public void setVersionNumber(int versionNumber) { this.versionNumber = versionNumber; }
    public String getConfigJson() { return configJson; }
    public void setConfigJson(String configJson) { this.configJson = configJson; }
    public String getChangeReason() { return changeReason; }
    public void setChangeReason(String changeReason) { this.changeReason = changeReason; }
    public String getChangedBy() { return changedBy; }
    public void setChangedBy(String changedBy) { this.changedBy = changedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
