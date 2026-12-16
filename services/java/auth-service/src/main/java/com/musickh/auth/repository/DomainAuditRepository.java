package com.musickh.auth.repository;

import com.musickh.auth.entity.DomainAuditRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface DomainAuditRepository extends JpaRepository<DomainAuditRecord, UUID> {
}
