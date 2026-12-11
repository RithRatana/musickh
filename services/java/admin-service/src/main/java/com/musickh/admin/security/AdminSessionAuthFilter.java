package com.musickh.admin.security;

import com.musickh.admin.entity.AdminAccountEntity;
import com.musickh.admin.entity.AdminSessionEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.service.AdminAuthSupport;
import com.musickh.admin.service.AdminCryptoService;
import com.musickh.admin.service.AdminRbacGovernanceService;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.time.Instant;
import java.util.stream.Stream;
import java.util.Set;

@Component
public class AdminSessionAuthFilter extends OncePerRequestFilter {
    public static final String COOKIE = "__Host-kh_admin_session";
    private static final Set<String> MFA_ENROLLMENT_PATHS = Set.of(
            "/api/v1/admin/auth/mfa/enroll",
            "/api/v1/admin/auth/mfa/verify");
    private final AdminSessionRepository sessions;
    private final AdminAccountRepository accounts;
    private final AdminCryptoService crypto;
    private final AdminAuthSupport support;
    private final AdminRbacGovernanceService audit;
    private final TrustedProxyIpResolver ipResolver;

    public AdminSessionAuthFilter(AdminSessionRepository sessions, AdminAccountRepository accounts,
                                  AdminCryptoService crypto, AdminAuthSupport support,
                                  AdminRbacGovernanceService audit, TrustedProxyIpResolver ipResolver) {
        this.sessions = sessions; this.accounts = accounts; this.crypto = crypto;
        this.support = support; this.audit = audit; this.ipResolver = ipResolver;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String raw = readCookie(request, COOKIE);
        if (raw == null) raw = readCookie(request, "kh_admin_session");
        if (raw != null && !raw.isBlank()) {
            final String token = raw;
            sessions.findActive(crypto.sha256(token), Instant.now())
                    .flatMap(session -> accounts.findById(session.getAdminId())
                            .filter(account -> "ACTIVE".equals(account.getStatus()))
                            .map(account -> new SessionAccount(session, account)))
                    .ifPresent(sessionAccount -> authenticate(request, sessionAccount));
        }
        chain.doFilter(request, response);
    }

    private void authenticate(HttpServletRequest request, SessionAccount sessionAccount) {
        var session = sessionAccount.session();
        var account = sessionAccount.account();
        String requestIp = ipResolver.resolveClientIp(request);
        String requestUa = request.getHeader("User-Agent");
        boolean ipDrift = session.getIpAddress() != null && !session.getIpAddress().isBlank()
                && requestIp != null && !requestIp.isBlank()
                && !session.getIpAddress().equals(requestIp);
        boolean uaDrift = session.getUserAgent() != null && !session.getUserAgent().isBlank()
                && requestUa != null && !requestUa.isBlank()
                && !session.getUserAgent().equals(requestUa.substring(0, Math.min(512, requestUa.length())));
        if (ipDrift || uaDrift) {
            session.setRevokedAt(Instant.now());
            sessions.save(session);
            audit.recordAudit(account.getId(), "admin.auth.suspicious_session_reuse",
                    "admin_session", session.getId().toString(), requestIp);
            org.springframework.security.core.context.SecurityContextHolder.clearContext();
            return;
        }
        if (session.getSessionPurpose() == AdminSessionEntity.SessionPurpose.MFA_ENROLLMENT) {
            String path = request.getServletPath();
            if (path == null || path.isBlank()) path = request.getRequestURI();
            if (!MFA_ENROLLMENT_PATHS.contains(path)) return;
            var principal = new AdminPrincipal(account.getId(), account.getEmail(), account.getDisplayName(),
                    "MFA_ENROLLMENT", Set.of(), session.getId(), session.getSessionPurpose());
            var authority = new SimpleGrantedAuthority("ROLE_MFA_ENROLLMENT");
            org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                    new UsernamePasswordAuthenticationToken(principal, null, java.util.List.of(authority)));
            return;
        }

        var role = support.primaryRole(account.getId());
        var principal = new AdminPrincipal(account.getId(), account.getEmail(), account.getDisplayName(),
                role, support.permissions(account.getId()), session.getId(), session.getSessionPurpose());
        var authorities = Stream.concat(Stream.of("ROLE_ADMIN", "ROLE_" + principal.role()),
                        principal.permissions().stream().map(p -> "PERM_" + p))
                .map(SimpleGrantedAuthority::new).toList();
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, authorities));
    }

    private String readCookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) return null;
        for (Cookie cookie : request.getCookies()) if (name.equals(cookie.getName())) return cookie.getValue();
        return null;
    }

    private record SessionAccount(AdminSessionEntity session, AdminAccountEntity account) {}
}
