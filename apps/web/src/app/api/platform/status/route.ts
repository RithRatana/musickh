import { NextResponse } from "next/server";
import {
  createRunPodProviderFromEnv,
  getPlatformRuntimeStatus,
} from "@/lib/platform";

export const dynamic = "force-dynamic";

/**
 * Safe, read-only runtime status endpoint.
 * Reports whether Backend API and GPU/RunPod integrations are configured.
 * Never exposes secrets, tokens, or database URLs.
 */
export async function GET() {
  const runtime = getPlatformRuntimeStatus();
  const runpod = await createRunPodProviderFromEnv().getStatus();

  return NextResponse.json({
    ok: true,
    runtime,
    aiProvider: {
      provider: runpod.provider,
      configured: runpod.configured,
      online: runpod.online,
      ...(runpod.reason ? { reason: runpod.reason } : {}),
    },
  });
}
