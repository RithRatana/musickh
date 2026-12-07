package com.musickh.aiorchestrator.service;

import com.musickh.aiorchestrator.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "ai-orchestrator-service",
                "UP",
                "1.0.0",
                List.of("ai_agents", "ai_providers", "music_engines", "ai_provider_usage_ledger"),
                Instant.now()
        );
    }

    public static final double HARD_EXTERNAL_CAP_USD = 10.00;

    public boolean isEngineVisibleInStudio(String engineKey) {
        return "ai-musickh".equalsIgnoreCase(engineKey) || "ace-step-local".equalsIgnoreCase(engineKey);
    }

    public boolean isWithinExternalBudget(double currentSpendUsd, double estimatedCostUsd) {
        return (currentSpendUsd + estimatedCostUsd) <= HARD_EXTERNAL_CAP_USD;
    }
}
