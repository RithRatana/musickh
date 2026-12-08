package com.musickh.admin.controller;

import com.musickh.admin.dto.AdminAuthDtos;
import com.musickh.admin.security.AdminPrincipal;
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
    public AdminAuthController(AdminAuthService auth) { this.auth = auth; }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody AdminAuthDtos.LoginRequest request, HttpServletRequest http, HttpServletResponse response) {
        var result = auth.login(request, http.getRemoteAddr(), http.getHeader("User-Agent"));
        if (result.rawToken() != null) { addCookie(response, result.rawToken(), result.expiresAt()); addCsrfCookie(response, result.csrfToken(), result.expiresAt()); response.setHeader("X-CSRF-Token", result.csrfToken()); }
        return ResponseEntity.ok(new AdminAuthDtos.LoginResponse(result.authenticated(), result.mfaRequired(), result.mfaEnrollmentRequired(),
                result.account().getId().toString(), result.account().getEmail(), result.account().getDisplayName(), result.role()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal AdminPrincipal principal, HttpServletRequest request, HttpServletResponse response) {
        String token = cookie(request, "__Host-kh_admin_session"); if (token == null) token = cookie(request, "kh_admin_session");
        auth.logout(principal == null ? null : principal.adminId(), token, request.getRemoteAddr());
        addExpiredCookie(response); return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public Map<String, Object> me(@AuthenticationPrincipal AdminPrincipal principal) {
        return Map.of("id", principal.adminId(), "email", principal.email(), "display_name", principal.displayName(), "role", principal.role(), "permissions", principal.permissions());
    }

    @PostMapping("/recovery/request")
    public Map<String, String> requestRecovery(@Valid @RequestBody AdminAuthDtos.RecoveryRequest request) {
        return Map.of("message", auth.requestRecovery(request.email()));
    }

    @PostMapping("/recovery/reset")
    public ResponseEntity<Void> reset(@Valid @RequestBody AdminAuthDtos.ResetPasswordRequest request) {
        auth.resetPassword(request.token(), request.password()); return ResponseEntity.noContent().build();
    }

    private void addCookie(HttpServletResponse response, String value, java.time.Instant expires) {
        ResponseCookie cookie = ResponseCookie.from("__Host-kh_admin_session", value).httpOnly(true).secure(true).path("/").sameSite("Strict").maxAge(Duration.between(java.time.Instant.now(), expires)).build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
    private void addExpiredCookie(HttpServletResponse response) { response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("__Host-kh_admin_session", "").httpOnly(true).secure(true).path("/").sameSite("Strict").maxAge(Duration.ZERO).build().toString()); }
    private void addCsrfCookie(HttpServletResponse response, String value, java.time.Instant expires) { response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("kh_admin_csrf", value).httpOnly(false).secure(true).path("/").sameSite("Strict").maxAge(Duration.between(java.time.Instant.now(), expires)).build().toString()); }
    private String cookie(HttpServletRequest request, String name) { if (request.getCookies() == null) return null; for (Cookie c : request.getCookies()) if (name.equals(c.getName())) return c.getValue(); return null; }
}
