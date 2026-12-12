package com.musickh.admin.controller;

import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminSocialLoginService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.concurrent.TimeUnit;

@RestController
public class AdminSocialLoginController {
    private final AdminSocialLoginService socialLoginService;

    public AdminSocialLoginController(AdminSocialLoginService socialLoginService) {
        this.socialLoginService = socialLoginService;
    }

    @GetMapping("/api/v1/admin/auth-settings/social-login")
    @PreAuthorize("hasAnyAuthority('PERM_admin.roles.manage', 'PERM_admin.accounts.view', 'PERM_admin.audit.view')")
    public AdminSocialLoginService.SocialLoginAdminConfigDto getAdminConfig() {
        return socialLoginService.getAdminConfig();
    }

    @PutMapping("/api/v1/admin/auth-settings/social-login")
    @PreAuthorize("hasAuthority('PERM_admin.roles.manage')")
    public AdminSocialLoginService.SocialLoginAdminConfigDto updateAdminConfig(
            @AuthenticationPrincipal AdminPrincipal actor,
            @RequestHeader(value = "X-Admin-MFA-Code", required = false) String mfaHeader,
            @Valid @RequestBody UpdateSocialLoginRequest request,
            HttpServletRequest httpRequest
    ) {
        String effectiveMfa = (mfaHeader != null && !mfaHeader.isBlank()) ? mfaHeader : request.mfaCode();
        return socialLoginService.updateConfig(
                actor.adminId(),
                actor.sessionId(),
                actor.email(),
                effectiveMfa,
                request.google(),
                request.apple(),
                request.reason(),
                httpRequest.getRemoteAddr()
        );
    }

    @GetMapping("/api/v1/public/auth-settings/social-login")
    public ResponseEntity<AdminSocialLoginService.PublicSocialLoginDto> getPublicAvailability() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(15, TimeUnit.SECONDS).cachePublic())
                .body(socialLoginService.getPublicAvailability());
    }

    public record UpdateSocialLoginRequest(
            @NotNull AdminSocialLoginService.ProviderSetting google,
            @NotNull AdminSocialLoginService.ProviderSetting apple,
            @Size(max = 500) String reason,
            @Size(max = 32) String mfaCode
    ) {}
}
