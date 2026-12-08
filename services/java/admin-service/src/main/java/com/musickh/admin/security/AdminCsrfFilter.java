package com.musickh.admin.security;

import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.service.AdminCryptoService;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.time.Instant;
import java.security.MessageDigest;

@Component
public class AdminCsrfFilter extends OncePerRequestFilter {
    private final AdminSessionRepository sessions;
    private final AdminCryptoService crypto;
    public AdminCsrfFilter(AdminSessionRepository sessions, AdminCryptoService crypto) { this.sessions = sessions; this.crypto = crypto; }
    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        String path = request.getRequestURI(); String method = request.getMethod();
        boolean exempt = "GET".equals(method) || "HEAD".equals(method) || "OPTIONS".equals(method)
                || path.endsWith("/auth/login") || path.startsWith("/auth/recovery/");
        if (!exempt && SecurityContextHolder.getContext().getAuthentication() != null
                && SecurityContextHolder.getContext().getAuthentication().getPrincipal() instanceof AdminPrincipal) {
            String sessionToken = cookie(request, "__Host-kh_admin_session"); if (sessionToken == null) sessionToken = cookie(request, "kh_admin_session");
            String csrfCookie = cookie(request, "kh_admin_csrf"); String csrfHeader = request.getHeader("X-CSRF-Token");
            boolean valid = sessionToken != null && csrfCookie != null && csrfHeader != null
                    && MessageDigest.isEqual(csrfCookie.getBytes(), csrfHeader.getBytes())
                    && sessions.findActive(crypto.sha256(sessionToken), Instant.now()).map(s -> s.getCsrfTokenHash() != null && MessageDigest.isEqual(s.getCsrfTokenHash().getBytes(), crypto.sha256(csrfHeader).getBytes())).orElse(false);
            if (!valid) { response.sendError(HttpServletResponse.SC_FORBIDDEN, "CSRF validation failed"); return; }
        }
        chain.doFilter(request, response);
    }
    private String cookie(HttpServletRequest request, String name) { if (request.getCookies() == null) return null; for (Cookie c : request.getCookies()) if (name.equals(c.getName())) return c.getValue(); return null; }
}
