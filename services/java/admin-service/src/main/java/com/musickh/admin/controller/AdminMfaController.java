package com.musickh.admin.controller;

import com.musickh.admin.dto.AdminAuthDtos;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.security.TrustedProxyIpResolver;
import com.musickh.admin.service.AdminAuthService;
import com.musickh.admin.service.AdminStepUpService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.*;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/auth/mfa")
public class AdminMfaController {
    private final AdminAuthService auth;
    private final AdminStepUpService stepUp;
    private final TrustedProxyIpResolver ipResolver;
    public AdminMfaController(AdminAuthService auth, AdminStepUpService stepUp, TrustedProxyIpResolver ipResolver) {
        this.auth = auth;
        this.stepUp = stepUp;
        this.ipResolver = ipResolver;
    }
    @PostMapping("/enroll")
    @PreAuthorize("hasAnyAuthority('ROLE_MFA_ENROLLMENT', 'ROLE_ADMIN')")
    public AdminAuthDtos.MfaEnrollmentResponse enroll(@AuthenticationPrincipal AdminPrincipal principal) { return auth.beginMfa(principal.adminId(), principal.email()); }
    @PostMapping("/verify")
    @PreAuthorize("hasAnyAuthority('ROLE_MFA_ENROLLMENT', 'ROLE_ADMIN')")
    public Map<String, List<String>> verify(@AuthenticationPrincipal AdminPrincipal principal,
                                            @Valid @RequestBody AdminAuthDtos.MfaVerifyRequest request,
                                            HttpServletRequest httpRequest,
                                            HttpServletResponse httpResponse) {
        var result = auth.confirmMfa(principal.adminId(), request.code(), principal.sessionId(),
                principal.sessionPurpose(), ipResolver.resolveClientIp(httpRequest));
        if (result.sessionExpiresAt() != null && result.rotatedRawToken() != null && result.rotatedCsrfToken() != null) {
            boolean secure = ipResolver.isHttpsRequest(httpRequest);
            addSessionCookie(httpResponse, result.rotatedRawToken(), result.sessionExpiresAt(), secure);
            addCsrfCookie(httpResponse, result.rotatedCsrfToken(), result.sessionExpiresAt(), secure);
            httpResponse.setHeader("X-CSRF-Token", result.rotatedCsrfToken());
        }
        return Map.of("recovery_codes", result.recoveryCodes());
    }

    @PostMapping("/step-up")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public Map<String, Object> stepUp(
            @AuthenticationPrincipal AdminPrincipal principal,
            @Valid @RequestBody AdminAuthDtos.MfaVerifyRequest request,
            HttpServletRequest httpRequest) {
        stepUp.verifyStepUpCode(principal.adminId(), principal.sessionId(), request.code(), ipResolver.resolveClientIp(httpRequest));
        return Map.of("verified", true, "window_seconds", AdminStepUpService.STEP_UP_WINDOW.toSeconds());
    }

    private boolean isHttpsRequest(HttpServletRequest request) {
        if (request.isSecure()) {
            return true;
        }
        String remoteAddr = request.getRemoteAddr();
        boolean trustedProxy = "127.0.0.1".equals(remoteAddr)
                || "::1".equals(remoteAddr)
                || "0:0:0:0:0:0:0:1".equals(remoteAddr);
        if (trustedProxy) {
            String forwardedProto = request.getHeader("X-Forwarded-Proto");
            if (forwardedProto != null && !forwardedProto.isBlank()) {
                return "https".equalsIgnoreCase(forwardedProto.trim());
            }
        }
        return false;
    }

    private void addSessionCookie(HttpServletResponse response, String value, Instant expires, boolean secure) {
        String cookieName = secure ? "__Host-kh_admin_session" : "kh_admin_session";
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(cookieName, value)
                .httpOnly(true).secure(secure).path("/").sameSite("Strict")
                .maxAge(Duration.between(Instant.now(), expires)).build().toString());
    }

    private void addCsrfCookie(HttpServletResponse response, String value, Instant expires, boolean secure) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("kh_admin_csrf", value)
                .httpOnly(false).secure(secure).path("/").sameSite("Strict")
                .maxAge(Duration.between(Instant.now(), expires)).build().toString());
    }

    private String cookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) return null;
        for (Cookie cookie : request.getCookies()) if (name.equals(cookie.getName())) return cookie.getValue();
        return null;
    }
}
