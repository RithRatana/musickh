package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_ai_model_configs")
public class AdminAiModelConfigEntity {
    @Id
    private UUID id;

    @Column(name = "model_slug", nullable = false, unique = true, length = 120)
    private String modelSlug;

    @Column(nullable = false)
    private double temperature = 0.7;

    @Column(name = "max_tokens", nullable = false)
    private int maxTokens = 2048;

    @Column(name = "max_duration_sec", nullable = false)
    private int maxDurationSec = 240;

    @Column(name = "concurrency_limit", nullable = false)
    private int concurrencyLimit = 4;

    @Column(name = "timeout_ms", nullable = false)
    private int timeoutMs = 30000;

    @Column(name = "fallback_model_slug", nullable = false, length = 120)
    private String fallbackModelSlug = "";

    @Column(name = "config_json", nullable = false, columnDefinition = "TEXT")
    private String configJson = "{}";

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getModelSlug() { return modelSlug; }
    public void setModelSlug(String modelSlug) { this.modelSlug = modelSlug; }
    public double getTemperature() { return temperature; }
    public void setTemperature(double temperature) { this.temperature = temperature; }
    public int getMaxTokens() { return maxTokens; }
    public void setMaxTokens(int maxTokens) { this.maxTokens = maxTokens; }
    public int getMaxDurationSec() { return maxDurationSec; }
    public void setMaxDurationSec(int maxDurationSec) { this.maxDurationSec = maxDurationSec; }
    public int getConcurrencyLimit() { return concurrencyLimit; }
    public void setConcurrencyLimit(int concurrencyLimit) { this.concurrencyLimit = concurrencyLimit; }
    public int getTimeoutMs() { return timeoutMs; }
    public void setTimeoutMs(int timeoutMs) { this.timeoutMs = timeoutMs; }
    public String getFallbackModelSlug() { return fallbackModelSlug; }
    public void setFallbackModelSlug(String fallbackModelSlug) { this.fallbackModelSlug = fallbackModelSlug; }
    public String getConfigJson() { return configJson; }
    public void setConfigJson(String configJson) { this.configJson = configJson; }
    public UUID getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(UUID updatedBy) { this.updatedBy = updatedBy; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
