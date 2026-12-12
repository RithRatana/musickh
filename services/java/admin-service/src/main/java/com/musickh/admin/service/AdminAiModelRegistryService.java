package com.musickh.admin.service;

import com.musickh.admin.entity.AdminAiEvaluationEntity;
import com.musickh.admin.entity.AdminAiModelConfigEntity;
import com.musickh.admin.entity.AdminAiModelEntity;
import com.musickh.admin.entity.AdminAiModelLicenseEntity;
import com.musickh.admin.entity.AdminAiModelTestEntity;
import com.musickh.admin.entity.AdminAiModelVersionEntity;
import com.musickh.admin.repository.AdminAiEvaluationRepository;
import com.musickh.admin.repository.AdminAiModelConfigRepository;
import com.musickh.admin.repository.AdminAiModelLicenseRepository;
import com.musickh.admin.repository.AdminAiModelRepository;
import com.musickh.admin.repository.AdminAiModelTestRepository;
import com.musickh.admin.repository.AdminAiModelVersionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class AdminAiModelRegistryService {
    private static final Set<String> PROTECTED_HERITAGE_SLUGS = Set.of(
            "keo-sarath", "pen-ran", "sinn-sisamouth", "in-yeng"
    );
    private static final Set<String> VALID_MODEL_TYPES = Set.of(
            "MUSIC_GEN", "VOCAL_CLONE", "STEM_SEPARATION", "LLM_ASSISTANT", "AUDIO_MASTERING"
    );
    private static final Set<String> VALID_RUNTIME_TARGETS = Set.of("CLOUD_API", "GPU_WORKER", "HYBRID");
    private static final Set<String> VALID_STATUSES = Set.of("ACTIVE", "STAGING", "DEPRECATED", "BLOCKED");
    private static final Set<String> VALID_TEST_TYPES = Set.of("LATENCY", "KHMER_VOCAL", "AUDIO_QUALITY", "SAFETY");
    private static final Set<String> VALID_LICENSE_TYPES = Set.of(
            "PROPRIETARY", "HERITAGE_PROTECTED", "COMMERCIAL_API", "OPEN_WEIGHTS"
    );

    private final AdminAiModelRepository modelRepository;
    private final AdminAiModelVersionRepository versionRepository;
    private final AdminAiModelConfigRepository configRepository;
    private final AdminAiModelTestRepository testRepository;
    private final AdminAiModelLicenseRepository licenseRepository;
    private final AdminAiEvaluationRepository evaluationRepository;
    private final AdminRbacGovernanceService auditService;

    public AdminAiModelRegistryService(
            AdminAiModelRepository modelRepository,
            AdminAiModelVersionRepository versionRepository,
            AdminAiModelConfigRepository configRepository,
            AdminAiModelTestRepository testRepository,
            AdminAiModelLicenseRepository licenseRepository,
            AdminAiEvaluationRepository evaluationRepository,
            AdminRbacGovernanceService auditService
    ) {
        this.modelRepository = modelRepository;
        this.versionRepository = versionRepository;
        this.configRepository = configRepository;
        this.testRepository = testRepository;
        this.licenseRepository = licenseRepository;
        this.evaluationRepository = evaluationRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<ModelDto> listModels() {
        return modelRepository.findAllByOrderByIsProtectedHeritageDescUpdatedAtDesc().stream()
                .map(ModelDto::from)
                .toList();
    }

    @Transactional
    public ModelDto registerOrUpdateModel(
            UUID actorId,
            String modelSlug,
            String displayName,
            String providerSlug,
            String modelType,
            String runtimeTarget,
            String status,
            String description,
            String ipAddress
    ) {
        String slug = normalizeSlug(modelSlug, "modelSlug");
        if (isProtectedHeritageSlug(slug)) {
            throw new SecurityException("Protected Khmer heritage singer models cannot be modified or deactivated.");
        }
        String normalizedType = normalizeEnum(modelType, VALID_MODEL_TYPES, "modelType");
        String normalizedRuntime = normalizeEnum(runtimeTarget, VALID_RUNTIME_TARGETS, "runtimeTarget");
        String normalizedStatus = normalizeEnum(status, VALID_STATUSES, "status");

        AdminAiModelEntity entity = modelRepository.findByModelSlug(slug).orElse(null);
        if (entity != null && entity.isProtectedHeritage()) {
            throw new SecurityException("Protected Khmer heritage singer models cannot be modified or deactivated.");
        }
        boolean created = entity == null;
        if (entity == null) {
            entity = new AdminAiModelEntity();
            entity.setId(UUID.randomUUID());
            entity.setModelSlug(slug);
            entity.setProtectedHeritage(false);
            entity.setCreatedBy(actorId);
            entity.setCreatedAt(Instant.now());
        }

        entity.setDisplayName(displayName.trim());
        entity.setProviderSlug(normalizeSlug(providerSlug, "providerSlug"));
        entity.setModelType(normalizedType);
        entity.setRuntimeTarget(normalizedRuntime);
        entity.setStatus(normalizedStatus);
        entity.setDescription(description == null ? "" : description.trim());
        entity.setUpdatedAt(Instant.now());

        AdminAiModelEntity saved = modelRepository.save(entity);
        auditService.recordAudit(
                actorId,
                created ? "AI_MODEL_REGISTERED" : "AI_MODEL_UPDATED",
                "AI_MODEL",
                saved.getModelSlug(),
                ipAddress
        );
        return ModelDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<AdminAiGovernanceService.ModelVersionDto> listVersions() {
        return versionRepository.findAllByOrderByIsProtectedHeritageDescUpdatedAtDesc().stream()
                .map(e -> new AdminAiGovernanceService.ModelVersionDto(
                        e.getId(), e.getModelSlug(), e.getVersionTag(), e.getProviderSlug(),
                        e.getLifecycleStage(), e.isProtectedHeritage(), e.getChangelog(),
                        e.getApprovedBy(), e.getUpdatedAt()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ConfigDto> listConfigs() {
        return configRepository.findAllByOrderByUpdatedAtDesc().stream()
                .map(ConfigDto::from)
                .toList();
    }

    @Transactional
    public ConfigDto upsertConfig(
            UUID actorId,
            String modelSlug,
            double temperature,
            int maxTokens,
            int maxDurationSec,
            int concurrencyLimit,
            int timeoutMs,
            String fallbackModelSlug,
            String configJson,
            String ipAddress
    ) {
        String slug = normalizeSlug(modelSlug, "modelSlug");
        if (isProtectedHeritageSlug(slug)) {
            throw new SecurityException("Protected Khmer heritage singer models cannot be modified.");
        }
        if (temperature < 0.0 || temperature > 2.0) {
            throw new IllegalArgumentException("temperature must be between 0.0 and 2.0.");
        }
        if (maxTokens < 1 || maxDurationSec < 1 || concurrencyLimit < 1 || timeoutMs < 500) {
            throw new IllegalArgumentException("Numeric runtime limits must be positive.");
        }

        AdminAiModelConfigEntity entity = configRepository.findByModelSlug(slug).orElse(null);
        boolean created = entity == null;
        if (entity == null) {
            entity = new AdminAiModelConfigEntity();
            entity.setId(UUID.randomUUID());
            entity.setModelSlug(slug);
        }

        entity.setTemperature(temperature);
        entity.setMaxTokens(maxTokens);
        entity.setMaxDurationSec(maxDurationSec);
        entity.setConcurrencyLimit(concurrencyLimit);
        entity.setTimeoutMs(timeoutMs);
        entity.setFallbackModelSlug(fallbackModelSlug == null ? "" : fallbackModelSlug.trim().toLowerCase(Locale.ROOT));
        entity.setConfigJson(configJson == null || configJson.isBlank() ? "{}" : configJson.trim());
        entity.setUpdatedBy(actorId);
        entity.setUpdatedAt(Instant.now());

        AdminAiModelConfigEntity saved = configRepository.save(entity);
        auditService.recordAudit(
                actorId,
                created ? "AI_MODEL_CONFIG_CREATED" : "AI_MODEL_CONFIG_UPDATED",
                "AI_MODEL_CONFIG",
                saved.getModelSlug(),
                ipAddress
        );
        return ConfigDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<TestRunDto> listTests() {
        return testRepository.findAllByOrderByTestedAtDesc().stream()
                .map(TestRunDto::from)
                .toList();
    }

    @Transactional
    public TestRunDto recordTest(
            UUID actorId,
            String testKey,
            String modelSlug,
            String versionTag,
            String testType,
            int latencyMs,
            double successRate,
            boolean passed,
            String notes,
            String ipAddress
    ) {
        String key = normalizeSlug(testKey, "testKey");
        if (testRepository.findByTestKey(key).isPresent()) {
            throw new IllegalArgumentException("testKey already exists: " + key);
        }
        if (latencyMs < 0) {
            throw new IllegalArgumentException("latencyMs must be non-negative.");
        }
        if (successRate < 0.0 || successRate > 1.0) {
            throw new IllegalArgumentException("successRate must be between 0.0 and 1.0.");
        }
        String normalizedType = normalizeEnum(testType, VALID_TEST_TYPES, "testType");

        AdminAiModelTestEntity entity = new AdminAiModelTestEntity();
        entity.setId(UUID.randomUUID());
        entity.setTestKey(key);
        entity.setModelSlug(normalizeSlug(modelSlug, "modelSlug"));
        entity.setVersionTag(versionTag == null || versionTag.isBlank() ? "v1.0" : versionTag.trim());
        entity.setTestType(normalizedType);
        entity.setLatencyMs(latencyMs);
        entity.setSuccessRate(successRate);
        entity.setPassed(passed);
        entity.setNotes(notes == null ? "" : notes.trim());
        entity.setTestedBy(actorId);
        entity.setTestedAt(Instant.now());

        AdminAiModelTestEntity saved = testRepository.save(entity);
        auditService.recordAudit(actorId, "AI_MODEL_TEST_RECORDED", "AI_MODEL_TEST", saved.getTestKey(), ipAddress);
        return TestRunDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<PerformanceMetricDto> listPerformance() {
        List<AdminAiModelEntity> models = modelRepository.findAllByOrderByIsProtectedHeritageDescUpdatedAtDesc();
        List<AdminAiModelTestEntity> tests = testRepository.findAllByOrderByTestedAtDesc();
        List<AdminAiEvaluationEntity> evals = evaluationRepository.findAllByOrderByEvaluatedAtDesc();

        Set<String> slugs = new LinkedHashSet<>();
        models.forEach(m -> slugs.add(m.getModelSlug()));
        tests.forEach(t -> slugs.add(t.getModelSlug()));

        List<PerformanceMetricDto> result = new ArrayList<>();
        for (String slug : slugs) {
            List<AdminAiModelTestEntity> modelTests = tests.stream().filter(t -> t.getModelSlug().equals(slug)).toList();
            List<AdminAiEvaluationEntity> modelEvals = evals.stream().filter(e -> e.getModelIdentifier().equalsIgnoreCase(slug)).toList();
            Double avgLatency = modelTests.isEmpty() ? null
                    : modelTests.stream().mapToInt(AdminAiModelTestEntity::getLatencyMs).average().orElse(0.0);
            Double avgSuccess = modelTests.isEmpty() ? null
                    : modelTests.stream().mapToDouble(AdminAiModelTestEntity::getSuccessRate).average().orElse(0.0);
            long passedCount = modelTests.stream().filter(AdminAiModelTestEntity::isPassed).count();
            Double avgEval = modelEvals.isEmpty() ? null
                    : modelEvals.stream().mapToDouble(AdminAiEvaluationEntity::getScore).average().orElse(0.0);

            result.add(new PerformanceMetricDto(
                    slug,
                    modelTests.size(),
                    passedCount,
                    avgLatency,
                    avgSuccess,
                    avgEval
            ));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<LicenseDto> listLicenses() {
        return licenseRepository.findAllByOrderByUpdatedAtDesc().stream()
                .map(LicenseDto::from)
                .toList();
    }

    @Transactional
    public LicenseDto upsertLicense(
            UUID actorId,
            String modelSlug,
            String licenseType,
            boolean attributionRequired,
            boolean commercialAllowed,
            String usageRestrictions,
            Instant expiresAt,
            String ipAddress
    ) {
        String slug = normalizeSlug(modelSlug, "modelSlug");
        if (isProtectedHeritageSlug(slug)) {
            throw new SecurityException("Protected Khmer heritage singer model licenses cannot be modified.");
        }
        String normalizedLicense = normalizeEnum(licenseType, VALID_LICENSE_TYPES, "licenseType");

        AdminAiModelLicenseEntity entity = licenseRepository.findByModelSlug(slug).orElse(null);
        boolean created = entity == null;
        if (entity == null) {
            entity = new AdminAiModelLicenseEntity();
            entity.setId(UUID.randomUUID());
            entity.setModelSlug(slug);
        }

        entity.setLicenseType(normalizedLicense);
        entity.setAttributionRequired(attributionRequired);
        entity.setCommercialAllowed(commercialAllowed);
        entity.setUsageRestrictions(usageRestrictions == null ? "" : usageRestrictions.trim());
        entity.setExpiresAt(expiresAt);
        entity.setVerifiedBy(actorId);
        entity.setUpdatedAt(Instant.now());

        AdminAiModelLicenseEntity saved = licenseRepository.save(entity);
        auditService.recordAudit(
                actorId,
                created ? "AI_MODEL_LICENSE_CREATED" : "AI_MODEL_LICENSE_UPDATED",
                "AI_MODEL_LICENSE",
                saved.getModelSlug(),
                ipAddress
        );
        return LicenseDto.from(saved);
    }

    private static boolean isProtectedHeritageSlug(String slug) {
        return PROTECTED_HERITAGE_SLUGS.stream().anyMatch(p -> slug.equals(p) || slug.contains(p));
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

    public record ModelDto(
            UUID id,
            String modelSlug,
            String displayName,
            String providerSlug,
            String modelType,
            String runtimeTarget,
            String status,
            boolean isProtectedHeritage,
            String description,
            Instant updatedAt
    ) {
        static ModelDto from(AdminAiModelEntity e) {
            return new ModelDto(
                    e.getId(), e.getModelSlug(), e.getDisplayName(), e.getProviderSlug(),
                    e.getModelType(), e.getRuntimeTarget(), e.getStatus(),
                    e.isProtectedHeritage(), e.getDescription(), e.getUpdatedAt()
            );
        }
    }

    public record ConfigDto(
            UUID id,
            String modelSlug,
            double temperature,
            int maxTokens,
            int maxDurationSec,
            int concurrencyLimit,
            int timeoutMs,
            String fallbackModelSlug,
            String configJson,
            Instant updatedAt
    ) {
        static ConfigDto from(AdminAiModelConfigEntity e) {
            return new ConfigDto(
                    e.getId(), e.getModelSlug(), e.getTemperature(), e.getMaxTokens(),
                    e.getMaxDurationSec(), e.getConcurrencyLimit(), e.getTimeoutMs(),
                    e.getFallbackModelSlug(), e.getConfigJson(), e.getUpdatedAt()
            );
        }
    }

    public record TestRunDto(
            UUID id,
            String testKey,
            String modelSlug,
            String versionTag,
            String testType,
            int latencyMs,
            double successRate,
            boolean passed,
            String notes,
            Instant testedAt
    ) {
        static TestRunDto from(AdminAiModelTestEntity e) {
            return new TestRunDto(
                    e.getId(), e.getTestKey(), e.getModelSlug(), e.getVersionTag(),
                    e.getTestType(), e.getLatencyMs(), e.getSuccessRate(), e.isPassed(),
                    e.getNotes(), e.getTestedAt()
            );
        }
    }

    public record PerformanceMetricDto(
            String modelSlug,
            long testRuns,
            long passedTests,
            Double avgLatencyMs,
            Double avgSuccessRate,
            Double avgEvaluationScore
    ) {}

    public record LicenseDto(
            UUID id,
            String modelSlug,
            String licenseType,
            boolean attributionRequired,
            boolean commercialAllowed,
            String usageRestrictions,
            Instant expiresAt,
            Instant updatedAt
    ) {
        static LicenseDto from(AdminAiModelLicenseEntity e) {
            return new LicenseDto(
                    e.getId(), e.getModelSlug(), e.getLicenseType(), e.isAttributionRequired(),
                    e.isCommercialAllowed(), e.getUsageRestrictions(), e.getExpiresAt(), e.getUpdatedAt()
            );
        }
    }
}
