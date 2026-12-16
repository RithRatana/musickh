package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_ai_output_quality")
public class AdminAiOutputQualityEntity {
    @Id
    private UUID id;

    @Column(name = "job_reference", nullable = false, length = 160)
    private String jobReference;

    @Column(name = "model_identifier", nullable = false, length = 160)
    private String modelIdentifier;

    @Column(name = "provider_slug", nullable = false, length = 100)
    private String providerSlug;

    @Column(name = "quality_score", nullable = false)
    private double qualityScore;

    @Column(name = "khmer_pronunciation_score")
    private Double khmerPronunciationScore;

    @Column(name = "artifact_severity", nullable = false, length = 32)
    private String artifactSeverity = "NONE";

    @Column(name = "review_status", nullable = false, length = 32)
    private String reviewStatus = "APPROVED";

    @Column(name = "reviewer_notes", nullable = false, length = 500)
    private String reviewerNotes = "";

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getJobReference() { return jobReference; }
    public void setJobReference(String jobReference) { this.jobReference = jobReference; }
    public String getModelIdentifier() { return modelIdentifier; }
    public void setModelIdentifier(String modelIdentifier) { this.modelIdentifier = modelIdentifier; }
    public String getProviderSlug() { return providerSlug; }
    public void setProviderSlug(String providerSlug) { this.providerSlug = providerSlug; }
    public double getQualityScore() { return qualityScore; }
    public void setQualityScore(double qualityScore) { this.qualityScore = qualityScore; }
    public Double getKhmerPronunciationScore() { return khmerPronunciationScore; }
    public void setKhmerPronunciationScore(Double khmerPronunciationScore) { this.khmerPronunciationScore = khmerPronunciationScore; }
    public String getArtifactSeverity() { return artifactSeverity; }
    public void setArtifactSeverity(String artifactSeverity) { this.artifactSeverity = artifactSeverity; }
    public String getReviewStatus() { return reviewStatus; }
    public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    public String getReviewerNotes() { return reviewerNotes; }
    public void setReviewerNotes(String reviewerNotes) { this.reviewerNotes = reviewerNotes; }
    public UUID getReviewedBy() { return reviewedBy; }
    public void setReviewedBy(UUID reviewedBy) { this.reviewedBy = reviewedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
