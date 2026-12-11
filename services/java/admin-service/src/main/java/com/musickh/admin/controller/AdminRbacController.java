package com.musickh.admin.controller;

import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.security.TrustedProxyIpResolver;
import com.musickh.admin.service.AdminRbacManagementService;
import com.musickh.admin.service.AdminStepUpService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/rbac")
public class AdminRbacController {
    private final AdminRbacManagementService rbacService;
    private final AdminStepUpService stepUp;
    private final TrustedProxyIpResolver ipResolver;

    public AdminRbacController(AdminRbacManagementService rbacService, AdminStepUpService stepUp, TrustedProxyIpResolver ipResolver) {
        this.rbacService = rbacService;
        this.stepUp = stepUp;
        this.ipResolver = ipResolver;
    }

    @GetMapping("/roles")
    @PreAuthorize("hasAnyAuthority('PERM_admin.roles.manage', 'PERM_admin.accounts.view')")
    public List<AdminRbacManagementService.RoleDto> listRoles() {
        return rbacService.listRoles();
    }

    @PostMapping("/roles")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN') and hasAuthority('PERM_admin.roles.manage')")
    public AdminRbacManagementService.RoleDto createRole(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody CreateRoleRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = ipResolver.resolveClientIp(httpRequest);
        stepUp.requireFreshMfa(actor.adminId(), actor.sessionId(), httpRequest.getHeader("X-Admin-MFA-Code"), clientIp);
        return rbacService.createRole(
                actor.adminId(), actor.role(), request.roleKey(), request.description(),
                request.permissionKeys(), clientIp);
    }

    @PutMapping("/roles/{id}/permissions")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN') and hasAuthority('PERM_admin.roles.manage')")
    public AdminRbacManagementService.RoleDto updateRolePermissions(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateRolePermissionsRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = ipResolver.resolveClientIp(httpRequest);
        stepUp.requireFreshMfa(actor.adminId(), actor.sessionId(), httpRequest.getHeader("X-Admin-MFA-Code"), clientIp);
        return rbacService.updateRolePermissions(
                actor.adminId(), actor.role(), id, request.permissionKeys(), clientIp);
    }

    @GetMapping("/permissions")
    @PreAuthorize("hasAnyAuthority('PERM_admin.roles.manage', 'PERM_admin.accounts.view')")
    public List<AdminRbacManagementService.PermissionDto> listPermissions() {
        return rbacService.listPermissions();
    }

    @PostMapping("/accounts/{adminId}/role")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN') and hasAuthority('PERM_admin.roles.manage')")
    public Map<String, Object> assignAccountRole(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable UUID adminId,
            @Valid @RequestBody AssignRoleRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = ipResolver.resolveClientIp(httpRequest);
        stepUp.requireFreshMfa(actor.adminId(), actor.sessionId(), httpRequest.getHeader("X-Admin-MFA-Code"), clientIp);
        return rbacService.assignAdminRole(
                actor.adminId(), actor.role(), adminId, request.roleKey(), clientIp);
    }

    @GetMapping("/teams")
    @PreAuthorize("hasAuthority('PERM_admin.accounts.view')")
    public List<AdminRbacManagementService.TeamDto> listTeams() {
        return rbacService.listTeams();
    }

    @PostMapping("/teams")
    @PreAuthorize("hasAuthority('PERM_admin.accounts.manage')")
    public AdminRbacManagementService.TeamDto createTeam(
            @AuthenticationPrincipal AdminPrincipal actor,
            @Valid @RequestBody CreateTeamRequest request,
            HttpServletRequest httpRequest) {
        return rbacService.createTeam(
                actor.adminId(), request.teamKey(), request.name(), request.description(), httpRequest.getRemoteAddr());
    }

    @PostMapping("/teams/{teamId}/members")
    @PreAuthorize("hasAuthority('PERM_admin.accounts.manage')")
    public AdminRbacManagementService.TeamDto addTeamMember(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable UUID teamId,
            @Valid @RequestBody AddTeamMemberRequest request,
            HttpServletRequest httpRequest) {
        return rbacService.addTeamMember(
                actor.adminId(), teamId, request.adminId(), request.teamRole(), httpRequest.getRemoteAddr());
    }

    @DeleteMapping("/teams/{teamId}/members/{adminId}")
    @PreAuthorize("hasAuthority('PERM_admin.accounts.manage')")
    public void removeTeamMember(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable UUID teamId,
            @PathVariable UUID adminId,
            HttpServletRequest httpRequest) {
        rbacService.removeTeamMember(actor.adminId(), teamId, adminId, httpRequest.getRemoteAddr());
    }

    public record CreateRoleRequest(
            @NotBlank @Size(max = 80) String roleKey,
            @NotBlank @Size(max = 400) String description,
            List<String> permissionKeys) {}

    public record UpdateRolePermissionsRequest(List<String> permissionKeys) {}

    public record AssignRoleRequest(@NotBlank @Size(max = 80) String roleKey) {}

    public record CreateTeamRequest(
            @NotBlank @Size(max = 80) String teamKey,
            @NotBlank @Size(max = 160) String name,
            @Size(max = 400) String description) {}

    public record AddTeamMemberRequest(
            @NotNull UUID adminId,
            @Size(max = 64) String teamRole) {}
}
