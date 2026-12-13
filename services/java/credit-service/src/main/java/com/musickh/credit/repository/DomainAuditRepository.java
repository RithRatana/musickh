package com.musickh.credit.repository;

import com.musickh.credit.entity.DomainAuditRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface DomainAuditRepository extends JpaRepository<DomainAuditRecord, UUID> {
}
