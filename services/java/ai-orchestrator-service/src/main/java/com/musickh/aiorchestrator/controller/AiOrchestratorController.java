package com.musickh.aiorchestrator.controller;

import com.musickh.aiorchestrator.service.DomainCoreService;
import com.musickh.aiorchestrator.service.ExternalBudgetGuardService;
import com.musickh.aiorchestrator.service.GpuWorkerClient;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/ai-orchestrator")
public class AiOrchestratorController {
    private final DomainCoreService domainCoreService;
    private final ExternalBudgetGuardService budgetGuard;
    private final GpuWorkerClient gpuWorkerClient;

    public AiOrchestratorController(DomainCoreService domainCoreService, ExternalBudgetGuardService budgetGuard,
                                    GpuWorkerClient gpuWorkerClient) {
        this.domainCoreService = domainCoreService;
        this.budgetGuard = budgetGuard;
        this.gpuWorkerClient = gpuWorkerClient;
    }

    @GetMapping("/studio-engines")
    public Map<String, Object> studioVisibleEngines() {
        return Map.of(
                "studioPolicy", "AI_MUSICKH_ONLY",
                "engines", List.of(Map.of(
                        "slug", "ai-musickh",
                        "name", "AI MusicKH",
                        "studioVisible", domainCoreService.isEngineVisibleInStudio("ai-musickh"),
                        "khmerSingingPriority", true
                ))
        );
    }

    @GetMapping("/budget")
    public Map<String, Object> externalBudgetStatus() {
        double spent = budgetGuard.getCommittedExternalUsd();
        return Map.of(
                "hardCapUsd", ExternalBudgetGuardService.HARD_EXTERNAL_CAP_USD,
                "committedUsd", spent,
                "remainingUsd", Math.max(0.0, ExternalBudgetGuardService.HARD_EXTERNAL_CAP_USD - spent)
        );
    }

    @GetMapping("/gpu-worker/ready")
    public GpuWorkerClient.WorkerReadiness gpuWorkerReadiness(
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId) {
        try {
            return gpuWorkerClient.readiness(correlationId);
        } catch (GpuWorkerClient.GpuWorkerUnavailableException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage(), ex);
        }
    }
}
