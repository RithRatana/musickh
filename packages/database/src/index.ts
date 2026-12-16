/**
 * @musickh/database — Server-only database connection lifecycle, Prisma-compatible client adapter,
 * and canonical 23-table service ownership registry for Neon PostgreSQL.
 *
 * Safety rules:
 * - Never executes destructive DDL or `prisma migrate reset`.
 * - Preserves existing Alembic migrations and Neon PostgreSQL schema.
 * - Enforces single-service write ownership over each table.
 */

import type { ServiceName } from "../../types/src/index.ts";

export function assertServerRuntime(): void {
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    throw new Error("@musickh/database is server-only and cannot be imported in browser bundles.");
  }
}

export const DATABASE_TABLE_OWNERSHIP: Readonly<Record<string, ServiceName>> = Object.freeze({
  users: "identity",
  sessions: "identity",
  accounts: "identity",
  user_profiles: "user",
  projects: "user",
  songs: "music",
  generation_jobs: "generation",
  conversion_jobs: "generation",
  separation_jobs: "generation",
  processing_events: "generation",
  voice_models: "ai_model",
  voice_model_authorizations: "ai_model",
  uploaded_files: "media",
  generated_files: "media",
  audio_stems: "media",
  notifications: "notification",
  credits: "billing",
  credit_transactions: "billing",
  plans: "billing",
  subscriptions: "billing",
  payments: "billing",
  audit_logs: "admin",
  system_settings: "admin",
  abuse_reports: "admin",
});

export class TableOwnershipViolationError extends Error {
  constructor(service: ServiceName, table: string, owner: ServiceName | undefined) {
    super(
      owner
        ? `Service '${service}' cannot write to table '${table}' (owned by '${owner}').`
        : `Unknown table '${table}' is not registered in DATABASE_TABLE_OWNERSHIP.`
    );
    this.name = "TableOwnershipViolationError";
  }
}

export function assertTableWriteOwnership(service: ServiceName, tableName: string): void {
  const owner = DATABASE_TABLE_OWNERSHIP[tableName];
  if (owner !== service) {
    throw new TableOwnershipViolationError(service, tableName, owner);
  }
}

/**
 * Minimal Prisma 7 / SQL client contract so services depend on a clean lifecycle interface
 * rather than raw global connection state.
 */
export interface PrismaLikeClient {
  $connect(): Promise<void>;
  $disconnect(): Promise<void>;
  $queryRawUnsafe?(query: string): Promise<unknown>;
  $transaction?<T>(fn: (tx: unknown) => Promise<T>): Promise<T>;
}

export interface DatabaseHealth {
  connected: boolean;
  latencyMs: number;
  error?: string;
}

export class DatabaseLifecycleManager<TClient extends PrismaLikeClient = PrismaLikeClient> {
  private connected = false;
  private readonly client: TClient;

  constructor(client: TClient) {
    assertServerRuntime();
    this.client = client;
  }

  getClient(): TClient {
    assertServerRuntime();
    return this.client;
  }

  async connect(): Promise<void> {
    assertServerRuntime();
    if (this.connected) return;
    await this.client.$connect();
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    if (!this.connected) return;
    await this.client.$disconnect();
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }

  async healthCheck(): Promise<DatabaseHealth> {
    const start = Date.now();
    try {
      await this.connect();
      if (this.client.$queryRawUnsafe) {
        await this.client.$queryRawUnsafe("SELECT 1");
      }
      return { connected: true, latencyMs: Date.now() - start };
    } catch (err) {
      return {
        connected: false,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async withTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    await this.connect();
    if (!this.client.$transaction) {
      return fn(this.client);
    }
    return this.client.$transaction(fn);
  }
}

export function createDatabaseManager<TClient extends PrismaLikeClient>(
  client: TClient
): DatabaseLifecycleManager<TClient> {
  return new DatabaseLifecycleManager(client);
}
