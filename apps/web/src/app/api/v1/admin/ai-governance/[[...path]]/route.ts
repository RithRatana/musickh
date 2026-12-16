import { NextRequest } from "next/server";
import { proxyToJavaAdminApi } from "@/lib/java-admin-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  const { path } = await context.params;
  return proxyToJavaAdminApi(request, "/admin/ai-governance", path);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  const { path } = await context.params;
  return proxyToJavaAdminApi(request, "/admin/ai-governance", path);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  const { path } = await context.params;
  return proxyToJavaAdminApi(request, "/admin/ai-governance", path);
}

export async function PUT(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  const { path } = await context.params;
  return proxyToJavaAdminApi(request, "/admin/ai-governance", path);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  const { path } = await context.params;
  return proxyToJavaAdminApi(request, "/admin/ai-governance", path);
}
