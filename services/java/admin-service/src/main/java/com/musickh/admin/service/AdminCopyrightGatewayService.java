package com.musickh.admin.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.admin.dto.AdminCopyrightDtos.TakedownReviewRequest;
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
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;

@Service
public class AdminCopyrightGatewayService {
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final String upstreamBaseUrl;
    private final String internalServiceToken;
    private final Duration readTimeout;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    @Autowired
    public AdminCopyrightGatewayService(
            @Value("${musickh.copyright.upstream-base-url:}") String upstreamBaseUrl,
            @Value("${musickh.security.internal-service-token:}") String internalServiceToken,
            @Value("${musickh.copyright.connect-timeout-ms:5000}") int connectTimeoutMs,
            @Value("${musickh.copyright.read-timeout-ms:10000}") int readTimeoutMs,
            ObjectMapper objectMapper
    ) {
        this.upstreamBaseUrl = normalizeBaseUrl(upstreamBaseUrl);
        this.internalServiceToken = internalServiceToken == null ? "" : internalServiceToken.trim();
        this.readTimeout = Duration.ofMillis(Math.max(readTimeoutMs, 100));
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(Math.max(connectTimeoutMs, 100)))
                .build();
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> listTakedowns(String statusFilter, String correlationId, AdminPrincipal actor) {
        ensureConfigured();
        StringBuilder url = new StringBuilder(upstreamBaseUrl)
                .append("/api/v1/internal/copyright/takedowns");
        if (statusFilter != null && !statusFilter.isBlank()) {
            url.append("?status_filter=")
                    .append(URLEncoder.encode(statusFilter.trim(), StandardCharsets.UTF_8));
        }
        HttpRequest request = baseRequest(url.toString(), correlationId, actor)
                .GET()
                .build();
        return execute(request);
    }

    public Map<String, Object> getTakedown(UUID takedownId, String correlationId, AdminPrincipal actor) {
        ensureConfigured();
        String url = upstreamBaseUrl + "/api/v1/internal/copyright/takedowns/" + takedownId;
        HttpRequest request = baseRequest(url, correlationId, actor)
                .GET()
                .build();
        return execute(request);
    }

    public Map<String, Object> reviewTakedown(
            UUID takedownId,
            TakedownReviewRequest body,
            String correlationId,
            AdminPrincipal actor
    ) {
        ensureConfigured();
        String url = upstreamBaseUrl + "/api/v1/internal/copyright/takedowns/" + takedownId + "/review";
        String payload;
        try {
            payload = objectMapper.writeValueAsString(body);
        } catch (IOException ex) {
            throw new IllegalArgumentException("Failed to serialize takedown review request.", ex);
        }
        HttpRequest request = baseRequest(url, correlationId, actor)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8))
                .build();
        return execute(request);
    }

    private void ensureConfigured() {
        if (upstreamBaseUrl.isEmpty() || internalServiceToken.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Copyright takedown gateway is not configured."
            );
        }
    }

    private HttpRequest.Builder baseRequest(String url, String correlationId, AdminPrincipal actor) {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(readTimeout)
                .header("Accept", "application/json")
                .header(InternalServiceAuthFilter.TOKEN_HEADER, internalServiceToken);
        if (actor != null) {
            if (actor.email() != null && !actor.email().isBlank()) {
                builder.header("X-Admin-Actor-Email", actor.email());
            }
            if (actor.adminId() != null) {
                builder.header("X-Admin-Actor-Id", actor.adminId().toString());
            }
        }
        if (correlationId != null && !correlationId.isBlank()) {
            builder.header("X-Correlation-Id", correlationId.trim());
        }
        return builder;
    }

    private Map<String, Object> execute(HttpRequest request) {
        HttpResponse<String> response;
        try {
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Upstream copyright service request was interrupted."
            );
        } catch (IOException ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to reach upstream copyright service."
            );
        }

        int statusCode = response.statusCode();
        String body = response.body() == null ? "" : response.body();

        if (statusCode >= 200 && statusCode < 300) {
            if (body.isBlank()) {
                return Map.of();
            }
            try {
                return objectMapper.readValue(body, MAP_TYPE);
            } catch (IOException ex) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Invalid JSON response from upstream copyright service."
                );
            }
        }

        String detail = extractErrorDetail(body, statusCode);
        throw new ResponseStatusException(HttpStatusCode.valueOf(statusCode), detail);
    }

    private String extractErrorDetail(String body, int statusCode) {
        if (body != null && !body.isBlank()) {
            try {
                Map<String, Object> parsed = objectMapper.readValue(body, MAP_TYPE);
                Object detail = parsed.get("detail");
                if (detail != null && !detail.toString().isBlank()) {
                    return detail.toString();
                }
                Object message = parsed.get("message");
                if (message != null && !message.toString().isBlank()) {
                    return message.toString();
                }
            } catch (IOException ignored) {
                // Fall back to default message below when upstream body is not JSON.
            }
        }
        return "Upstream copyright service returned HTTP " + statusCode + ".";
    }

    private static String normalizeBaseUrl(String raw) {
        if (raw == null) {
            return "";
        }
        String trimmed = raw.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }
}
