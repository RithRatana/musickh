import test from "node:test";
import assert from "node:assert/strict";
import {
  AuthenticationError,
  AuthorizationError,
  SESSION_COOKIE_NAMES,
  assertAdminSession,
  assertUserSession,
  hasAdminPermission,
  requireAdminPermission,
} from "../src/index.ts";

test("@musickh/auth enforces strict Admin vs User session isolation and RBAC", () => {
  assert.notEqual(SESSION_COOKIE_NAMES.user, SESSION_COOKIE_NAMES.adminDev);

  const userActor = {
    id: "u1",
    email: "user@example.com",
    role: "user" as const,
    scope: "user" as const,
    isActive: true,
    sessionId: "s1",
  };
  const analystAdmin = {
    id: "a1",
    email: "analyst@example.com",
    role: "admin" as const,
    scope: "admin" as const,
    rbacRole: "readonly_analyst" as const,
    isActive: true,
    sessionId: "s2",
  };
  const superAdmin = {
    ...analystAdmin,
    id: "a2",
    rbacRole: "super_admin" as const,
  };

  // User session cannot access admin boundary
  assert.throws(() => assertAdminSession(userActor), AuthorizationError);
  assert.doesNotThrow(() => assertUserSession(userActor));

  // Null/inactive rejected with 401
  assert.throws(() => assertAdminSession(null), AuthenticationError);

  // RBAC permissions enforced
  assert.equal(hasAdminPermission(analystAdmin, "analytics.read"), true);
  assert.equal(hasAdminPermission(analystAdmin, "users.write"), false);
  assert.throws(() => requireAdminPermission(analystAdmin, "users.write"), AuthorizationError);
  assert.doesNotThrow(() => requireAdminPermission(superAdmin, "users.write"));
});
