import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

/**
 * Regression guard for the Studio middleware's early-return boundary.
 * This intentionally checks the middleware source contract: only known
 * framework/API/public metadata paths may bypass the session guard.
 */
test("Studio middleware does not bypass authentication for dotted paths", async () => {
  const source = await readFile("apps/web/src/middleware.ts", "utf8");

  assert.equal(
    source.includes('pathname.includes(".")'),
    false,
    "A blanket dot-in-path bypass can skip the Studio session guard."
  );

  assert.match(source, /pathname\.startsWith\("\/_next"\)/);
  assert.match(source, /pathname\.startsWith\("\/api\/"\)/);
  assert.match(source, /pathname === "\/robots\.txt"/);
  assert.match(source, /pathname === "\/sitemap\.xml"/);
});
