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
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Stream;

@Component
public class AdminSessionAuthFilter extends OncePerRequestFilter {
    public static final String COOKIE = "__Host-kh_admin_session";
    private static final long AUTH_CACHE_TTL_MS = 60_000L;
    private static final int AUTH_CACHE_MAX_SIZE = 500;
    private static final Set<String> MFA_ENROLLMENT_PATHS = Set.of(
            "/api/v1/admin/auth/mfa/enroll",
            "/api/v1/admin/auth/mfa/verify");

    private static final ConcurrentHashMap<String, CachedAuth> AUTH_CACHE = new ConcurrentHashMap<>();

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

    public static void evictTokenHash(String tokenHash) {
        if (tokenHash != null && !tokenHash.isBlank()) {
            AUTH_CACHE.remove(tokenHash);
        }
    }

    public static void evictAdminId(UUID adminId) {
        if (adminId == null) return;
        AUTH_CACHE.entrySet().removeIf(entry -> adminId.equals(entry.getValue().principal().adminId()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String raw = readCookie(request, COOKIE);
        if (raw == null) raw = readCookie(request, "kh_admin_session");
        if (raw != null && !raw.isBlank()) {
            final String tokenHash = crypto.sha256(raw);
            final Instant now = Instant.now();
            final long nowMs = now.toEpochMilli();
            CachedAuth cached = AUTH_CACHE.get(tokenHash);

            if (cached != null && cached.cacheExpiresAtMs() > nowMs && cached.sessionExpiresAt().isAfter(now)) {
                if (!checkUaDrift(cached.userAgent(), request.getHeader("User-Agent"))) {
                    org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                            new UsernamePasswordAuthenticationToken(cached.principal(), null, cached.authorities()));
                    chain.doFilter(request, response);
                    return;
                }
                AUTH_CACHE.remove(tokenHash);
            }

            sessions.findActive(tokenHash, now)
                    .flatMap(session -> accounts.findById(session.getAdminId())
                            .filter(account -> "ACTIVE".equals(account.getStatus()))
                            .map(account -> new SessionAccount(session, account)))
                    .ifPresent(sessionAccount -> authenticate(request, tokenHash, sessionAccount));
        }
        chain.doFilter(request, response);
    }

    private boolean isProxyRuntimeUa(String ua) {
        if (ua == null || ua.isBlank()) return true;
        String lower = ua.toLowerCase();
        return lower.contains("vercel")
                || lower.contains("next.js")
                || lower.contains("nextjs")
                || lower.contains("undici")
                || lower.contains("cloudflare")
                || lower.equals("node")
                || lower.startsWith("node/")
                || lower.startsWith("node-fetch");
    }

    private String browserFamily(String ua) {
        if (ua == null || ua.isBlank()) return "";
        String lower = ua.toLowerCase();
        if (lower.contains("edg/") || lower.contains("edge/")) return "edge";
        if (lower.contains("opr/") || lower.contains("opera")) return "opera";
        if (lower.contains("firefox/") || lower.contains("fxios/")) return "firefox";
        if (lower.contains("chrome/") || lower.contains("crios/")) return "chrome";
        if (lower.contains("safari/")) return "safari";
        return "";
    }

    private boolean checkUaDrift(String sessionUa, String requestUa) {
        if (sessionUa == null || sessionUa.isBlank() || isProxyRuntimeUa(requestUa) || isProxyRuntimeUa(sessionUa)) {
            return false;
        }
        String sessionFamily = browserFamily(sessionUa);
        String requestFamily = browserFamily(requestUa);
        if (!sessionFamily.isEmpty() && !requestFamily.isEmpty()) {
            return !sessionFamily.equals(requestFamily);
        }
        return false;
    }

    private void authenticate(HttpServletRequest request, String tokenHash, SessionAccount sessionAccount) {
        var session = sessionAccount.session();
        var account = sessionAccount.account();
        String requestIp = ipResolver.resolveClientIp(request);
        String requestUa = request.getHeader("User-Agent");
        if (checkUaDrift(session.getUserAgent(), requestUa)) {
            AUTH_CACHE.remove(tokenHash);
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
                    new UsernamePasswordAuthenticationToken(principal, null, List.of(authority)));
            return;
        }

        var role = support.primaryRole(account.getId());
        var principal = new AdminPrincipal(account.getId(), account.getEmail(), account.getDisplayName(),
                role, support.permissions(account.getId()), session.getId(), session.getSessionPurpose());
        var authorities = Stream.concat(Stream.of("ROLE_ADMIN", "ROLE_" + principal.role()),
                        principal.permissions().stream().map(p -> "PERM_" + p))
                .map(SimpleGrantedAuthority::new).toList();

        if (AUTH_CACHE.size() >= AUTH_CACHE_MAX_SIZE) {
            long nowMs = System.currentTimeMillis();
            AUTH_CACHE.entrySet().removeIf(e -> e.getValue().cacheExpiresAtMs() <= nowMs);
            if (AUTH_CACHE.size() >= AUTH_CACHE_MAX_SIZE) {
                AUTH_CACHE.clear();
            }
        }
        AUTH_CACHE.put(tokenHash, new CachedAuth(
                principal,
                authorities,
                session.getUserAgent(),
                session.getExpiresAt(),
                System.currentTimeMillis() + AUTH_CACHE_TTL_MS));

        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, authorities));
    }

    private String readCookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) return null;
        for (Cookie cookie : request.getCookies()) if (name.equals(cookie.getName())) return cookie.getValue();
        return null;
    }

    private record SessionAccount(AdminSessionEntity session, AdminAccountEntity account) {}

    private record CachedAuth(
            AdminPrincipal principal,
            List<SimpleGrantedAuthority> authorities,
            String userAgent,
            Instant sessionExpiresAt,
            long cacheExpiresAtMs) {}
}
