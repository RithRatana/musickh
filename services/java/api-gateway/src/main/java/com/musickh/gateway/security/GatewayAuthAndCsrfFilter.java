package com.musickh.gateway.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Set;

@Component
public class GatewayAuthAndCsrfFilter extends OncePerRequestFilter {
    private static final Set<String> PUBLIC_PATHS = Set.of(
            "/api/v1/gateway/status",
            "/api/v1/gateway/ready",
            "/api/v1/health",
            "/api/v1/health/live",
            "/api/v1/health/ready",
            "/api/v1/auth/login",
            "/api/v1/auth/register",
            "/api/v1/auth/forgot-password",
            "/api/v1/auth/reset-password",
            "/api/v1/auth/logout",
            "/api/v1/auth/me",
            "/api/v1/admin/auth/login",
            "/api/v1/admin/auth/logout",
            "/api/v1/admin/auth/me"
    );

    private static final Set<String> SAFE_METHODS = Set.of("GET", "HEAD", "OPTIONS");

    private final GatewaySessionVerifier sessionVerifier;

    public GatewayAuthAndCsrfFilter(GatewaySessionVerifier sessionVerifier) {
        this.sessionVerifier = sessionVerifier;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String path = request.getRequestURI();
        String method = request.getMethod();

        if ("OPTIONS".equalsIgnoreCase(method)
                || path.startsWith("/actuator/")
                || path.startsWith("/v3/api-docs")
                || path.startsWith("/swagger-ui")
                || path.startsWith("/api/v1/webhooks/")
                || PUBLIC_PATHS.contains(path)
                || ("GET".equalsIgnoreCase(method) && path.equals("/api/v1/studio/engines"))) {
            filterChain.doFilter(request, response);
            return;
        }

        if (!path.startsWith("/api/v1/")) {
            filterChain.doFilter(request, response);
            return;
        }

        boolean isAdminPath = path.startsWith("/api/v1/admin");
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        boolean hasBearer = authHeader != null && authHeader.toLowerCase().startsWith("bearer ");
        boolean hasUserCookie = hasCookie(request, "kh_session");
        boolean hasAdminCookie = hasCookie(request, "kh_admin_session") || hasCookie(request, "__Host-kh_admin_session");

        // Strict Admin vs. User cookie isolation (SEC-02)
        if (isAdminPath && !hasAdminCookie && !hasBearer) {
            if (hasUserCookie) {
                writeJsonError(response, 403, "forbidden", "Customer sessions cannot access Admin routes.");
                return;
            }
            writeJsonError(response, 401, "unauthorized", "Admin authentication required.");
            return;
        }
        if (!isAdminPath && !hasUserCookie && !hasBearer) {
            if (hasAdminCookie) {
                writeJsonError(response, 403, "forbidden", "Admin sessions cannot access normal User routes.");
                return;
            }
            writeJsonError(response, 401, "unauthorized", "Authentication required.");
            return;
        }

        String corrId = response.getHeader("X-Correlation-Id");
        var verified = sessionVerifier.verify(isAdminPath, request.getHeader(HttpHeaders.COOKIE), authHeader, corrId);
        if (!verified.valid()) {
            writeJsonError(response, verified.statusCode(), "auth_failed", verified.errorMessage());
            return;
        }

        // Server-side CSRF validation on cookie-authenticated state-changing requests (SEC-05)
        if (!SAFE_METHODS.contains(method.toUpperCase()) && !hasBearer) {
            String providedCsrf = request.getHeader("X-CSRF-Token");
            String expectedCsrf = verified.csrfToken();
            if (providedCsrf == null || providedCsrf.isBlank()) {
                writeJsonError(response, 403, "csrf_failed", "Invalid or missing CSRF token.");
                return;
            }
            if (expectedCsrf != null && !expectedCsrf.isBlank()) {
                if (!MessageDigest.isEqual(
                        providedCsrf.getBytes(StandardCharsets.UTF_8),
                        expectedCsrf.getBytes(StandardCharsets.UTF_8)
                )) {
                    writeJsonError(response, 403, "csrf_failed", "Invalid or missing CSRF token.");
                    return;
                }
            } else if (isAdminPath) {
                String csrfCookie = readCookieValue(request, "kh_admin_csrf");
                if (csrfCookie == null || csrfCookie.isBlank() || !MessageDigest.isEqual(
                        providedCsrf.getBytes(StandardCharsets.UTF_8),
                        csrfCookie.getBytes(StandardCharsets.UTF_8)
                )) {
                    writeJsonError(response, 403, "csrf_failed", "Invalid or missing CSRF token.");
                    return;
                }
            } else {
                writeJsonError(response, 403, "csrf_failed", "Invalid or missing CSRF token.");
                return;
            }
        }

        request.setAttribute("musickh.actor.id", verified.userId());
        request.setAttribute("musickh.actor.role", verified.role());
        filterChain.doFilter(request, response);
    }

    private boolean hasCookie(HttpServletRequest request, String name) {
        return readCookieValue(request, name) != null;
    }

    private String readCookieValue(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        for (Cookie c : cookies) {
            if (name.equals(c.getName()) && c.getValue() != null && !c.getValue().isBlank()) {
                return c.getValue();
            }
        }
        return null;
    }

    private void writeJsonError(HttpServletResponse response, int status, String error, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"" + error + "\",\"message\":\"" + message + "\"}");
    }
}
