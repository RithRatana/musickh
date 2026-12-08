package com.musickh.admin.controller;

import com.musickh.admin.entity.AdminAccessRequestEntity;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminPrivilegedAccessService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/privileged-access")
public class AdminPrivilegedAccessController {
    private final AdminPrivilegedAccessService service;
    public AdminPrivilegedAccessController(AdminPrivilegedAccessService service) { this.service = service; }

    @GetMapping("/requests")
    @PreAuthorize("hasAuthority('PERM_admin.roles.manage')")
    public List<AdminAccessRequestEntity> pending() { return service.pending(); }

    @PostMapping("/requests")
    @PreAuthorize("isAuthenticated()")
    public AdminAccessRequestEntity request(@AuthenticationPrincipal AdminPrincipal actor, @Valid @RequestBody AccessRequest body) {
        return service.request(actor.adminId(), body.permission(), body.reason(), body.durationMinutes());
    }

    @PostMapping("/requests/{id}/decision")
    @PreAuthorize("hasAuthority('PERM_admin.roles.manage')")
    public AdminAccessRequestEntity decision(@AuthenticationPrincipal AdminPrincipal actor, @PathVariable UUID id, @Valid @RequestBody Decision body) {
        return service.decide(actor.adminId(), id, body.approve(), body.durationMinutes());
    }

    public record AccessRequest(@NotBlank String permission, @NotBlank String reason, @Min(1) @Max(480) long durationMinutes) {}
    public record Decision(boolean approve, @Min(1) @Max(480) long durationMinutes) {}
}
