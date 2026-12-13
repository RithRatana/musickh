import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { AuthActor, JobStatus, Locale, ServiceName } from "../src/index.ts";

test("@musickh/types exports pure domain types and has zero imports from apps/", () => {
  const actor: AuthActor = {
    id: "u-1",
    email: "dev@example.com",
    role: "admin",
    scope: "admin",
    rbacRole: "super_admin",
    isActive: true,
    sessionId: "s-1",
  };
  const status: JobStatus = "queued";
  const locale: Locale = "km";
  const service: ServiceName = "generation";

  assert.equal(actor.scope, "admin");
  assert.equal(status, "queued");
  assert.equal(locale, "km");
  assert.equal(service, "generation");

  // Dependency boundary check across ALL packages/*: no package may import from apps/
  const packagesRoot = path.resolve(import.meta.dirname, "../..");
  const forbiddenImportPattern = /(?:import|export)[^;\n]*["'][^"']*apps\//;
  for (const pkg of readdirSync(packagesRoot)) {
    const srcFile = path.join(packagesRoot, pkg, "src", "index.ts");
    const content = readFileSync(srcFile, "utf8");
    assert.equal(
      forbiddenImportPattern.test(content),
      false,
      `Package '${pkg}' must not import from apps/`
    );
  }
});
