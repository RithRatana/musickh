package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminTeamEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminTeamRepository extends JpaRepository<AdminTeamEntity, UUID> {
    List<AdminTeamEntity> findAllByOrderByNameAsc();
    Optional<AdminTeamEntity> findByTeamKey(String teamKey);
}
