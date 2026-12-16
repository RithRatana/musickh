/**
 * @musickh/queue — Server-only queue contracts, retry/idempotency/DLQ policies,
 * LocalDevQueueAdapter, and Cloudflare Queues adapter interface.
 */

import type { DomainEventEnvelope } from "../../contracts/src/index.ts";

export interface RetryPolicy {
  maxAttempts: number;
  baseDelaySeconds: number;
  maxDelaySeconds: number;
}

export const DEFAULT_RETRY_POLICY: Readonly<RetryPolicy> = Object.freeze({
  maxAttempts: 3,
  baseDelaySeconds: 15,
  maxDelaySeconds: 120,
});

export function computeBackoffSeconds(attempt: number, policy: RetryPolicy = DEFAULT_RETRY_POLICY): number {
  const safeAttempt = Math.max(1, Math.floor(attempt));
  const delay = policy.baseDelaySeconds * Math.pow(2, safeAttempt - 1);
  return Math.min(policy.maxDelaySeconds, delay);
}

export interface QueuedJobMessage<TPayload = Record<string, unknown>> {
  messageId: string;
  event: DomainEventEnvelope<TPayload>;
  attempt: number;
  enqueuedAt: string;
}

export interface DeadLetterRecord<TPayload = Record<string, unknown>> {
  message: QueuedJobMessage<TPayload>;
  reason: string;
  failedAt: string;
}

export type ConsumeOutcome =
  | { action: "ack" }
  | { action: "retry"; reason: string }
  | { action: "dead_letter"; reason: string };

export interface QueueProducer<TPayload = Record<string, unknown>> {
  enqueue(event: DomainEventEnvelope<TPayload>): Promise<{ accepted: boolean; duplicate: boolean; messageId: string }>;
}

export type QueueMessageHandler<TPayload = Record<string, unknown>> = (
  message: QueuedJobMessage<TPayload>
) => Promise<ConsumeOutcome>;

export interface QueueConsumer<TPayload = Record<string, unknown>> {
  processNext(handler: QueueMessageHandler<TPayload>): Promise<boolean>;
}

export interface QueueAdapter<TPayload = Record<string, unknown>>
  extends QueueProducer<TPayload>,
    QueueConsumer<TPayload> {
  readonly name: string;
  getDeadLetters(): readonly DeadLetterRecord<TPayload>[];
  size(): number;
}

/**
 * Working local development queue adapter with idempotency deduplication,
 * retry accounting, and Dead-Letter Queue (DLQ).
 */
export class LocalDevQueueAdapter<TPayload = Record<string, unknown>> implements QueueAdapter<TPayload> {
  readonly name = "local-dev-memory";
  private readonly pending: QueuedJobMessage<TPayload>[] = [];
  private readonly seenIdempotencyKeys = new Set<string>();
  private readonly deadLetters: DeadLetterRecord<TPayload>[] = [];
  private readonly policy: RetryPolicy;

  constructor(policy: RetryPolicy = DEFAULT_RETRY_POLICY) {
    this.policy = policy;
  }

  async enqueue(
    event: DomainEventEnvelope<TPayload>
  ): Promise<{ accepted: boolean; duplicate: boolean; messageId: string }> {
    if (!event.idempotencyKey || !event.eventId) {
      throw new Error("Queue event requires non-empty eventId and idempotencyKey.");
    }
    if (this.seenIdempotencyKeys.has(event.idempotencyKey)) {
      return { accepted: false, duplicate: true, messageId: event.eventId };
    }
    this.seenIdempotencyKeys.add(event.idempotencyKey);
    this.pending.push({
      messageId: event.eventId,
      event,
      attempt: 1,
      enqueuedAt: new Date().toISOString(),
    });
    return { accepted: true, duplicate: false, messageId: event.eventId };
  }

  async processNext(handler: QueueMessageHandler<TPayload>): Promise<boolean> {
    const msg = this.pending.shift();
    if (!msg) return false;

    try {
      const outcome = await handler(msg);
      if (outcome.action === "ack") {
        return true;
      }
      if (outcome.action === "retry" && msg.attempt < this.policy.maxAttempts) {
        this.pending.push({ ...msg, attempt: msg.attempt + 1 });
        return true;
      }
      this.deadLetters.push({
        message: msg,
        reason: outcome.reason,
        failedAt: new Date().toISOString(),
      });
      return true;
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      if (msg.attempt < this.policy.maxAttempts) {
        this.pending.push({ ...msg, attempt: msg.attempt + 1 });
      } else {
        this.deadLetters.push({
          message: msg,
          reason,
          failedAt: new Date().toISOString(),
        });
      }
      return true;
    }
  }

  getDeadLetters(): readonly DeadLetterRecord<TPayload>[] {
    return [...this.deadLetters];
  }

  size(): number {
    return this.pending.length;
  }
}

/**
 * Minimal Cloudflare Queues producer binding interface (`env.AI_JOBS_QUEUE`).
 */
export interface CloudflareQueueBinding<T = unknown> {
  send(body: T, options?: { contentType?: "json"; delaySeconds?: number }): Promise<void>;
}

export class CloudflareQueuesProducer<TPayload = Record<string, unknown>> implements QueueProducer<TPayload> {
  readonly name = "cloudflare-queues";
  private readonly binding: CloudflareQueueBinding<DomainEventEnvelope<TPayload>>;

  constructor(binding: CloudflareQueueBinding<DomainEventEnvelope<TPayload>>) {
    this.binding = binding;
  }

  async enqueue(
    event: DomainEventEnvelope<TPayload>
  ): Promise<{ accepted: boolean; duplicate: boolean; messageId: string }> {
    if (!event.idempotencyKey || !event.eventId) {
      throw new Error("Queue event requires non-empty eventId and idempotencyKey.");
    }
    await this.binding.send(event, { contentType: "json" });
    return { accepted: true, duplicate: false, messageId: event.eventId };
  }
}
