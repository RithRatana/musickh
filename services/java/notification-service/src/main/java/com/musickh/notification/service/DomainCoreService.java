package com.musickh.notification.service;

import com.musickh.notification.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "notification-service",
                "UP",
                "1.0.0",
                List.of("notifications"),
                Instant.now()
        );
    }
}
