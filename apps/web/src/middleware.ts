import { NextResponse, type NextRequest } from "next/server";

const STUDIO_PREFIXES = [
  "/studio",
  "/dashboard",
  "/music-studio",
  "/music-generator",
  "/vocal-separator",
  "/audio-enhancer",
  "/audio-converter",
  "/create",
  "/library",
  "/trash",
  "/separation",
  "/batch",
  "/history",
  "/settings",
  "/general",
  "/profile",
  "/projects",
  "/conversion-studio",
  "/voice-conversion",
  "/lyrics-studio",
  "/cover-art-studio",
  "/queue",
  "/convert-audio",
  "/credits",
  "/subscription",
  "/support",
];

const STUDIO_ROUTE_ALIASES: Record<string, string> = {
  "/studio/cover": "/library",
  "/studio/projects": "/projects",
  "/studio/favorites": "/library",
  "/studio/recently-played": "/history",
  "/studio/credits": "/credits",
  "/studio/subscription": "/subscription",
  "/studio/help": "/support",
};

const CANONICAL_STUDIO_PATHS = new Set([
  "/dashboard",
  "/ai-music",
  "/ai-song-cover",
  "/ai-lyrics",
  "/ai-video",
  "/stem-splitter",
  "/mix-master",
  "/bpm-key",
  "/pitch-speed",
  "/audio-converter",
  "/library",
  "/settings",
]);

const STUDIO_LEGACY_REDIRECTS: Record<string, string> = {
  "/": "/dashboard",
  "/create": "/ai-music",
  "/ai-music-generator": "/ai-music",
  "/music-generator": "/ai-music",
  "/music-studio": "/ai-music",
  "/dashboard/ai-music": "/ai-music",
  "/studio/create": "/ai-music",
  "/studio/lyrics": "/ai-lyrics",
  "/studio/voice-studio": "/ai-song-cover",
  "/studio/song-conversion": "/ai-song-cover",
  "/studio/audio-tools": "/stem-splitter",
  "/studio/songs": "/library",
  "/studio/settings": "/settings",
  "/dashboard/song-conversion": "/ai-song-cover",
  "/dashboard/voice-studio": "/ai-song-cover",
  "/voice-conversion": "/ai-song-cover",
  "/dashboard/voice-conversion": "/ai-song-cover",
  "/dashboard/ai-cover": "/ai-song-cover",
  "/conversion-studio": "/ai-song-cover",
  "/dashboard/lyrics-studio": "/ai-lyrics",
  "/lyrics-studio": "/ai-lyrics",
  "/dashboard/ai-lyrics": "/ai-lyrics",
  "/dashboard/ai-video": "/ai-video",
  "/dashboard/audio-enhancement": "/audio-enhancer",
  "/separation": "/stem-splitter",
  "/stem-separation": "/stem-splitter",
  "/vocal-separation": "/stem-splitter",
  "/vocal-separator": "/stem-splitter",
  "/mixing-mastering": "/mix-master",
  "/convert-audio": "/audio-converter",
  "/dashboard/cover-art-studio": "/library",
  "/cover-art-studio": "/library",
  "/batch": "/ai-music",
  "/dashboard/queue": "/history",
  "/queue": "/history",
  "/settings/general": "/settings",
  "/general": "/settings",
  "/profile": "/settings",
  "/studio": "/dashboard",
};

const STUDIO_CLEAN_REWRITES: Record<string, string> = {
  "/audio-enhancer": "/dashboard/audio-enhancement",
  "/ai-music": "/create",
  "/ai-song-cover": "/dashboard/voice-conversion",
  "/ai-lyrics": "/dashboard/lyrics-studio",
  "/stem-splitter": "/separation",
  "/mix-master": "/mixing-mastering",
  "/audio-converter": "/convert-audio",
};

function isStudioPath(pathname: string): boolean {
  return STUDIO_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

const ADMIN_DASHBOARD_SUBPAGES: Record<string, string> = {
  "/dashboard": "/admin",
  "/dashboard/system-statistics": "/admin/dashboard/system-statistics",
  "/dashboard/user-activity": "/admin/dashboard/user-activity",
  "/dashboard/ai-service-status": "/admin/dashboard/ai-service-status",
  "/dashboard/server-status": "/admin/dashboard/server-status",
  "/dashboard/recent-activities": "/admin/dashboard/recent-activities",
};

const ADMIN_USERS_SUBPAGES: Record<string, string> = {
  "/users": "/admin/users",
  "/users/pending-approvals": "/admin/users/pending-approvals",
  "/users/profiles": "/admin/users/profiles",
  "/users/accounts": "/admin/users/accounts",
  "/users/verified": "/admin/users/verified",
  "/users/suspended": "/admin/users/suspended",
  "/users/activity": "/admin/users/activity",
  "/users/sessions": "/admin/users/sessions",
};

const ADMIN_MANAGEMENT_SUBPAGES: Record<string, string> = {
  "/admin-management": "/admin/admin-management",
  "/admin-management/create": "/admin/admin-management/create",
  "/admin-management/roles": "/admin/admin-management/roles",
  "/admin-management/permissions": "/admin/admin-management/permissions",
  "/admin-management/teams": "/admin/admin-management/teams",
  "/admin-management/activity-logs": "/admin/admin-management/activity-logs",
  "/admin-management/account-status": "/admin/admin-management/account-status",
  "/admin-management/social-login": "/admin/admin-management/social-login",
};

const ADMIN_AI_GOVERNANCE_SUBPAGES: Record<string, string> = {
  "/ai-governance": "/admin/ai-governance",
  "/ai-governance/policies": "/admin/ai-governance/policies",
  "/ai-governance/evaluations": "/admin/ai-governance/evaluations",
  "/ai-governance/output-quality": "/admin/ai-governance/output-quality",
  "/ai-governance/monitoring": "/admin/ai-governance/monitoring",
  "/ai-governance/model-versions": "/admin/ai-governance/model-versions",
};

const ADMIN_AI_MODELS_SUBPAGES: Record<string, string> = {
  "/ai-models": "/admin/ai-models",
  "/ai-models/register": "/admin/ai-models/register",
  "/ai-models/versions": "/admin/ai-models/versions",
  "/ai-models/configuration": "/admin/ai-models/configuration",
  "/ai-models/testing": "/admin/ai-models/testing",
  "/ai-models/performance": "/admin/ai-models/performance",
  "/ai-models/licensing": "/admin/ai-models/licensing",
};

const ADMIN_CLEAN_ROUTE_PREFIXES = [
  "/account",
  "/studio-management",
  "/studio-production-tools",
  "/ai-providers",
  "/ai-management",
  "/music-ops",
  "/music-engines",
  "/library-management",
  "/copyright",
  "/copyright-review",
  "/credit-management",
  "/subscriptions",
  "/finance",
  "/analytics",
  "/support",
  "/infrastructure",
  "/security",
  "/settings",
  "/backups",
  "/dashboard-tools",
  "/admin-accounts",
  "/user-management",
  "/users",
  "/admin-management",
  "/ai-governance",
  "/ai-models",
] as const;

function getAdminCleanRewrite(pathname: string): string | null {
  if (pathname === "/dashboard") return "/admin";
  if (pathname.startsWith("/dashboard/")) return `/admin${pathname}`;
  if (pathname === "/login" || pathname.startsWith("/login/")) return `/admin${pathname}`;
  if (pathname === "/studio-production-tools")
    return "/admin/studio-production";
  if (pathname.startsWith("/studio-production-tools/"))
    return `/admin/studio-production${pathname.slice("/studio-production-tools".length)}`;
  if (
    ADMIN_CLEAN_ROUTE_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return `/admin${pathname}`;
  }
  return null;
}

const ADMIN_LEGACY_USER_REDIRECTS: Record<string, string> = {
  "/admin/user-management": "/users",
  "/admin/user-management/registration": "/users/pending-approvals",
  "/admin/user-management/verification": "/users/verified",
  "/admin/user-management/activity": "/users/activity",
  "/admin/user-management/sessions": "/users/sessions",
};

const ADMIN_SESSION_CACHE_TTL_MS = 120_000;
const ADMIN_SESSION_CACHE_MAX = 200;
const adminVerifyCache = new Map<string, { valid: boolean; expiresAt: number }>();

const STUDIO_SESSION_CACHE_TTL_MS = 30_000;
const STUDIO_SESSION_CACHE_MAX = 200;
const studioVerifyCache = new Map<string, { valid: boolean; expiresAt: number }>();

type SessionVerifyStatus = "valid" | "unauthorized" | "transient_error";

async function verifySessionWithApi(
  cookieHeader: string,
  requireAdmin: boolean,
  userAgent?: string | null
): Promise<SessionVerifyStatus> {
  const configuredInternal = process.env.API_INTERNAL_URL || "";
  const configuredPublic = process.env.NEXT_PUBLIC_API_URL || "";
  const javaApiBase = process.env.NEXT_PUBLIC_ADMIN_JAVA_API_URL || "";
  if (requireAdmin) {
    if (process.env.NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED !== "true") return "transient_error";
    try {
      const javaUrl = new URL(javaApiBase);
      if (
        !["http:", "https:"].includes(javaUrl.protocol) ||
        javaUrl.username ||
        javaUrl.password
      ) {
        return "transient_error";
      }
    } catch {
      return "transient_error";
    }

    const cacheKey = cookieHeader;
    const now = Date.now();
    const cached = adminVerifyCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.valid ? "valid" : "unauthorized";
    }
  } else {
    const now = Date.now();
    const cached = studioVerifyCache.get(cookieHeader);
    if (cached && cached.valid && cached.expiresAt > now) {
      return "valid";
    }
  }
  const javaAdminApiEnabled = requireAdmin;
  const fallbackApi =
    process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:8000/api/v1"
      : "https://api.musickh.com/api/v1";
  const configuredApiBase = javaAdminApiEnabled
    ? javaApiBase
    : (configuredInternal.startsWith("http") ? configuredInternal : "")
      || (configuredPublic.startsWith("http") ? configuredPublic : "")
      || fallbackApi;
  const apiBase = configuredApiBase.replace(/\/+$/, "").endsWith("/api/v1")
    ? configuredApiBase.replace(/\/+$/, "")
    : `${configuredApiBase.replace(/\/+$/, "")}/api/v1`;

  const endpoint = requireAdmin ? "/admin/auth/me" : "/auth/me";
  const maxAttempts = requireAdmin ? 2 : 1;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    try {
      const forwardHeaders: Record<string, string> = { Cookie: cookieHeader };
      if (userAgent) {
        forwardHeaders["User-Agent"] = userAgent;
      }
      const res = await fetch(`${apiBase}${endpoint}`, {
        method: "GET",
        headers: forwardHeaders,
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.status === 401 || res.status === 403) {
        return "unauthorized";
      }
      if (!res.ok) {
        if (attempt + 1 < maxAttempts) continue;
        return "transient_error";
      }
      if (requireAdmin) {
        const data = (await res.json().catch(() => null)) as { role?: string; rbac_role?: string } | null;
        const role = (data?.rbac_role || data?.role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
        const valid = role === "admin" || role === "super_admin";
        if (valid) {
          const cacheKey = cookieHeader;
          if (adminVerifyCache.size >= ADMIN_SESSION_CACHE_MAX) {
            const oldestKey = adminVerifyCache.keys().next().value;
            if (oldestKey) adminVerifyCache.delete(oldestKey);
          }
          adminVerifyCache.set(cacheKey, {
            valid: true,
            expiresAt: Date.now() + ADMIN_SESSION_CACHE_TTL_MS,
          });
          if (studioVerifyCache.size >= STUDIO_SESSION_CACHE_MAX) {
        const oldestKey = studioVerifyCache.keys().next().value;
        if (oldestKey) studioVerifyCache.delete(oldestKey);
      }
      studioVerifyCache.set(cookieHeader, {
        valid: true,
        expiresAt: Date.now() + STUDIO_SESSION_CACHE_TTL_MS,
      });
      return "valid";
        }
        return "unauthorized";
      }
      if (studioVerifyCache.size >= STUDIO_SESSION_CACHE_MAX) {
        const oldestKey = studioVerifyCache.keys().next().value;
        if (oldestKey) studioVerifyCache.delete(oldestKey);
      }
      studioVerifyCache.set(cookieHeader, {
        valid: true,
        expiresAt: Date.now() + STUDIO_SESSION_CACHE_TTL_MS,
      });
      return "valid";
    } catch {
      if (attempt + 1 < maxAttempts) continue;
      return "transient_error";
    } finally {
      clearTimeout(timer);
    }
  }
  return "transient_error";
}

function applyNoStoreHeaders(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  return response;
}

/**
 * Multi-subdomain boundary & server-side authentication middleware
 * (Cloudflare Workers & Node.js compatible).
 *
 * - Enforces server-side session validation on EVERY Studio route before rendering.
 * - Enforces independent admin role verification on /admin and admin.musickh.com.
 * - Preserves intended Studio destination via a validated callbackUrl parameter.
 * - Sets Cache-Control: no-store on all protected responses to prevent back-button exposure.
 */
export async function middleware(request: NextRequest) {
  const hostHeader = (request.headers.get("host") || "").toLowerCase();
  const hostname = hostHeader.split(":")[0];
  const { pathname, search } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const appOrigin = (process.env.NEXT_PUBLIC_APP_URL || "https://app.musickh.com").replace(/\/$/, "");
  const studioOrigin = (process.env.NEXT_PUBLIC_STUDIO_URL || "https://studio.musickh.com").replace(/\/$/, "");
  const adminOrigin = (process.env.NEXT_PUBLIC_ADMIN_URL || "https://admin.musickh.com").replace(/\/$/, "");

  const isStudioHost = hostname === "studio.musickh.com" || hostname === "studio.localhost";
  const isAdminHost = hostname === "admin.musickh.com" || hostname === "admin.localhost";
  const isLocalSubdomainCapable = hostname === "localhost" || hostname === "app.localhost" || hostname === "127.0.0.1";
  const isAppHost = hostname === "app.musickh.com" || isLocalSubdomainCapable;

  // The apex and www hosts are intentionally unused. They must not render the
  // public app and must not redirect to another application host.
  if (hostname === "musickh.com" || hostname === "www.musickh.com") {
    return new NextResponse("Not Found", { status: 404 });
  }

  // Do not allow an unrecognised production hostname to serve an application
  // surface. Future service hosts remain independently deployable.
  if (!isAppHost && !isStudioHost && !isAdminHost && !hostname.endsWith("localhost")) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const localPort = hostHeader.includes(":") ? `:${hostHeader.split(":")[1]}` : "";
  const effectiveStudioOrigin = hostname.endsWith("localhost")
    ? `http://studio.localhost${localPort}`
    : studioOrigin;
  const effectiveAdminOrigin = hostname.endsWith("localhost")
    ? `http://admin.localhost${localPort}`
    : adminOrigin;

  // 1. Host boundary redirects & bilingual URL routing on app.musickh.com and localhost / app.localhost
  //    Primary: `/` (English)  |  Khmer: `/kh` and `/kh/*`
  if (isAppHost) {
    const isKhPrefix = pathname === "/kh" || pathname.startsWith("/kh/");
    const effectivePath = isKhPrefix ? (pathname === "/kh" ? "/" : pathname.slice(3)) : pathname;
    const routeLocale = isKhPrefix ? "km" : "en";

    const HELP_REDIRECTS: Record<string, string> = {
      "/help": "/support",
      "/help/contact": "/support",
      "/help/documentation": "/documentation",
      "/help/faq": "/faq",
    };
    if (effectivePath in HELP_REDIRECTS) {
      const url = request.nextUrl.clone();
      const target = HELP_REDIRECTS[effectivePath];
      url.pathname = isKhPrefix ? `/kh${target}` : target;
      return NextResponse.redirect(url);
    }

    if (
      isStudioPath(effectivePath) &&
      effectivePath !== "/voice-conversion" &&
      effectivePath !== "/support"
    ) {
      const studioPath = Object.hasOwn(STUDIO_LEGACY_REDIRECTS, effectivePath)
        ? STUDIO_LEGACY_REDIRECTS[effectivePath]
        : effectivePath;
      return NextResponse.redirect(`${effectiveStudioOrigin}${studioPath}${search}`, { status: 308 });
    }
    if (isAdminPath(effectivePath)) {
      return NextResponse.redirect(`${effectiveAdminOrigin}/dashboard`);
    }
    if (
      hostname.endsWith("localhost") &&
      (effectivePath === "/login" || effectivePath === "/register")
    ) {
      return NextResponse.redirect(`${effectiveStudioOrigin}${effectivePath}${search}`);
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-musickh-locale", routeLocale);

    let response: NextResponse;
    if (effectivePath === "/voice-conversion") {
      const url = request.nextUrl.clone();
      url.pathname = "/public-voice-conversion";
      response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    } else if (effectivePath === "/support") {
      const url = request.nextUrl.clone();
      url.pathname = "/public-support";
      response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    } else if (isKhPrefix) {
      const url = request.nextUrl.clone();
      url.pathname = effectivePath;
      response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    } else {
      response = NextResponse.next({ request: { headers: requestHeaders } });
    }

    const isProdDomain = hostname === "app.musickh.com";
    response.cookies.set("kh_locale", routeLocale, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
      ...(isProdDomain ? { domain: ".musickh.com", secure: true } : {}),
    });
    return response;
  }

  // 2. Host boundary redirects on studio.musickh.com / studio.localhost
  if (isStudioHost && isAdminPath(pathname)) {
    return NextResponse.redirect(`${effectiveAdminOrigin}/dashboard`);
  }
  if (isStudioHost && Object.hasOwn(STUDIO_LEGACY_REDIRECTS, pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = STUDIO_LEGACY_REDIRECTS[pathname];
    return applyNoStoreHeaders(NextResponse.redirect(url, { status: 308 }));
  }
  if (hostname === "studio.musickh.com" && (pathname === "/login" || pathname === "/register")) {
    return NextResponse.redirect(`${appOrigin}${pathname}${search}`);
  }

  // Approved `/studio/*` aliases resolve to the existing guarded Studio pages.
  // This keeps one implementation per feature while presenting the approved IA.
  const studioAlias = STUDIO_ROUTE_ALIASES[pathname];
  if (isStudioHost && studioAlias) {
    const url = request.nextUrl.clone();
    url.pathname = studioAlias;
    if (pathname === "/studio/favorites") url.searchParams.set("filter", "favorites");
    return applyNoStoreHeaders(NextResponse.redirect(url, { status: 308 }));
  }

  // 3. Host-based routing on admin.musickh.com / admin.localhost
  if (isAdminHost) {
    if (
      pathname === "/admin/studio-production" ||
      pathname.startsWith("/admin/studio-production/")
    ) {
      const suffix = pathname.slice("/admin/studio-production".length);
      const legacyMap: Record<string, string> = {
        "/music-generator": "/ai-music",
        "/lyrics": "/ai-lyrics",
        "/voice-conversion": "/ai-cover",
        "/ai-song-cover": "/ai-cover",
        "/stem-separation": "/stem-splitter",
      };
      const cleanSuffix = legacyMap[suffix] || suffix;
      const url = request.nextUrl.clone();
      url.pathname = `/studio-production-tools${cleanSuffix}`;
      return applyNoStoreHeaders(NextResponse.redirect(url, { status: 308 }));
    }
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const cleanPath = pathname === "/admin" ? "/dashboard" : pathname.slice("/admin".length);
      const url = request.nextUrl.clone();
      url.pathname = cleanPath || "/dashboard";
      return applyNoStoreHeaders(NextResponse.redirect(url, { status: 308 }));
    }
    if (pathname === "/login" || pathname.startsWith("/login/")) {
      const url = request.nextUrl.clone();
      url.pathname = `/admin${pathname}`;
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }
    if (pathname === "/studio-production" || pathname.startsWith("/studio-production/")) {
      const url = request.nextUrl.clone();
      url.pathname = pathname.replace(/^\/studio-production/, "/studio-production-tools");
      return applyNoStoreHeaders(NextResponse.redirect(url, { status: 308 }));
    }
    if (pathname === "/" || pathname === "/admin") {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }
    if (pathname in ADMIN_LEGACY_USER_REDIRECTS) {
      const url = request.nextUrl.clone();
      url.pathname = ADMIN_LEGACY_USER_REDIRECTS[pathname];
      return NextResponse.redirect(url);
    }
    if (
      isStudioPath(pathname) &&
      !(pathname in ADMIN_DASHBOARD_SUBPAGES) &&
      getAdminCleanRewrite(pathname) === null
    ) {
      return NextResponse.redirect(`${effectiveStudioOrigin}${pathname}${search}`);
    }
  }

  // 4. Server-side authentication guard for ALL Studio routes
  const requiresStudioAuth =
    !isAdminHost &&
    (isStudioPath(pathname) ||
      (isStudioHost && CANONICAL_STUDIO_PATHS.has(pathname)));
  if (requiresStudioAuth) {
    const targetPath = `${pathname}${search}`;
    const khSession = request.cookies.get("kh_session")?.value;

    const buildLoginRedirect = (clearCookie: boolean) => {
      const callbackTarget =
        hostname === "studio.musickh.com"
          ? `${studioOrigin}${targetPath}`
          : targetPath;
      const loginDestination =
        hostname === "studio.musickh.com"
          ? `${appOrigin}/login?callbackUrl=${encodeURIComponent(callbackTarget)}`
          : new URL(
              `/login?callbackUrl=${encodeURIComponent(callbackTarget)}`,
              `${effectiveStudioOrigin}${pathname}`
            );
      const res = NextResponse.redirect(loginDestination);
      if (clearCookie) {
        res.cookies.delete("kh_session");
      }
      return applyNoStoreHeaders(res);
    };

    if (!khSession) {
      return buildLoginRedirect(false);
    }

    const studioStatus = await verifySessionWithApi(`kh_session=${khSession}`, false, request.headers.get("user-agent"));
    if (studioStatus !== "valid") {
      return buildLoginRedirect(studioStatus === "unauthorized");
    }

    if (isStudioHost && Object.hasOwn(STUDIO_CLEAN_REWRITES, pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = STUDIO_CLEAN_REWRITES[pathname];
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }

    return applyNoStoreHeaders(NextResponse.next());
  }

  // 5. Independent server-side authentication & role guard for Admin Console
  // Strictly requires host-only Admin cookie (NEVER falls back to normal user kh_session!)
  const isAdminDashboardRoute = isAdminHost && pathname in ADMIN_DASHBOARD_SUBPAGES;
  const isAdminUsersRoute = isAdminHost && pathname in ADMIN_USERS_SUBPAGES;
  const isAdminManagementRoute = isAdminHost && pathname in ADMIN_MANAGEMENT_SUBPAGES;
  const isAdminAiGovernanceRoute = isAdminHost && pathname in ADMIN_AI_GOVERNANCE_SUBPAGES;
  const isAdminAiModelsRoute = isAdminHost && pathname in ADMIN_AI_MODELS_SUBPAGES;
  const isAdminCleanRoute =
    isAdminHost &&
    pathname !== "/login" &&
    !pathname.startsWith("/login/") &&
    getAdminCleanRewrite(pathname) !== null;
  const requiresAdminAuth =
    (isAdminPath(pathname) &&
      pathname !== "/admin/login" &&
      pathname !== "/admin/login/reset-password") ||
    isAdminCleanRoute ||
    isAdminDashboardRoute ||
    isAdminUsersRoute ||
    isAdminManagementRoute ||
    isAdminAiGovernanceRoute ||
    isAdminAiModelsRoute;

  if (requiresAdminAuth) {
    const hostAdminCookie = request.cookies.get("__Host-kh_admin_session")?.value;
    const devAdminCookie = request.cookies.get("kh_admin_session")?.value;
    const cookieHeader = hostAdminCookie
      ? `__Host-kh_admin_session=${hostAdminCookie}`
      : devAdminCookie
      ? `kh_admin_session=${devAdminCookie}`
      : "";

    if (!cookieHeader) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return applyNoStoreHeaders(NextResponse.redirect(url));
    }

    const adminStatus = await verifySessionWithApi(cookieHeader, true, request.headers.get("user-agent"));
    if (adminStatus === "unauthorized") {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      const res = NextResponse.redirect(url);
      res.cookies.delete("kh_admin_session");
      res.cookies.delete("__Host-kh_admin_session");
      return applyNoStoreHeaders(res);
    }
    if (adminStatus === "transient_error") {
      return applyNoStoreHeaders(
        new NextResponse(
          "<!doctype html><html><head><meta http-equiv=\"refresh\" content=\"2\"><title>Reconnecting...</title></head><body style=\"background:#080B1A;color:#F5F3FF;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0\"><div>Reconnecting to Admin API...</div></body></html>",
          { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "2" } }
        )
      );
    }

    if (isAdminDashboardRoute) {
      const url = request.nextUrl.clone();
      url.pathname = ADMIN_DASHBOARD_SUBPAGES[pathname];
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }
    if (isAdminUsersRoute) {
      const url = request.nextUrl.clone();
      url.pathname = ADMIN_USERS_SUBPAGES[pathname];
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }
    if (isAdminManagementRoute) {
      const url = request.nextUrl.clone();
      url.pathname = ADMIN_MANAGEMENT_SUBPAGES[pathname];
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }
    if (isAdminAiGovernanceRoute) {
      const url = request.nextUrl.clone();
      url.pathname = ADMIN_AI_GOVERNANCE_SUBPAGES[pathname];
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }
    if (isAdminAiModelsRoute) {
      const url = request.nextUrl.clone();
      url.pathname = ADMIN_AI_MODELS_SUBPAGES[pathname];
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }
    const cleanRewrite = getAdminCleanRewrite(pathname);
    if (isAdminHost && cleanRewrite) {
      const url = request.nextUrl.clone();
      url.pathname = cleanRewrite;
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }

    return applyNoStoreHeaders(NextResponse.next());
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
