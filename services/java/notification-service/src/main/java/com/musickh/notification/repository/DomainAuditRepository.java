package com.musickh.notification.repository;

import com.musickh.notification.entity.DomainAuditRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface DomainAuditRepository extends JpaRepository<DomainAuditRecord, UUID> {
}
