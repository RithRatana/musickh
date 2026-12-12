package com.musickh.admin.entity;
import jakarta.persistence.*;
import java.util.UUID;
@Entity @Table(name="admin_roles")
public class AdminRoleEntity { @Id private UUID id; @Column(name="role_key", nullable=false, unique=true) private String roleKey; @Column(nullable=false) private String description; @Column(name="is_system_role", nullable=false) private boolean systemRole; public UUID getId(){return id;} public void setId(UUID v){id=v;} public String getRoleKey(){return roleKey;} public void setRoleKey(String v){roleKey=v;} public String getDescription(){return description;} public void setDescription(String v){description=v;} public boolean isSystemRole(){return systemRole;} public void setSystemRole(boolean v){systemRole=v;} }
