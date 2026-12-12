export interface AdminProfileLike {
  role?: string;
  rbac_role?: string;
  permissions?: Record<string, string[]> | string[];
}

function normalizedRole(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
}

function permissionsFromList(values: string[]): Record<string, string[]> {
  const permissions: Record<string, string[]> = {};
  for (const permission of values) {
    const parts = permission.split(".");
    if (parts.length < 3 || parts[0] !== "admin") continue;
    const action = parts.pop()!;
    let category = parts.slice(1).join("_");
    if (category === "accounts") category = "roles";
    if (category === "audit") category = "security";
    permissions[category] ??= [];
    permissions[category].push(action);
  }
  return permissions;
}

export function normalizeAdminProfile(value: unknown): (AdminProfileLike & Record<string, unknown>) | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const profile = value as Record<string, unknown>;
  const role = normalizedRole(profile.rbac_role) || normalizedRole(profile.role);
  const rawPermissions = profile.permissions;
  const permissions = Array.isArray(rawPermissions)
    ? permissionsFromList(rawPermissions.filter((permission): permission is string => typeof permission === "string"))
    : rawPermissions && typeof rawPermissions === "object"
      ? rawPermissions as Record<string, string[]>
      : undefined;

  return {
    ...profile,
    role: role === "super_admin" || role === "admin" ? "admin" : role,
    rbac_role: role,
    permissions,
  };
}

export function isAdminProfile(profile: AdminProfileLike | null | undefined): boolean {
  const role = normalizedRole(profile?.rbac_role) || normalizedRole(profile?.role);
  return role === "admin" || role === "super_admin";
}

/**
 * Maps each Admin Sidebar Group ID to the RBAC permission category required to view it.
 * Owner-only groups are additionally protected by superAdminOnly + backend require_super_admin.
 */
export const ADMIN_GROUP_PERMISSION_MAP: Record<string, string> = {
  "executive-dashboard": "dashboard",
  "user-management": "users",
  "admin-rbac": "roles",
  "ai-governance": "ai_models",
  "ai-model-registry": "ai_models",
  "ai-providers": "ai_models",
  "music-generation": "jobs",
  "voice-conversion": "jobs",
  "vocal-separation": "tools",
  "instrumental-generation": "tools",
  "remix-extension": "tools",
  "mixing-mastering": "tools",
  "audio-processing": "jobs",
  "audio-quality": "ai_models",
  "music-ops": "jobs",
  "studio-features": "tools",
  "music-library": "jobs",
  "copyright-licensing": "jobs",
  "credits-usage": "finance",
  "plans-subscriptions": "subscriptions",
  "analytics-bi": "analytics",
  "support-feedback": "support",
  "website-content": "support",
  "developer-api": "security",
  infrastructure: "gpu_workers",
  "gpu-compute": "gpu_workers",
  "database-storage": "gpu_workers",
  "security-compliance": "security",
  "monitoring-incidents": "backups",
  "system-config-dr": "settings",
  subscriptions: "subscriptions",
  settings: "settings",
};

export function hasAdminPermission(
  admin: AdminProfileLike | null | undefined,
  category: string,
  action: string = "view"
): boolean {
  if (!admin) return false;
  if (normalizedRole(admin.rbac_role) === "super_admin" || normalizedRole(admin.role) === "super_admin") return true;
  const perms = admin.permissions;
  if (!perms || Array.isArray(perms)) return false;
  if (perms["*"]) return true;
  const actions = perms[category];
  if (!Array.isArray(actions)) return false;
  return actions.includes("*") || actions.includes(action);
}

export function canAccessAdminGroup(
  admin: AdminProfileLike | null | undefined,
  groupId: string
): boolean {
  if (!admin) return false;
  if (normalizedRole(admin.rbac_role) === "super_admin" || normalizedRole(admin.role) === "super_admin") return true;
  if (groupId === "my-account") return true;
  const category = ADMIN_GROUP_PERMISSION_MAP[groupId];
  if (!category) return false;
  return hasAdminPermission(admin, category, "view");
}
