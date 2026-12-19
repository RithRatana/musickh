const CONFIGURED_API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
const ADMIN_JAVA_API_ENABLED = process.env.NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED === "true";
const ADMIN_JAVA_API_BASE = process.env.NEXT_PUBLIC_ADMIN_JAVA_API_URL || "";

export function isAdminJavaApiEnabled(): boolean {
  return ADMIN_JAVA_API_ENABLED && Boolean(ADMIN_JAVA_API_BASE);
}

/**
 * Controlled Phase 3C adapter. It is disabled by default and falls back to
 * the existing Admin API until the Java route set passes cutover approval.
 */
export async function adminApiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  if (!isAdminJavaApiEnabled()) return apiFetch<T>(path, options);
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body !== undefined) headers.set("Content-Type", "application/json");
  const method = (options.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && typeof document !== "undefined") {
    const csrf = document.cookie.split(";").map((item) => item.trim()).find((item) => item.startsWith("kh_admin_csrf="))?.slice("kh_admin_csrf=".length);
    if (csrf) headers.set("X-CSRF-Token", decodeURIComponent(csrf));
  }
  const response = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const err = new Error(typeof body?.message === "string" ? body.message : `Admin API request failed (${response.status})`) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }
  const csrfHeader = response.headers.get("X-CSRF-Token");
  if (csrfHeader) setCsrfToken(csrfHeader);
  if (response.status === 204) return undefined as T;
  return response.json();
}

export function getApiBase(): string {
  // Always use same-origin /api/v1 (proxied via Next.js rewrites to API_INTERNAL_URL)
  // on both local dev (*.localhost) and production (*.musickh.com) so host-only
  // HttpOnly cookies (like __Host-kh_admin_session on admin.musickh.com) are stored
  // and sent cleanly to both middleware and API routes.
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host === "127.0.0.1" ||
      host.endsWith(".musickh.com")
    ) {
      return "/api/v1";
    }
  }
  return CONFIGURED_API_BASE;
}

let csrfTokenCache = "";

export function setCsrfToken(token: string) {
  csrfTokenCache = token;
}

export function setAccessToken(_token: string) {
  // Never store session tokens in localStorage; clear any legacy entry if present.
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem("kh_access_token");
    } catch {
      // ignore
    }
  }
}

function getActiveLocale(): "en" | "km" {
  if (typeof document !== "undefined") {
    const lang = (document.documentElement.lang || "").toLowerCase();
    if (lang.startsWith("en")) return "en";
    if (lang.startsWith("km")) return "km";
  }
  return "km";
}

function localizeApiError(raw: string, status: number, locale: "en" | "km"): string {
  if (locale === "en") return raw;
  const lower = raw.toLowerCase();
  if (lower.includes("authentication required")) return "សូមចូលគណនីជាមុនសិន។";
  if (lower.includes("invalid or expired session") || lower.includes("session expired") || lower.includes("revoked")) {
    return "សម័យចូលប្រើប្រាស់របស់អ្នកបានផុតកំណត់ ឬត្រូវបានដកហូត។ សូមចូលគណនីម្តងទៀត។";
  }
  if (
    lower.includes("invalid credentials") ||
    lower.includes("incorrect email or password") ||
    lower.includes("invalid email or password")
  ) {
    return "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវទេ។";
  }
  if (lower.includes("pending administrator approval")) {
    return "គណនីរបស់អ្នកកំពុងរង់ចាំការអនុម័តពីអ្នកគ្រប់គ្រង។";
  }
  if (lower.includes("registration was rejected")) {
    return "ការចុះឈ្មោះគណនីរបស់អ្នកត្រូវបានបដិសេធ។ សូមទាក់ទងផ្នែកជំនួយ។";
  }
  if (lower.includes("suspended") || lower.includes("disabled")) {
    return "គណនីរបស់អ្នកត្រូវបានផ្អាក ឬបិទដំណើរការ។ សូមទាក់ទងផ្នែកជំនួយ។";
  }
  if (lower.includes("csrf")) return "សំណើសុវត្ថិភាព (CSRF) មិនត្រឹមត្រូវទេ។ សូមផ្ទុកទំព័រឡើងវិញ។";
  if (lower.includes("insufficient credits")) return "ក្រេឌីតរបស់អ្នកមិនគ្រប់គ្រាន់ទេ។";
  if (status === 403) {
    return locale === "km"
      ? "មុខងារនេះមិនអាចប្រើបានក្នុង backend បច្ចុប្បន្នទេ។"
      : "This action is not available in the current backend.";
  }
  if (lower.includes("administrator privileges required") || lower.includes("super admin privileges required")) {
    return "អ្នកមិនមានសិទ្ធិគ្រប់គ្រាន់សម្រាប់មុខងារនេះទេ។";
  }
  if (lower.includes("too many requests") || status === 429) {
    return "មានសំណើច្រើនពេក។ សូមរង់ចាំបន្តិចរួចសាកល្បងម្តងទៀត។";
  }
  if (status === 413) {
    return "ឯកសារមានទំហំធំពេក។ សូមសាកល្បងឯកសារដែលមានទំហំតូចជាង 50MB។";
  }
  if (status === 404) return "រកមិនឃើញទិន្នន័យដែលបានស្នើសុំទេ។";
  if (status >= 500) return `មានបញ្ហាប្រព័ន្ធម៉ាស៊ីនមេ (${status})។ សូមព្យាយាមម្តងទៀត។`;
  return raw;
}

function getDirectUploadApiBase(path: string, isFormData: boolean): string {
  if (isFormData && !path.startsWith("/admin/") && typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host.endsWith(".musickh.com") || host === "musickh.com") {
      return "https://api.musickh.com/api/v1";
    }
  }
  return getApiBase();
}

const CLIENT_GET_CACHE_TTL_MS = 20_000;
const adminGetCache = new Map<string, { at: number; data: unknown }>();
const studioGetCache = new Map<string, { at: number; data: unknown }>();
const inFlightGetRequests = new Map<string, Promise<unknown>>();

const STUDIO_CACHEABLE_PREFIXES = [
  "/projects",
  "/voices",
  "/library/songs",
  "/credits/balance",
  "/studio/config",
  "/studio/navigation",
  "/subscriptions/plans",
];

function isStudioCacheablePath(path: string): boolean {
  return STUDIO_CACHEABLE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}?`) || path.startsWith(`${prefix}/`));
}

export function clearAdminGetCache(): void {
  adminGetCache.clear();
}

export function clearStudioGetCache(): void {
  studioGetCache.clear();
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const locale = getActiveLocale();
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const apiBase = getDirectUploadApiBase(path, isFormData);
  const isCrossOriginDirect = apiBase.startsWith("https://api.musickh.com");
  const headers = new Headers(options.headers || {});
  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!isCrossOriginDirect && !headers.has("Accept-Language")) {
    headers.set("Accept-Language", locale);
  }
  const readAdminCsrfCookie = (): string => {
    if (typeof document === "undefined") return "";
    const raw = document.cookie
      .split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith("kh_admin_csrf="))
      ?.slice("kh_admin_csrf=".length);
    if (!raw) return "";
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  };

  const method = (options.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    let csrfToSend = "";
    if (path.startsWith("/admin/")) {
      csrfToSend = readAdminCsrfCookie() || csrfTokenCache;
    } else {
      csrfToSend = csrfTokenCache;
    }
    if (csrfToSend) {
      headers.set("X-CSRF-Token", csrfToSend);
    }
  }

  const controller = new AbortController();
  const timeoutMs = isFormData ? 180_000 : 45_000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  const url = `${apiBase}${path}`;
  const isAdminCacheableGet =
    method === "GET" &&
    path.startsWith("/admin/") &&
    !path.includes("/auth/me") &&
    !path.includes("/export") &&
    !options.signal &&
    options.cache !== "no-store";
  const isStudioCacheableGet =
    method === "GET" &&
    !path.startsWith("/admin/") &&
    isStudioCacheablePath(path) &&
    !options.signal &&
    options.cache !== "no-store";
  const isCacheableGet = isAdminCacheableGet || isStudioCacheableGet;
  const activeCache = isAdminCacheableGet ? adminGetCache : studioGetCache;
  const cacheKey = isCacheableGet ? `${locale}:${url}` : "";

  if (method !== "GET" && method !== "HEAD") {
    if (path.startsWith("/admin/")) {
      adminGetCache.clear();
    } else {
      studioGetCache.clear();
    }
  }
  if (isCacheableGet) {
    const cached = activeCache.get(cacheKey);
    if (cached && Date.now() - cached.at < CLIENT_GET_CACHE_TTL_MS) {
      clearTimeout(timeoutId);
      return cached.data as T;
    }
    const existingInFlight = inFlightGetRequests.get(cacheKey);
    if (existingInFlight) {
      clearTimeout(timeoutId);
      return existingInFlight as Promise<T>;
    }
  }

  const executeRequest = async (): Promise<T> => {
    try {
      res = await fetch(url, {
        ...options,
        headers,
        credentials: "include",
        signal: options.signal ?? controller.signal,
      });
    } catch (err: any) {
      if (err?.name === "AbortError") {
        throw new Error(
          locale === "km"
            ? "ការតភ្ជាប់ទៅម៉ាស៊ីនមេបានផុតកំណត់ពេលវេលា។ សូមពិនិត្យថាម៉ាស៊ីនមេ API កំពុងដំណើរការ។"
            : "Server response timed out. Please check that the API server is running."
        );
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }

    const responseCsrf = res.headers.get("x-csrf-token");
    if (responseCsrf) {
      setCsrfToken(responseCsrf);
    }

    // A long-lived Admin tab can retain a CSRF token for a session that has since
    // changed. Refresh it once from the authenticated session endpoint and retry
    // only when the server explicitly rejected this request for CSRF.
    const retryableBody =
      options.body === undefined ||
      typeof options.body === "string" ||
      (typeof FormData !== "undefined" && options.body instanceof FormData);
    if (res.status === 403 && method !== "GET" && method !== "HEAD" && retryableBody) {
      const errorBody = await res.clone().json().catch(() => null);
      const detail = String(errorBody?.detail || errorBody?.message || "").toLowerCase();
      if (detail.includes("csrf")) {
        const sessionPath = path.startsWith("/admin/") ? "/admin/auth/me" : "/auth/me";
        const sessionRes = await fetch(`${getApiBase()}${sessionPath}`, {
          method: "GET",
          credentials: "include",
          headers: { "Accept-Language": locale },
          signal: options.signal ?? controller.signal,
        });
        const sessionData = sessionRes.ok ? await sessionRes.json().catch(() => null) : null;
        const refreshedCsrf =
          (typeof sessionData?.csrf_token === "string" && sessionData.csrf_token) ||
          sessionRes.headers.get("x-csrf-token") ||
          (path.startsWith("/admin/") ? readAdminCsrfCookie() : "");
        if (refreshedCsrf) {
          setCsrfToken(refreshedCsrf);
          headers.set("X-CSRF-Token", refreshedCsrf);
          res = await fetch(url, {
            ...options,
            headers,
            credentials: "include",
            signal: options.signal ?? controller.signal,
          });
        }
      }
    }

    if (!res.ok) {
      let message = locale === "km" ? `សំណើបរាជ័យ (${res.status})` : `Request failed (${res.status})`;
      try {
        const errData = await res.json();
        if (typeof errData.detail === "string") {
          message = errData.detail;
        } else if (Array.isArray(errData.detail)) {
          message = errData.detail.map((d: any) => d.msg || JSON.stringify(d)).join("; ");
        } else if (errData.detail) {
          message = JSON.stringify(errData.detail);
        } else if (errData.message) {
          message = String(errData.message);
        }
      } catch {
        // ignore json parse error
      }
      throw new Error(localizeApiError(message, res.status, locale));
    }
    const data = await res.json();
    if (isCacheableGet) {
      activeCache.set(cacheKey, { at: Date.now(), data });
      if (activeCache.size > 120) {
        const oldestKey = activeCache.keys().next().value;
        if (oldestKey) activeCache.delete(oldestKey);
      }
    }
    return data;
  };

  if (isCacheableGet) {
    const pendingPromise = executeRequest().finally(() => {
      inFlightGetRequests.delete(cacheKey);
    });
    inFlightGetRequests.set(cacheKey, pendingPromise);
    return pendingPromise;
  }
  return executeRequest();
}

export function resolveFileUrl(relativeOrAbsoluteUrl: string): string {
  if (!relativeOrAbsoluteUrl) return "";
  if (relativeOrAbsoluteUrl.startsWith("http")) return relativeOrAbsoluteUrl;
  const base = getApiBase();
  if (base.startsWith("/")) return relativeOrAbsoluteUrl;
  const origin = base.replace(/\/api\/v1\/?$/, "");
  return `${origin}${relativeOrAbsoluteUrl}`;
}
