package com.musickh.user.service;

import com.musickh.user.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "user-service",
                "UP",
                "1.0.0",
                List.of("user_profiles", "abuse_reports"),
                Instant.now()
        );
    }
}
