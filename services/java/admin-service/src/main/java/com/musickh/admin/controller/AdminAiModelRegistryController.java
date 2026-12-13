package com.musickh.admin.controller;

import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminAiGovernanceService;
import com.musickh.admin.service.AdminAiModelRegistryService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/ai-models")
public class AdminAiModelRegistryController {
    private final AdminAiModelRegistryService registryService;

    public AdminAiModelRegistryController(AdminAiModelRegistryService registryService) {
        this.registryService = registryService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.view')")
    public List<AdminAiModelRegistryService.ModelDto> listModels() {
        return registryService.listModels();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.manage')")
    public AdminAiModelRegistryService.ModelDto registerOrUpdateModel(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody RegisterModelRequest request,
            HttpServletRequest httpRequest
    ) {
        return registryService.registerOrUpdateModel(
                actor.adminId(),
                request.modelSlug(),
                request.displayName(),
                request.providerSlug(),
                request.modelType(),
                request.runtimeTarget() != null ? request.runtimeTarget() : "CLOUD_API",
                request.status() != null ? request.status() : "ACTIVE",
                request.description(),
                httpRequest.getRemoteAddr()
        );
    }

    @GetMapping("/versions")
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.view')")
    public List<AdminAiGovernanceService.ModelVersionDto> listVersions() {
        return registryService.listVersions();
    }

    @GetMapping("/configurations")
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.view')")
    public List<AdminAiModelRegistryService.ConfigDto> listConfigs() {
        return registryService.listConfigs();
    }

    @PostMapping("/configurations")
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.manage')")
    public AdminAiModelRegistryService.ConfigDto upsertConfig(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody UpsertConfigRequest request,
            HttpServletRequest httpRequest
    ) {
        return registryService.upsertConfig(
                actor.adminId(),
                request.modelSlug(),
                request.temperature() != null ? request.temperature() : 0.7,
                request.maxTokens() != null ? request.maxTokens() : 2048,
                request.maxDurationSec() != null ? request.maxDurationSec() : 240,
                request.concurrencyLimit() != null ? request.concurrencyLimit() : 4,
                request.timeoutMs() != null ? request.timeoutMs() : 30000,
                request.fallbackModelSlug(),
                request.configJson(),
                httpRequest.getRemoteAddr()
        );
    }

    @GetMapping("/tests")
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.view')")
    public List<AdminAiModelRegistryService.TestRunDto> listTests() {
        return registryService.listTests();
    }

    @PostMapping("/tests")
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.manage')")
    public AdminAiModelRegistryService.TestRunDto recordTest(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody RecordTestRequest request,
            HttpServletRequest httpRequest
    ) {
        return registryService.recordTest(
                actor.adminId(),
                request.testKey(),
                request.modelSlug(),
                request.versionTag(),
                request.testType(),
                request.latencyMs(),
                request.successRate(),
                request.passed() == null || request.passed(),
                request.notes(),
                httpRequest.getRemoteAddr()
        );
    }

    @GetMapping("/performance")
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.view')")
    public List<AdminAiModelRegistryService.PerformanceMetricDto> listPerformance() {
        return registryService.listPerformance();
    }

    @GetMapping("/licenses")
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.view')")
    public List<AdminAiModelRegistryService.LicenseDto> listLicenses() {
        return registryService.listLicenses();
    }

    @PostMapping("/licenses")
    @PreAuthorize("hasAuthority('PERM_admin.ai_models.manage')")
    public AdminAiModelRegistryService.LicenseDto upsertLicense(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody UpsertLicenseRequest request,
            HttpServletRequest httpRequest
    ) {
        return registryService.upsertLicense(
                actor.adminId(),
                request.modelSlug(),
                request.licenseType(),
                request.attributionRequired() == null || request.attributionRequired(),
                Boolean.TRUE.equals(request.commercialAllowed()),
                request.usageRestrictions(),
                request.expiresAt(),
                httpRequest.getRemoteAddr()
        );
    }

    public record RegisterModelRequest(
            @NotBlank @Size(max = 120) String modelSlug,
            @NotBlank @Size(max = 200) String displayName,
            @NotBlank @Size(max = 100) String providerSlug,
            @NotBlank @Size(max = 64) String modelType,
            @Size(max = 64) String runtimeTarget,
            @Size(max = 32) String status,
            @Size(max = 500) String description
    ) {}

    public record UpsertConfigRequest(
            @NotBlank @Size(max = 120) String modelSlug,
            Double temperature,
            Integer maxTokens,
            Integer maxDurationSec,
            Integer concurrencyLimit,
            Integer timeoutMs,
            @Size(max = 120) String fallbackModelSlug,
            String configJson
    ) {}

    public record RecordTestRequest(
            @NotBlank @Size(max = 120) String testKey,
            @NotBlank @Size(max = 120) String modelSlug,
            @Size(max = 64) String versionTag,
            @NotBlank @Size(max = 64) String testType,
            @NotNull Integer latencyMs,
            @NotNull Double successRate,
            Boolean passed,
            @Size(max = 500) String notes
    ) {}

    public record UpsertLicenseRequest(
            @NotBlank @Size(max = 120) String modelSlug,
            @NotBlank @Size(max = 64) String licenseType,
            Boolean attributionRequired,
            Boolean commercialAllowed,
            @Size(max = 500) String usageRestrictions,
            Instant expiresAt
    ) {}
}
