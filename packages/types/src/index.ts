/**
 * @musickh/types — Shared domain types for MusicKH AI.
 *
 * Layer 0 leaf package: pure TypeScript types and readonly domain enums only.
 * Must NOT import runtime validation schemas or application internals.
 */

export type Locale = "km" | "en";

export type AppEnvironment = "development" | "staging" | "production" | "test";

export type UserRole = "user" | "admin";

export type AdminRbacRole =
  | "super_admin"
  | "administrator"
  | "finance_admin"
  | "ai_ops_admin"
  | "support_admin"
  | "security_admin"
  | "readonly_analyst";

export type SessionScope = "user" | "admin";

export type ServiceName =
  | "identity"
  | "user"
  | "music"
  | "generation"
  | "ai_model"
  | "media"
  | "notification"
  | "billing"
  | "admin"
  | "analytics";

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

export type StorageBackend = "local" | "r2";

export type GpuProviderKind = "mock" | "runpod_pod";

export interface CorrelationContext {
  requestId: string;
  correlationId: string;
  actorId?: string;
  service?: ServiceName;
}

export interface AuthActor {
  id: string;
  email: string;
  role: UserRole;
  scope: SessionScope;
  rbacRole?: AdminRbacRole;
  isActive: boolean;
  sessionId: string;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SongMetadata {
  id: string;
  userId: string;
  title: string;
  genre?: string;
  bpm?: number;
  durationSeconds?: number;
  lyrics?: string;
  audioFileId?: string;
  coverFileId?: string;
  createdAt: string;
}
