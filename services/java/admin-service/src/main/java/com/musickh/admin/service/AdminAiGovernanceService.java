package com.musickh.admin.service;

import com.musickh.admin.entity.AdminAiEvaluationEntity;
import com.musickh.admin.entity.AdminAiModelVersionEntity;
import com.musickh.admin.entity.AdminAiOutputQualityEntity;
import com.musickh.admin.entity.AdminAiPolicyEntity;
import com.musickh.admin.repository.AdminAiEvaluationRepository;
import com.musickh.admin.repository.AdminAiModelVersionRepository;
import com.musickh.admin.repository.AdminAiOutputQualityRepository;
import com.musickh.admin.repository.AdminAiPolicyRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;

@Service
public class AdminAiGovernanceService {
    private static final Set<String> PROTECTED_HERITAGE_SLUGS = Set.of(
            "keo-sarath", "pen-ran", "sinn-sisamouth", "in-yeng"
    );
    private static final Set<String> VALID_CATEGORIES = Set.of(
            "SAFETY", "COPYRIGHT", "KHMER_HERITAGE", "PROVIDER_ROUTING", "COST_GUARDRAIL"
    );
    private static final Set<String> VALID_ENFORCEMENT_MODES = Set.of("ENFORCE", "AUDIT", "DISABLED");
    private static final Set<String> VALID_BENCHMARK_SUITES = Set.of(
            "KHMER_VOCAL", "LYRICS_ALIGNMENT", "AUDIO_FIDELITY", "SAFETY_REDTEAM"
    );
    private static final Set<String> VALID_SEVERITIES = Set.of("NONE", "LOW", "MEDIUM", "HIGH");
    private static final Set<String> VALID_REVIEW_STATUSES = Set.of("APPROVED", "FLAGGED", "REJECTED");
    private static final Set<String> VALID_LIFECYCLE_STAGES = Set.of(
            "DRAFT", "CANARY", "PRODUCTION", "DEPRECATED", "BLOCKED"
    );

    private final AdminAiPolicyRepository policyRepository;
    private final AdminAiEvaluationRepository evaluationRepository;
    private final AdminAiOutputQualityRepository qualityRepository;
    private final AdminAiModelVersionRepository modelVersionRepository;
    private final AdminRbacGovernanceService auditService;

    public AdminAiGovernanceService(
            AdminAiPolicyRepository policyRepository,
            AdminAiEvaluationRepository evaluationRepository,
            AdminAiOutputQualityRepository qualityRepository,
            AdminAiModelVersionRepository modelVersionRepository,
            AdminRbacGovernanceService auditService
    ) {
        this.policyRepository = policyRepository;
        this.evaluationRepository = evaluationRepository;
        this.qualityRepository = qualityRepository;
        this.modelVersionRepository = modelVersionRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public OverviewDto getOverview() {
        List<AdminAiPolicyEntity> policies = policyRepository.findAllByOrderByCategoryAscPolicyKeyAsc();
        List<AdminAiEvaluationEntity> evals = evaluationRepository.findAllByOrderByEvaluatedAtDesc();
        List<AdminAiOutputQualityEntity> quality = qualityRepository.findAllByOrderByCreatedAtDesc();
        List<AdminAiModelVersionEntity> versions = modelVersionRepository.findAllByOrderByIsProtectedHeritageDescUpdatedAtDesc();

        long activePolicies = policies.stream().filter(AdminAiPolicyEntity::isActive).count();
        long enforcedPolicies = policies.stream()
                .filter(p -> p.isActive() && "ENFORCE".equalsIgnoreCase(p.getEnforcementMode()))
                .count();
        long passedEvals = evals.stream().filter(e -> "PASSED".equalsIgnoreCase(e.getStatus())).count();
        Double avgEvalScore = evals.isEmpty() ? null
                : evals.stream().mapToDouble(AdminAiEvaluationEntity::getScore).average().orElse(0.0);
        Double avgQualityScore = quality.isEmpty() ? null
                : quality.stream().mapToDouble(AdminAiOutputQualityEntity::getQualityScore).average().orElse(0.0);
        long flaggedQuality = quality.stream()
                .filter(q -> !"APPROVED".equalsIgnoreCase(q.getReviewStatus()))
                .count();
        long protectedModels = versions.stream().filter(AdminAiModelVersionEntity::isProtectedHeritage).count();

        return new OverviewDto(
                policies.size(),
                activePolicies,
                enforcedPolicies,
                evals.size(),
                passedEvals,
                avgEvalScore,
                quality.size(),
                avgQualityScore,
                flaggedQuality,
                versions.size(),
                protectedModels
        );
    }

    @Transactional(readOnly = true)
    public List<PolicyDto> listPolicies() {
        return policyRepository.findAllByOrderByCategoryAscPolicyKeyAsc().stream()
                .map(PolicyDto::from)
                .toList();
    }

    @Transactional
    public PolicyDto upsertPolicy(
            UUID actorId,
            String policyKey,
            String title,
            String category,
            String enforcementMode,
            String description,
            String rulesJson,
            boolean isActive,
            String ipAddress
    ) {
        String normalizedKey = normalizeSlug(policyKey, "policyKey");
        String normalizedCategory = normalizeEnum(category, VALID_CATEGORIES, "category");
        String normalizedMode = normalizeEnum(enforcementMode, VALID_ENFORCEMENT_MODES, "enforcementMode");

        if ("khmer-heritage-singer-protection".equals(normalizedKey) && (!isActive || !"ENFORCE".equals(normalizedMode))) {
            throw new SecurityException("Khmer Heritage Singer Protection policy must remain active in ENFORCE mode.");
        }

        AdminAiPolicyEntity entity = policyRepository.findByPolicyKey(normalizedKey).orElse(null);
        boolean created = entity == null;
        if (entity == null) {
            entity = new AdminAiPolicyEntity();
            entity.setId(UUID.randomUUID());
            entity.setPolicyKey(normalizedKey);
            entity.setVersion(1);
            entity.setCreatedAt(Instant.now());
        } else {
            entity.setVersion(entity.getVersion() + 1);
        }

        entity.setTitle(title.trim());
        entity.setCategory(normalizedCategory);
        entity.setEnforcementMode(normalizedMode);
        entity.setDescription(description == null ? "" : description.trim());
        entity.setRulesJson(rulesJson == null || rulesJson.isBlank() ? "{}" : rulesJson.trim());
        entity.setActive(isActive);
        entity.setUpdatedBy(actorId);
        entity.setUpdatedAt(Instant.now());

        AdminAiPolicyEntity saved = policyRepository.save(entity);
        auditService.recordAudit(
                actorId,
                created ? "AI_POLICY_CREATED" : "AI_POLICY_UPDATED",
                "AI_POLICY",
                saved.getPolicyKey(),
                ipAddress
        );
        return PolicyDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<EvaluationDto> listEvaluations() {
        return evaluationRepository.findAllByOrderByEvaluatedAtDesc().stream()
                .map(EvaluationDto::from)
                .toList();
    }

    @Transactional
    public EvaluationDto recordEvaluation(
            UUID actorId,
            String evaluationKey,
            String modelIdentifier,
            String providerSlug,
            String benchmarkSuite,
            double score,
            double passThreshold,
            int sampleCount,
            String notes,
            String ipAddress
    ) {
        if (score < 0.0 || score > 1.0) {
            throw new IllegalArgumentException("score must be between 0.0 and 1.0.");
        }
        if (passThreshold < 0.0 || passThreshold > 1.0) {
            throw new IllegalArgumentException("passThreshold must be between 0.0 and 1.0.");
        }
        if (sampleCount < 0) {
            throw new IllegalArgumentException("sampleCount must be non-negative.");
        }
        String normalizedKey = normalizeSlug(evaluationKey, "evaluationKey");
        String normalizedSuite = normalizeEnum(benchmarkSuite, VALID_BENCHMARK_SUITES, "benchmarkSuite");

        if (evaluationRepository.findByEvaluationKey(normalizedKey).isPresent()) {
            throw new IllegalArgumentException("Evaluation key already exists: " + normalizedKey);
        }

        AdminAiEvaluationEntity entity = new AdminAiEvaluationEntity();
        entity.setId(UUID.randomUUID());
        entity.setEvaluationKey(normalizedKey);
        entity.setModelIdentifier(modelIdentifier.trim());
        entity.setProviderSlug(normalizeSlug(providerSlug, "providerSlug"));
        entity.setBenchmarkSuite(normalizedSuite);
        entity.setScore(score);
        entity.setPassThreshold(passThreshold);
        entity.setStatus(score >= passThreshold ? "PASSED" : (score >= passThreshold - 0.10 ? "REVIEW_REQUIRED" : "FAILED"));
        entity.setSampleCount(sampleCount);
        entity.setNotes(notes == null ? "" : notes.trim());
        entity.setEvaluatedBy(actorId);
        entity.setEvaluatedAt(Instant.now());

        AdminAiEvaluationEntity saved = evaluationRepository.save(entity);
        auditService.recordAudit(actorId, "AI_EVALUATION_RECORDED", "AI_EVALUATION", saved.getEvaluationKey(), ipAddress);
        return EvaluationDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<OutputQualityDto> listOutputQuality() {
        return qualityRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(OutputQualityDto::from)
                .toList();
    }

    @Transactional
    public OutputQualityDto recordOutputQuality(
            UUID actorId,
            String jobReference,
            String modelIdentifier,
            String providerSlug,
            double qualityScore,
            Double khmerPronunciationScore,
            String artifactSeverity,
            String reviewStatus,
            String reviewerNotes,
            String ipAddress
    ) {
        if (qualityScore < 0.0 || qualityScore > 1.0) {
            throw new IllegalArgumentException("qualityScore must be between 0.0 and 1.0.");
        }
        if (khmerPronunciationScore != null && (khmerPronunciationScore < 0.0 || khmerPronunciationScore > 1.0)) {
            throw new IllegalArgumentException("khmerPronunciationScore must be between 0.0 and 1.0.");
        }
        String normalizedSeverity = normalizeEnum(artifactSeverity, VALID_SEVERITIES, "artifactSeverity");
        String normalizedStatus = normalizeEnum(reviewStatus, VALID_REVIEW_STATUSES, "reviewStatus");

        AdminAiOutputQualityEntity entity = new AdminAiOutputQualityEntity();
        entity.setId(UUID.randomUUID());
        entity.setJobReference(jobReference.trim());
        entity.setModelIdentifier(modelIdentifier.trim());
        entity.setProviderSlug(normalizeSlug(providerSlug, "providerSlug"));
        entity.setQualityScore(qualityScore);
        entity.setKhmerPronunciationScore(khmerPronunciationScore);
        entity.setArtifactSeverity(normalizedSeverity);
        entity.setReviewStatus(normalizedStatus);
        entity.setReviewerNotes(reviewerNotes == null ? "" : reviewerNotes.trim());
        entity.setReviewedBy(actorId);
        entity.setCreatedAt(Instant.now());

        AdminAiOutputQualityEntity saved = qualityRepository.save(entity);
        auditService.recordAudit(actorId, "AI_OUTPUT_QUALITY_REVIEWED", "AI_OUTPUT_QUALITY", saved.getJobReference(), ipAddress);
        return OutputQualityDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<ModelVersionDto> listModelVersions() {
        return modelVersionRepository.findAllByOrderByIsProtectedHeritageDescUpdatedAtDesc().stream()
                .map(ModelVersionDto::from)
                .toList();
    }

    @Transactional
    public ModelVersionDto registerOrUpdateModelVersion(
            UUID actorId,
            String modelSlug,
            String versionTag,
            String providerSlug,
            String lifecycleStage,
            String changelog,
            String ipAddress
    ) {
        String normalizedSlug = normalizeSlug(modelSlug, "modelSlug");
        if (isProtectedHeritageSlug(normalizedSlug)) {
            throw new SecurityException("Protected Khmer heritage singer models cannot be modified or deactivated.");
        }
        String normalizedVersion = versionTag.trim();
        if (normalizedVersion.isEmpty()) {
            throw new IllegalArgumentException("versionTag is required.");
        }
        String normalizedStage = normalizeEnum(lifecycleStage, VALID_LIFECYCLE_STAGES, "lifecycleStage");

        AdminAiModelVersionEntity entity = modelVersionRepository
                .findByModelSlugAndVersionTag(normalizedSlug, normalizedVersion)
                .orElse(null);

        if (entity != null && entity.isProtectedHeritage()) {
            throw new SecurityException("Protected Khmer heritage singer models cannot be modified or deactivated.");
        }

        boolean created = entity == null;
        if (entity == null) {
            entity = new AdminAiModelVersionEntity();
            entity.setId(UUID.randomUUID());
            entity.setModelSlug(normalizedSlug);
            entity.setVersionTag(normalizedVersion);
            entity.setProtectedHeritage(false);
            entity.setCreatedAt(Instant.now());
        }

        entity.setProviderSlug(normalizeSlug(providerSlug, "providerSlug"));
        entity.setLifecycleStage(normalizedStage);
        entity.setChangelog(changelog == null ? "" : changelog.trim());
        entity.setApprovedBy(actorId);
        entity.setUpdatedAt(Instant.now());

        AdminAiModelVersionEntity saved = modelVersionRepository.save(entity);
        auditService.recordAudit(
                actorId,
                created ? "AI_MODEL_VERSION_REGISTERED" : "AI_MODEL_VERSION_UPDATED",
                "AI_MODEL_VERSION",
                saved.getModelSlug() + ":" + saved.getVersionTag(),
                ipAddress
        );
        return ModelVersionDto.from(saved);
    }

    @Transactional
    public ModelVersionDto updateModelStage(UUID actorId, UUID versionId, String lifecycleStage, String ipAddress) {
        AdminAiModelVersionEntity entity = modelVersionRepository.findById(versionId)
                .orElseThrow(() -> new NoSuchElementException("Model version not found."));
        if (entity.isProtectedHeritage() || isProtectedHeritageSlug(entity.getModelSlug())) {
            throw new SecurityException("Protected Khmer heritage singer models cannot be modified or deactivated.");
        }
        String normalizedStage = normalizeEnum(lifecycleStage, VALID_LIFECYCLE_STAGES, "lifecycleStage");
        entity.setLifecycleStage(normalizedStage);
        entity.setApprovedBy(actorId);
        entity.setUpdatedAt(Instant.now());

        AdminAiModelVersionEntity saved = modelVersionRepository.save(entity);
        auditService.recordAudit(
                actorId,
                "AI_MODEL_STAGE_CHANGED",
                "AI_MODEL_VERSION",
                saved.getModelSlug() + ":" + saved.getVersionTag() + "->" + normalizedStage,
                ipAddress
        );
        return ModelVersionDto.from(saved);
    }

    private static boolean isProtectedHeritageSlug(String slug) {
        return PROTECTED_HERITAGE_SLUGS.stream().anyMatch(protectedSlug ->
                slug.equals(protectedSlug) || slug.contains(protectedSlug)
        );
    }

    private static String normalizeSlug(String value, String fieldName) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(fieldName + " is required.");
        }
        return value.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9._-]+", "-");
    }

    private static String normalizeEnum(String value, Set<String> allowed, String fieldName) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(fieldName + " is required.");
        }
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        if (!allowed.contains(normalized)) {
            throw new IllegalArgumentException("Invalid " + fieldName + ": " + value);
        }
        return normalized;
    }

    public record OverviewDto(
            long totalPolicies,
            long activePolicies,
            long enforcedPolicies,
            long totalEvaluations,
            long passedEvaluations,
            Double averageEvaluationScore,
            long totalQualityReviews,
            Double averageQualityScore,
            long flaggedQualityCount,
            long totalModelVersions,
            long protectedHeritageModels
    ) {}

    public record PolicyDto(
            UUID id,
            String policyKey,
            String title,
            String category,
            String enforcementMode,
            String description,
            String rulesJson,
            int version,
            boolean isActive,
            UUID updatedBy,
            Instant updatedAt
    ) {
        static PolicyDto from(AdminAiPolicyEntity e) {
            return new PolicyDto(
                    e.getId(), e.getPolicyKey(), e.getTitle(), e.getCategory(),
                    e.getEnforcementMode(), e.getDescription(), e.getRulesJson(),
                    e.getVersion(), e.isActive(), e.getUpdatedBy(), e.getUpdatedAt()
            );
        }
    }

    public record EvaluationDto(
            UUID id,
            String evaluationKey,
            String modelIdentifier,
            String providerSlug,
            String benchmarkSuite,
            double score,
            double passThreshold,
            String status,
            int sampleCount,
            String notes,
            UUID evaluatedBy,
            Instant evaluatedAt
    ) {
        static EvaluationDto from(AdminAiEvaluationEntity e) {
            return new EvaluationDto(
                    e.getId(), e.getEvaluationKey(), e.getModelIdentifier(), e.getProviderSlug(),
                    e.getBenchmarkSuite(), e.getScore(), e.getPassThreshold(), e.getStatus(),
                    e.getSampleCount(), e.getNotes(), e.getEvaluatedBy(), e.getEvaluatedAt()
            );
        }
    }

    public record OutputQualityDto(
            UUID id,
            String jobReference,
            String modelIdentifier,
            String providerSlug,
            double qualityScore,
            Double khmerPronunciationScore,
            String artifactSeverity,
            String reviewStatus,
            String reviewerNotes,
            UUID reviewedBy,
            Instant createdAt
    ) {
        static OutputQualityDto from(AdminAiOutputQualityEntity e) {
            return new OutputQualityDto(
                    e.getId(), e.getJobReference(), e.getModelIdentifier(), e.getProviderSlug(),
                    e.getQualityScore(), e.getKhmerPronunciationScore(), e.getArtifactSeverity(),
                    e.getReviewStatus(), e.getReviewerNotes(), e.getReviewedBy(), e.getCreatedAt()
            );
        }
    }

    public record ModelVersionDto(
            UUID id,
            String modelSlug,
            String versionTag,
            String providerSlug,
            String lifecycleStage,
            boolean isProtectedHeritage,
            String changelog,
            UUID approvedBy,
            Instant updatedAt
    ) {
        static ModelVersionDto from(AdminAiModelVersionEntity e) {
            return new ModelVersionDto(
                    e.getId(), e.getModelSlug(), e.getVersionTag(), e.getProviderSlug(),
                    e.getLifecycleStage(), e.isProtectedHeritage(), e.getChangelog(),
                    e.getApprovedBy(), e.getUpdatedAt()
            );
        }
    }
}
