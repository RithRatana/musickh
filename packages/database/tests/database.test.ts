import test from "node:test";
import assert from "node:assert/strict";
import {
  DATABASE_TABLE_OWNERSHIP,
  TableOwnershipViolationError,
  assertTableWriteOwnership,
  createDatabaseManager,
} from "../src/index.ts";

test("@musickh/database enforces table write ownership and safe connection lifecycle", async () => {
  assert.equal(Object.keys(DATABASE_TABLE_OWNERSHIP).length >= 23, true);
  assert.doesNotThrow(() => assertTableWriteOwnership("identity", "users"));
  assert.throws(() => assertTableWriteOwnership("music", "users"), TableOwnershipViolationError);
  assert.throws(() => assertTableWriteOwnership("admin", "nonexistent_table"), TableOwnershipViolationError);

  let connectedCount = 0;
  let disconnectedCount = 0;
  const fakeClient = {
    async $connect() {
      connectedCount += 1;
    },
    async $disconnect() {
      disconnectedCount += 1;
    },
    async $queryRawUnsafe() {
      return [{ ok: 1 }];
    },
  };

  const manager = createDatabaseManager(fakeClient);
  const health = await manager.healthCheck();
  assert.equal(health.connected, true);
  assert.equal(connectedCount, 1);

  await manager.disconnect();
  assert.equal(manager.isConnected(), false);
  assert.equal(disconnectedCount, 1);
});
