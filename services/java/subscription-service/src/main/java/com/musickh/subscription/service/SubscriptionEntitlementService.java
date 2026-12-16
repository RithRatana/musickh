package com.musickh.subscription.service;

import com.musickh.subscription.entity.PlanEntity;
import com.musickh.subscription.entity.SubscriptionEntity;
import com.musickh.subscription.repository.PlanRepository;
import com.musickh.subscription.repository.SubscriptionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class SubscriptionEntitlementService {
    public record EntitlementResult(boolean entitled, String planSlug, int maxConcurrentJobs, String status) {}

    private final PlanRepository planRepository;
    private final SubscriptionRepository subscriptionRepository;

    public SubscriptionEntitlementService(PlanRepository planRepository, SubscriptionRepository subscriptionRepository) {
        this.planRepository = planRepository;
        this.subscriptionRepository = subscriptionRepository;
    }

    @Transactional(readOnly = true)
    public List<PlanEntity> listActivePlans() {
        return planRepository.findByActiveTrueOrderByPriceUsdAsc();
    }

    @Transactional(readOnly = true)
    public EntitlementResult checkEntitlement(UUID userId) {
        var subOpt = subscriptionRepository.findFirstByUserIdOrderByCreatedAtDesc(userId);
        if (subOpt.isEmpty()) {
            return new EntitlementResult(true, "free", 1, "free_default");
        }
        SubscriptionEntity sub = subOpt.get();
        boolean expired = sub.getCurrentPeriodEnd() != null && sub.getCurrentPeriodEnd().isBefore(Instant.now());
        if (!"active".equalsIgnoreCase(sub.getStatus()) || expired) {
            return new EntitlementResult(false, "expired", 0, expired ? "expired" : sub.getStatus());
        }
        PlanEntity plan = planRepository.findById(sub.getPlanId()).orElse(null);
        return new EntitlementResult(true, plan == null ? "unknown" : plan.getSlug(), plan == null ? 1 : plan.getMaxConcurrentJobs(), "active");
    }
}
