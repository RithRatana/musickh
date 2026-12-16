package com.musickh.admin.controller;

import com.musickh.admin.dto.AdminAuthDtos;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.security.TrustedProxyIpResolver;
import com.musickh.admin.service.AdminAccountManagementService;
import com.musickh.admin.service.AdminStepUpService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/accounts")
public class AdminAccountController {
    private final AdminAccountManagementService accounts;
    private final AdminStepUpService stepUp;
    private final TrustedProxyIpResolver ipResolver;
    public AdminAccountController(AdminAccountManagementService accounts, AdminStepUpService stepUp, TrustedProxyIpResolver ipResolver) {
        this.accounts = accounts;
        this.stepUp = stepUp;
        this.ipResolver = ipResolver;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_admin.accounts.view')")
    public List<AdminAuthDtos.AccountResponse> list() { return accounts.list(); }

    @PostMapping("/invite")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN') and hasAuthority('PERM_admin.accounts.manage')")
    public AdminAuthDtos.AccountResponse invite(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody InviteRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = ipResolver.resolveClientIp(httpRequest);
        stepUp.requireFreshMfa(actor.adminId(), actor.sessionId(), httpRequest.getHeader("X-Admin-MFA-Code"), clientIp);
        return accounts.invite(actor.adminId(), actor.role(), request.email(), request.displayName(), clientIp);
    }

    @PostMapping("/create")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN') and hasAuthority('PERM_admin.accounts.manage')")
    public AdminAuthDtos.AccountResponse create(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody CreateAdminRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = ipResolver.resolveClientIp(httpRequest);
        stepUp.requireFreshMfa(actor.adminId(), actor.sessionId(), httpRequest.getHeader("X-Admin-MFA-Code"), clientIp);
        return accounts.createAdmin(actor.adminId(), actor.role(), request.email(), request.displayName(), request.password(), request.roleKey(), clientIp);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN') and hasAuthority('PERM_admin.accounts.manage')")
    public AdminAuthDtos.AccountResponse status(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable java.util.UUID id,
            @Valid @RequestBody AdminAuthDtos.AccountStatusRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = ipResolver.resolveClientIp(httpRequest);
        stepUp.requireFreshMfa(actor.adminId(), actor.sessionId(), httpRequest.getHeader("X-Admin-MFA-Code"), clientIp);
        return accounts.changeStatus(actor.adminId(), actor.role(), id, request.status(), clientIp);
    }

    public record InviteRequest(
            @Email @NotBlank @Size(max = 320) String email,
            @NotBlank @Size(max = 160) String displayName
    ) {}

    public record CreateAdminRequest(
            @Email @NotBlank @Size(max = 320) String email,
            @NotBlank @Size(max = 160) String displayName,
            @NotBlank @Size(min = 12, max = 128) String password,
            @Size(max = 80) String roleKey
    ) {}
}
