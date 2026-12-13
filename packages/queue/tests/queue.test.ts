import test from "node:test";
import assert from "node:assert/strict";
import { createDomainEvent } from "../../contracts/src/index.ts";
import { LocalDevQueueAdapter, computeBackoffSeconds } from "../src/index.ts";

test("LocalDevQueueAdapter deduplicates idempotency keys, retries, and routes to DLQ", async () => {
  assert.equal(computeBackoffSeconds(1), 15);
  assert.equal(computeBackoffSeconds(2), 30);
  assert.equal(computeBackoffSeconds(10), 120);

  const queue = new LocalDevQueueAdapter({ maxAttempts: 2, baseDelaySeconds: 5, maxDelaySeconds: 20 });
  const evt = createDomainEvent({
    eventId: "evt-100",
    eventType: "generation.job.requested",
    correlationId: "corr-100",
    idempotencyKey: "job-100:attempt-1",
    producer: "generation",
    payload: { jobId: "job-100" },
  });

  const first = await queue.enqueue(evt);
  const dup = await queue.enqueue(evt);
  assert.equal(first.accepted, true);
  assert.equal(dup.duplicate, true);
  assert.equal(queue.size(), 1);

  // Attempt 1 fails -> retried
  await queue.processNext(async () => ({ action: "retry", reason: "Transient GPU timeout" }));
  assert.equal(queue.size(), 1);
  assert.equal(queue.getDeadLetters().length, 0);

  // Attempt 2 fails -> moved to DLQ
  await queue.processNext(async () => ({ action: "retry", reason: "Transient GPU timeout" }));
  assert.equal(queue.size(), 0);
  assert.equal(queue.getDeadLetters().length, 1);
  assert.equal(queue.getDeadLetters()[0]?.reason, "Transient GPU timeout");
});
