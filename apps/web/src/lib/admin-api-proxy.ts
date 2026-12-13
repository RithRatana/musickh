import { NextRequest, NextResponse } from "next/server";

type ProxyContext = { params: Promise<{ path: string[] }> };

function isJavaAdminEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED === "true";
}

function resolveApiBase(): string | null {
  if (!isJavaAdminEnabled()) return null;
  const configured =
    process.env.ADMIN_JAVA_API_URL ||
    process.env.NEXT_PUBLIC_ADMIN_JAVA_API_URL ||
    "";
  if (!configured.startsWith("http")) return null;
  const base = configured.replace(/\/+$/, "");
  return base.endsWith("/api/v1") ? base : `${base}/api/v1`;
}

export async function proxyAdminApi(
  request: NextRequest,
  context: ProxyContext
): Promise<NextResponse> {
  const apiBase = resolveApiBase();
  if (!apiBase) {
    return NextResponse.json(
      { detail: "Dedicated Admin API is disabled or not configured; Customer API fallback is prohibited." },
      { status: 503, headers: { "cache-control": "no-store, private" } }
    );
  }

  const { path } = await context.params;
  const subPath = Array.isArray(path) ? path.join("/") : "";
  const targetUrl = `${apiBase}/admin/${subPath}${request.nextUrl.search}`;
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
    const value = request.headers.get(headerName);
    if (value) forwardHeaders.set(headerName, value);
  }
  if (!forwardHeaders.has("x-forwarded-for")) {
    const realIp = request.headers.get("x-real-ip");
    if (realIp) forwardHeaders.set("x-forwarded-for", realIp);
  }

  const host = request.headers.get("host");
  if (host) forwardHeaders.set("x-forwarded-host", host);
  forwardHeaders.set(
    "x-forwarded-proto",
    request.headers.get("x-forwarded-proto") || "https"
  );

  const method = request.method.toUpperCase();
  const body =
    method !== "GET" && method !== "HEAD" ? await request.arrayBuffer() : undefined;
  const upstream = await fetch(targetUrl, {
    method,
    headers: forwardHeaders,
    body,
    redirect: "manual",
    cache: "no-store",
  });

  const response = new NextResponse(await upstream.arrayBuffer(), {
    status: upstream.status,
    statusText: upstream.statusText,
  });
  const contentType = upstream.headers.get("content-type");
  if (contentType) response.headers.set("content-type", contentType);
  const csrfToken = upstream.headers.get("x-csrf-token");
  if (csrfToken) response.headers.set("x-csrf-token", csrfToken);
  response.headers.set("cache-control", "no-store, private");

  const setCookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : [];
  if (setCookies.length > 0) {
    for (const cookie of setCookies) response.headers.append("set-cookie", cookie);
  } else {
    const cookie = upstream.headers.get("set-cookie");
    if (cookie) response.headers.append("set-cookie", cookie);
  }

  return response;
}
