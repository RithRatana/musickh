import test from "node:test";
import assert from "node:assert/strict";
import { createLogger, redactSensitiveData, type LogEntry } from "../src/index.ts";

test("StructuredLogger attaches correlation IDs and redacts secrets/passwords/tokens", () => {
  const captured: LogEntry[] = [];
  const logger = createLogger({
    service: "identity",
    minLevel: "debug",
    correlation: { requestId: "req-123", correlationId: "corr-456" },
    sink: (entry) => captured.push(entry),
  });

  logger.info("User login attempt", {
    email: "user@example.com",
    password: "SuperSecretPassword!",
    authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature",
    nested: { apiKey: "rk_live_999", safeField: "ok" },
  });

  assert.equal(captured.length, 1);
  const entry = captured[0]!;
  assert.equal(entry.requestId, "req-123");
  assert.equal(entry.correlationId, "corr-456");
  assert.equal(entry.context?.password, "[REDACTED]");
  assert.equal(entry.context?.authorization, "[REDACTED]");
  assert.equal((entry.context?.nested as Record<string, unknown>).apiKey, "[REDACTED]");
  assert.equal((entry.context?.nested as Record<string, unknown>).safeField, "ok");

  const redactedUrl = redactSensitiveData("Failed connecting to postgresql://admin:mysecret@host:5432/db");
  assert.equal(typeof redactedUrl === "string" && redactedUrl.includes("mysecret"), false);
});
