package com.musickh.admin.service;

import com.musickh.admin.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "admin-service",
                "UP",
                "1.0.0",
                List.of("audit_logs", "system_settings"),
                Instant.now()
        );
    }
}
