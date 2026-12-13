package com.musickh.admin.controller;

import com.musickh.admin.dto.AdminCopyrightDtos.TakedownReviewRequest;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminCopyrightGatewayService;
import com.musickh.admin.service.AdminRbacGovernanceService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Dedicated Java Admin API for Copyright & Voice-Rights Takedown review.
 *
 * Enforces:
 * - Dedicated Admin session authentication (AdminSessionAuthFilter)
 * - Admin CSRF protection on mutations (AdminCsrfFilter)
 * - Admin RBAC (@PreAuthorize)
 * - Strict input validation & immutable Admin audit logging
 * - Database isolation via AdminCopyrightGatewayService (zero direct Customer DB access)
 */
@RestController
@RequestMapping("/api/v1/admin/copyright")
public class AdminCopyrightController {
    private static final Set<String> ALLOWED_STATUS_FILTERS = Set.of(
            "received", "under_review", "actioned", "rejected"
    );

    private final AdminCopyrightGatewayService gatewayService;
    private final AdminRbacGovernanceService auditService;

    public AdminCopyrightController(
            AdminCopyrightGatewayService gatewayService,
            AdminRbacGovernanceService auditService
    ) {
        this.gatewayService = gatewayService;
        this.auditService = auditService;
    }

    @GetMapping("/takedowns")
    @PreAuthorize("hasRole('ADMIN') or hasRole('SUPER_ADMIN')")
    public Map<String, Object> listTakedowns(
            @AuthenticationPrincipal AdminPrincipal actor,
            @RequestParam(name = "status_filter", required = false) String statusFilter,
            @RequestHeader(name = "X-Correlation-Id", required = false) String correlationId
    ) {
        String normalizedFilter = null;
        if (statusFilter != null && !statusFilter.isBlank()) {
            normalizedFilter = statusFilter.trim().toLowerCase();
            if (!ALLOWED_STATUS_FILTERS.contains(normalizedFilter)) {
                throw new IllegalArgumentException("Invalid status_filter. Allowed values: received, under_review, actioned, rejected.");
            }
        }
        return gatewayService.listTakedowns(normalizedFilter, correlationId, actor);
    }

    @GetMapping("/takedowns/{takedownId}")
    @PreAuthorize("hasRole('ADMIN') or hasRole('SUPER_ADMIN')")
    public Map<String, Object> getTakedown(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable UUID takedownId,
            @RequestHeader(name = "X-Correlation-Id", required = false) String correlationId
    ) {
        return gatewayService.getTakedown(takedownId, correlationId, actor);
    }

    @PostMapping("/takedowns/{takedownId}/review")
    @PreAuthorize("hasRole('ADMIN') or hasRole('SUPER_ADMIN')")
    public Map<String, Object> reviewTakedown(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable UUID takedownId,
            @Valid @RequestBody TakedownReviewRequest body,
            @RequestHeader(name = "X-Correlation-Id", required = false) String correlationId,
            HttpServletRequest request
    ) {
        Map<String, Object> result = gatewayService.reviewTakedown(takedownId, body, correlationId, actor);
        auditService.recordAudit(
                actor.adminId(),
                "copyright.takedown_review",
                "takedown_request",
                takedownId.toString(),
                request.getRemoteAddr()
        );
        return result;
    }
}
