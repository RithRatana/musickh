import type {
  AIDispatchResult,
  AIJobMessage,
  AIProvider,
  AIProviderStatus,
} from "./types";

export interface RunPodConfig {
  apiKey?: string;
  workerUrl?: string;
  sharedSecret?: string;
  timeoutMs?: number;
}

/**
 * RunPod GPU Provider (Server-Side Only).
 *
 * - Never runs GPU inference inside a Cloudflare Worker HTTP request.
 * - Called asynchronously by the Cloudflare Queue consumer (Phase 1) or
 *   BullMQ/RQ worker (Phase 2).
 * - Never fakes successful AI processing when credentials or endpoints are missing.
 */
export class RunPodAIProvider implements AIProvider {
  readonly name = "runpod";
  private readonly timeoutMs: number;

  constructor(private readonly config: RunPodConfig) {
    this.timeoutMs = config.timeoutMs ?? 20_000;
  }

  private isConfigured(): boolean {
    return Boolean(this.config.apiKey && this.config.workerUrl);
  }

  async getStatus(): Promise<AIProviderStatus> {
    if (!this.isConfigured()) {
      return {
        provider: this.name,
        configured: false,
        online: false,
        reason:
          "RunPod integration is not configured. Set RUNPOD_API_KEY and RUNPOD_WORKER_URL secrets.",
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      const res = await fetch(`${this.config.workerUrl!.replace(/\/$/, "")}/health`, {
        method: "GET",
        signal: controller.signal,
      });
      return {
        provider: this.name,
        configured: true,
        online: res.ok,
        reason: res.ok ? undefined : `RunPod worker health check returned HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        provider: this.name,
        configured: true,
        online: false,
        reason: err instanceof Error ? err.message : "RunPod health check failed",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async dispatchJob(message: AIJobMessage): Promise<AIDispatchResult> {
    if (!this.isConfigured()) {
      return {
        accepted: false,
        configured: false,
        error:
          "RunPod GPU worker is not configured (missing RUNPOD_API_KEY or RUNPOD_WORKER_URL).",
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Idempotency-Key": message.idempotencyKey,
      };
      if (this.config.sharedSecret) {
        headers["X-GPU-Worker-Secret"] = this.config.sharedSecret;
      }

      const res = await fetch(`${this.config.workerUrl!.replace(/\/$/, "")}/jobs/dispatch`, {
        method: "POST",
        headers,
        body: JSON.stringify(message),
        signal: controller.signal,
      });

      if (!res.ok) {
        return {
          accepted: false,
          configured: true,
          error: `RunPod dispatch rejected with HTTP ${res.status}`,
        };
      }

      const data = (await res.json().catch(() => ({}))) as { task_id?: string };
      return {
        accepted: true,
        configured: true,
        externalTaskId: data.task_id || message.jobId,
      };
    } catch (err) {
      return {
        accepted: false,
        configured: true,
        error: err instanceof Error ? err.message : "RunPod dispatch error",
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
