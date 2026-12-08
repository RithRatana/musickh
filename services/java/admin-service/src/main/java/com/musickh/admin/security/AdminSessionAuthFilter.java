package com.musickh.admin.security;

import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.service.AdminAuthSupport;
import com.musickh.admin.service.AdminCryptoService;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.time.Instant;
import java.util.stream.Stream;

@Component
public class AdminSessionAuthFilter extends OncePerRequestFilter {
    public static final String COOKIE = "__Host-kh_admin_session";
    private final AdminSessionRepository sessions;
    private final AdminAccountRepository accounts;
    private final AdminCryptoService crypto;
    private final AdminAuthSupport support;

    public AdminSessionAuthFilter(AdminSessionRepository sessions, AdminAccountRepository accounts,
                                  AdminCryptoService crypto, AdminAuthSupport support) {
        this.sessions = sessions; this.accounts = accounts; this.crypto = crypto; this.support = support;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication() == null) {
            String raw = readCookie(request, COOKIE);
            if (raw == null) raw = readCookie(request, "kh_admin_session");
            if (raw != null) {
                final String token = raw;
                sessions.findActive(crypto.sha256(token), Instant.now()).flatMap(session -> accounts.findById(session.getAdminId()))
                        .filter(account -> "ACTIVE".equals(account.getStatus()))
                        .ifPresent(account -> {
                            var principal = new AdminPrincipal(account.getId(), account.getEmail(), account.getDisplayName(), support.primaryRole(account.getId()), support.permissions(account.getId()));
                            var authorities = Stream.concat(Stream.of("ROLE_ADMIN", "ROLE_" + principal.role()), principal.permissions().stream().map(p -> "PERM_" + p))
                                    .map(SimpleGrantedAuthority::new).toList();
                            org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                                    new UsernamePasswordAuthenticationToken(principal, null, authorities));
                        });
            }
        }
        chain.doFilter(request, response);
    }

    private String readCookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) return null;
        for (Cookie cookie : request.getCookies()) if (name.equals(cookie.getName())) return cookie.getValue();
        return null;
    }
}
