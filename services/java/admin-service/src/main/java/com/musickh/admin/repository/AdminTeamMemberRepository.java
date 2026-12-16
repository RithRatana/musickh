package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminTeamMemberEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AdminTeamMemberRepository extends JpaRepository<AdminTeamMemberEntity, AdminTeamMemberEntity.TeamMemberId> {
    List<AdminTeamMemberEntity> findByTeamId(UUID teamId);
    void deleteByTeamIdAndAdminId(UUID teamId, UUID adminId);
}
