/**
 * @musickh/storage — Server-only storage contracts, file metadata validation,
 * working LocalDiskStorageAdapter, and honest R2 adapter interface.
 */

import { mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { MediaCategory } from "../../types/src/index.ts";

export const ALLOWED_AUDIO_MIME_TYPES: ReadonlySet<string> = new Set([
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

export const ALLOWED_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const MAX_AUDIO_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export interface FileMetadataInput {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  category: MediaCategory;
}

export interface FileMetadataValidationResult {
  valid: boolean;
  error?: string;
  sanitizedExt?: string;
}

export function validateFileMetadata(input: FileMetadataInput): FileMetadataValidationResult {
  const isImage = input.category === "covers";
  const maxBytes = isImage ? MAX_IMAGE_UPLOAD_BYTES : MAX_AUDIO_UPLOAD_BYTES;
  const allowedMimes = isImage ? ALLOWED_IMAGE_MIME_TYPES : ALLOWED_AUDIO_MIME_TYPES;

  if (!input.filename || input.filename.trim().length === 0 || input.filename.length > 255) {
    return { valid: false, error: "Filename must be between 1 and 255 characters." };
  }
  if (input.filename.includes("\0") || input.filename.includes("..") || input.filename.includes("/") || input.filename.includes("\\")) {
    return { valid: false, error: "Filename contains unsafe path characters." };
  }
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
    return {
      valid: false,
      error: `File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }
  if (!allowedMimes.has(input.mimeType.trim().toLowerCase())) {
    return { valid: false, error: `Unsupported MIME type: ${input.mimeType}` };
  }

  const ext = input.filename.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
  return { valid: true, sanitizedExt: ext || (isImage ? "png" : "wav") };
}

export function assertSafeObjectKey(key: string): void {
  if (!key || key.length > 512 || key.startsWith("/") || key.includes("..") || key.includes("\\") || key.includes("\0")) {
    throw new Error(`Unsafe storage object key: ${key}`);
  }
}

export function buildSafeObjectKey(userId: string, category: MediaCategory, ext: string, objectId: string): string {
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeId = objectId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  if (!safeUser || !safeId) {
    throw new Error("userId and objectId must contain alphanumeric characters.");
  }
  return `users/${safeUser}/${category}/${safeId}.${safeExt}`;
}

export interface StoredObjectMetadata {
  key: string;
  sizeBytes: number;
  contentType: string;
  uploadedAt: string;
}

export interface SignedUrlContract {
  url: string;
  expiresAt: string;
  method: "GET" | "PUT";
}

export interface StorageAdapter {
  readonly name: string;
  putObject(key: string, data: Uint8Array, contentType: string): Promise<StoredObjectMetadata>;
  getObject(key: string): Promise<{ data: Uint8Array; sizeBytes: number } | null>;
  deleteObject(key: string): Promise<boolean>;
  createSignedUrl(key: string, method: "GET" | "PUT", expiresInSeconds: number): Promise<SignedUrlContract>;
}

export class StorageNotConfiguredError extends Error {
  readonly statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = "StorageNotConfiguredError";
  }
}

/**
 * Real local-disk storage adapter for Mac/Linux development with root-directory jail enforcement.
 */
export class LocalDiskStorageAdapter implements StorageAdapter {
  readonly name = "local-disk";
  private readonly rootDir: string;
  private readonly baseUrl: string;

  constructor(rootDir: string, baseUrl = "http://localhost:8000/api/v1/media/local") {
    this.rootDir = path.resolve(rootDir);
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  private resolveSafePath(key: string): string {
    assertSafeObjectKey(key);
    const full = path.resolve(this.rootDir, key);
    if (!full.startsWith(this.rootDir + path.sep)) {
      throw new Error(`Path traversal rejected for key: ${key}`);
    }
    return full;
  }

  async putObject(key: string, data: Uint8Array, contentType: string): Promise<StoredObjectMetadata> {
    const target = this.resolveSafePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
    return {
      key,
      sizeBytes: data.byteLength,
      contentType,
      uploadedAt: new Date().toISOString(),
    };
  }

  async getObject(key: string): Promise<{ data: Uint8Array; sizeBytes: number } | null> {
    const target = this.resolveSafePath(key);
    try {
      const info = await stat(target);
      if (!info.isFile()) return null;
      const buf = await readFile(target);
      return { data: new Uint8Array(buf), sizeBytes: buf.byteLength };
    } catch {
      return null;
    }
  }

  async deleteObject(key: string): Promise<boolean> {
    const target = this.resolveSafePath(key);
    try {
      await unlink(target);
      return true;
    } catch {
      return false;
    }
  }

  async createSignedUrl(
    key: string,
    method: "GET" | "PUT",
    expiresInSeconds: number
  ): Promise<SignedUrlContract> {
    assertSafeObjectKey(key);
    const ttl = Math.max(30, Math.min(3600, Math.floor(expiresInSeconds)));
    const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
    return {
      url: `${this.baseUrl}/${encodeURIComponent(key)}?expires=${encodeURIComponent(expiresAt)}`,
      expiresAt,
      method,
    };
  }
}

/**
 * Interface for future S3/R2 signed adapter in TypeScript services.
 * Intentionally throws StorageNotConfiguredError until real R2 credentials/SDK signer are wired.
 */
export interface R2AdapterConfig {
  accountId: string;
  bucketName: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export class UnconfiguredR2StorageAdapter implements StorageAdapter {
  readonly name = "cloudflare-r2-unconfigured";

  async putObject(): Promise<StoredObjectMetadata> {
    throw new StorageNotConfiguredError(
      "TypeScript R2StorageAdapter is not yet wired to an S3/R2 signer. Use Python StorageService (boto3 R2) or wire AWS4 signer in Phase 4."
    );
  }
  async getObject(): Promise<{ data: Uint8Array; sizeBytes: number } | null> {
    throw new StorageNotConfiguredError("TypeScript R2StorageAdapter is not configured.");
  }
  async deleteObject(): Promise<boolean> {
    throw new StorageNotConfiguredError("TypeScript R2StorageAdapter is not configured.");
  }
  async createSignedUrl(): Promise<SignedUrlContract> {
    throw new StorageNotConfiguredError("TypeScript R2StorageAdapter is not configured.");
  }
}
