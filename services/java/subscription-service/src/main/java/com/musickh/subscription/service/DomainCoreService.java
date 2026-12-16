package com.musickh.subscription.service;

import com.musickh.subscription.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "subscription-service",
                "UP",
                "1.0.0",
                List.of("plans", "subscriptions"),
                Instant.now()
        );
    }
}
