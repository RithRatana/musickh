package com.musickh.admin.controller;

import com.musickh.admin.entity.AuditLogEntity;
import com.musickh.admin.service.AdminRbacGovernanceService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminGovernanceController {
    private final AdminRbacGovernanceService governanceService;

    public AdminGovernanceController(AdminRbacGovernanceService governanceService) {
        this.governanceService = governanceService;
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasAuthority('PERM_admin.audit.view')")
    public Page<AuditLogEntity> listAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size
    ) {
        return governanceService.listAuditLogs(PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
    }
}
