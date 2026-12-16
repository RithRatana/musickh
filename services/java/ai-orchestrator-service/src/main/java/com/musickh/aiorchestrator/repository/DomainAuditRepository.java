package com.musickh.aiorchestrator.repository;

import com.musickh.aiorchestrator.entity.DomainAuditRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface DomainAuditRepository extends JpaRepository<DomainAuditRecord, UUID> {
}
