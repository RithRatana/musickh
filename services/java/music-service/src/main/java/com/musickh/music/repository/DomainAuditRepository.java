package com.musickh.music.repository;

import com.musickh.music.entity.DomainAuditRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface DomainAuditRepository extends JpaRepository<DomainAuditRecord, UUID> {
}
