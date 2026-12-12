package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "admin_team_members")
@IdClass(AdminTeamMemberEntity.TeamMemberId.class)
public class AdminTeamMemberEntity {
    @Id
    @Column(name = "team_id", nullable = false)
    private UUID teamId;

    @Id
    @Column(name = "admin_id", nullable = false)
    private UUID adminId;

    @Column(name = "team_role", nullable = false, length = 64)
    private String teamRole = "MEMBER";

    @Column(name = "joined_at", nullable = false, updatable = false)
    private Instant joinedAt = Instant.now();

    public UUID getTeamId() { return teamId; }
    public void setTeamId(UUID teamId) { this.teamId = teamId; }
    public UUID getAdminId() { return adminId; }
    public void setAdminId(UUID adminId) { this.adminId = adminId; }
    public String getTeamRole() { return teamRole; }
    public void setTeamRole(String teamRole) { this.teamRole = teamRole; }
    public Instant getJoinedAt() { return joinedAt; }
    public void setJoinedAt(Instant joinedAt) { this.joinedAt = joinedAt; }

    public static class TeamMemberId implements Serializable {
        private UUID teamId;
        private UUID adminId;
        public TeamMemberId() {}
        public TeamMemberId(UUID teamId, UUID adminId) { this.teamId = teamId; this.adminId = adminId; }
        @Override public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof TeamMemberId that)) return false;
            return Objects.equals(teamId, that.teamId) && Objects.equals(adminId, that.adminId);
        }
        @Override public int hashCode() { return Objects.hash(teamId, adminId); }
    }
}
