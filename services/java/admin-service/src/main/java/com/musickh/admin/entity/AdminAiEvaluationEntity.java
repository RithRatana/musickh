package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_ai_evaluations")
public class AdminAiEvaluationEntity {
    @Id
    private UUID id;

    @Column(name = "evaluation_key", nullable = false, unique = true, length = 120)
    private String evaluationKey;

    @Column(name = "model_identifier", nullable = false, length = 160)
    private String modelIdentifier;

    @Column(name = "provider_slug", nullable = false, length = 100)
    private String providerSlug;

    @Column(name = "benchmark_suite", nullable = false, length = 64)
    private String benchmarkSuite;

    @Column(nullable = false)
    private double score;

    @Column(name = "pass_threshold", nullable = false)
    private double passThreshold = 0.80;

    @Column(nullable = false, length = 32)
    private String status = "PASSED";

    @Column(name = "sample_count", nullable = false)
    private int sampleCount = 0;

    @Column(nullable = false, length = 500)
    private String notes = "";

    @Column(name = "evaluated_by")
    private UUID evaluatedBy;

    @Column(name = "evaluated_at", nullable = false)
    private Instant evaluatedAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getEvaluationKey() { return evaluationKey; }
    public void setEvaluationKey(String evaluationKey) { this.evaluationKey = evaluationKey; }
    public String getModelIdentifier() { return modelIdentifier; }
    public void setModelIdentifier(String modelIdentifier) { this.modelIdentifier = modelIdentifier; }
    public String getProviderSlug() { return providerSlug; }
    public void setProviderSlug(String providerSlug) { this.providerSlug = providerSlug; }
    public String getBenchmarkSuite() { return benchmarkSuite; }
    public void setBenchmarkSuite(String benchmarkSuite) { this.benchmarkSuite = benchmarkSuite; }
    public double getScore() { return score; }
    public void setScore(double score) { this.score = score; }
    public double getPassThreshold() { return passThreshold; }
    public void setPassThreshold(double passThreshold) { this.passThreshold = passThreshold; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public int getSampleCount() { return sampleCount; }
    public void setSampleCount(int sampleCount) { this.sampleCount = sampleCount; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public UUID getEvaluatedBy() { return evaluatedBy; }
    public void setEvaluatedBy(UUID evaluatedBy) { this.evaluatedBy = evaluatedBy; }
    public Instant getEvaluatedAt() { return evaluatedAt; }
    public void setEvaluatedAt(Instant evaluatedAt) { this.evaluatedAt = evaluatedAt; }
}
