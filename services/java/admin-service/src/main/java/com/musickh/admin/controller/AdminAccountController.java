package com.musickh.admin.controller;

import com.musickh.admin.dto.AdminAuthDtos;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminAccountManagementService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/accounts")
public class AdminAccountController {
    private final AdminAccountManagementService accounts;
    public AdminAccountController(AdminAccountManagementService accounts) { this.accounts = accounts; }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_admin.accounts.view')")
    public List<AdminAuthDtos.AccountResponse> list() { return accounts.list(); }

    @PostMapping("/invite")
    @PreAuthorize("hasAuthority('PERM_admin.accounts.manage')")
    public AdminAuthDtos.AccountResponse invite(@AuthenticationPrincipal AdminPrincipal actor, @Valid @RequestBody InviteRequest request) {
        return accounts.invite(actor.adminId(), request.email(), request.displayName());
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('PERM_admin.accounts.manage')")
    public AdminAuthDtos.AccountResponse status(@AuthenticationPrincipal AdminPrincipal actor, @PathVariable java.util.UUID id, @Valid @RequestBody AdminAuthDtos.AccountStatusRequest request) {
        return accounts.changeStatus(actor.adminId(), id, request.status());
    }

    public record InviteRequest(@Email @NotBlank String email, @NotBlank String displayName) {}
}
