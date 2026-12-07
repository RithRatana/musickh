export interface AdminProfileLike {
  rbac_role?: string;
  permissions?: Record<string, string[]>;
}

/**
 * Maps each Admin Sidebar Group ID to the RBAC permission category required to view it.
 * Owner-only groups are additionally protected by superAdminOnly + backend require_super_admin.
 */
export const ADMIN_GROUP_PERMISSION_MAP: Record<string, string> = {
  dashboard: "dashboard",
  analytics: "analytics",
  "user-management": "users",
  "library-management": "jobs",
  "music-ops": "jobs",
  "studio-production": "tools",
  "ai-providers": "ai_models",
  "credit-management": "finance",
  "dashboard-tools": "tools",
  finance: "finance",
  subscriptions: "subscriptions",
  support: "support",
  "admin-accounts": "roles",
  security: "security",
  infrastructure: "gpu_workers",
  backups: "backups",
  settings: "settings",
};

export function hasAdminPermission(
  admin: AdminProfileLike | null | undefined,
  category: string,
  action: string = "view"
): boolean {
  if (!admin) return false;
  if (admin.rbac_role === "super_admin") return true;
  const perms = admin.permissions;
  // Backwards-compatible fallback when older session payload lacks permissions map
  if (!perms) return true;
  if (perms["*"]) return true;
  const actions = perms[category];
  if (!Array.isArray(actions)) return false;
  return actions.includes("*") || actions.includes(action);
}

export function canAccessAdminGroup(
  admin: AdminProfileLike | null | undefined,
  groupId: string
): boolean {
  if (!admin) return true;
  if (admin.rbac_role === "super_admin") return true;
  const category = ADMIN_GROUP_PERMISSION_MAP[groupId];
  if (!category) return true;
  return hasAdminPermission(admin, category, "view");
}
