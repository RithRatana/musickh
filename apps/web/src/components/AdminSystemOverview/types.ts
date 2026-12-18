import type { LucideIcon } from "lucide-react";

export type ServiceState = "LIVE" | "STANDBY" | "UNSET" | "DOWN" | "DEGRADED";
export type DashboardTab = "flow" | "cloud" | "latency" | "incidents";
export type FlowFilter = "all" | "website" | "studio" | "admin" | "ai";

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

export interface FlowNodeDef {
  serviceId: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  filters: FlowFilter[];
}

export interface FlowLayerDef {
  number: string;
  titleKey: string;
  descKey: string;
  nodes: FlowNodeDef[];
}

export interface FlowEdgeDef {
  from: string;
  to: string;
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

export const FLOW_EDGES: FlowEdgeDef[] = [
  // Layer 01 -> Layer 02
  { from: "cloudflare-edge", to: "fastapi-api" },
  { from: "website", to: "fastapi-api" },
  { from: "app-site", to: "fastapi-api" },
  { from: "studio-site", to: "fastapi-api" },
  { from: "admin-site", to: "java-admin" },
  // Layer 02 -> Layer 03
  { from: "fastapi-api", to: "customer-neon" },
  { from: "fastapi-api", to: "redis-queue" },
  { from: "fastapi-api", to: "r2-storage" },
  { from: "java-admin", to: "admin-neon" },
  { from: "java-admin", to: "admin-redis" },
  // Layer 03 -> Layer 04
  { from: "redis-queue", to: "ai-music" },
  { from: "redis-queue", to: "ai-cover" },
  { from: "redis-queue", to: "stem-splitter" },
  { from: "r2-storage", to: "ai-lyrics" },
  { from: "r2-storage", to: "ai-video" },
  { from: "customer-neon", to: "browser-tools" },
  // Layer 04 -> Layer 05
  { from: "ai-music", to: "gpu-worker" },
  { from: "ai-cover", to: "gpu-worker" },
  { from: "stem-splitter", to: "gpu-worker" },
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
