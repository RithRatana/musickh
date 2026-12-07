export * from "./types";
export * from "./ai-runpod";

import { RunPodAIProvider } from "./ai-runpod";
import type { CloudflarePlatformEnv } from "./types";

export interface PlatformRuntimeStatus {
  environment: string;
  hosting: "vercel" | "cloudflare-workers" | "node";
  bindings: {
    r2MediaBucket: boolean;
    cloudflareQueue: boolean;
  };
  integrations: {
    backendApiUrlConfigured: boolean;
    runpodConfigured: boolean;
  };
}

/**
 * Returns safe, non-secret runtime integration status for diagnostics and UI indicators.
 * Never exposes API keys, database URLs, or R2 secrets.
 */
export function getPlatformRuntimeStatus(
  env?: CloudflarePlatformEnv
): PlatformRuntimeStatus {
  const apiUrl =
    env?.API_INTERNAL_URL ||
    env?.NEXT_PUBLIC_API_URL ||
    process.env.API_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL;
  const runpodKey = env?.RUNPOD_API_KEY || process.env.RUNPOD_API_KEY;
  const runpodUrl = env?.RUNPOD_WORKER_URL || process.env.RUNPOD_WORKER_URL;

  const isWorkers = Boolean(env?.MEDIA_BUCKET || env?.AI_JOBS_QUEUE || env?.ENVIRONMENT);
  const hosting = isWorkers
    ? "cloudflare-workers"
    : process.env.VERCEL
    ? "vercel"
    : "node";

  return {
    environment: env?.ENVIRONMENT || process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
    hosting,
    bindings: {
      r2MediaBucket: Boolean(env?.MEDIA_BUCKET),
      cloudflareQueue: Boolean(env?.AI_JOBS_QUEUE),
    },
    integrations: {
      backendApiUrlConfigured: Boolean(apiUrl),
      runpodConfigured: Boolean(runpodKey && runpodUrl),
    },
  };
}

export function createRunPodProviderFromEnv(env?: CloudflarePlatformEnv): RunPodAIProvider {
  return new RunPodAIProvider({
    apiKey: env?.RUNPOD_API_KEY || process.env.RUNPOD_API_KEY,
    workerUrl: env?.RUNPOD_WORKER_URL || process.env.RUNPOD_WORKER_URL,
    sharedSecret: env?.GPU_WORKER_SHARED_SECRET || process.env.GPU_WORKER_SHARED_SECRET,
  });
}
