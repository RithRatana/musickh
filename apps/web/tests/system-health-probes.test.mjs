import test from "node:test";
import assert from "node:assert/strict";

import { GET } from "../src/app/api/admin/system-probes/route.ts";

test("system probes use fixed public targets and return sanitized live telemetry", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.endsWith("/health/ready")) {
      return new Response(
        JSON.stringify({
          database: true,
          database_latency_ms: 2.5,
          redis: true,
          redis_latency_ms: 1.25,
          gpu_worker: { provider: "vastai", online: false, active_jobs: 0 },
          private_value: "must-not-be-exposed",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response(null, {
      status: 200,
      headers: { "cf-ray": "test-ray", "x-vercel-id": "test-vercel-id" },
    });
  };

  try {
    const response = await GET();
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(
      requests.map((request) => request.url).sort(),
      [
        "https://admin.musickh.com",
        "https://app.musickh.com",
        "https://api.musickh.com/api/v1/health",
        "https://api.musickh.com/api/v1/health/ready",
        "https://musickh.com",
        "https://studio.musickh.com",
      ].sort()
    );
    assert.ok(requests.every(({ init }) => init.redirect === "manual"));
    assert.ok(requests.every(({ init }) => init.cache === "no-store"));
    assert.equal(body.services.website.status, "LIVE");
    assert.equal(body.services.app.status, "LIVE");
    assert.equal(body.services.website.viaCloudflare, true);
    assert.equal(body.services.studio.viaVercel, true);
    assert.deepEqual(body.services.apiReadiness.details, {
      database: true,
      databaseLatencyMs: 2.5,
      redis: true,
      redisLatencyMs: 1.25,
      gpuWorker: { provider: "vastai", online: false, activeJobs: 0 },
    });
    assert.equal(JSON.stringify(body).includes("must-not-be-exposed"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("system probes report unreachable fixed targets as DOWN", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("connection refused");
  };

  try {
    const response = await GET();
    const body = await response.json();
    assert.equal(body.services.website.status, "DOWN");
    assert.equal(body.services.website.httpStatus, null);
    assert.equal(body.services.website.error, "connection refused");
    assert.equal(body.services.apiReadiness.details.database, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
