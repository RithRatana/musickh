/**
 * @musickh/auth — Server-only authentication interfaces, RBAC permission definitions,
 * and strict Admin/User session separation helpers.
 */

import type { AdminRbacRole, AuthActor, SessionScope } from "../../types/src/index.ts";

export function assertServerRuntime(): void {
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    throw new Error("@musickh/auth is server-only and cannot be used in browser bundles.");
  }
}

export const SESSION_COOKIE_NAMES = Object.freeze({
  user: "kh_session",
  adminDev: "kh_admin_session",
  adminProd: "__Host-kh_admin_session",
} as const);

export type AdminPermission =
  | "overview.read"
  | "users.read"
  | "users.write"
  | "roles.read"
  | "roles.write"
  | "billing.read"
  | "billing.write"
  | "models.read"
  | "models.write"
  | "workers.read"
  | "workers.write"
  | "jobs.read"
  | "jobs.write"
  | "tools.read"
  | "tools.write"
  | "storage.read"
  | "storage.write"
  | "analytics.read"
  | "support.read"
  | "support.write"
  | "security.read"
  | "security.write"
  | "audit.read"
  | "settings.read"
  | "settings.write"
  | "backups.read"
  | "backups.write";

const ALL_ADMIN_PERMISSIONS: readonly AdminPermission[] = [
  "overview.read",
  "users.read",
  "users.write",
  "roles.read",
  "roles.write",
  "billing.read",
  "billing.write",
  "models.read",
  "models.write",
  "workers.read",
  "workers.write",
  "jobs.read",
  "jobs.write",
  "tools.read",
  "tools.write",
  "storage.read",
  "storage.write",
  "analytics.read",
  "support.read",
  "support.write",
  "security.read",
  "security.write",
  "audit.read",
  "settings.read",
  "settings.write",
  "backups.read",
  "backups.write",
];

export const RBAC_ROLE_PERMISSIONS: Readonly<Record<AdminRbacRole, ReadonlySet<AdminPermission>>> = Object.freeze({
  super_admin: new Set<AdminPermission>(ALL_ADMIN_PERMISSIONS),
  administrator: new Set<AdminPermission>(
    ALL_ADMIN_PERMISSIONS.filter((p) => p !== "roles.write" && p !== "backups.write")
  ),
  finance_admin: new Set<AdminPermission>([
    "overview.read",
    "users.read",
    "billing.read",
    "billing.write",
    "analytics.read",
    "audit.read",
  ]),
  ai_ops_admin: new Set<AdminPermission>([
    "overview.read",
    "models.read",
    "models.write",
    "workers.read",
    "workers.write",
    "jobs.read",
    "jobs.write",
    "tools.read",
    "tools.write",
    "storage.read",
    "analytics.read",
  ]),
  support_admin: new Set<AdminPermission>([
    "overview.read",
    "users.read",
    "support.read",
    "support.write",
    "jobs.read",
    "audit.read",
  ]),
  security_admin: new Set<AdminPermission>([
    "overview.read",
    "users.read",
    "roles.read",
    "security.read",
    "security.write",
    "audit.read",
    "settings.read",
  ]),
  readonly_analyst: new Set<AdminPermission>([
    "overview.read",
    "analytics.read",
    "jobs.read",
    "models.read",
    "tools.read",
    "storage.read",
  ]),
});

export class AuthenticationError extends Error {
  readonly statusCode = 401;
  constructor(message = "Authentication required.") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export class AuthorizationError extends Error {
  readonly statusCode = 403;
  constructor(message = "Insufficient permissions.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export interface SessionValidationResult {
  valid: boolean;
  actor?: AuthActor;
  reason?: string;
}

export interface SessionValidator {
  validateCookie(cookieHeader: string, expectedScope: SessionScope): Promise<SessionValidationResult>;
}

/**
 * Strictly enforces that an authenticated actor holds an active Admin session
 * (rejects normal user cookies and inactive accounts).
 */
export function assertAdminSession(actor: AuthActor | null | undefined): asserts actor is AuthActor {
  assertServerRuntime();
  if (!actor || !actor.isActive) {
    throw new AuthenticationError("Active admin session required.");
  }
  if (actor.scope !== "admin" || actor.role !== "admin") {
    throw new AuthorizationError("Admin portal requires an isolated admin session.");
  }
}

/**
 * Strictly enforces that an authenticated actor holds an active User session.
 */
export function assertUserSession(actor: AuthActor | null | undefined): asserts actor is AuthActor {
  assertServerRuntime();
  if (!actor || !actor.isActive) {
    throw new AuthenticationError("Active user session required.");
  }
  if (actor.scope !== "user") {
    throw new AuthorizationError("User session scope required.");
  }
}

export function hasAdminPermission(actor: AuthActor, permission: AdminPermission): boolean {
  if (!actor.isActive || actor.scope !== "admin" || actor.role !== "admin") {
    return false;
  }
  const role: AdminRbacRole = actor.rbacRole ?? "readonly_analyst";
  return RBAC_ROLE_PERMISSIONS[role].has(permission);
}

export function requireAdminPermission(actor: AuthActor | null | undefined, permission: AdminPermission): void {
  assertAdminSession(actor);
  if (!hasAdminPermission(actor, permission)) {
    throw new AuthorizationError(`Missing required admin permission: ${permission}`);
  }
}
