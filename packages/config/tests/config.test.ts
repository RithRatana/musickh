import test from "node:test";
import assert from "node:assert/strict";
import { ConfigValidationError, loadPublicConfig, loadServerConfig } from "../src/index.ts";

test("loadServerConfig validates development env and blocks unsafe production env", () => {
  const devCfg = loadServerConfig({
    APP_ENV: "development",
    DATABASE_URL: "postgresql://localhost:5432/khmusic_db",
    SECRET_KEY: "local-dev-secret-key-for-testing",
    CSRF_SECRET_KEY: "local-dev-csrf-key-for-testing",
  });
  assert.equal(devCfg.isProduction, false);
  assert.equal(devCfg.storageBackend, "local");

  // Production with mock mode / weak secret must fail loudly
  assert.throws(
    () =>
      loadServerConfig({
        APP_ENV: "production",
        DATABASE_URL: "postgresql://neon.tech/db",
        SECRET_KEY: "short",
        CSRF_SECRET_KEY: "short",
        AI_MOCK_MODE: "true",
        GPU_PROVIDER: "mock",
        COOKIE_SECURE: "false",
      }),
    (err: unknown) => err instanceof ConfigValidationError && err.issues.length >= 4
  );
});

test("loadPublicConfig rejects malformed URLs", () => {
  assert.throws(
    () => loadPublicConfig({ NEXT_PUBLIC_APP_URL: "not-a-url" }),
    ConfigValidationError
  );
});
