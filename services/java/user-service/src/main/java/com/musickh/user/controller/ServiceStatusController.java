package com.musickh.user.controller;

import com.musickh.user.dto.ServiceStatusResponse;
import com.musickh.user.service.DomainCoreService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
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
