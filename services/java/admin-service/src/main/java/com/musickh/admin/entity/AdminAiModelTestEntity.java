package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_ai_model_tests")
public class AdminAiModelTestEntity {
    @Id
    private UUID id;

    @Column(name = "test_key", nullable = false, unique = true, length = 120)
    private String testKey;

    @Column(name = "model_slug", nullable = false, length = 120)
    private String modelSlug;

    @Column(name = "version_tag", nullable = false, length = 64)
    private String versionTag = "v1.0";

    @Column(name = "test_type", nullable = false, length = 64)
    private String testType;

    @Column(name = "latency_ms", nullable = false)
    private int latencyMs = 0;

    @Column(name = "success_rate", nullable = false)
    private double successRate = 1.0;

    @Column(nullable = false)
    private boolean passed = true;

    @Column(nullable = false, length = 500)
    private String notes = "";

    @Column(name = "tested_by")
    private UUID testedBy;

    @Column(name = "tested_at", nullable = false)
    private Instant testedAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getTestKey() { return testKey; }
    public void setTestKey(String testKey) { this.testKey = testKey; }
    public String getModelSlug() { return modelSlug; }
    public void setModelSlug(String modelSlug) { this.modelSlug = modelSlug; }
    public String getVersionTag() { return versionTag; }
    public void setVersionTag(String versionTag) { this.versionTag = versionTag; }
    public String getTestType() { return testType; }
    public void setTestType(String testType) { this.testType = testType; }
    public int getLatencyMs() { return latencyMs; }
    public void setLatencyMs(int latencyMs) { this.latencyMs = latencyMs; }
    public double getSuccessRate() { return successRate; }
    public void setSuccessRate(double successRate) { this.successRate = successRate; }
    public boolean isPassed() { return passed; }
    public void setPassed(boolean passed) { this.passed = passed; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public UUID getTestedBy() { return testedBy; }
    public void setTestedBy(UUID testedBy) { this.testedBy = testedBy; }
    public Instant getTestedAt() { return testedAt; }
    public void setTestedAt(Instant testedAt) { this.testedAt = testedAt; }
}
