package com.musickh.admin.controller;

import com.musickh.admin.entity.AdminNavigationAuditLogEntity;
import com.musickh.admin.entity.AdminNavigationTranslationEntity;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminNavigationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/navigation")
public class AdminNavigationController {
    private final AdminNavigationService navigationService;

    public AdminNavigationController(AdminNavigationService navigationService) {
        this.navigationService = navigationService;
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public AdminNavigationService.AuthorizedNavigationResponse myNavigation(
            @AuthenticationPrincipal AdminPrincipal actor) {
        return navigationService.getAuthorizedNavigation(actor);
    }

    @GetMapping("/groups")
    @PreAuthorize("hasAnyAuthority('PERM_admin.navigation.manage', 'PERM_admin.roles.manage')")
    public List<AdminNavigationService.NavGroupDto> listGroups() {
        return navigationService.listAllGroups();
    }

    @GetMapping("/items")
    @PreAuthorize("hasAnyAuthority('PERM_admin.navigation.manage', 'PERM_admin.roles.manage')")
    public List<AdminNavigationService.NavItemDto> listItems() {
        return navigationService.listAllItems();
    }

    @GetMapping("/translations")
    @PreAuthorize("hasAnyAuthority('PERM_admin.navigation.manage', 'PERM_admin.roles.manage')")
    public List<AdminNavigationTranslationEntity> listTranslations() {
        return navigationService.listAllTranslations();
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasAnyAuthority('PERM_admin.navigation.manage', 'PERM_admin.audit.view')")
    public List<AdminNavigationAuditLogEntity> listAuditLogs() {
        return navigationService.listAuditLogs();
    }

    @PatchMapping("/groups/{id}")
    @PreAuthorize("hasAnyAuthority('PERM_admin.navigation.manage', 'PERM_admin.roles.manage')")
    public AdminNavigationService.NavGroupDto updateGroup(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateGroupRequest request,
            HttpServletRequest httpRequest) {
        return navigationService.updateGroup(
                actor.adminId(),
                id,
                request.sortOrder(),
                request.isActive(),
                request.labelKm(),
                request.labelEn(),
                request.descriptionKm(),
                request.descriptionEn(),
                httpRequest.getRemoteAddr());
    }

    @PatchMapping("/items/{id}")
    @PreAuthorize("hasAnyAuthority('PERM_admin.navigation.manage', 'PERM_admin.roles.manage')")
    public AdminNavigationService.NavItemDto updateItem(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateItemRequest request,
            HttpServletRequest httpRequest) {
        return navigationService.updateItem(
                actor.adminId(),
                id,
                request.sortOrder(),
                request.isActive(),
                request.parentId(),
                request.route(),
                request.requiredPermission(),
                request.labelKm(),
                request.labelEn(),
                request.descriptionKm(),
                request.descriptionEn(),
                httpRequest.getRemoteAddr());
    }

    public record UpdateGroupRequest(
            @Min(1) @Max(999) Integer sortOrder,
            Boolean isActive,
            @Size(max = 200) String labelKm,
            @Size(max = 200) String labelEn,
            @Size(max = 500) String descriptionKm,
            @Size(max = 500) String descriptionEn) {}

    public record UpdateItemRequest(
            @Min(1) @Max(999) Integer sortOrder,
            Boolean isActive,
            UUID parentId,
            @Size(max = 255) String route,
            @Size(max = 160) String requiredPermission,
            @Size(max = 200) String labelKm,
            @Size(max = 200) String labelEn,
            @Size(max = 500) String descriptionKm,
            @Size(max = 500) String descriptionEn) {}
}
