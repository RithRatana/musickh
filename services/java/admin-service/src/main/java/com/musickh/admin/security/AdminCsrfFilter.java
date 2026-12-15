package com.musickh.admin.security;

import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.service.AdminCryptoService;
import com.musickh.admin.service.AdminLoginRateLimiter;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

@Component
public class AdminCsrfFilter extends OncePerRequestFilter {
    private final AdminSessionRepository sessions;
    private final AdminCryptoService crypto;
    private final AdminLoginRateLimiter rateLimiter;
    private final TrustedProxyIpResolver ipResolver;
    private final Set<String> allowedOrigins;

    public AdminCsrfFilter(
            AdminSessionRepository sessions,
            AdminCryptoService crypto,
            AdminLoginRateLimiter rateLimiter,
            TrustedProxyIpResolver ipResolver,
            @Value("${musickh.admin.url:http://admin.localhost:3000}") String adminUrl) {
        this.sessions = sessions;
        this.crypto = crypto;
        this.rateLimiter = rateLimiter;
        this.ipResolver = ipResolver;
        this.allowedOrigins = buildAllowedOrigins(adminUrl);
    }

    private static Set<String> buildAllowedOrigins(String adminUrl) {
        Set<String> origins = new HashSet<>(Set.of(
                "http://admin.localhost:3000",
                "http://localhost:3000",
                "http://127.0.0.1:3000",
                "https://admin.musickh.com"
        ));
        String extracted = extractOrigin(adminUrl);
        if (extracted != null) {
            origins.add(extracted);
        }
        return Set.copyOf(origins);
    }

    private static String extractOrigin(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) return null;
        try {
            URI uri = URI.create(rawUrl.trim());
            if (uri.getScheme() == null || uri.getHost() == null) return null;
            int port = uri.getPort();
            return port > 0
                    ? (uri.getScheme() + "://" + uri.getHost() + ":" + port).toLowerCase()
                    : (uri.getScheme() + "://" + uri.getHost()).toLowerCase();
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private boolean isAllowedOrigin(String rawUrl) {
        String normalized = extractOrigin(rawUrl);
        if (normalized == null) return false;
        if (allowedOrigins.contains(normalized)) return true;
        try {
            URI uri = URI.create(normalized);
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (scheme == null || host == null) return false;
            boolean isHttp = "http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme);
            String lowerHost = host.toLowerCase();
            return isHttp && (
                    "localhost".equals(lowerHost)
                            || "127.0.0.1".equals(lowerHost)
                            || lowerHost.endsWith(".localhost")
            );
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static void writeJsonError(HttpServletResponse response, int status, String detail) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        String safe = detail == null ? "Forbidden" : detail.replace("\\", "\\\\").replace("\"", "\\\"");
        response.getWriter().write("{\"detail\":\"" + safe + "\",\"message\":\"" + safe + "\"}");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        String method = request.getMethod();
        boolean exempt = "GET".equals(method) || "HEAD".equals(method) || "OPTIONS".equals(method)
                || "/api/v1/admin/auth/login".equals(path)
                || path.startsWith("/api/v1/admin/auth/recovery/");

        if (!exempt && SecurityContextHolder.getContext().getAuthentication() != null
                && SecurityContextHolder.getContext().getAuthentication().getPrincipal() instanceof AdminPrincipal) {
            if (!rateLimiter.allowMutation(ipResolver.resolveClientIp(request))) {
                writeJsonError(response, 429, "Too many Admin mutation requests");
                return;
            }

            String origin = request.getHeader("Origin");
            if (origin != null && !origin.isBlank()) {
                if (!isAllowedOrigin(origin)) {
                    writeJsonError(response, HttpServletResponse.SC_FORBIDDEN, "Invalid request origin: " + origin);
                    return;
                }
            } else {
                String referer = request.getHeader("Referer");
                if (referer != null && !referer.isBlank()) {
                    if (!isAllowedOrigin(referer)) {
                        writeJsonError(response, HttpServletResponse.SC_FORBIDDEN, "Invalid request referer");
                        return;
                    }
                }
            }

            String sessionToken = cookie(request, "__Host-kh_admin_session");
            if (sessionToken == null) sessionToken = cookie(request, "kh_admin_session");
            String csrfCookie = cookie(request, "kh_admin_csrf");
            String csrfHeader = request.getHeader("X-CSRF-Token");
            boolean valid = sessionToken != null && csrfCookie != null && csrfHeader != null
                    && MessageDigest.isEqual(csrfCookie.getBytes(), csrfHeader.getBytes())
                    && sessions.findActive(crypto.sha256(sessionToken), Instant.now())
                            .map(s -> s.getCsrfTokenHash() != null
                                    && MessageDigest.isEqual(s.getCsrfTokenHash().getBytes(), crypto.sha256(csrfHeader).getBytes()))
                            .orElse(false);
            if (!valid) {
                writeJsonError(response, HttpServletResponse.SC_FORBIDDEN, "CSRF validation failed");
                return;
            }
        }
        chain.doFilter(request, response);
    }

    private String cookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) return null;
        for (Cookie c : request.getCookies()) if (name.equals(c.getName())) return c.getValue();
        return null;
    }
}
