import { NextRequest, NextResponse } from "next/server";
import { sanitizeAdminProxySegments } from "@/lib/java-admin-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveApiBase(): string {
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

async function proxyAdminAuth(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  const safeSegments = sanitizeAdminProxySegments(path);
  if (safeSegments === null || safeSegments.length === 0) {
    return NextResponse.json(
      { message: "Invalid admin auth path." },
      { status: 400, headers: { "cache-control": "no-store, private" } }
    );
  }
  const subPath = safeSegments.join("/");
  const apiBase = resolveApiBase();
  if (!apiBase) {
    return NextResponse.json(
      { message: "Admin authentication service is unavailable." },
      { status: 503, headers: { "cache-control": "no-store, private" } }
    );
  }

  const targetUrl = `${apiBase}/admin/auth/${subPath}${request.nextUrl.search}`;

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

  const setCookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : [];
  if (setCookies.length > 0) {
    for (const cookie of setCookies) {
      res.headers.append("set-cookie", cookie);
    }
  } else {
    const rawSetCookie = upstream.headers.get("set-cookie");
    if (rawSetCookie) res.headers.append("set-cookie", rawSetCookie);
  }

  return res;
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyAdminAuth(request, context);
}
export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyAdminAuth(request, context);
}
export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyAdminAuth(request, context);
}
export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyAdminAuth(request, context);
}
