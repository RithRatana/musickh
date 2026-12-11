package com.musickh.gateway.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
@ConfigurationProperties(prefix = "musickh.gateway")
public class GatewayProperties {
    private String legacyApiBaseUrl = "http://127.0.0.1:8000";
    private int connectTimeoutMs = 5000;
    private int readTimeoutMs = 30000;
    private long maxRequestBodyBytes = 10L * 1024 * 1024; // 10 MB default cap
    private String allowedOrigins = "http://localhost:3000,http://studio.localhost:3000,http://admin.localhost:3000,http://127.0.0.1:3000";
    private boolean rateLimitEnabled = true;
    private int authLimitPerMin = 30;
    private int sessionCheckLimitPerMin = 300;
    private int adminReadLimitPerMin = 600;
    private int generalLimitPerMin = 120;
    private String internalServiceToken = "";
    private String adminGatewayInternalToken = "";
    // Explicit opt-in route-by-route Strangler-Fig overrides: prefix -> target base URL
    private Map<String, String> routeOverrides = new LinkedHashMap<>();

    public String getLegacyApiBaseUrl() { return legacyApiBaseUrl; }
    public void setLegacyApiBaseUrl(String legacyApiBaseUrl) { this.legacyApiBaseUrl = legacyApiBaseUrl; }
    public int getConnectTimeoutMs() { return connectTimeoutMs; }
    public void setConnectTimeoutMs(int connectTimeoutMs) { this.connectTimeoutMs = connectTimeoutMs; }
    public int getReadTimeoutMs() { return readTimeoutMs; }
    public void setReadTimeoutMs(int readTimeoutMs) { this.readTimeoutMs = readTimeoutMs; }
    public long getMaxRequestBodyBytes() { return maxRequestBodyBytes; }
    public void setMaxRequestBodyBytes(long maxRequestBodyBytes) { this.maxRequestBodyBytes = maxRequestBodyBytes; }
    public String getAllowedOrigins() { return allowedOrigins; }
    public void setAllowedOrigins(String allowedOrigins) { this.allowedOrigins = allowedOrigins; }
    public boolean isRateLimitEnabled() { return rateLimitEnabled; }
    public void setRateLimitEnabled(boolean rateLimitEnabled) { this.rateLimitEnabled = rateLimitEnabled; }
    public int getAuthLimitPerMin() { return authLimitPerMin; }
    public void setAuthLimitPerMin(int authLimitPerMin) { this.authLimitPerMin = authLimitPerMin; }
    public int getSessionCheckLimitPerMin() { return sessionCheckLimitPerMin; }
    public void setSessionCheckLimitPerMin(int sessionCheckLimitPerMin) { this.sessionCheckLimitPerMin = sessionCheckLimitPerMin; }
    public int getAdminReadLimitPerMin() { return adminReadLimitPerMin; }
    public void setAdminReadLimitPerMin(int adminReadLimitPerMin) { this.adminReadLimitPerMin = adminReadLimitPerMin; }
    public int getGeneralLimitPerMin() { return generalLimitPerMin; }
    public void setGeneralLimitPerMin(int generalLimitPerMin) { this.generalLimitPerMin = generalLimitPerMin; }
    public String getInternalServiceToken() { return internalServiceToken; }
    public void setInternalServiceToken(String internalServiceToken) { this.internalServiceToken = internalServiceToken; }
    public String getAdminGatewayInternalToken() { return adminGatewayInternalToken; }
    public void setAdminGatewayInternalToken(String adminGatewayInternalToken) { this.adminGatewayInternalToken = adminGatewayInternalToken; }
    public Map<String, String> getRouteOverrides() { return routeOverrides; }
    public void setRouteOverrides(Map<String, String> routeOverrides) { this.routeOverrides = routeOverrides; }

    public String resolveUpstreamBaseUrl(String path) {
        if (routeOverrides != null) {
            for (var entry : routeOverrides.entrySet()) {
                if (path.startsWith(entry.getKey()) && entry.getValue() != null && !entry.getValue().isBlank()) {
                    return entry.getValue().replaceAll("/+$", "");
                }
            }
        }
        return legacyApiBaseUrl.replaceAll("/+$", "");
    }

    public List<String> getAllowedOriginList() {
        return Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}
