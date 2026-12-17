/**
 * Centralized multi-domain URL configuration and open-redirect protection
 * for MusicKH AI's active application hosts:
 *
 * 1. https://app.musickh.com    (Public Website)
 * 2. https://studio.musickh.com (Authenticated User Studio)
 * 3. https://admin.musickh.com  (Restricted Admin Console)
 */

export const OFFICIAL_DOMAINS = {
  app: process.env.NEXT_PUBLIC_APP_URL || "https://app.musickh.com",
  studio: process.env.NEXT_PUBLIC_STUDIO_URL || "https://studio.musickh.com",
  admin: process.env.NEXT_PUBLIC_ADMIN_URL || "https://admin.musickh.com",
  api: (process.env.NEXT_PUBLIC_API_URL || "https://api.musickh.com/api/v1").replace(/\/api\/v1\/?$/, ""),
} as const;

export type DomainActivationStatus = "active_phase_1" | "conditional_phase_1" | "reserved_future";

export interface DomainRegistryEntry {
  hostname: string;
  role: string;
  category: "brand" | "core_app" | "platform_service" | "docs_support" | "redirect";
  status: DomainActivationStatus;
  phase: 1 | 2 | 3 | 4;
}

/**
 * Official MusicKH AI Domain Registry.
 * Reserved domains must NOT be provisioned until their target phase is reached.
 */
export const DOMAIN_REGISTRY: readonly DomainRegistryEntry[] = [
  { hostname: "app.musickh.com", role: "Public Website & Authentication", category: "core_app", status: "active_phase_1", phase: 1 },
  { hostname: "studio.musickh.com", role: "Authenticated User Workspace (10-Tool Studio)", category: "core_app", status: "active_phase_1", phase: 1 },
  { hostname: "admin.musickh.com", role: "Restricted Admin Console", category: "core_app", status: "active_phase_1", phase: 1 },
  { hostname: "api.musickh.com", role: "Reserved backend API hostname", category: "platform_service", status: "reserved_future", phase: 2 },
  { hostname: "ai.musickh.com", role: "Reserved optional AI gateway hostname", category: "platform_service", status: "reserved_future", phase: 2 },
  { hostname: "auth.musickh.com", role: "Optional Dedicated Authentication Service", category: "platform_service", status: "reserved_future", phase: 3 },
  { hostname: "media.musickh.com", role: "Signed Media Delivery Custom Domain", category: "platform_service", status: "reserved_future", phase: 3 },
  { hostname: "cdn.musickh.com", role: "Static/Public CDN Custom Domain", category: "platform_service", status: "reserved_future", phase: 3 },
  { hostname: "hooks.musickh.com", role: "Dedicated Webhook Endpoint", category: "platform_service", status: "reserved_future", phase: 2 },
  { hostname: "docs.musickh.com", role: "Developer & User Documentation", category: "docs_support", status: "reserved_future", phase: 2 },
  { hostname: "support.musickh.com", role: "Support Portal & Ticket Desk", category: "docs_support", status: "reserved_future", phase: 2 },
  { hostname: "status.musickh.com", role: "Public Service Status Page", category: "docs_support", status: "reserved_future", phase: 2 },
  { hostname: "blog.musickh.com", role: "Product Updates & Engineering Blog", category: "docs_support", status: "reserved_future", phase: 2 },
  { hostname: "community.musickh.com", role: "Creator Community Hub", category: "docs_support", status: "reserved_future", phase: 3 },
] as const;

const ALLOWED_REDIRECT_HOSTS = new Set([
  "app.musickh.com",
  "studio.musickh.com",
  "admin.musickh.com",
  "localhost",
  "app.localhost",
  "studio.localhost",
  "admin.localhost",
  "127.0.0.1",
]);

function isLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h === "127.0.0.1" ||
    h === "::1" ||
    h === "[::1]"
  );
}

/**
 * Returns the canonical HTTPS origin for public SEO metadata, sitemap, and robots.txt.
 * Prefers NEXT_PUBLIC_APP_URL (https://app.musickh.com), falling back to FRONTEND_URL.
 */
export function getProductionSiteUrl(): URL | undefined {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.FRONTEND_URL;
  if (!configuredUrl) return new URL("https://app.musickh.com");

  try {
    const url = new URL(configuredUrl);
    const hostname = url.hostname.toLowerCase();
    const isPlaceholderDomain =
      hostname === "example.com" || hostname.endsWith(".example.com");

    if (url.protocol !== "https:" || isLocalHost(hostname) || isPlaceholderDomain) {
      return undefined;
    }
    return new URL("/", url);
  } catch {
    return undefined;
  }
}

/**
 * Prevents open redirects by allowing only relative paths or official MusicKH AI origins.
 */
export function isAllowedRedirectUrl(target: string): boolean {
  if (!target) return false;
  if (target.startsWith("/") && !target.startsWith("//")) return true;
  try {
    const parsed = new URL(target);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    return ALLOWED_REDIRECT_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Resolves a Studio destination URL.
 * - On production app.musickh.com: redirects to https://studio.musickh.com{path}.
 * - On localhost (localhost:3000 / app.localhost:3000): redirects to http://studio.localhost:3000{path}.
 * - On studio.musickh.com / studio.localhost: stays relative.
 */
export function getStudioDestination(path = "/"): string {
  const safePath = path.startsWith("/") && !path.startsWith("//") ? path : "/";
  const normalizedPath = safePath === "/dashboard" ? "/" : safePath;
  if (typeof window === "undefined") return normalizedPath;
  const host = window.location.hostname.toLowerCase();
  const port = window.location.port ? `:${window.location.port}` : "";
  if (host === "studio.musickh.com" || host === "studio.localhost") {
    return normalizedPath;
  }
  if (host === "localhost" || host === "app.localhost" || host === "admin.localhost") {
    return `${window.location.protocol}//studio.localhost${port}${normalizedPath}`;
  }
  if (isLocalHost(host)) {
    return normalizedPath;
  }
  return `${OFFICIAL_DOMAINS.studio.replace(/\/$/, "")}${normalizedPath}`;
}

/**
 * Resolves a Main Public App destination URL (e.g. /login, /register, /).
 */
export function getAppDestination(path = "/login"): string {
  const safePath = path.startsWith("/") && !path.startsWith("//") ? path : "/login";
  if (typeof window === "undefined") return safePath;
  const host = window.location.hostname.toLowerCase();
  const port = window.location.port ? `:${window.location.port}` : "";
  if (host === "studio.localhost" || host === "admin.localhost") {
    return `${window.location.protocol}//localhost${port}${safePath}`;
  }
  if (isLocalHost(host)) {
    return safePath;
  }
  if (host === "app.musickh.com") {
    return safePath;
  }
  return `${OFFICIAL_DOMAINS.app.replace(/\/$/, "")}${safePath}`;
}

/**
 * Validates a login/register callbackUrl strictly against the official Studio
 * origin (or safe relative Studio paths) to prevent open redirects.
 * Rejects external origins, protocol-relative URLs, javascript: URLs, and
 * non-Studio paths.
 */
export function resolveSafeStudioCallback(rawCallbackUrl?: string | null): string {
  const defaultDest = getStudioDestination("/");
  if (!rawCallbackUrl) return defaultDest;

  const trimmed = rawCallbackUrl.trim();
  if (!trimmed) return defaultDest;

  const STUDIO_PREFIXES = [
    "/dashboard",
    "/create",
    "/library",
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
    "/ai-video",
    "/dashboard/ai-video",
    "/dashboard/ai-music",
    "/dashboard/ai-cover",
    "/dashboard/ai-lyrics",
    "/studio-production-tools",
  ];
  const isStudioRoute = (p: string) =>
    p === "/" || STUDIO_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));

  // Case 1: Safe relative Studio path (e.g. "/", "/create", "/library")
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    const pathOnly = trimmed.split("?")[0].split("#")[0];
    if (!isStudioRoute(pathOnly)) return defaultDest;
    return getStudioDestination(trimmed);
  }

  // Case 2: Absolute URL -> must match official Studio origin ONLY
  try {
    const parsed = new URL(trimmed);
    const officialStudio = new URL(OFFICIAL_DOMAINS.studio);
    const isAllowedStudioOrigin =
      (parsed.protocol === "https:" && parsed.hostname.toLowerCase() === officialStudio.hostname.toLowerCase()) ||
      ((parsed.protocol === "http:" || parsed.protocol === "https:") &&
        parsed.hostname.toLowerCase() === "studio.localhost");

    if (!isAllowedStudioOrigin) return defaultDest;

    const pathOnly = parsed.pathname || "/";
    if (!isStudioRoute(pathOnly)) return defaultDest;

    const normalizedPath =
      pathOnly === "/" || pathOnly === "/dashboard"
        ? `/${parsed.search}`
        : `${parsed.pathname}${parsed.search}`;
    return getStudioDestination(normalizedPath);
  } catch {
    return defaultDest;
  }
}

/**
 * Resolves the Admin Console destination URL.
 */
export function getAdminDestination(path = "/dashboard"): string {
  const safePath = path.startsWith("/") && !path.startsWith("//") ? path : "/dashboard";
  if (typeof window === "undefined") return safePath;
  const host = window.location.hostname.toLowerCase();
  const port = window.location.port ? `:${window.location.port}` : "";
  if (host === "localhost" || host === "app.localhost" || host === "studio.localhost") {
    return `${window.location.protocol}//admin.localhost${port}${safePath}`;
  }
  if (isLocalHost(host) || host === "admin.musickh.com") {
    return safePath;
  }
  return `${OFFICIAL_DOMAINS.admin.replace(/\/$/, "")}${safePath}`;
}
