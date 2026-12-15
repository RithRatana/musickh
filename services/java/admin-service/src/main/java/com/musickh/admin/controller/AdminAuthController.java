package com.musickh.admin.controller;

import com.musickh.admin.dto.AdminAuthDtos;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.security.TrustedProxyIpResolver;
import com.musickh.admin.service.AdminAuthService;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/auth")
public class AdminAuthController {
    private final AdminAuthService auth;
    private final TrustedProxyIpResolver ipResolver;
    public AdminAuthController(AdminAuthService auth, TrustedProxyIpResolver ipResolver) {
        this.auth = auth;
        this.ipResolver = ipResolver;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody AdminAuthDtos.LoginRequest request, HttpServletRequest http, HttpServletResponse response) {
        var result = auth.login(request, ipResolver.resolveClientIp(http), http.getHeader("User-Agent"));
        boolean secure = ipResolver.isHttpsRequest(http);
        if (result.rawToken() != null) {
            addCookie(response, result.rawToken(), result.expiresAt(), secure);
            addCsrfCookie(response, result.csrfToken(), result.expiresAt(), secure);
            response.setHeader("X-CSRF-Token", result.csrfToken());
        }
        return ResponseEntity.ok(new AdminAuthDtos.LoginResponse(
                result.authenticated(),
                result.mfaRequired(),
                result.mfaEnrollmentRequired(),
                result.account().getId().toString(),
                result.account().getEmail(),
                result.account().getDisplayName(),
                result.role(),
                result.csrfToken()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal AdminPrincipal principal, HttpServletRequest request, HttpServletResponse response) {
        String token = cookie(request, "__Host-kh_admin_session"); if (token == null) token = cookie(request, "kh_admin_session");
        auth.logout(principal == null ? null : principal.adminId(), token, ipResolver.resolveClientIp(request));
        addExpiredCookie(response, ipResolver.isHttpsRequest(request)); return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public Map<String, Object> me(
            @AuthenticationPrincipal AdminPrincipal principal,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        String sessionToken = cookie(request, "__Host-kh_admin_session");
        if (sessionToken == null) sessionToken = cookie(request, "kh_admin_session");
        String existingCsrf = cookie(request, "kh_admin_csrf");
        var csrfOpt = auth.ensureCsrfToken(sessionToken, existingCsrf);

        Map<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("id", principal.adminId());
        out.put("email", principal.email());
        out.put("display_name", principal.displayName());
        out.put("role", principal.role());
        out.put("permissions", principal.permissions());
        if (csrfOpt.isPresent()) {
            var csrf = csrfOpt.get();
            out.put("csrf_token", csrf.csrfToken());
            response.setHeader("X-CSRF-Token", csrf.csrfToken());
            if (csrf.rotated() || existingCsrf == null || existingCsrf.isBlank()) {
                addCsrfCookie(response, csrf.csrfToken(), csrf.expiresAt(), ipResolver.isHttpsRequest(request));
            }
        }
        return out;
    }

    @PostMapping("/recovery/request")
    public Map<String, String> requestRecovery(
            @Valid @RequestBody AdminAuthDtos.RecoveryRequest request,
            HttpServletRequest http
    ) {
        return Map.of("message", auth.requestRecovery(request.email(), ipResolver.resolveClientIp(http)));
    }

    @PostMapping("/recovery/reset")
    public ResponseEntity<Void> reset(@Valid @RequestBody AdminAuthDtos.ResetPasswordRequest request, HttpServletRequest http) {
        auth.resetPassword(request.token(), request.password(), ipResolver.resolveClientIp(http)); return ResponseEntity.noContent().build();
    }

    private boolean isHttpsRequest(HttpServletRequest request) {
        return ipResolver.isHttpsRequest(request);
    }

    private void addCookie(HttpServletResponse response, String value, java.time.Instant expires, boolean secure) {
        String cookieName = secure ? "__Host-kh_admin_session" : "kh_admin_session";
        ResponseCookie cookie = ResponseCookie.from(cookieName, value)
                .httpOnly(true).secure(secure).path("/").sameSite("Lax")
                .maxAge(Duration.between(java.time.Instant.now(), expires)).build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private void addExpiredCookie(HttpServletResponse response, boolean secure) {
        String cookieName = secure ? "__Host-kh_admin_session" : "kh_admin_session";
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(cookieName, "")
                .httpOnly(true).secure(secure).path("/").sameSite("Lax").maxAge(Duration.ZERO).build().toString());
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("kh_admin_csrf", "")
                .httpOnly(false).secure(secure).path("/").sameSite("Lax").maxAge(Duration.ZERO).build().toString());
    }

    private void addCsrfCookie(HttpServletResponse response, String value, java.time.Instant expires, boolean secure) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("kh_admin_csrf", value)
                .httpOnly(false).secure(secure).path("/").sameSite("Lax")
                .maxAge(Duration.between(java.time.Instant.now(), expires)).build().toString());
    }
    private String cookie(HttpServletRequest request, String name) { if (request.getCookies() == null) return null; for (Cookie c : request.getCookies()) if (name.equals(c.getName())) return c.getValue(); return null; }
}
