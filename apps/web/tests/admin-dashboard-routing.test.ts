import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { middleware } from "../src/middleware";
import {
  ADMIN_GROUP_KM_LABELS,
  ADMIN_NAV_DOMAINS,
  ADMIN_SIDEBAR_GROUPS,
  findAdminNavByPath,
} from "../src/lib/admin-navigation";
import { ADMIN_GROUP_PERMISSION_MAP } from "../src/lib/admin-permissions";
import { getAdminDestination } from "../src/lib/site-url";

function makeRequest(url: string, host: string, cookie?: string): NextRequest {
  const headers = new Headers({ host });
  if (cookie) headers.set("cookie", cookie);
  return new NextRequest(url, { headers });
}

test("admin-navigation defines 15 unique bilingual groups with /dashboard Overview and RBAC mappings", () => {
  assert.equal(ADMIN_SIDEBAR_GROUPS.length, 15);

  const seenHrefs = new Set<string>();
  for (const group of ADMIN_SIDEBAR_GROUPS) {
    assert.ok(ADMIN_GROUP_KM_LABELS[group.id], `Missing Khmer label for group ${group.id}`);
    assert.ok(ADMIN_GROUP_PERMISSION_MAP[group.id], `Missing RBAC mapping for group ${group.id}`);
    assert.ok(group.items.length > 0, `Group ${group.id} must have at least 1 item`);
    for (const item of group.items) {
      assert.ok(!seenHrefs.has(item.href), `Duplicate route in ADMIN_SIDEBAR_GROUPS: ${item.href}`);
      seenHrefs.add(item.href);
    }
  }

  const sidebarOverview = ADMIN_SIDEBAR_GROUPS[0]?.items[0];
  assert.equal(sidebarOverview?.id, "overview");
  assert.equal(sidebarOverview?.href, "/dashboard");

  const fromDashboard = findAdminNavByPath("/dashboard");
  assert.equal(fromDashboard?.id, "overview");
  assert.equal(fromDashboard?.groupId, "executive-dashboard");
  assert.equal(fromDashboard?.href, "/dashboard");

  const fromLegacyAdmin = findAdminNavByPath("/admin");
  assert.equal(fromLegacyAdmin?.id, "overview");
  assert.equal(fromLegacyAdmin?.href, "/dashboard");

  const execSubroutes = [
    ["/dashboard", "overview"],
    ["/dashboard/system-statistics", "system-statistics"],
    ["/dashboard/user-activity", "user-activity"],
    ["/dashboard/ai-service-status", "ai-service-status"],
    ["/dashboard/server-status", "server-status"],
    ["/dashboard/recent-activities", "recent-activities"],
  ] as const;
  for (const [route, id] of execSubroutes) {
    const match = findAdminNavByPath(route);
    assert.equal(match?.id, id, `Expected ${route} to resolve to ${id}`);
    assert.equal(match?.groupId, "executive-dashboard");
  }

  const fromLegacyOverview = findAdminNavByPath("/admin/dashboard/system-overview");
  assert.equal(fromLegacyOverview?.id, "system-statistics");
  assert.equal(fromLegacyOverview?.href, "/dashboard/system-statistics");

  const userRoutes = [
    ["/users", "user-list"],
    ["/users/pending-approvals", "pending-approvals"],
    ["/users/profiles", "user-profiles"],
    ["/users/accounts", "account-management"],
    ["/users/verified", "verified-accounts"],
    ["/users/suspended", "suspended-accounts"],
    ["/users/activity", "user-activity-history"],
    ["/users/sessions", "devices-sessions"],
  ] as const;
  for (const [route, id] of userRoutes) {
    const match = findAdminNavByPath(route);
    assert.equal(match?.id, id, `Expected ${route} to resolve to ${id}`);
    assert.equal(match?.groupId, "user-management");
  }

  const adminMgmtRoutes = [
    ["/admin-management", "admin-list"],
    ["/admin-management/create", "create-admin"],
    ["/admin-management/roles", "role-management"],
    ["/admin-management/permissions", "permission-management"],
    ["/admin-management/teams", "admin-teams"],
    ["/admin-management/activity-logs", "admin-activity-logs"],
    ["/admin-management/account-status", "admin-account-status"],
  ] as const;
  for (const [route, id] of adminMgmtRoutes) {
    const match = findAdminNavByPath(route);
    assert.equal(match?.id, id, `Expected ${route} to resolve to ${id}`);
    assert.equal(match?.groupId, "admin-rbac");
  }

  const aiGovRoutes = [
    ["/ai-governance", "ai-governance-overview"],
    ["/ai-governance/policies", "ai-governance-policies"],
    ["/ai-governance/evaluations", "ai-governance-evaluations"],
    ["/ai-governance/output-quality", "ai-governance-output-quality"],
    ["/ai-governance/monitoring", "ai-governance-monitoring"],
    ["/ai-governance/model-versions", "ai-governance-model-versions"],
  ] as const;
  for (const [route, id] of aiGovRoutes) {
    const match = findAdminNavByPath(route);
    assert.equal(match?.id, id, `Expected ${route} to resolve to ${id}`);
    assert.equal(match?.groupId, "ai-governance");
  }

  const aiModelsRoutes = [
    ["/ai-models", "model-list"],
    ["/ai-models/register", "register-model"],
    ["/ai-models/versions", "model-versions"],
    ["/ai-models/configuration", "model-configuration"],
    ["/ai-models/testing", "model-testing"],
    ["/ai-models/performance", "model-performance"],
    ["/ai-models/licensing", "model-licensing"],
  ] as const;
  for (const [route, id] of aiModelsRoutes) {
    const match = findAdminNavByPath(route);
    assert.equal(match?.id, id, `Expected ${route} to resolve to ${id}`);
    assert.equal(match?.groupId, "ai-model-registry");
  }

  const menuMgmt = findAdminNavByPath("/admin/studio-management/navigation");
  assert.equal(menuMgmt?.id, "admin-menu-management");
  assert.equal(menuMgmt?.groupId, "studio-features");

  assert.equal(getAdminDestination(), "/dashboard");
});

test("canonical admin sidebar has groups and items across all four sections", () => {
  const actual = Object.fromEntries(
    ADMIN_NAV_DOMAINS.map((domain) => {
      const groups = ADMIN_SIDEBAR_GROUPS.filter((group) => (group.domain || "admin-console") === domain.id);
      return [
        domain.id,
        {
          groups: groups.length,
          items: groups.reduce((total, group) => total + group.items.length, 0),
        },
      ];
    })
  );

  assert.deepEqual(actual, {
    "admin-console": { groups: 3, items: 9 },
    studio: { groups: 5, items: 17 },
    website: { groups: 5, items: 12 },
    "owner-only": { groups: 2, items: 7 },
  });
  for (const group of ADMIN_SIDEBAR_GROUPS) {
    assert.ok(
      group.items.length > 0,
      `Expected sidebar items in group ${group.id}`
    );
  }
});

test("middleware redirects / and /admin on admin host to /dashboard and avoids redirect loops", async () => {
  const rootRes = await middleware(makeRequest("http://admin.localhost:3000/", "admin.localhost:3000"));
  assert.equal(rootRes.status, 307);
  assert.equal(rootRes.headers.get("location"), "http://admin.localhost:3000/dashboard");

  const legacyRes = await middleware(makeRequest("http://admin.localhost:3000/admin", "admin.localhost:3000"));
  assert.equal(legacyRes.status, 307);
  assert.equal(legacyRes.headers.get("location"), "http://admin.localhost:3000/dashboard");

  const legacyOverviewRes = await middleware(
    makeRequest("http://admin.localhost:3000/admin/dashboard/system-overview", "admin.localhost:3000")
  );
  assert.equal(legacyOverviewRes.status, 307);
  assert.equal(legacyOverviewRes.headers.get("location"), "http://admin.localhost:3000/dashboard/system-statistics");

  const legacyUsersRes = await middleware(
    makeRequest("http://admin.localhost:3000/admin/user-management", "admin.localhost:3000")
  );
  assert.equal(legacyUsersRes.status, 307);
  assert.equal(legacyUsersRes.headers.get("location"), "http://admin.localhost:3000/users");

  const appAdminRes = await middleware(makeRequest("http://app.localhost:3000/admin", "app.localhost:3000"));
  assert.equal(appAdminRes.status, 307);
  assert.equal(appAdminRes.headers.get("location"), "http://admin.localhost:3000/dashboard");

  const studioAdminRes = await middleware(makeRequest("http://studio.localhost:3000/admin", "studio.localhost:3000"));
  assert.equal(studioAdminRes.status, 307);
  assert.equal(studioAdminRes.headers.get("location"), "http://admin.localhost:3000/dashboard");
});

test("middleware guards /dashboard on admin host and rewrites authenticated admins to /admin", async () => {
  const unauthRes = await middleware(makeRequest("http://admin.localhost:3000/dashboard", "admin.localhost:3000"));
  assert.equal(unauthRes.status, 307);
  assert.equal(unauthRes.headers.get("location"), "http://admin.localhost:3000/login");
  assert.match(unauthRes.headers.get("cache-control") || "", /no-store/);

  const customerCookieRes = await middleware(
    makeRequest("http://admin.localhost:3000/dashboard", "admin.localhost:3000", "kh_session=user-token")
  );
  assert.equal(customerCookieRes.status, 307);
  assert.equal(customerCookieRes.headers.get("location"), "http://admin.localhost:3000/login");

  const prevEnabled = process.env.NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED;
  const prevUrl = process.env.NEXT_PUBLIC_ADMIN_JAVA_API_URL;
  const prevFetch = globalThis.fetch;

  process.env.NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED = "true";
  process.env.NEXT_PUBLIC_ADMIN_JAVA_API_URL = "http://127.0.0.1:8083";
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ role: "admin", rbac_role: "super_admin" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;

  try {
    const expectedRewrites = [
      ["/dashboard", "/admin"],
      ["/dashboard/system-statistics", "/admin/dashboard/system-statistics"],
      ["/dashboard/user-activity", "/admin/dashboard/user-activity"],
      ["/dashboard/ai-service-status", "/admin/dashboard/ai-service-status"],
      ["/dashboard/server-status", "/admin/dashboard/server-status"],
      ["/dashboard/recent-activities", "/admin/dashboard/recent-activities"],
      ["/users", "/admin/users"],
      ["/users/pending-approvals", "/admin/users/pending-approvals"],
      ["/users/profiles", "/admin/users/profiles"],
      ["/users/accounts", "/admin/users/accounts"],
      ["/users/verified", "/admin/users/verified"],
      ["/users/suspended", "/admin/users/suspended"],
      ["/users/activity", "/admin/users/activity"],
      ["/users/sessions", "/admin/users/sessions"],
      ["/admin-management", "/admin/admin-management"],
      ["/admin-management/create", "/admin/admin-management/create"],
      ["/admin-management/roles", "/admin/admin-management/roles"],
      ["/admin-management/permissions", "/admin/admin-management/permissions"],
      ["/admin-management/teams", "/admin/admin-management/teams"],
      ["/admin-management/activity-logs", "/admin/admin-management/activity-logs"],
      ["/admin-management/account-status", "/admin/admin-management/account-status"],
    ] as const;

    for (const [entryPath, targetPath] of expectedRewrites) {
      const authRes = await middleware(
        makeRequest(`http://admin.localhost:3000${entryPath}`, "admin.localhost:3000", "kh_admin_session=admin-token")
      );
      assert.equal(authRes.status, 200);
      assert.equal(authRes.headers.get("location"), null);
      assert.equal(authRes.headers.get("x-middleware-rewrite"), `http://admin.localhost:3000${targetPath}`);
      assert.match(authRes.headers.get("cache-control") || "", /no-store/);
    }

    const studioRootRes = await middleware(
      makeRequest("http://studio.localhost:3000/", "studio.localhost:3000", "kh_session=user-token")
    );
    assert.equal(studioRootRes.status, 200);
    assert.equal(studioRootRes.headers.get("x-middleware-rewrite"), "http://studio.localhost:3000/dashboard");

    const studioDashRes = await middleware(
      makeRequest("http://studio.localhost:3000/dashboard", "studio.localhost:3000", "kh_session=user-token")
    );
    assert.equal(studioDashRes.status, 307);
    assert.equal(studioDashRes.headers.get("location"), "http://studio.localhost:3000/");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevEnabled === undefined) delete process.env.NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED;
    else process.env.NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED = prevEnabled;
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_ADMIN_JAVA_API_URL;
    else process.env.NEXT_PUBLIC_ADMIN_JAVA_API_URL = prevUrl;
  }
});
