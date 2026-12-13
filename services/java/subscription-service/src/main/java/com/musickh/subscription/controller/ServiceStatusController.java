package com.musickh.subscription.controller;

import com.musickh.subscription.dto.ServiceStatusResponse;
import com.musickh.subscription.service.DomainCoreService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/subscriptions")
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
