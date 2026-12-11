package com.musickh.admin.controller;

import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminAiGovernanceService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/ai-governance")
public class AdminAiGovernanceController {
    private final AdminAiGovernanceService governanceService;

    public AdminAiGovernanceController(AdminAiGovernanceService governanceService) {
        this.governanceService = governanceService;
    }

    @GetMapping("/overview")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.view')")
    public AdminAiGovernanceService.OverviewDto getOverview() {
        return governanceService.getOverview();
    }

    @GetMapping("/policies")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.view')")
    public List<AdminAiGovernanceService.PolicyDto> listPolicies() {
        return governanceService.listPolicies();
    }

    @PostMapping("/policies")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.manage')")
    public AdminAiGovernanceService.PolicyDto upsertPolicy(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody UpsertPolicyRequest request,
            HttpServletRequest httpRequest
    ) {
        return governanceService.upsertPolicy(
                actor.adminId(),
                request.policyKey(),
                request.title(),
                request.category(),
                request.enforcementMode(),
                request.description(),
                request.rulesJson(),
                request.isActive() == null || request.isActive(),
                httpRequest.getRemoteAddr()
        );
    }

    @GetMapping("/evaluations")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.view')")
    public List<AdminAiGovernanceService.EvaluationDto> listEvaluations() {
        return governanceService.listEvaluations();
    }

    @PostMapping("/evaluations")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.manage')")
    public AdminAiGovernanceService.EvaluationDto recordEvaluation(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody RecordEvaluationRequest request,
            HttpServletRequest httpRequest
    ) {
        return governanceService.recordEvaluation(
                actor.adminId(),
                request.evaluationKey(),
                request.modelIdentifier(),
                request.providerSlug(),
                request.benchmarkSuite(),
                request.score(),
                request.passThreshold() != null ? request.passThreshold() : 0.80,
                request.sampleCount() != null ? request.sampleCount() : 0,
                request.notes(),
                httpRequest.getRemoteAddr()
        );
    }

    @GetMapping("/output-quality")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.view')")
    public List<AdminAiGovernanceService.OutputQualityDto> listOutputQuality() {
        return governanceService.listOutputQuality();
    }

    @PostMapping("/output-quality")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.manage')")
    public AdminAiGovernanceService.OutputQualityDto recordOutputQuality(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody RecordOutputQualityRequest request,
            HttpServletRequest httpRequest
    ) {
        return governanceService.recordOutputQuality(
                actor.adminId(),
                request.jobReference(),
                request.modelIdentifier(),
                request.providerSlug(),
                request.qualityScore(),
                request.khmerPronunciationScore(),
                request.artifactSeverity(),
                request.reviewStatus(),
                request.reviewerNotes(),
                httpRequest.getRemoteAddr()
        );
    }

    @GetMapping("/model-versions")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.view')")
    public List<AdminAiGovernanceService.ModelVersionDto> listModelVersions() {
        return governanceService.listModelVersions();
    }

    @PostMapping("/model-versions")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.manage')")
    public AdminAiGovernanceService.ModelVersionDto registerModelVersion(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody RegisterModelVersionRequest request,
            HttpServletRequest httpRequest
    ) {
        return governanceService.registerOrUpdateModelVersion(
                actor.adminId(),
                request.modelSlug(),
                request.versionTag(),
                request.providerSlug(),
                request.lifecycleStage(),
                request.changelog(),
                httpRequest.getRemoteAddr()
        );
    }

    @PatchMapping("/model-versions/{id}/stage")
    @PreAuthorize("hasAuthority('PERM_admin.ai_governance.manage')")
    public AdminAiGovernanceService.ModelVersionDto updateModelStage(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateModelStageRequest request,
            HttpServletRequest httpRequest
    ) {
        return governanceService.updateModelStage(
                actor.adminId(),
                id,
                request.lifecycleStage(),
                httpRequest.getRemoteAddr()
        );
    }

    public record UpsertPolicyRequest(
            @NotBlank @Size(max = 120) String policyKey,
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 64) String category,
            @NotBlank @Size(max = 32) String enforcementMode,
            @Size(max = 500) String description,
            String rulesJson,
            Boolean isActive
    ) {}

    public record RecordEvaluationRequest(
            @NotBlank @Size(max = 120) String evaluationKey,
            @NotBlank @Size(max = 160) String modelIdentifier,
            @NotBlank @Size(max = 100) String providerSlug,
            @NotBlank @Size(max = 64) String benchmarkSuite,
            @NotNull Double score,
            Double passThreshold,
            Integer sampleCount,
            @Size(max = 500) String notes
    ) {}

    public record RecordOutputQualityRequest(
            @NotBlank @Size(max = 160) String jobReference,
            @NotBlank @Size(max = 160) String modelIdentifier,
            @NotBlank @Size(max = 100) String providerSlug,
            @NotNull Double qualityScore,
            Double khmerPronunciationScore,
            @NotBlank @Size(max = 32) String artifactSeverity,
            @NotBlank @Size(max = 32) String reviewStatus,
            @Size(max = 500) String reviewerNotes
    ) {}

    public record RegisterModelVersionRequest(
            @NotBlank @Size(max = 120) String modelSlug,
            @NotBlank @Size(max = 64) String versionTag,
            @NotBlank @Size(max = 100) String providerSlug,
            @NotBlank @Size(max = 32) String lifecycleStage,
            @Size(max = 500) String changelog
    ) {}

    public record UpdateModelStageRequest(
            @NotBlank @Size(max = 32) String lifecycleStage
    ) {}
}
