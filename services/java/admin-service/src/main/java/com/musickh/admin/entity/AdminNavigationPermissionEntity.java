package com.musickh.admin.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "admin_navigation_permissions")
public class AdminNavigationPermissionEntity {
    @Id
    private UUID id;

    @Column(name = "navigation_item_id", nullable = false)
    private UUID navigationItemId;

    @Column(name = "permission_key", nullable = false, length = 160)
    private String permissionKey;

    @Column(name = "required_role", length = 80)
    private String requiredRole;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getNavigationItemId() { return navigationItemId; }
    public void setNavigationItemId(UUID navigationItemId) { this.navigationItemId = navigationItemId; }
    public String getPermissionKey() { return permissionKey; }
    public void setPermissionKey(String permissionKey) { this.permissionKey = permissionKey; }
    public String getRequiredRole() { return requiredRole; }
    public void setRequiredRole(String requiredRole) { this.requiredRole = requiredRole; }
}
