package com.musickh.subscription.controller;

import com.musickh.subscription.entity.PlanEntity;
import com.musickh.subscription.service.SubscriptionEntitlementService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/subscriptions")
public class SubscriptionController {
    private final SubscriptionEntitlementService service;

    public SubscriptionController(SubscriptionEntitlementService service) {
        this.service = service;
    }

    @GetMapping("/plans")
    public List<PlanEntity> plans() {
        return service.listActivePlans();
    }

    @GetMapping("/entitlement")
    public SubscriptionEntitlementService.EntitlementResult entitlement(@RequestHeader("X-Actor-Id") UUID actorId) {
        return service.checkEntitlement(actorId);
    }
}
