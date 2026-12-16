package com.musickh.analytics.service;

import com.musickh.analytics.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "analytics-service",
                "UP",
                "1.0.0",
                List.of(),
                Instant.now()
        );
    }
}
