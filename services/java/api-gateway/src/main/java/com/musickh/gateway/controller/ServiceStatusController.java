package com.musickh.gateway.controller;

import com.musickh.gateway.config.GatewayProperties;
import com.musickh.gateway.dto.ServiceStatusResponse;
import com.musickh.gateway.service.DomainCoreService;
import com.musickh.gateway.service.RedisRateLimiterService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/gateway")
public class ServiceStatusController {
    private final DomainCoreService domainCoreService;
    private final RestClient restClient;
    private final GatewayProperties props;
    private final RedisRateLimiterService rateLimiterService;

    public ServiceStatusController(
            DomainCoreService domainCoreService,
            RestClient gatewayRestClient,
            GatewayProperties props,
            RedisRateLimiterService rateLimiterService
    ) {
        this.domainCoreService = domainCoreService;
        this.restClient = gatewayRestClient;
        this.props = props;
        this.rateLimiterService = rateLimiterService;
    }

    @GetMapping("/status")
    public ServiceStatusResponse status() {
        return domainCoreService.getStatus();
    }

    @GetMapping("/ready")
    public ResponseEntity<Map<String, Object>> ready() {
        boolean legacyHealthy = false;
        try {
            String url = props.getLegacyApiBaseUrl().replaceAll("/+$", "") + "/api/v1/health";
            var resp = restClient.get().uri(url).retrieve().onStatus(s -> true, (q, r) -> {}).toBodilessEntity();
            legacyHealthy = resp.getStatusCode().is2xxSuccessful();
        } catch (Exception ignored) {
        }
        boolean redisHealthy = rateLimiterService.isRedisHealthy();
        return ResponseEntity.ok(Map.of(
                "service", "api-gateway",
                "ready", legacyHealthy,
                "legacyUpstreamHealthy", legacyHealthy,
                "redisRateLimiterHealthy", redisHealthy,
                "timestamp", Instant.now().toString()
        ));
    }
}
