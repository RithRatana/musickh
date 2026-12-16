import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionJobStatus,
  createApiErrorEnvelope,
  createDomainEvent,
  validateAiWorkerCallback,
  validateAgentRegistration,
  validateGenerationJobRequest,
  validateModelCapabilitiesForAgent,
  validateNotificationEventPayload,
} from "../src/index.ts";

test("validateGenerationJobRequest accepts valid payload and rejects invalid inputs", () => {
  const valid = validateGenerationJobRequest({
    prompt: "Khmer modern pop ballad with lush piano",
    durationSeconds: 45,
    bpm: 110,
    instrumental: false,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.durationSeconds, 45);
    assert.equal(valid.data.bpm, 110);
  }

  const badPrompt = validateGenerationJobRequest({ prompt: "a", durationSeconds: 30 });
  assert.equal(badPrompt.ok, false);
  if (!badPrompt.ok) assert.equal(badPrompt.error.error.code, "VALIDATION_ERROR");

  const badBpm = validateGenerationJobRequest({ prompt: "Valid prompt", bpm: 999 });
  assert.equal(badBpm.ok, false);
});

test("job status transitions enforce terminal states and explicit retry", () => {
  assert.equal(canTransitionJobStatus("queued", "processing"), true);
  assert.equal(canTransitionJobStatus("processing", "completed"), true);
  assert.equal(canTransitionJobStatus("completed", "queued"), false);
  assert.equal(canTransitionJobStatus("failed", "queued"), true);
  assert.equal(canTransitionJobStatus("cancelled", "processing"), false);
});

test("validateAiWorkerCallback blocks path traversal and missing outputObjectKey on completed", () => {
  const missingOut = validateAiWorkerCallback({
    jobId: "job-1",
    status: "completed",
    progress: 100,
  });
  assert.equal(missingOut.ok, false);

  const traversal = validateAiWorkerCallback({
    jobId: "job-1",
    status: "completed",
    progress: 100,
    outputObjectKey: "../etc/passwd",
  });
  assert.equal(traversal.ok, false);

  const ok = validateAiWorkerCallback({
    jobId: "job-1",
    status: "completed",
    progress: 100,
    outputObjectKey: "users/u1/exports/track.wav",
  });
  assert.equal(ok.ok, true);
});

test("versioned event envelope, notification validation, and error envelope", () => {
  const evt = createDomainEvent({
    eventId: "evt-1",
    eventType: "notification.dispatched",
    correlationId: "corr-1",
    idempotencyKey: "notif-1",
    producer: "notification",
    payload: { recipientUserId: "u1" },
  });
  assert.equal(evt.version, "1.0");
  assert.equal(evt.producer, "notification");

  const badNotif = validateNotificationEventPayload({ recipientUserId: "", title: "Hi", body: "Msg", severity: "info" });
  assert.equal(badNotif.ok, false);

  const err = createApiErrorEnvelope("INSUFFICIENT_CREDITS", "Not enough credits", { correlationId: "c-1" });
  assert.equal(err.error.code, "INSUFFICIENT_CREDITS");
  assert.equal(err.detail, "Not enough credits");
});

test("Stage B agent registration and model capability compatibility validation", () => {
  const okAgent = validateAgentRegistration({
    slug: "khmer-lyrics-agent",
    name: "Khmer Lyrics Agent",
    description: "Crafts poetic Khmer lyrics with rhyme and rhythm control.",
    category: "music_creative",
    capabilities: ["text_generation", "khmer_language"],
    systemInstructions: "Write authentic Khmer lyrics.",
    timeoutSeconds: 60,
    maxRetries: 2,
  });
  assert.equal(okAgent.ok, true);

  const badSlug = validateAgentRegistration({
    slug: "INVALID SLUG!",
    name: "Bad",
    description: "Invalid slug test",
    category: "music_creative",
  });
  assert.equal(badSlug.ok, false);

  const compatOk = validateModelCapabilitiesForAgent(
    ["text_generation", "tool_calling"],
    ["text_generation", "tool_calling", "json_mode"]
  );
  assert.equal(compatOk.ok, true);

  const compatFail = validateModelCapabilitiesForAgent(
    ["text_generation", "vision"],
    ["text_generation"]
  );
  assert.equal(compatFail.ok, false);
});
