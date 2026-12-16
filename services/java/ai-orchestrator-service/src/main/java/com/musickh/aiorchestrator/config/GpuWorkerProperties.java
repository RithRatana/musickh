package com.musickh.aiorchestrator.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "musickh.gpu-worker")
public record GpuWorkerProperties(
        String url,
        String sharedSecret,
        int connectTimeoutMs,
        int inferenceTimeoutMs,
        boolean enabled
) {
    public GpuWorkerProperties {
        url = url == null ? "" : url.trim();
        sharedSecret = sharedSecret == null ? "" : sharedSecret.trim();
        if (connectTimeoutMs < 1 || inferenceTimeoutMs < 1) {
            throw new IllegalArgumentException("GPU worker timeouts must be positive.");
        }
    }

    public boolean configured() {
        return enabled && !url.isBlank() && !sharedSecret.isBlank();
    }
}
