package com.musickh.admin.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

/**
 * Trust boundary for the Admin Service.
 *
 * Only the API Gateway may call protected Admin endpoints. The gateway uses a
 * dedicated credential and forwards actor claims only after validating the
 * Admin session against the existing Admin authentication authority.
 */
@Component
public class InternalServiceAuthFilter extends OncePerRequestFilter {
    public static final String TOKEN_HEADER = "X-Internal-Token";
    public static final String ACTOR_ID_HEADER = "X-Actor-Id";
    public static final String ACTOR_ROLE_HEADER = "X-Actor-Role";
    public static final String ACTOR_RBAC_ROLE_HEADER = "X-Actor-Rbac-Role";

    private final String expectedToken;

    public InternalServiceAuthFilter(
            @Value("${musickh.security.admin-gateway-token:}") String expectedToken
    ) {
        this.expectedToken = expectedToken == null ? "" : expectedToken.trim();
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return path.equals("/api/v1/admin/status")
                || path.equals("/actuator/health")
                || path.equals("/actuator/info")
                || path.startsWith("/v3/api-docs/")
                || path.equals("/v3/api-docs")
                || path.startsWith("/swagger-ui/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (expectedToken.isBlank()) {
            writeError(response, HttpServletResponse.SC_SERVICE_UNAVAILABLE,
                    "admin_gateway_auth_not_configured");
            return;
        }

        String provided = request.getHeader(TOKEN_HEADER);
        if (provided == null || !MessageDigest.isEqual(
                expectedToken.getBytes(StandardCharsets.UTF_8),
                provided.getBytes(StandardCharsets.UTF_8)
        )) {
            writeError(response, HttpServletResponse.SC_UNAUTHORIZED, "invalid_internal_gateway_credential");
            return;
        }

        String actorId = request.getHeader(ACTOR_ID_HEADER);
        String actorRole = request.getHeader(ACTOR_ROLE_HEADER);
        String rbacRole = request.getHeader(ACTOR_RBAC_ROLE_HEADER);

        if (actorId == null || actorId.isBlank()
                || actorRole == null || !"admin".equalsIgnoreCase(actorRole.trim())
                || rbacRole == null || !rbacRole.trim().matches("[a-zA-Z][a-zA-Z0-9_-]{0,63}")) {
            writeError(response, HttpServletResponse.SC_FORBIDDEN, "verified_admin_identity_required");
            return;
        }

        var authorities = List.of(
                new SimpleGrantedAuthority("ROLE_ADMIN"),
                new SimpleGrantedAuthority("ROLE_RBAC_" + rbacRole.trim().toUpperCase())
        );
        var authentication = new UsernamePasswordAuthenticationToken(actorId.trim(), null, authorities);
        SecurityContextHolder.getContext().setAuthentication(authentication);
        filterChain.doFilter(request, response);
    }

    private void writeError(HttpServletResponse response, int status, String error) throws IOException {
        SecurityContextHolder.clearContext();
        response.setStatus(status);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"" + error + "\"}");
    }
}
