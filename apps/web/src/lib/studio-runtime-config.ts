import { apiFetch } from "@/lib/api";

export interface StudioToolPolicy {
  availability: "enabled" | "disabled" | "coming_soon";
  enabled: boolean;
  maintenance: boolean;
  credit_cost: number;
  max_duration_seconds: number;
  default_engine: string;
  allowed_roles: string[];
}

export interface StudioRuntimeConfig {
  maintenance_mode: boolean;
  maintenance_message: string;
  max_upload_mb: number;
  max_concurrent_jobs: number;
  feature_flags: Record<string, boolean>;
  tools: Record<string, StudioToolPolicy>;
}

export interface StudioRuntimeConfigResponse {
  version: number;
  updated_at: string | null;
  config: StudioRuntimeConfig;
}

export interface StudioPlanItem {
  id: string;
  name: string;
  slug: string;
  monthly_credits: number;
  price_usd: number;
  max_concurrent_jobs: number;
  features: Record<string, unknown>;
}

export interface StudioPlansResponse {
  active_subscription: {
    id: string;
    status: string;
    plan_slug: string | null;
    plan_name: string | null;
    monthly_credits: number;
    max_concurrent_jobs: number;
    current_period_end: string | null;
  } | null;
  plans: StudioPlanItem[];
}

let cachedConfig: StudioRuntimeConfigResponse | null = null;
let cachedExpiresAt = 0;
let inflightConfigPromise: Promise<StudioRuntimeConfigResponse | null> | null = null;

export function getCachedStudioRuntimeConfig(): StudioRuntimeConfig | null {
  return cachedConfig?.config ?? null;
}

export async function fetchStudioRuntimeConfig(force = false): Promise<StudioRuntimeConfigResponse | null> {
  const now = Date.now();
  if (!force && cachedConfig && now < cachedExpiresAt) {
    return cachedConfig;
  }
  if (!force && inflightConfigPromise) {
    return inflightConfigPromise;
  }
  inflightConfigPromise = apiFetch<StudioRuntimeConfigResponse>("/studio/runtime-config")
    .then((res) => {
      if (res && res.config) {
        cachedConfig = res;
        cachedExpiresAt = Date.now() + 180_000;
        return res;
      }
      return cachedConfig;
    })
    .catch(() => cachedConfig)
    .finally(() => {
      inflightConfigPromise = null;
    });
  return inflightConfigPromise;
}
