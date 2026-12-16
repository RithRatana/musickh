package com.musickh.aiorchestrator.controller;

import com.musickh.aiorchestrator.dto.ServiceStatusResponse;
import com.musickh.aiorchestrator.service.DomainCoreService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai-orchestrator")
public class ServiceStatusController {
    private final DomainCoreService domainCoreService;

    public ServiceStatusController(DomainCoreService domainCoreService) {
        this.domainCoreService = domainCoreService;
    }

    @GetMapping("/status")
    public ServiceStatusResponse status() {
        return domainCoreService.getStatus();
    }
}
