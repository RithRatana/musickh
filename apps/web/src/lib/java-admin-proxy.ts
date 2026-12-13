import { NextRequest, NextResponse } from "next/server";

export function resolveJavaAdminApiBase(): string {
  if (process.env.NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED !== "true") {
    return "";
  }
  const configured = process.env.NEXT_PUBLIC_ADMIN_JAVA_API_URL || "";
  try {
    const javaBase = new URL(configured);
    if (
      !["http:", "https:"].includes(javaBase.protocol) ||
      javaBase.username ||
      javaBase.password
    ) {
      return "";
    }
    const base = javaBase.toString().replace(/\/+$/, "");
    return base.endsWith("/api/v1") ? base : `${base}/api/v1`;
  } catch {
    return "";
  }
}

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

export function sanitizeAdminProxySegments(segments?: string[]): string[] | null {
  if (!Array.isArray(segments) || segments.length === 0) return [];
  const sanitized: string[] = [];
  for (const segment of segments) {
    if (
      typeof segment !== "string" ||
      !segment ||
      segment === "." ||
      segment === ".." ||
      !SAFE_SEGMENT_RE.test(segment)
    ) {
      return null;
    }
    sanitized.push(encodeURIComponent(segment));
  }
  return sanitized;
}

export async function proxyToJavaAdminApi(
  request: NextRequest,
  upstreamPrefix: string,
  subPathSegments?: string[]
): Promise<NextResponse> {
  const apiBase = resolveJavaAdminApiBase();
  if (!apiBase) {
    return NextResponse.json(
      { message: "Java Admin service is unavailable." },
      { status: 503, headers: { "cache-control": "no-store, private" } }
    );
  }

  const safeSegments = sanitizeAdminProxySegments(subPathSegments);
  if (safeSegments === null) {
    return NextResponse.json(
      { message: "Invalid admin API path." },
      { status: 400, headers: { "cache-control": "no-store, private" } }
    );
  }

  const suffix = safeSegments.length > 0 ? `/${safeSegments.join("/")}` : "";
  const targetUrl = `${apiBase}${upstreamPrefix}${suffix}${request.nextUrl.search}`;

  const forwardHeaders = new Headers();
  for (const headerName of [
    "content-type",
    "cookie",
    "authorization",
    "x-csrf-token",
    "x-admin-mfa-code",
    "origin",
    "referer",
    "x-forwarded-for",
    "x-real-ip",
    "accept",
    "accept-language",
    "user-agent",
  ]) {
    const val = request.headers.get(headerName);
    if (val) forwardHeaders.set(headerName, val);
  }
  if (!forwardHeaders.has("x-forwarded-for")) {
    const realIp = request.headers.get("x-real-ip");
    if (realIp) forwardHeaders.set("x-forwarded-for", realIp);
  }
  const host = request.headers.get("host");
  if (host) forwardHeaders.set("x-forwarded-host", host);
  const proto =
    request.headers.get("x-forwarded-proto") ||
    request.nextUrl.protocol.replace(":", "") ||
    "https";
  forwardHeaders.set("x-forwarded-proto", proto);

  const method = request.method.toUpperCase();
  const body = method !== "GET" && method !== "HEAD" ? await request.arrayBuffer() : undefined;

  const upstream = await fetch(targetUrl, {
    method,
    headers: forwardHeaders,
    body,
    redirect: "manual",
    cache: "no-store",
  });

  const respBody = await upstream.arrayBuffer();
  const res = new NextResponse(respBody, {
    status: upstream.status,
    statusText: upstream.statusText,
  });

  const contentType = upstream.headers.get("content-type");
  if (contentType) res.headers.set("content-type", contentType);
  const csrfHeader = upstream.headers.get("x-csrf-token");
  if (csrfHeader) res.headers.set("x-csrf-token", csrfHeader);
  res.headers.set("cache-control", "no-store, private");

  return res;
}
