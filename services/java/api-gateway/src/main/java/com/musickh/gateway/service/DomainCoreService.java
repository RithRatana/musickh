package com.musickh.gateway.service;

import com.musickh.gateway.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "api-gateway",
                "UP",
                "1.0.0",
                List.of(),
                Instant.now()
        );
    }
}
