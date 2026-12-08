import { NextResponse, type NextRequest } from "next/server";

const STUDIO_PREFIXES = [
  "/studio",
  "/dashboard",
  "/create",
  "/library",
  "/playlists",
  "/trash",
  "/separation",
  "/batch",
  "/history",
  "/settings",
  "/profile",
  "/projects",
  "/voice-conversion",
  "/convert-audio",
  "/credits",
  "/subscription",
  "/support",
];

const STUDIO_ROUTE_ALIASES: Record<string, string> = {
  "/studio": "/",
  "/studio/create": "/create",
  "/studio/lyrics": "/dashboard/lyrics-studio",
  "/studio/voice-studio": "/dashboard/voice-studio",
  "/studio/song-conversion": "/dashboard/voice-conversion",
  "/studio/cover": "/dashboard/cover-art-studio",
  "/studio/audio-tools": "/separation",
  "/studio/songs": "/library",
  "/studio/projects": "/projects",
  "/studio/favorites": "/library",
  "/studio/recently-played": "/history",
  "/studio/playlists": "/playlists",
  "/studio/credits": "/credits",
  "/studio/subscription": "/subscription",
  "/studio/settings": "/settings",
  "/studio/help": "/support",
};

function isStudioPath(pathname: string): boolean {
  return STUDIO_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

async function verifySessionWithApi(
  cookieHeader: string,
  requireAdmin: boolean
): Promise<boolean> {
  const configuredInternal = process.env.API_INTERNAL_URL || "";
  const configuredPublic = process.env.NEXT_PUBLIC_API_URL || "";
  const fallbackApi =
    process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:8000/api/v1"
      : "https://api.musickh.com/api/v1";
  const apiBase = (
    (configuredInternal.startsWith("http") ? configuredInternal : "") ||
    (configuredPublic.startsWith("http") ? configuredPublic : "") ||
    fallbackApi
  ).replace(/\/$/, "");

  const endpoint = requireAdmin ? "/admin/auth/me" : "/auth/me";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_000);
  try {
    const res = await fetch(`${apiBase}${endpoint}`, {
      method: "GET",
      headers: { Cookie: cookieHeader },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return false;
    if (requireAdmin) {
      const data = (await res.json().catch(() => null)) as { role?: string } | null;
      return data?.role === "admin";
    }
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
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

    if (isStudioPath(effectivePath) && effectivePath !== "/voice-conversion") {
      const studioPath = effectivePath === "/dashboard" ? "/" : effectivePath;
      return NextResponse.redirect(`${effectiveStudioOrigin}${studioPath}${search}`);
    }
    if (isAdminPath(effectivePath)) {
      return NextResponse.redirect(`${effectiveAdminOrigin}/admin`);
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-musickh-locale", routeLocale);

    let response: NextResponse;
    if (effectivePath === "/voice-conversion") {
      const url = request.nextUrl.clone();
      url.pathname = "/public-voice-conversion";
      response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    } else if (isKhPrefix) {
      const url = request.nextUrl.clone();
      url.pathname = effectivePath;
      response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    } else {
      response = NextResponse.next({ request: { headers: requestHeaders } });
    }

    response.cookies.set("kh_locale", routeLocale, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });
    return response;
  }

  // 2. Host boundary redirects on studio.musickh.com / studio.localhost
  if (isStudioHost && isAdminPath(pathname)) {
    return NextResponse.redirect(`${effectiveAdminOrigin}/admin`);
  }
  if (isStudioHost && (pathname === "/login" || pathname === "/register")) {
    const targetAppOrigin = hostname.endsWith("localhost")
      ? `http://localhost${localPort}`
      : appOrigin;
    return NextResponse.redirect(`${targetAppOrigin}${pathname}${search}`);
  }

  // Approved `/studio/*` aliases resolve to the existing guarded Studio pages.
  // This keeps one implementation per feature while presenting the approved IA.
  const studioAlias = STUDIO_ROUTE_ALIASES[pathname];
  if (isStudioHost && studioAlias) {
    const url = request.nextUrl.clone();
    url.pathname = studioAlias;
    if (pathname === "/studio/favorites") url.searchParams.set("filter", "favorites");
    return NextResponse.redirect(url);
  }

  // 3. Host-based routing on admin.musickh.com / admin.localhost
  if (isAdminHost) {
    if (pathname === "/login") {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }
    if (pathname === "/admin/login") {
      return applyNoStoreHeaders(NextResponse.next());
    }
    if (pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/admin";
      return NextResponse.redirect(url);
    }
    if (isStudioPath(pathname)) {
      const studioPath = pathname === "/dashboard" ? "/" : pathname;
      return NextResponse.redirect(`${effectiveStudioOrigin}${studioPath}${search}`);
    }
  }

  // 4. Server-side authentication guard for ALL Studio routes
  const requiresStudioAuth = isStudioPath(pathname) || (isStudioHost && pathname === "/");
  if (requiresStudioAuth) {
    const targetPath = pathname === "/dashboard" ? `/${search}` : `${pathname}${search}`;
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

    const valid = await verifySessionWithApi(`kh_session=${khSession}`, false);
    if (!valid) {
      return buildLoginRedirect(true);
    }

    // Redirect the retired dashboard URL to the canonical voice-conversion
    // route after the Studio auth check.
    if (isStudioHost && pathname === "/dashboard/song-conversion") {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard/voice-conversion";
      return applyNoStoreHeaders(NextResponse.redirect(url));
    }

    // Authenticated on studio root -> render Studio Overview cleanly at `/`
    if (isStudioHost && pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return applyNoStoreHeaders(NextResponse.rewrite(url));
    }

    // Canonicalize /dashboard -> / on studio host
    if (isStudioHost && pathname === "/dashboard") {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return applyNoStoreHeaders(NextResponse.redirect(url));
    }

    return applyNoStoreHeaders(NextResponse.next());
  }

  // 5. Independent server-side authentication & role guard for Admin Console
  // Strictly requires host-only Admin cookie (NEVER falls back to normal user kh_session!)
  if (isAdminPath(pathname) && pathname !== "/admin/login") {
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

    const isAdminValid = await verifySessionWithApi(cookieHeader, true);
    if (!isAdminValid) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      const res = NextResponse.redirect(url);
      res.cookies.delete("kh_admin_session");
      res.cookies.delete("__Host-kh_admin_session");
      return applyNoStoreHeaders(res);
    }

    return applyNoStoreHeaders(NextResponse.next());
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
