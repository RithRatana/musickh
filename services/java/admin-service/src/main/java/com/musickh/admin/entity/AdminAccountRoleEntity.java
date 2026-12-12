package com.musickh.admin.entity;
import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;
import java.util.Objects;
@Entity @Table(name="admin_account_roles") @IdClass(AdminAccountRoleEntity.Key.class)
public class AdminAccountRoleEntity { @Id @Column(name="admin_id") private UUID adminId; @Id @Column(name="role_id") private UUID roleId; @Column(name="granted_at") private Instant grantedAt; public static class Key implements Serializable { public UUID adminId; public UUID roleId; public Key(){} public Key(UUID a, UUID r){adminId=a;roleId=r;} public int hashCode(){return Objects.hash(adminId,roleId);} public boolean equals(Object o){return o instanceof Key k && Objects.equals(adminId,k.adminId)&&Objects.equals(roleId,k.roleId);} } }
