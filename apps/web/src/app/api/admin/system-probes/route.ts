import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PROBE_TIMEOUT_MS = 2_000;

type ProbeStatus = "LIVE" | "DEGRADED" | "DOWN";

interface HttpProbe {
  url: string;
  method: "HEAD" | "GET";
  status: ProbeStatus;
  httpStatus: number | null;
  latencyMs: number | null;
  checkedAt: string;
  error: string | null;
  viaCloudflare: boolean;
  viaVercel: boolean;
}

interface ReadinessDetails {
  database: boolean | null;
  databaseLatencyMs: number | null;
  redis: boolean | null;
  redisLatencyMs: number | null;
  gpuWorker: {
    provider: string | null;
    online: boolean | null;
    activeJobs: number | null;
    gpuName: string | null;
    vramTotalMb: number | null;
    demucsReady: boolean | null;
    rvcReady: boolean | null;
    aceStepReady: boolean | null;
    bsRoformerReady: boolean | null;
  };
}

interface ProbeTarget {
  url: string;
  method: "HEAD" | "GET";
}

async function probeTarget(target: ProbeTarget): Promise<{
  probe: HttpProbe;
  body: unknown;
}> {
  const startedAt = performance.now();
  const checkedAt = new Date().toISOString();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  let method = target.method;

  try {
    let response = await fetch(target.url, {
      method,
      signal: controller.signal,
      redirect: "manual",
      cache: "no-store",
    });

    if (method === "HEAD" && (response.status === 405 || response.status === 501)) {
      method = "GET";
      response = await fetch(target.url, {
        method,
        signal: controller.signal,
        redirect: "manual",
        cache: "no-store",
      });
    }

    let body: unknown = null;
    if (method === "GET" && response.headers.get("content-type")?.includes("application/json")) {
      body = await response.json().catch(() => null);
    }

    const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
    const status: ProbeStatus =
      response.status >= 500 || response.status >= 400 ? "DEGRADED" : "LIVE";
    const server = response.headers.get("server")?.toLowerCase() || "";

    return {
      probe: {
        url: target.url,
        method,
        status,
        httpStatus: response.status,
        latencyMs,
        checkedAt,
        error:
          response.status === 403
            ? "HTTP 403 · Blocked by Cloudflare edge/WAF challenge"
            : response.status >= 400
              ? `HTTP ${response.status}`
              : null,
        viaCloudflare: Boolean(response.headers.get("cf-ray")) || server === "cloudflare",
        viaVercel: Boolean(response.headers.get("x-vercel-id")),
      },
      body,
    };
  } catch (error) {
    const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
    return {
      probe: {
        url: target.url,
        method,
        status: "DOWN",
        httpStatus: null,
        latencyMs,
        checkedAt,
        error: error instanceof Error ? error.message : "Request failed",
        viaCloudflare: false,
        viaVercel: false,
      },
      body: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function optionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readinessDetails(body: unknown): ReadinessDetails {
  const root = isRecord(body) ? body : {};
  const gpu = isRecord(root.gpu_worker) ? root.gpu_worker : {};

  return {
    database: optionalBoolean(root.database),
    databaseLatencyMs: optionalNumber(root.database_latency_ms),
    redis: optionalBoolean(root.redis),
    redisLatencyMs: optionalNumber(root.redis_latency_ms),
    gpuWorker: {
      provider: typeof gpu.provider === "string" ? gpu.provider : null,
      online: optionalBoolean(gpu.online),
      activeJobs: optionalNumber(gpu.active_jobs),
      gpuName: typeof gpu.gpu_name === "string" && gpu.gpu_name.trim() ? gpu.gpu_name.trim() : null,
      vramTotalMb: optionalNumber(gpu.vram_total_mb),
      demucsReady: optionalBoolean(gpu.demucs_ready),
      rvcReady: optionalBoolean(gpu.rvc_ready),
      aceStepReady: optionalBoolean(gpu.ace_step_ready),
      bsRoformerReady: optionalBoolean(gpu.bs_roformer_ready),
    },
  };
}

const PROBES_CACHE_TTL_MS = 15_000;

interface SystemProbesPayload {
  checkedAt: string;
  hosting: { vercelConfigured: boolean };
  services: {
    website: HttpProbe;
    app: HttpProbe;
    studio: HttpProbe;
    admin: HttpProbe;
    api: HttpProbe;
    apiReadiness: {
      probe: HttpProbe;
      details: ReadinessDetails;
    };
  };
}

let cachedProbes: { data: SystemProbesPayload; expiresAt: number } | null = null;
let inFlightProbes: Promise<SystemProbesPayload> | null = null;

async function collectSystemProbes(): Promise<SystemProbesPayload> {
  const [website, app, studio, admin, api, readiness] = await Promise.all([
    probeTarget({ url: "https://musickh.com/api/health", method: "GET" }),
    probeTarget({ url: "https://app.musickh.com/api/health", method: "GET" }),
    probeTarget({ url: "https://studio.musickh.com/api/health", method: "GET" }),
    probeTarget({ url: "https://admin.musickh.com/api/health", method: "GET" }),
    probeTarget({ url: "https://api.musickh.com/api/v1/health", method: "GET" }),
    probeTarget({ url: "https://api.musickh.com/api/v1/health/ready", method: "GET" }),
  ]);

  return {
    checkedAt: new Date().toISOString(),
    hosting: {
      vercelConfigured: Boolean(process.env.VERCEL),
    },
    services: {
      website: website.probe,
      app: app.probe,
      studio: studio.probe,
      admin: admin.probe,
      api: api.probe,
      apiReadiness: {
        probe: readiness.probe,
        details: readinessDetails(readiness.body),
      },
    },
  };
}

export async function GET() {
  const now = Date.now();
  if (cachedProbes && cachedProbes.expiresAt > now) {
    return NextResponse.json(cachedProbes.data, { headers: { "cache-control": "no-store" } });
  }
  if (!inFlightProbes) {
    inFlightProbes = collectSystemProbes()
      .then((data) => {
        cachedProbes = { data, expiresAt: Date.now() + PROBES_CACHE_TTL_MS };
        return data;
      })
      .finally(() => {
        inFlightProbes = null;
      });
  }
  const payload = await inFlightProbes;
  return NextResponse.json(payload, { headers: { "cache-control": "no-store" } });
}
