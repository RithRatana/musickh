package com.musickh.admin.controller;

import com.musickh.admin.dto.AdminAuthDtos;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminAuthService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/auth/mfa")
public class AdminMfaController {
    private final AdminAuthService auth;
    public AdminMfaController(AdminAuthService auth) { this.auth = auth; }
    @PostMapping("/enroll")
    public AdminAuthDtos.MfaEnrollmentResponse enroll(@AuthenticationPrincipal AdminPrincipal principal) { return auth.beginMfa(principal.adminId(), principal.email()); }
    @PostMapping("/verify")
    public Map<String, List<String>> verify(@AuthenticationPrincipal AdminPrincipal principal, @Valid @RequestBody AdminAuthDtos.MfaVerifyRequest request) { return Map.of("recovery_codes", auth.confirmMfa(principal.adminId(), request.code())); }
}
