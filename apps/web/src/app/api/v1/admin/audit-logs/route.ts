import { NextRequest } from "next/server";
import { proxyToJavaAdminApi } from "@/lib/java-admin-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return proxyToJavaAdminApi(request, "/admin/audit-logs");
}
