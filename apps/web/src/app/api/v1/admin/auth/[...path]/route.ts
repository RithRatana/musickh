import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveApiBase(): string {
  const configured = process.env.API_INTERNAL_URL || "";
  if (configured.startsWith("http")) {
    return configured.replace(/\/$/, "");
  }
  return process.env.NODE_ENV === "development"
    ? "http://127.0.0.1:8000/api/v1"
    : "https://api.musickh.com/api/v1";
}

async function proxyAdminAuth(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  const subPath = Array.isArray(path) ? path.join("/") : "";
  const targetUrl = `${resolveApiBase()}/admin/auth/${subPath}${request.nextUrl.search}`;

  const forwardHeaders = new Headers();
  for (const headerName of [
    "content-type",
    "cookie",
    "authorization",
    "x-csrf-token",
    "accept",
    "accept-language",
    "user-agent",
  ]) {
    const val = request.headers.get(headerName);
    if (val) forwardHeaders.set(headerName, val);
  }
  const host = request.headers.get("host");
  if (host) forwardHeaders.set("x-forwarded-host", host);
  forwardHeaders.set("x-forwarded-proto", request.headers.get("x-forwarded-proto") || "https");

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
