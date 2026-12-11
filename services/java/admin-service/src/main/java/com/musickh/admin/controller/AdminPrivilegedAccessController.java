package com.musickh.admin.controller;

import com.musickh.admin.entity.AdminAccessRequestEntity;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.security.TrustedProxyIpResolver;
import com.musickh.admin.service.AdminPrivilegedAccessService;
import com.musickh.admin.service.AdminStepUpService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/privileged-access")
public class AdminPrivilegedAccessController {
    private final AdminPrivilegedAccessService service;
    private final AdminStepUpService stepUp;
    private final TrustedProxyIpResolver ipResolver;
    public AdminPrivilegedAccessController(AdminPrivilegedAccessService service, AdminStepUpService stepUp, TrustedProxyIpResolver ipResolver) {
        this.service = service;
        this.stepUp = stepUp;
        this.ipResolver = ipResolver;
    }

    @GetMapping("/requests")
    @PreAuthorize("hasAuthority('PERM_admin.roles.manage')")
    public List<AdminAccessRequestEntity> pending() { return service.pending(); }

    @PostMapping("/requests")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public AdminAccessRequestEntity request(@AuthenticationPrincipal AdminPrincipal actor, @Valid @RequestBody AccessRequest body) {
        return service.request(actor.adminId(), body.permission(), body.reason(), body.durationMinutes());
    }

    @PostMapping("/requests/{id}/decision")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN') and hasAuthority('PERM_admin.roles.manage')")
    public AdminAccessRequestEntity decision(@AuthenticationPrincipal AdminPrincipal actor, @PathVariable UUID id, @Valid @RequestBody Decision body, HttpServletRequest httpRequest) {
        String clientIp = ipResolver.resolveClientIp(httpRequest);
        stepUp.requireFreshMfa(actor.adminId(), actor.sessionId(), httpRequest.getHeader("X-Admin-MFA-Code"), clientIp);
        return service.decide(actor.adminId(), id, body.approve(), body.durationMinutes(), clientIp);
    }

    public record AccessRequest(
            @NotBlank @Size(max = 160) @Pattern(regexp = "admin\\.[a-z0-9._-]+") String permission,
            @NotBlank @Size(max = 1000) String reason,
            @Min(1) @Max(480) long durationMinutes
    ) {}
    public record Decision(boolean approve, @Min(1) @Max(480) long durationMinutes) {}
}
