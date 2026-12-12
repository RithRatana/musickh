package com.musickh.admin.entity;
import jakarta.persistence.*;
import java.util.UUID;
@Entity @Table(name="admin_permissions")
public class AdminPermissionEntity { @Id private UUID id; @Column(name="permission_key", nullable=false, unique=true) private String permissionKey; @Column(nullable=false) private String description; public UUID getId(){return id;} public void setId(UUID v){id=v;} public String getPermissionKey(){return permissionKey;} public void setPermissionKey(String v){permissionKey=v;} public String getDescription(){return description;} public void setDescription(String v){description=v;} }
