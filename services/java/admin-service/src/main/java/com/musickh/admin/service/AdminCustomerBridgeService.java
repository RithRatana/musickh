package com.musickh.admin.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.security.InternalServiceAuthFilter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Signed internal HTTP bridge from Java Admin Service to Customer FastAPI
 * for /api/v1/admin/user-management/* operations.
 * Preserves 100% database isolation: Admin Service NEVER connects to Customer DB.
 */
@Service
public class AdminCustomerBridgeService {

    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final String customerApiBaseUrl;
    private final String internalServiceToken;
    private final Duration readTimeout;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    @Autowired
    public AdminCustomerBridgeService(
            @Value("${musickh.customer.api-base-url:https://api.musickh.com}") String customerApiBaseUrl,
            @Value("${musickh.security.internal-service-token:}") String internalServiceToken,
            @Value("${musickh.customer.connect-timeout-ms:5000}") int connectTimeoutMs,
            @Value("${musickh.customer.read-timeout-ms:12000}") int readTimeoutMs,
            ObjectMapper objectMapper
    ) {
        this.customerApiBaseUrl = normalizeBaseUrl(customerApiBaseUrl);
        this.internalServiceToken = internalServiceToken == null ? "" : internalServiceToken.trim();
        this.readTimeout = Duration.ofMillis(Math.max(readTimeoutMs, 500));
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofMillis(Math.max(connectTimeoutMs, 500)))
                .build();
        this.objectMapper = objectMapper;
    }

    public boolean isConfigured() {
        return !customerApiBaseUrl.isEmpty() && !internalServiceToken.isEmpty();
    }

    public Map<String, Object> get(String subPath, String queryString, AdminPrincipal actor) {
        if (!isConfigured()) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("items", List.of());
            fallback.put("ledger", List.of());
            fallback.put("total", 0);
            fallback.put("bridge_configured", false);
            fallback.put("scope", "isolated_control_plane");
            return fallback;
        }
        String url = buildUrl(subPath, queryString);
        HttpRequest req = baseRequest(url, actor).GET().build();
        return execute(req);
    }

    public Map<String, Object> post(String subPath, Map<String, Object> body, AdminPrincipal actor) {
        ensureConfigured();
        String url = buildUrl(subPath, null);
        String json = serializeBody(body);
        HttpRequest req = baseRequest(url, actor)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                .build();
        return execute(req);
    }

    public Map<String, Object> patch(String subPath, Map<String, Object> body, AdminPrincipal actor) {
        ensureConfigured();
        String url = buildUrl(subPath, null);
        String json = serializeBody(body);
        HttpRequest req = baseRequest(url, actor)
                .header("Content-Type", "application/json")
                .method("PATCH", HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                .build();
        return execute(req);
    }

    public Map<String, Object> put(String subPath, Map<String, Object> body, AdminPrincipal actor) {
        ensureConfigured();
        String url = buildUrl(subPath, null);
        String json = serializeBody(body);
        HttpRequest req = baseRequest(url, actor)
                .header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                .build();
        return execute(req);
    }

    public Map<String, Object> delete(String subPath, AdminPrincipal actor) {
        ensureConfigured();
        String url = buildUrl(subPath, null);
        HttpRequest req = baseRequest(url, actor)
                .DELETE()
                .build();
        return execute(req);
    }

    private void ensureConfigured() {
        if (!isConfigured()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Customer User Management bridge is not configured (set INTERNAL_SERVICE_TOKEN and CUSTOMER_API_URL)."
            );
        }
    }

    private String buildUrl(String subPath, String queryString) {
        String cleanPath = subPath.startsWith("/") ? subPath : "/" + subPath;
        StringBuilder sb = new StringBuilder(customerApiBaseUrl)
                .append("/api/v1/admin/user-management")
                .append(cleanPath);
        if (queryString != null && !queryString.isBlank()) {
            sb.append("?").append(queryString);
        }
        return sb.toString();
    }

    private HttpRequest.Builder baseRequest(String url, AdminPrincipal actor) {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(readTimeout)
                .header("Accept", "application/json")
                .header(InternalServiceAuthFilter.TOKEN_HEADER, internalServiceToken);
        if (actor != null) {
            if (actor.adminId() != null) {
                builder.header("X-Admin-Actor-Id", actor.adminId().toString());
            }
            if (actor.email() != null && !actor.email().isBlank()) {
                builder.header("X-Admin-Actor-Email", actor.email());
            }
            if (actor.role() != null && !actor.role().isBlank()) {
                builder.header("X-Admin-Actor-Role", actor.role());
            }
        }
        return builder;
    }

    private String serializeBody(Map<String, Object> body) {
        if (body == null || body.isEmpty()) {
            return "{}";
        }
        try {
            return objectMapper.writeValueAsString(body);
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Failed to serialize request payload.");
        }
    }

    private Map<String, Object> execute(HttpRequest request) {
        HttpResponse<String> response;
        try {
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Customer API bridge request interrupted.");
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to reach Customer API service.");
        }

        int code = response.statusCode();
        String body = response.body() == null ? "" : response.body();
        if (code >= 200 && code < 300) {
            if (body.isBlank()) return Map.of();
            try {
                return objectMapper.readValue(body, MAP_TYPE);
            } catch (IOException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Invalid JSON from Customer API service.");
            }
        }

        String detail = "Customer API returned HTTP " + code + ".";
        if (!body.isBlank()) {
            try {
                Map<String, Object> parsed = objectMapper.readValue(body, MAP_TYPE);
                if (parsed.get("detail") != null && !parsed.get("detail").toString().isBlank()) {
                    detail = parsed.get("detail").toString();
                } else if (parsed.get("message") != null && !parsed.get("message").toString().isBlank()) {
                    detail = parsed.get("message").toString();
                }
            } catch (IOException ignored) {}
        }
        throw new ResponseStatusException(HttpStatusCode.valueOf(code), detail);
    }

    private static String normalizeBaseUrl(String raw) {
        if (raw == null) return "";
        String trimmed = raw.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        if (trimmed.endsWith("/api/v1")) {
            trimmed = trimmed.substring(0, trimmed.length() - "/api/v1".length());
        }
        return trimmed;
    }
}
