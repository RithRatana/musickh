/**
 * @musickh/config — Typed environment configuration & validation.
 *
 * Security rules:
 * - Zero hardcoded secrets, passwords, API keys, or production DB URLs.
 * - Strict production guardrails (blocks mock AI mode, insecure cookies, weak secrets, localhost GPU URLs).
 * - Server config refuses execution in browser contexts.
 */

import type { AppEnvironment, GpuProviderKind, StorageBackend } from "../../types/src/index.ts";

export interface PublicAppConfig {
  appUrl: string;
  studioUrl: string;
  adminUrl: string;
  apiUrl: string;
}

export interface ServerConfig {
  env: AppEnvironment;
  isProduction: boolean;
  databaseUrl: string;
  redisUrl?: string;
  secretKey: string;
  csrfSecretKey: string;
  cookieSecure: boolean;
  storageBackend: StorageBackend;
  localStoragePath: string;
  r2BucketName?: string;
  r2AccountId?: string;
  signedUrlExpireSeconds: number;
  aiMockMode: boolean;
  gpuProvider: GpuProviderKind;
  gpuWorkerUrl?: string;
  gpuWorkerSharedSecret?: string;
  maxUploadSizeMb: number;
  jobTimeoutSeconds: number;
  maxJobRetries: number;
  publicUrls: PublicAppConfig;
}

export class ConfigValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Invalid environment configuration: ${issues.join("; ")}`);
    this.name = "ConfigValidationError";
    this.issues = issues;
  }
}

function assertServerRuntime(): void {
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    throw new Error("@musickh/config server loader cannot be called in a browser bundle.");
  }
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === "") return fallback;
  const v = raw.trim().toLowerCase();
  if (v === "true" || v === "1" || v === "yes") return true;
  if (v === "false" || v === "0" || v === "no") return false;
  return fallback;
}

function parsePositiveInt(raw: string | undefined, fallback: number, name: string, issues: string[]): number {
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    issues.push(`${name} must be a positive integer`);
    return fallback;
  }
  return n;
}

function parseUrl(raw: string | undefined, fallback: string, name: string, issues: string[]): string {
  const value = (raw || fallback).trim();
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      issues.push(`${name} must use http or https`);
    }
    return value.replace(/\/$/, "");
  } catch {
    issues.push(`${name} must be a valid URL`);
    return fallback;
  }
}

export function loadPublicConfig(env: Record<string, string | undefined>): PublicAppConfig {
  const issues: string[] = [];
  const config: PublicAppConfig = {
    appUrl: parseUrl(env.NEXT_PUBLIC_APP_URL, "https://app.musickh.com", "NEXT_PUBLIC_APP_URL", issues),
    studioUrl: parseUrl(env.NEXT_PUBLIC_STUDIO_URL, "https://studio.musickh.com", "NEXT_PUBLIC_STUDIO_URL", issues),
    adminUrl: parseUrl(env.NEXT_PUBLIC_ADMIN_URL, "https://admin.musickh.com", "NEXT_PUBLIC_ADMIN_URL", issues),
    apiUrl: parseUrl(env.NEXT_PUBLIC_API_URL, "http://localhost:8000/api/v1", "NEXT_PUBLIC_API_URL", issues),
  };
  if (issues.length > 0) {
    throw new ConfigValidationError(issues);
  }
  return config;
}

export function loadServerConfig(env: Record<string, string | undefined>): ServerConfig {
  assertServerRuntime();
  const issues: string[] = [];

  const rawEnv = (env.APP_ENV || env.NODE_ENV || "development").trim().toLowerCase();
  const appEnv: AppEnvironment =
    rawEnv === "production" || rawEnv === "prod"
      ? "production"
      : rawEnv === "staging"
      ? "staging"
      : rawEnv === "test"
      ? "test"
      : "development";
  const isProduction = appEnv === "production";

  const databaseUrl = (env.DATABASE_URL || "").trim();
  if (!databaseUrl) {
    issues.push("DATABASE_URL is required");
  }

  const secretKey = (env.SECRET_KEY || "").trim();
  const csrfSecretKey = (env.CSRF_SECRET_KEY || "").trim();
  if (!secretKey) issues.push("SECRET_KEY is required");
  if (!csrfSecretKey) issues.push("CSRF_SECRET_KEY is required");

  if (isProduction) {
    if (secretKey.length < 32 || secretKey.toLowerCase().includes("dev-only")) {
      issues.push("SECRET_KEY must be >= 32 chars and non-dev in production");
    }
    if (csrfSecretKey.length < 32 || csrfSecretKey.toLowerCase().includes("dev-only")) {
      issues.push("CSRF_SECRET_KEY must be >= 32 chars and non-dev in production");
    }
  }

  const storageRaw = (env.STORAGE_BACKEND || "local").trim().toLowerCase();
  const storageBackend: StorageBackend = storageRaw === "r2" ? "r2" : "local";
  if (storageRaw !== "local" && storageRaw !== "r2") {
    issues.push("STORAGE_BACKEND must be 'local' or 'r2'");
  }
  if (storageBackend === "r2" && !(env.R2_BUCKET_NAME || "").trim()) {
    issues.push("R2_BUCKET_NAME is required when STORAGE_BACKEND=r2");
  }

  const aiMockMode = parseBool(env.AI_MOCK_MODE, !isProduction);
  const gpuRaw = (env.GPU_PROVIDER || "mock").trim().toLowerCase();
  const gpuProvider: GpuProviderKind = gpuRaw === "runpod_pod" ? "runpod_pod" : "mock";
  const gpuWorkerUrl = (env.RUNPOD_WORKER_URL || "").trim() || undefined;
  const gpuWorkerSharedSecret = (env.GPU_WORKER_SHARED_SECRET || "").trim() || undefined;

  if (isProduction) {
    if (aiMockMode || gpuProvider === "mock") {
      issues.push("Production cannot run with AI_MOCK_MODE=true or GPU_PROVIDER=mock");
    }
    if (!gpuWorkerUrl || gpuWorkerUrl.includes("localhost") || gpuWorkerUrl.includes("127.0.0.1")) {
      issues.push("RUNPOD_WORKER_URL must point to a remote GPU worker in production");
    }
    if (!gpuWorkerSharedSecret || gpuWorkerSharedSecret.length < 24) {
      issues.push("GPU_WORKER_SHARED_SECRET (>= 24 chars) is required in production");
    }
  }

  const cookieSecure = parseBool(env.COOKIE_SECURE, isProduction);
  if (isProduction && !cookieSecure) {
    issues.push("COOKIE_SECURE must be true in production");
  }

  const signedUrlExpireSeconds = parsePositiveInt(
    env.SIGNED_URL_EXPIRE_SECONDS,
    900,
    "SIGNED_URL_EXPIRE_SECONDS",
    issues
  );
  const maxUploadSizeMb = parsePositiveInt(env.MAX_UPLOAD_SIZE_MB, 50, "MAX_UPLOAD_SIZE_MB", issues);
  const jobTimeoutSeconds = parsePositiveInt(env.JOB_TIMEOUT_SECONDS, 900, "JOB_TIMEOUT_SECONDS", issues);
  const maxJobRetries = parsePositiveInt(env.MAX_JOB_RETRIES, 2, "MAX_JOB_RETRIES", issues);

  let publicUrls: PublicAppConfig;
  try {
    publicUrls = loadPublicConfig(env);
  } catch (err) {
    if (err instanceof ConfigValidationError) {
      issues.push(...err.issues);
    }
    publicUrls = {
      appUrl: "https://app.musickh.com",
      studioUrl: "https://studio.musickh.com",
      adminUrl: "https://admin.musickh.com",
      apiUrl: "http://localhost:8000/api/v1",
    };
  }

  if (issues.length > 0) {
    throw new ConfigValidationError(issues);
  }

  return {
    env: appEnv,
    isProduction,
    databaseUrl,
    redisUrl: (env.REDIS_URL || "").trim() || undefined,
    secretKey,
    csrfSecretKey,
    cookieSecure,
    storageBackend,
    localStoragePath: (env.LOCAL_STORAGE_PATH || "./storage_data").trim(),
    r2BucketName: (env.R2_BUCKET_NAME || "").trim() || undefined,
    r2AccountId: (env.R2_ACCOUNT_ID || "").trim() || undefined,
    signedUrlExpireSeconds,
    aiMockMode,
    gpuProvider,
    gpuWorkerUrl,
    gpuWorkerSharedSecret,
    maxUploadSizeMb,
    jobTimeoutSeconds,
    maxJobRetries,
    publicUrls,
  };
}
