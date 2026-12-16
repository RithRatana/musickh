package com.musickh.admin.repository;
import com.musickh.admin.entity.AdminAccessRequestEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface AdminAccessRequestRepository extends JpaRepository<AdminAccessRequestEntity, UUID> { List<AdminAccessRequestEntity> findByStatusOrderByCreatedAtDesc(String status); }
