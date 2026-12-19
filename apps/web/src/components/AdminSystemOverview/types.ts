export type ServiceState = "LIVE" | "STANDBY" | "UNSET" | "DOWN" | "DEGRADED";
export type DashboardTab = "flow" | "cloud" | "latency" | "incidents";
export type FlowFilter = "all" | "website" | "studio" | "admin" | "ai";

export interface GpuWorkerProbeInput {
  provider?: string | null;
  online?: boolean | null;
  activeJobs?: number | null;
  active_jobs?: number | null;
}

/**
 * Single typed selector for GPU Worker status across the global Admin topbar pill,
 * Tab 1 System Flow, Tab 2 Service Ecosystem, and Tab 4 Incidents.
 */
export function deriveGpuWorkerState(gpu?: GpuWorkerProbeInput | null): ServiceState {
  if (!gpu || gpu.online === null || gpu.online === undefined) return "UNSET";
  if (gpu.online === true) return "LIVE";
  const jobs = gpu.activeJobs ?? gpu.active_jobs ?? 0;
  if (typeof jobs === "number" && jobs > 0) return "DOWN";
  return "STANDBY";
}

const GPU_PROVIDER_DISPLAY_NAMES: Record<string, string> = {
  local_mac_mps: "Local Mac (MPS)",
  self_hosted: "Self-Hosted GPU",
  direct_tunnel: "Direct Tunnel",
  google_colab: "Google Colab",
  colab: "Google Colab",
  kaggle_gpu: "Kaggle GPU",
  kaggle: "Kaggle GPU",
  lightning_ai: "Lightning AI",
  huggingface_spaces: "HF Spaces",
  vast_ai: "Vast.ai",
  vast: "Vast.ai",
  runpod_pod: "RunPod",
  runpod: "RunPod",
  modal: "Modal",
  salad: "SaladCloud",
  io_net: "io.net",
  akash: "Akash",
  tensordock: "TensorDock",
  paperspace: "Paperspace",
  vultr: "Vultr GPU",
  linode: "Linode GPU",
  datacrunch: "DataCrunch",
  latitude: "Latitude.sh",
  lambda_labs: "Lambda Labs",
  coreweave: "CoreWeave",
  crusoe: "Crusoe",
  nebius: "Nebius AI",
  scaleway: "Scaleway",
  ovhcloud: "OVHcloud",
  together_ai: "Together AI",
  replicate: "Replicate",
  fal_ai: "fal.ai",
  aws_ec2: "AWS EC2",
  gcp_gce: "Google Cloud",
  azure_gpu: "Azure GPU",
  oracle_oci: "Oracle OCI",
  ibm_cloud: "IBM Cloud",
  alibaba_cloud: "Alibaba Cloud",
  tencent_cloud: "Tencent Cloud",
  custom: "Custom GPU",
  mock: "Mock",
};

export function formatGpuProviderName(provider?: string | null): string {
  const normalized = (provider || "").trim().toLowerCase();
  return GPU_PROVIDER_DISPLAY_NAMES[normalized] || provider?.trim() || "Colab / Vast.ai";
}

export const GPU_STATUS_SYNC_EVENT = "musickh:gpu-status";

export function buildGpuPillFromProbe(gpu?: GpuWorkerProbeInput | null): { online: boolean; label: string } | null {
  const derived = deriveGpuWorkerState(gpu);
  if (derived === "UNSET") return null;
  const online = derived === "LIVE";
  const label =
    derived === "LIVE"
      ? formatGpuProviderName(gpu?.provider)
      : derived === "DOWN"
        ? "Offline"
        : "Standby";
  return { online, label };
}

export interface ServiceItem {
  id: string;
  name: string;
  category: string;
  role: string;
  state: ServiceState;
  url: string | null;
  latencyMs: number | null;
  checkedAt: string | null;
  error: string | null;
  summary: string;
  source: string;
  metrics: Array<{ label: string; value: string }>;
  link?: string;
  group: "external" | "internal";
}

export interface ProbeLogEntry {
  id: string;
  timestamp: string;
  severity: "OK" | "WARN" | "ERR";
  service: string;
  message: string;
}

export interface SparklineSeries {
  id: string;
  name: string;
  state: ServiceState;
  points: number[];
}

export const STATE_COLORS: Record<ServiceState, string> = {
  LIVE: "#10b981",
  STANDBY: "#f59e0b",
  DEGRADED: "#f97316",
  DOWN: "#ef4444",
  UNSET: "#52525b",
};

export interface FiberColDef {
  x: number;
  labelKey: string;
}

export interface FiberNodeDef {
  id: string;
  serviceId: string;
  col: number;
  y: number;
  title: string;
  subtitle: string;
  filters: FlowFilter[];
}

export interface FiberEdgeDef {
  from: string;
  to: string;
  busX: number;
}

export const FIBER_NW = 184;
export const FIBER_NH = 60;

export const FIBER_COLS: FiberColDef[] = [
  { x: 24, labelKey: "serverStatus.flow.layers.l01Title" },
  { x: 268, labelKey: "serverStatus.flow.layers.l02Title" },
  { x: 526, labelKey: "serverStatus.flow.layers.l03Title" },
  { x: 778, labelKey: "serverStatus.flow.layers.l04Title" },
  { x: 1032, labelKey: "serverStatus.flow.layers.l05Title" },
];

export const FIBER_NODES: FiberNodeDef[] = [
  { id: "cf", serviceId: "cloudflare-edge", col: 0, y: 235, title: "Cloudflare Edge", subtitle: "DNS · WAF · Rate Limit", filters: ["website", "studio", "admin", "ai"] },

  { id: "web", serviceId: "website", col: 1, y: 82, title: "Public Website", subtitle: "musickh.com", filters: ["website"] },
  { id: "auth", serviceId: "app-site", col: 1, y: 184, title: "Public App & Auth", subtitle: "app.musickh.com", filters: ["website", "studio", "admin"] },
  { id: "studio", serviceId: "studio-site", col: 1, y: 286, title: "AI Studio", subtitle: "studio.musickh.com", filters: ["studio", "ai"] },
  { id: "admin", serviceId: "admin-site", col: 1, y: 388, title: "Admin Console", subtitle: "admin.musickh.com", filters: ["admin"] },

  { id: "fastapi", serviceId: "fastapi-api", col: 2, y: 170, title: "FastAPI Gateway", subtitle: "api.musickh.com", filters: ["website", "studio", "ai"] },
  { id: "java", serviceId: "java-admin", col: 2, y: 315, title: "Java Admin Service", subtitle: "admin-service · JVM", filters: ["admin"] },

  { id: "pg", serviceId: "customer-neon", col: 3, y: 118, title: "Neon PostgreSQL", subtitle: "Customer & Admin DB", filters: ["website", "studio", "admin"] },
  { id: "redis", serviceId: "redis-queue", col: 3, y: 235, title: "Redis Job Queue", subtitle: "redis:7-alpine", filters: ["studio", "ai", "admin"] },
  { id: "r2", serviceId: "r2-storage", col: 3, y: 352, title: "Cloudflare R2", subtitle: "Audio & .pth/.index", filters: ["studio", "ai"] },

  { id: "music", serviceId: "ai-music", col: 4, y: 58, title: "AI Music", subtitle: "ACE-Step", filters: ["studio", "ai"] },
  { id: "cover", serviceId: "ai-cover", col: 4, y: 146, title: "AI Song Cover", subtitle: "SoulX / RVC v2", filters: ["studio", "ai"] },
  { id: "stem", serviceId: "stem-splitter", col: 4, y: 234, title: "Stem Splitter", subtitle: "BS-RoFormer / Demucs", filters: ["studio", "ai"] },
  { id: "dsp", serviceId: "browser-tools", col: 4, y: 322, title: "Audio Tools", subtitle: "Mix · BPM · Pitch", filters: ["studio"] },
  { id: "gpu", serviceId: "gpu-worker", col: 4, y: 410, title: "GPU Worker", subtitle: "Google Colab · Tesla T4", filters: ["studio", "ai"] },
];

export const FIBER_EDGES: FiberEdgeDef[] = [
  { from: "cf", to: "web", busX: 236 },
  { from: "cf", to: "auth", busX: 236 },
  { from: "cf", to: "studio", busX: 236 },
  { from: "cf", to: "admin", busX: 236 },

  { from: "web", to: "fastapi", busX: 486 },
  { from: "auth", to: "fastapi", busX: 486 },
  { from: "studio", to: "fastapi", busX: 486 },
  { from: "admin", to: "java", busX: 498 },

  { from: "fastapi", to: "pg", busX: 740 },
  { from: "fastapi", to: "redis", busX: 740 },
  { from: "fastapi", to: "r2", busX: 740 },
  { from: "java", to: "pg", busX: 754 },
  { from: "java", to: "redis", busX: 754 },

  { from: "redis", to: "music", busX: 992 },
  { from: "redis", to: "cover", busX: 992 },
  { from: "redis", to: "stem", busX: 992 },
  { from: "redis", to: "gpu", busX: 992 },
  { from: "r2", to: "gpu", busX: 1006 },
];

export function displayNum(value: number | null, digits = 1): string {
  return value === null ? "—" : value.toLocaleString(undefined, { maximumFractionDigits: digits });
}

export function formatTimestamp(value: string | null, locale: string, notCheckedLabel: string): string {
  if (!value) return notCheckedLabel;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return notCheckedLabel;
  return date.toLocaleString(locale === "km" ? "km-KH" : "en-US", {
    hour12: false,
    dateStyle: "medium",
    timeStyle: "medium",
  });
}
