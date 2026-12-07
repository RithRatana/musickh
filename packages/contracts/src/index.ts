/**
 * @musickh/contracts — Runtime validation, API & Event contracts for MusicKH AI.
 *
 * Layer 1 package: depends only on @musickh/types.
 * Provides strict runtime validation at system boundaries without external schema bloat.
 */

import type { JobKind, JobStatus, ServiceName } from "../../types/src/index.ts";

// ============================================================================
// 1. Consistent Error Envelope & Validation Primitives
// ============================================================================

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INSUFFICIENT_CREDITS"
  | "RATE_LIMITED"
  | "PROVIDER_UNAVAILABLE"
  | "NOT_CONFIGURED"
  | "INTERNAL_ERROR";

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
  correlationId?: string;
  details?: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  error: ApiErrorBody;
  detail: string;
}

export function createApiErrorEnvelope(
  code: ApiErrorCode,
  message: string,
  options?: { correlationId?: string; details?: Record<string, unknown> }
): ApiErrorEnvelope {
  return {
    error: {
      code,
      message,
      correlationId: options?.correlationId,
      details: options?.details,
    },
    detail: message,
  };
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorEnvelope };

function fail<T>(message: string, field?: string): ValidationResult<T> {
  return {
    ok: false,
    error: createApiErrorEnvelope("VALIDATION_ERROR", message, {
      details: field ? { field } : undefined,
    }),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// ============================================================================
// 2. Job Status & Lifecycle Contracts
// ============================================================================

export const JOB_STATUSES: readonly JobStatus[] = [
  "queued",
  "processing",
  "completed",
  "failed",
  "cancelled",
] as const;

export const JOB_KINDS: readonly JobKind[] = [
  "music_generation",
  "song_voice_conversion",
  "vocal_separation",
  "audio_enhancement",
  "audio_edit",
] as const;

export const TERMINAL_JOB_STATUSES: ReadonlySet<JobStatus> = new Set([
  "completed",
  "failed",
  "cancelled",
]);

const ALLOWED_TRANSITIONS: Record<JobStatus, readonly JobStatus[]> = {
  queued: ["processing", "cancelled", "failed"],
  processing: ["processing", "completed", "failed", "cancelled"],
  completed: [],
  failed: ["queued"], // explicit retry
  cancelled: [],
};

export function isValidJobStatus(value: unknown): value is JobStatus {
  return typeof value === "string" && (JOB_STATUSES as readonly string[]).includes(value);
}

export function isValidJobKind(value: unknown): value is JobKind {
  return typeof value === "string" && (JOB_KINDS as readonly string[]).includes(value);
}

export function canTransitionJobStatus(from: JobStatus, to: JobStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

// ============================================================================
// 3. Generation Job Request & Response Contracts
// ============================================================================

export interface GenerationJobRequest {
  prompt: string;
  title?: string;
  lyrics?: string;
  genre?: string;
  durationSeconds: number;
  bpm?: number;
  instrumental: boolean;
  idempotencyKey?: string;
}

export interface GenerationJobResponse {
  jobId: string;
  kind: JobKind;
  status: JobStatus;
  progress: number;
  creditsReserved: number;
  createdAt: string;
}

export function validateGenerationJobRequest(input: unknown): ValidationResult<GenerationJobRequest> {
  if (!isRecord(input)) {
    return fail("Request body must be a JSON object.");
  }

  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  if (prompt.length < 3 || prompt.length > 2000) {
    return fail("Prompt must be between 3 and 2000 characters.", "prompt");
  }

  const durationRaw = input.durationSeconds ?? 30;
  if (typeof durationRaw !== "number" || !Number.isFinite(durationRaw) || durationRaw < 5 || durationRaw > 300) {
    return fail("durationSeconds must be a number between 5 and 300.", "durationSeconds");
  }

  let bpm: number | undefined;
  if (input.bpm !== undefined) {
    if (typeof input.bpm !== "number" || !Number.isFinite(input.bpm) || input.bpm < 40 || input.bpm > 240) {
      return fail("bpm must be between 40 and 240.", "bpm");
    }
    bpm = Math.round(input.bpm);
  }

  const title = typeof input.title === "string" ? input.title.trim().slice(0, 160) : undefined;
  const lyrics = typeof input.lyrics === "string" ? input.lyrics.slice(0, 8000) : undefined;
  const genre = typeof input.genre === "string" ? input.genre.trim().slice(0, 120) : undefined;
  const instrumental = Boolean(input.instrumental);
  const idempotencyKey =
    typeof input.idempotencyKey === "string" && input.idempotencyKey.trim().length > 0
      ? input.idempotencyKey.trim().slice(0, 128)
      : undefined;

  return {
    ok: true,
    data: {
      prompt,
      title: title || undefined,
      lyrics: lyrics || undefined,
      genre: genre || undefined,
      durationSeconds: Math.round(durationRaw),
      bpm,
      instrumental,
      idempotencyKey,
    },
  };
}

// ============================================================================
// 4. AI Worker Request & Callback Contracts
// ============================================================================

export interface AiWorkerDispatchRequest {
  jobId: string;
  kind: JobKind;
  userId: string;
  correlationId: string;
  idempotencyKey: string;
  callbackUrl: string;
  inputObjectKey?: string;
  params: Record<string, unknown>;
}

export interface AiWorkerCallbackPayload {
  jobId: string;
  status: JobStatus;
  progress: number;
  outputObjectKey?: string;
  stems?: Record<string, string>;
  durationSeconds?: number;
  errorMessage?: string;
  correlationId?: string;
}

export function validateAiWorkerCallback(input: unknown): ValidationResult<AiWorkerCallbackPayload> {
  if (!isRecord(input)) {
    return fail("Worker callback payload must be an object.");
  }

  const jobId = typeof input.jobId === "string" ? input.jobId.trim() : "";
  if (!jobId || jobId.length > 128) {
    return fail("Valid jobId is required.", "jobId");
  }

  if (!isValidJobStatus(input.status)) {
    return fail("Invalid job status in worker callback.", "status");
  }

  const progress = input.progress;
  if (typeof progress !== "number" || !Number.isFinite(progress) || progress < 0 || progress > 100) {
    return fail("progress must be a number between 0 and 100.", "progress");
  }

  if (input.status === "completed" && (typeof input.outputObjectKey !== "string" || !input.outputObjectKey.trim())) {
    return fail("Completed worker callback must include outputObjectKey.", "outputObjectKey");
  }

  if (input.outputObjectKey !== undefined) {
    if (typeof input.outputObjectKey !== "string" || input.outputObjectKey.includes("..") || input.outputObjectKey.startsWith("/")) {
      return fail("Invalid outputObjectKey path.", "outputObjectKey");
    }
  }

  return {
    ok: true,
    data: {
      jobId,
      status: input.status,
      progress: Math.round(progress),
      outputObjectKey: typeof input.outputObjectKey === "string" ? input.outputObjectKey.trim() : undefined,
      stems: isRecord(input.stems) ? (input.stems as Record<string, string>) : undefined,
      durationSeconds: typeof input.durationSeconds === "number" ? input.durationSeconds : undefined,
      errorMessage: typeof input.errorMessage === "string" ? input.errorMessage.slice(0, 1000) : undefined,
      correlationId: typeof input.correlationId === "string" ? input.correlationId.slice(0, 128) : undefined,
    },
  };
}

// ============================================================================
// 5. Versioned Event Envelope & Notification Event Contracts
// ============================================================================

export type EventSchemaVersion = "1.0";

export type DomainEventType =
  | "identity.user.registered"
  | "identity.admin.login_succeeded"
  | "identity.admin.login_failed"
  | "generation.job.requested"
  | "generation.job.progress"
  | "generation.job.completed"
  | "generation.job.failed"
  | "generation.job.cancelled"
  | "media.file.uploaded"
  | "billing.credits.adjusted"
  | "notification.dispatched"
  | "support.abuse_report.created";

export interface DomainEventEnvelope<TPayload = Record<string, unknown>> {
  eventId: string;
  eventType: DomainEventType;
  version: EventSchemaVersion;
  occurredAt: string;
  correlationId: string;
  idempotencyKey: string;
  producer: ServiceName;
  payload: TPayload;
}

export interface NotificationEventPayload {
  recipientUserId: string;
  severity: "info" | "warning" | "critical";
  title: string;
  body: string;
  link?: string;
}

export function createDomainEvent<TPayload>(params: {
  eventId: string;
  eventType: DomainEventType;
  correlationId: string;
  idempotencyKey: string;
  producer: ServiceName;
  payload: TPayload;
  occurredAt?: string;
}): DomainEventEnvelope<TPayload> {
  return {
    eventId: params.eventId,
    eventType: params.eventType,
    version: "1.0",
    occurredAt: params.occurredAt ?? new Date().toISOString(),
    correlationId: params.correlationId,
    idempotencyKey: params.idempotencyKey,
    producer: params.producer,
    payload: params.payload,
  };
}

export function validateNotificationEventPayload(
  input: unknown
): ValidationResult<NotificationEventPayload> {
  if (!isRecord(input)) {
    return fail("Notification payload must be an object.");
  }
  const recipientUserId = typeof input.recipientUserId === "string" ? input.recipientUserId.trim() : "";
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const body = typeof input.body === "string" ? input.body.trim() : "";
  const severity = input.severity;

  if (!recipientUserId) return fail("recipientUserId is required.", "recipientUserId");
  if (!title || title.length > 200) return fail("title must be 1..200 characters.", "title");
  if (!body || body.length > 2000) return fail("body must be 1..2000 characters.", "body");
  if (severity !== "info" && severity !== "warning" && severity !== "critical") {
    return fail("severity must be info, warning, or critical.", "severity");
  }

  return {
    ok: true,
    data: {
      recipientUserId,
      severity,
      title,
      body,
      link: typeof input.link === "string" ? input.link.trim() : undefined,
    },
  };
}

// ============================================================================
// 6. AI Agent Management Contracts (Stage B: Agents, Providers, Models)
// ============================================================================

export type AgentCategory =
  | "music_creative"
  | "audio_voice"
  | "language_intelligence"
  | "platform_operations";

export type RegistryLifecycleStatus =
  | "configured"
  | "available"
  | "testing"
  | "active"
  | "disabled"
  | "error";

export type AiProviderKind =
  | "openai"
  | "anthropic"
  | "google_gemini"
  | "groq"
  | "local_llm"
  | "custom";

export const AGENT_CATEGORIES: readonly AgentCategory[] = [
  "music_creative",
  "audio_voice",
  "language_intelligence",
  "platform_operations",
] as const;

export const REGISTRY_LIFECYCLE_STATUSES: readonly RegistryLifecycleStatus[] = [
  "configured",
  "available",
  "testing",
  "active",
  "disabled",
  "error",
] as const;

export const AI_PROVIDER_KINDS: readonly AiProviderKind[] = [
  "openai",
  "anthropic",
  "google_gemini",
  "groq",
  "local_llm",
  "custom",
] as const;

export interface AiProviderContract {
  id: string;
  slug: string;
  name: string;
  providerKind: AiProviderKind;
  apiBaseUrl?: string;
  status: RegistryLifecycleStatus;
  enabled: boolean;
  hasApiKey: boolean;
  keyHint?: string;
  defaultModelId?: string;
  fallbackProviderId?: string;
  requestLimitPerMinute: number;
  monthlyBudgetUsd: number;
}

export interface AiModelContract {
  id: string;
  providerId: string;
  modelId: string;
  displayName: string;
  modelType: "chat" | "reasoning" | "multimodal" | "audio" | "embedding";
  capabilities: string[];
  contextWindow: number;
  inputFormats: string[];
  outputFormats: string[];
  pricing: { inputPer1MTokensUsd?: number; outputPer1MTokensUsd?: number };
  status: RegistryLifecycleStatus;
  version: string;
}

export interface AiAgentContract {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: AgentCategory;
  capabilities: string[];
  supportedProviders: string[];
  supportedModels: string[];
  defaultProviderId?: string;
  defaultModelId?: string;
  systemInstructions: string;
  toolPermissions: string[];
  accessScope: "admin_only" | "operations" | "user_scoped";
  usageLimitPerHour: number;
  costLimitUsdPerDay: number;
  timeoutSeconds: number;
  maxRetries: number;
  enabled: boolean;
  status: RegistryLifecycleStatus;
  version: string;
  healthStatus: "unknown" | "healthy" | "degraded" | "unhealthy";
}

export function validateAgentRegistration(input: unknown): ValidationResult<{
  slug: string;
  name: string;
  description: string;
  category: AgentCategory;
  capabilities: string[];
  systemInstructions: string;
  timeoutSeconds: number;
  maxRetries: number;
}> {
  if (!isRecord(input)) {
    return fail("Agent payload must be an object.");
  }
  const slug = typeof input.slug === "string" ? input.slug.trim().toLowerCase() : "";
  if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(slug)) {
    return fail("slug must be 2..64 lowercase alphanumeric/hyphen/underscore chars.", "slug");
  }
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 120) {
    return fail("name must be 2..120 characters.", "name");
  }
  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (description.length < 5 || description.length > 1000) {
    return fail("description must be 5..1000 characters.", "description");
  }
  const category = input.category;
  if (typeof category !== "string" || !(AGENT_CATEGORIES as readonly string[]).includes(category)) {
    return fail("Invalid agent category.", "category");
  }
  const capabilities = Array.isArray(input.capabilities)
    ? input.capabilities.filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    : [];
  const systemInstructions =
    typeof input.systemInstructions === "string" ? input.systemInstructions.trim() : "";
  const timeoutSeconds = typeof input.timeoutSeconds === "number" ? input.timeoutSeconds : 60;
  if (!Number.isFinite(timeoutSeconds) || timeoutSeconds < 5 || timeoutSeconds > 600) {
    return fail("timeoutSeconds must be between 5 and 600.", "timeoutSeconds");
  }
  const maxRetries = typeof input.maxRetries === "number" ? input.maxRetries : 2;
  if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 5) {
    return fail("maxRetries must be an integer between 0 and 5.", "maxRetries");
  }

  return {
    ok: true,
    data: {
      slug,
      name,
      description,
      category: category as AgentCategory,
      capabilities,
      systemInstructions,
      timeoutSeconds: Math.round(timeoutSeconds),
      maxRetries,
    },
  };
}

/**
 * Validates that a selected model supports every required capability of an agent.
 */
export function validateModelCapabilitiesForAgent(
  requiredCapabilities: readonly string[],
  modelCapabilities: readonly string[]
): ValidationResult<{ compatible: true }> {
  const modelSet = new Set(modelCapabilities.map((c) => c.toLowerCase()));
  const missing = requiredCapabilities.filter((req) => !modelSet.has(req.toLowerCase()));
  if (missing.length > 0) {
    return fail(`Selected model is missing required capabilities: ${missing.join(", ")}`, "modelId");
  }
  return { ok: true, data: { compatible: true } };
}

