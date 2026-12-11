package com.musickh.gateway.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.gateway.config.GatewayProperties;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class GatewaySessionVerifier {
    public record SessionVerificationResult(
            boolean valid,
            int statusCode,
            String userId,
            String role,
            String rbacRole,
            String csrfToken,
            String errorMessage
    ) {}

    private final RestClient restClient;
    private final GatewayProperties props;
    private final ObjectMapper objectMapper;

    public GatewaySessionVerifier(
            RestClient gatewayRestClient,
            GatewayProperties props,
            ObjectMapper objectMapper
    ) {
        this.restClient = gatewayRestClient;
        this.props = props;
        this.objectMapper = objectMapper;
    }

    public SessionVerificationResult verify(
            boolean adminPath,
            String cookieHeader,
            String authorizationHeader,
            String correlationId
    ) {
        String endpoint = adminPath ? "/api/v1/admin/auth/me" : "/api/v1/auth/me";
        String url = props.getLegacyApiBaseUrl().replaceAll("/+$", "") + endpoint;

        try {
            ResponseEntity<String> resp = restClient.get()
                    .uri(url)
                    .headers(h -> {
                        if (cookieHeader != null && !cookieHeader.isBlank()) {
                            h.set(HttpHeaders.COOKIE, cookieHeader);
                        }
                        if (authorizationHeader != null && !authorizationHeader.isBlank()) {
                            h.set(HttpHeaders.AUTHORIZATION, authorizationHeader);
                        }
                        if (correlationId != null && !correlationId.isBlank()) {
                            h.set("X-Correlation-Id", correlationId);
                        }
                    })
                    .retrieve()
                    .onStatus(status -> true, (req, res) -> { /* non-throwing */ })
                    .toEntity(String.class);

            int code = resp.getStatusCode().value();
            if (code == 200 && resp.getBody() != null) {
                JsonNode node = objectMapper.readTree(resp.getBody());
                String userId = node.path("id").asText("");
                String role = node.path("role").asText("").trim().toLowerCase();
                // Older deployed Admin auth responses may not yet include rbac_role.
                // Preserve compatibility with a least-privilege base Admin role;
                // never infer SUPER_ADMIN from a missing field.
                String rbacRole = adminPath
                        ? (node.hasNonNull("rbac_role") ? node.path("rbac_role").asText("") : "admin").trim().toLowerCase()
                        : role;
                String csrfToken = node.path("csrf_token").asText("");
                if (adminPath && !"admin".equals(role)) {
                    return new SessionVerificationResult(false, 403, userId, role, rbacRole, "", "Administrator privileges required.");
                }
                if (adminPath && (userId.isBlank() || !rbacRole.matches("[a-z][a-z0-9_-]{0,63}"))) {
                    return new SessionVerificationResult(false, 403, userId, role, rbacRole, "", "Verified administrator identity or RBAC role is missing.");
                }
                return new SessionVerificationResult(true, 200, userId, role, rbacRole, csrfToken, null);
            }
            if (code == 403) {
                return new SessionVerificationResult(false, 403, "", "", "", "", "Forbidden: insufficient role or scope.");
            }
            return new SessionVerificationResult(false, 401, "", "", "", "", "Invalid or expired session.");
        } catch (Exception e) {
            return new SessionVerificationResult(false, 503, "", "", "", "", "Session verification service unavailable.");
        }
    }
}
