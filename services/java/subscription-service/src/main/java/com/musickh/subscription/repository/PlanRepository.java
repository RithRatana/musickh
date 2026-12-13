package com.musickh.subscription.repository;

import com.musickh.subscription.entity.PlanEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PlanRepository extends JpaRepository<PlanEntity, UUID> {
    List<PlanEntity> findByActiveTrueOrderByPriceUsdAsc();
}
