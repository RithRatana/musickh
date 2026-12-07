/**
 * Clean platform provider interfaces for MusicKH AI.
 *
 * Phase 1 (Trial): Cloudflare Workers + Cloudflare R2 + Cloudflare Queues + RunPod + Neon (via FastAPI/SQLAlchemy).
 * Phase 2 (Production Migration): Hetzner VPS (Node.js) + R2 + Redis/BullMQ + RunPod + Neon.
 *
 * Business logic depends only on these interfaces, never on Cloudflare- or Hetzner-specific SDKs.
 */

export type JobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled";

export type JobKind =
  | "music_generation"
  | "song_voice_conversion"
  | "vocal_separation"
  | "audio_enhancement"
  | "audio_edit";

export type MediaCategory =
  | "uploads"
  | "converted"
  | "instrumentals"
  | "vocals"
  | "covers"
  | "exports"
  | "tmp";

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/flac",
  "audio/x-flac",
  "audio/ogg",
  "audio/mp4",
  "audio/x-m4a",
]);

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const MAX_AUDIO_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export interface UploadValidationInput {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  category: MediaCategory;
}

export interface UploadValidationResult {
  valid: boolean;
  error?: string;
  sanitizedExt?: string;
}

export function validateUpload(input: UploadValidationInput): UploadValidationResult {
  const isImage = input.category === "covers";
  const maxBytes = isImage ? MAX_IMAGE_UPLOAD_BYTES : MAX_AUDIO_UPLOAD_BYTES;
  const allowedMimes = isImage ? ALLOWED_IMAGE_MIME_TYPES : ALLOWED_AUDIO_MIME_TYPES;

  if (!input.filename || input.filename.length > 255) {
    return { valid: false, error: "Invalid filename length." };
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
    return {
      valid: false,
      error: `File size exceeds limit (${Math.round(maxBytes / (1024 * 1024))} MB).`,
    };
  }
  if (!allowedMimes.has(input.mimeType.toLowerCase())) {
    return { valid: false, error: `Unsupported MIME type: ${input.mimeType}` };
  }

  const rawExt = input.filename.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
  const safeExt = rawExt || (isImage ? "png" : "wav");
  return { valid: true, sanitizedExt: safeExt };
}

export function buildSafeObjectKey(
  userId: string,
  category: MediaCategory,
  ext: string
): string {
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `users/${safeUser}/${category}/${id}.${safeExt}`;
}

export interface StoredObjectMeta {
  key: string;
  sizeBytes: number;
  contentType: string;
  uploadedAt: string;
  customMetadata?: Record<string, string>;
}

export interface StorageProvider {
  readonly name: string;
  putObject(
    key: string,
    body: ArrayBuffer | Uint8Array | ReadableStream,
    options: { contentType: string; customMetadata?: Record<string, string> }
  ): Promise<StoredObjectMeta>;
  getObject(key: string): Promise<{ body: ReadableStream; contentType: string; sizeBytes: number } | null>;
  headObject(key: string): Promise<StoredObjectMeta | null>;
  deleteObject(key: string): Promise<boolean>;
  cleanupExpiredTempFiles(olderThanMs: number): Promise<number>;
}

export interface AIJobMessage {
  jobId: string;
  userId: string;
  kind: JobKind;
  idempotencyKey: string;
  attempt: number;
  enqueuedAt: string;
  payload: Record<string, unknown>;
}

export interface EnqueueResult {
  enqueued: boolean;
  provider: string;
  idempotencyKey: string;
  reason?: string;
}

export interface QueueProvider {
  readonly name: string;
  enqueue(message: AIJobMessage): Promise<EnqueueResult>;
}

export interface AIProviderStatus {
  provider: string;
  configured: boolean;
  online: boolean;
  reason?: string;
}

export interface AIDispatchResult {
  accepted: boolean;
  configured: boolean;
  externalTaskId?: string;
  error?: string;
}

export interface AIProvider {
  readonly name: string;
  getStatus(): Promise<AIProviderStatus>;
  dispatchJob(message: AIJobMessage): Promise<AIDispatchResult>;
}

export interface JobRecord {
  id: string;
  userId: string;
  kind: JobKind;
  status: JobStatus;
  progress: number;
  stage?: string;
  errorMessage?: string | null;
  outputKeys?: Record<string, string>;
  updatedAt?: string;
}

export type HostingRuntimeKind = "cloudflare-workers" | "hetzner-node" | "local-node";

export interface HostingRuntimeInfo {
  provider: HostingRuntimeKind;
  environment: string;
  region?: string;
  supportsEdgeBindings: boolean;
  supportsPersistentProcess: boolean;
}

export interface HostingProvider {
  readonly name: HostingRuntimeKind;
  getRuntimeInfo(): HostingRuntimeInfo;
  getEnv(key: string): string | undefined;
  isProduction(): boolean;
}

export interface JobRepository {
  getJobById(jobId: string, internalToken?: string): Promise<JobRecord | null>;
  updateJobStatus(
    jobId: string,
    update: {
      status: JobStatus;
      progress?: number;
      stage?: string;
      errorMessage?: string | null;
      outputKeys?: Record<string, string>;
    },
    internalToken?: string
  ): Promise<boolean>;
}

/**
 * Minimal structural types for Cloudflare Workers bindings so we stay
 * decoupled from @cloudflare/workers-types version churn.
 */
export interface R2ObjectLike {
  key: string;
  size: number;
  uploaded: Date;
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
  body?: ReadableStream;
}

export interface R2BucketBinding {
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream | string,
    options?: {
      httpMetadata?: { contentType?: string };
      customMetadata?: Record<string, string>;
    }
  ): Promise<R2ObjectLike>;
  get(key: string): Promise<R2ObjectLike | null>;
  head(key: string): Promise<R2ObjectLike | null>;
  delete(key: string | string[]): Promise<void>;
  list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<{
    objects: R2ObjectLike[];
    truncated: boolean;
    cursor?: string;
  }>;
}

export interface QueueBinding<T = AIJobMessage> {
  send(body: T, options?: { delaySeconds?: number }): Promise<void>;
}

export interface CloudflarePlatformEnv {
  MEDIA_BUCKET?: R2BucketBinding;
  AI_JOBS_QUEUE?: QueueBinding<AIJobMessage>;
  API_INTERNAL_URL?: string;
  NEXT_PUBLIC_API_URL?: string;
  RUNPOD_API_KEY?: string;
  RUNPOD_WORKER_URL?: string;
  GPU_WORKER_SHARED_SECRET?: string;
  ENVIRONMENT?: string;
}
