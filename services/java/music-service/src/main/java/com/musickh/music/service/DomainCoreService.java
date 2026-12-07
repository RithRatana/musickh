package com.musickh.music.service;

import com.musickh.music.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "music-service",
                "UP",
                "1.0.0",
                List.of("projects", "songs", "generation_jobs", "conversion_jobs", "separation_jobs"),
                Instant.now()
        );
    }
}
