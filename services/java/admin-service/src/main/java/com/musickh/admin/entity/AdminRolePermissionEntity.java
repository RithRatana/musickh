package com.musickh.admin.entity;
import jakarta.persistence.*;
import java.io.Serializable;
import java.util.*;
@Entity @Table(name="admin_role_permissions") @IdClass(AdminRolePermissionEntity.Key.class)
public class AdminRolePermissionEntity { @Id @Column(name="role_id") private UUID roleId; @Id @Column(name="permission_id") private UUID permissionId; public static class Key implements Serializable { public UUID roleId; public UUID permissionId; public Key(){} public Key(UUID r,UUID p){roleId=r;permissionId=p;} public int hashCode(){return Objects.hash(roleId,permissionId);} public boolean equals(Object o){return o instanceof Key k && Objects.equals(roleId,k.roleId)&&Objects.equals(permissionId,k.permissionId);} } }
