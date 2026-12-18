"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  Cloud,
  Cpu,
  Database,
  ExternalLink,
  Globe2,
  HardDrive,
  Layers,
  LoaderCircle,
  Maximize2,
  Mic2,
  Minimize2,
  RefreshCw,
  Server,
  Shield,
  Sparkles,
  Workflow,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { getApiBase } from "@/lib/api";

type ServiceState = "LIVE" | "STANDBY" | "UNSET" | "DOWN" | "DEGRADED";
type DashboardTab = "flow" | "cloud" | "latency" | "incidents";
type FlowFilter = "all" | "website" | "studio" | "admin" | "ai";
type JsonRecord = Record<string, unknown>;

interface ApiResult<T> {
  value: T | null;
  status: number | null;
  latencyMs: number | null;
  checkedAt: string | null;
  error: string | null;
}

interface DatabasePayload {
  connected?: boolean;
  database?: string;
  dialect?: string;
  public_tables_count?: number;
  tables_count?: number;
  query_latency_ms?: number;
  cache_hit?: boolean;
  checked_at?: string;
}

interface ResourcePayload {
  cpu_count?: number;
  load_avg_1m?: number;
  host_memory_used_percent?: number;
  memory_used_percent?: number;
  disk_used_percent?: number;
  java_version?: string;
  uptime_seconds?: number;
  platform?: string;
  checked_at?: string;
}

interface IntegrationItem {
  name?: string;
  configured?: boolean;
  mode?: string;
  status?: string;
}

interface SettingsPayload {
  integrations?: IntegrationItem[];
}

interface ProviderItem {
  slug?: string;
  name?: string;
  provider_kind?: string;
  default_model_id?: string;
  enabled?: boolean;
  status?: string;
}

interface ProviderPayload {
  items?: ProviderItem[];
}

interface StudioPayload {
  config?: {
    maintenance_mode?: boolean;
    maintenance_message?: string;
  };
}

interface HttpProbe {
  url: string;
  method: "HEAD" | "GET";
  status: Exclude<ServiceState, "STANDBY" | "UNSET">;
  httpStatus: number | null;
  latencyMs: number | null;
  checkedAt: string;
  error: string | null;
  viaCloudflare: boolean;
  viaVercel: boolean;
}

interface ReadinessDetails {
  database: boolean | null;
  databaseLatencyMs: number | null;
  redis: boolean | null;
  redisLatencyMs: number | null;
  gpuWorker: {
    provider: string | null;
    online: boolean | null;
    activeJobs: number | null;
  };
}

interface SystemProbes {
  checkedAt: string;
  hosting?: {
    vercelConfigured?: boolean;
  };
  services: {
    website: HttpProbe;
    app: HttpProbe;
    studio: HttpProbe;
    admin: HttpProbe;
    api: HttpProbe;
    apiReadiness: {
      probe: HttpProbe;
      details: ReadinessDetails;
    };
  };
}

interface Telemetry {
  database: ApiResult<DatabasePayload>;
  resources: ApiResult<ResourcePayload>;
  studio: ApiResult<StudioPayload>;
  settings: ApiResult<SettingsPayload>;
  providers: ApiResult<ProviderPayload>;
  probes: ApiResult<SystemProbes>;
}

interface ServiceItem {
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

interface FlowNode {
  serviceId: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  filters: FlowFilter[];
}

const API_PATHS = {
  database: "/admin/extended/database-health",
  resources: "/admin/extended/system-resources",
  studio: "/admin/control-plane/config",
  settings: "/admin/settings",
  providers: "/admin/ai/providers",
} as const;

const FLOW_FILTERS: Array<{ id: FlowFilter; labelEn: string; labelKm: string; icon: LucideIcon }> = [
  { id: "all", labelEn: "All", labelKm: "ទាំងអស់", icon: Layers },
  { id: "website", labelEn: "Website", labelKm: "គេហទំព័រ", icon: Globe2 },
  { id: "studio", labelEn: "Studio", labelKm: "ស្ទូឌីយោ", icon: Sparkles },
  { id: "admin", labelEn: "Admin", labelKm: "អ្នកគ្រប់គ្រង", icon: Shield },
  { id: "ai", labelEn: "AI & GPU", labelKm: "AI និង GPU", icon: Cpu },
];

const FLOW_LAYERS = [
  {
    number: "01",
    title: "Edge & Frontends",
    description: "Public entry points and edge delivery",
    connector: ["website", "studio", "admin", "ai"] as FlowFilter[],
    nodes: [
      { serviceId: "cloudflare-edge", title: "Cloudflare Edge", subtitle: "DNS · WAF · Rate Limits", icon: Shield, filters: ["website", "studio", "admin", "ai"] },
      { serviceId: "website", title: "Public Website", subtitle: "musickh.com", icon: Globe2, filters: ["website"] },
      { serviceId: "app-site", title: "Public App & Auth", subtitle: "app.musickh.com", icon: Globe2, filters: ["website"] },
      { serviceId: "studio-site", title: "AI Studio", subtitle: "studio.musickh.com", icon: Sparkles, filters: ["studio"] },
      { serviceId: "admin-site", title: "Admin Console", subtitle: "admin.musickh.com", icon: Workflow, filters: ["admin"] },
    ],
  },
  {
    number: "02",
    title: "Contabo VPS · API & Control Plane",
    description: "Host telemetry is measured by the Java Admin Service",
    connector: ["website", "studio", "admin", "ai"] as FlowFilter[],
    nodes: [
      { serviceId: "fastapi-api", title: "FastAPI Backend Gateway", subtitle: "api.musickh.com", icon: Server, filters: ["website", "studio", "ai"] },
      { serviceId: "java-admin", title: "Java Admin Service", subtitle: "Java runtime · JVM · uptime", icon: Cpu, filters: ["admin"] },
    ],
  },
  {
    number: "03",
    title: "Data, Queue & Storage",
    description: "Customer data plane and isolated Admin control-plane data",
    connector: ["studio", "admin", "ai"] as FlowFilter[],
    nodes: [
      { serviceId: "customer-neon", title: "Neon PostgreSQL", subtitle: "Customer DB readiness probe", icon: Database, filters: ["website", "studio", "ai"] },
      { serviceId: "admin-neon", title: "Admin PostgreSQL", subtitle: "Isolated Admin DB · table count", icon: Database, filters: ["admin"] },
      { serviceId: "redis-queue", title: "Redis Job Queue", subtitle: "Customer API Redis ping", icon: Layers, filters: ["studio", "ai"] },
      { serviceId: "admin-redis", title: "Admin Redis", subtitle: "Control-plane cache & rate limiter", icon: Layers, filters: ["admin"] },
      { serviceId: "r2-storage", title: "Cloudflare R2", subtitle: "Audio outputs & authorized models", icon: HardDrive, filters: ["studio", "ai"] },
    ],
  },
  {
    number: "04",
    title: "AI Pipelines & Studio Tools",
    description: "Inference availability is not inferred from configuration alone",
    connector: ["studio", "ai"] as FlowFilter[],
    nodes: [
      { serviceId: "ai-music", title: "AI Music · ACE-Step", subtitle: "Music generation pipeline", icon: Sparkles, filters: ["studio", "ai"] },
      { serviceId: "ai-cover", title: "AI Song Cover", subtitle: "SoulX-Singer-SVC · RVC v2 · RMVPE", icon: Mic2, filters: ["studio", "ai"] },
      { serviceId: "stem-splitter", title: "Stem Splitter", subtitle: "BS-RoFormer · Demucs fallback", icon: Layers, filters: ["studio", "ai"] },
      { serviceId: "ai-lyrics", title: "AI Lyrics", subtitle: "Provider health not directly probed", icon: Workflow, filters: ["studio", "ai"] },
      { serviceId: "ai-video", title: "AI Video", subtitle: "Provider health not directly probed", icon: Activity, filters: ["studio", "ai"] },
      { serviceId: "browser-tools", title: "Browser Audio Tools", subtitle: "Mix · BPM · Pitch · Converter", icon: Activity, filters: ["studio"] },
    ],
  },
  {
    number: "05",
    title: "On-Demand GPU Worker",
    description: "Vast.ai / Colab · one job at a time · Tesla T4",
    connector: ["ai"] as FlowFilter[],
    nodes: [
      { serviceId: "gpu-worker", title: "GPU Worker", subtitle: "Standby when no active jobs", icon: Cpu, filters: ["ai"] },
    ],
  },
] satisfies Array<{
  number: string;
  title: string;
  description: string;
  connector: FlowFilter[];
  nodes: FlowNode[];
}>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown, fallback = "—"): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function numberValue(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

function displayNumber(value: number | null, digits = 1): string {
  return value === null ? "—" : value.toLocaleString(undefined, { maximumFractionDigits: digits });
}

function formatTime(value: string | null, locale: string): string {
  if (!value) return "Not checked";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Not checked";
  return date.toLocaleString(locale === "km" ? "km-KH" : "en-US", {
    hour12: false,
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

function checkedAtOf(result?: ApiResult<unknown>, value?: string): string | null {
  return value || result?.checkedAt || null;
}

function stateFromApi(result: ApiResult<unknown> | undefined): ServiceState {
  if (!result) return "UNSET";
  if (result.status !== null && result.status >= 200 && result.status < 300) return "LIVE";
  if (result.status === 401 || result.status === 403) return "UNSET";
  if (result.status === 503 && /disabled|not configured|unavailable/i.test(result.error || "")) return "UNSET";
  if (result.status === null) return result.error ? "DOWN" : "UNSET";
  return result.status >= 500 ? "DOWN" : "DEGRADED";
}

function booleanState(value: boolean | null | undefined): ServiceState {
  if (value === true) return "LIVE";
  if (value === false) return "DOWN";
  return "UNSET";
}

function integration(settings: SettingsPayload | null, keyword: string): IntegrationItem | undefined {
  return settings?.integrations?.find((item) => item.name?.toLowerCase().includes(keyword.toLowerCase()));
}

function formatProviderName(provider: ProviderItem, index: number): string {
  const rawName = stringValue(provider.slug, stringValue(provider.name, `AI provider ${index + 1}`));
  const normalized = rawName.toLowerCase().replace(/[_-]+/g, " ").trim();
  if (normalized.includes("gemini")) return "Google Gemini";
  if (normalized.includes("google")) return "Google";
  return normalized.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function StatusBadge({ state }: { state: ServiceState }) {
  const styles: Record<ServiceState, string> = {
    LIVE: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
    STANDBY: "border-amber-400/20 bg-amber-400/10 text-amber-200",
    UNSET: "border-white/[0.08] bg-white/[0.04] text-zinc-400",
    DOWN: "border-rose-400/20 bg-rose-400/10 text-rose-300",
    DEGRADED: "border-orange-400/20 bg-orange-400/10 text-orange-200",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] ${styles[state]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${state === "LIVE" ? "bg-emerald-400" : state === "STANDBY" ? "bg-amber-300" : state === "DOWN" ? "bg-rose-400" : state === "DEGRADED" ? "bg-orange-300" : "bg-zinc-500"}`} />
      {state}
    </span>
  );
}

function MetricBar({
  label,
  value,
  percent,
  tone,
}: {
  label: string;
  value: string;
  percent: number | null;
  tone: string;
}) {
  return (
    <div className="space-y-2 rounded-xl border border-white/[0.06] bg-[#0c0c14] p-3.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-zinc-400">{label}</span>
        <span className="font-mono tabular-nums text-zinc-100">{value}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        {percent !== null && <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />}
      </div>
    </div>
  );
}

function FlowNodeCard({
  node,
  item,
  selected,
  dimmed,
  onSelect,
}: {
  node: FlowNode;
  item: ServiceItem;
  selected: boolean;
  dimmed: boolean;
  onSelect: () => void;
}) {
  const Icon = node.icon;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`min-w-0 rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:border-fuchsia-300/30 hover:bg-white/[0.04] ${
        selected ? "border-fuchsia-400/40 bg-fuchsia-400/[0.07]" : "border-white/[0.06] bg-[#10101a]"
      } ${dimmed ? "opacity-35" : "opacity-100"}`}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 rounded-lg border border-white/[0.06] bg-white/[0.03] p-2 text-fuchsia-200">
            <Icon className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-zinc-100">{node.title}</span>
            <span className="mt-1 block truncate text-[10px] text-zinc-500">{node.subtitle}</span>
          </span>
        </div>
        <StatusBadge state={item.state} />
      </div>
      <div className="mt-3 space-y-1 border-t border-white/[0.05] pt-2 text-[10px]">
        <div className="flex items-center justify-between gap-2 text-zinc-400">
          <span>Latency</span>
          <span className="font-mono tabular-nums text-zinc-200">
            {item.latencyMs === null ? "—" : `${displayNumber(item.latencyMs, 2)} ms`}
          </span>
        </div>
        <p className="line-clamp-2 leading-4 text-zinc-500">{item.error || item.summary}</p>
      </div>
    </button>
  );
}

function CloudServiceCard({
  item,
  checkedLabel,
  locale,
  onSelect,
}: {
  item: ServiceItem;
  checkedLabel: string;
  locale: string;
  onSelect: () => void;
}) {
  return (
    <div className="group min-w-0 rounded-xl border border-white/[0.06] bg-[#10101a] p-4 transition hover:-translate-y-0.5 hover:border-fuchsia-300/20 hover:bg-[#141420]">
      <button type="button" onClick={onSelect} className="w-full text-left">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-fuchsia-200/80">{item.category}</span>
            <h3 className="mt-1 truncate text-sm font-bold text-white">{item.name}</h3>
          </div>
          <StatusBadge state={item.state} />
        </div>
        <p className="mt-2 min-h-9 text-xs leading-5 text-zinc-400">{item.role}</p>
        <p className="mt-2 min-h-8 text-[11px] leading-4 text-zinc-500">{item.summary}</p>
      </button>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-3 text-[10px] text-zinc-500">
        <span className="font-mono tabular-nums">{item.latencyMs === null ? "— ms" : `${displayNumber(item.latencyMs, 2)} ms`}</span>
        <span className="font-mono tabular-nums">{checkedLabel} {formatTime(item.checkedAt, locale)}</span>
        {item.link && (
          <a
            href={item.link}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${item.name}`}
            className="inline-flex items-center gap-1 text-fuchsia-200 hover:text-white"
          >
            Open <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}

export function AdminSystemOverviewView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const [tab, setTab] = useState<DashboardTab>("flow");
  const [filter, setFilter] = useState<FlowFilter>("all");
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [secondsSinceCheck, setSecondsSinceCheck] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const loadInFlight = useRef(false);

  const timedJson = useCallback(async <T,>(url: string, useApiBase = true): Promise<ApiResult<T>> => {
    const startedAt = performance.now();
    const checkedAt = new Date().toISOString();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(useApiBase ? `${getApiBase()}${url}` : url, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json", "Accept-Language": locale },
        signal: controller.signal,
      });
      const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
      const body: unknown = await response.json().catch(() => null);
      const bodyRecord = isRecord(body) ? body : {};
      if (!response.ok) {
        const message = bodyRecord.detail ?? bodyRecord.message ?? `HTTP ${response.status}`;
        return {
          value: null,
          status: response.status,
          latencyMs,
          checkedAt,
          error: String(message),
        };
      }
      return {
        value: body as T,
        status: response.status,
        latencyMs,
        checkedAt,
        error: null,
      };
    } catch (error) {
      return {
        value: null,
        status: null,
        latencyMs: null,
        checkedAt,
        error: error instanceof Error ? error.message : "Request failed",
      };
    } finally {
      clearTimeout(timeout);
    }
  }, [locale]);

  const load = useCallback(async (silent = false) => {
    if (loadInFlight.current) return;
    loadInFlight.current = true;
    if (!silent) setLoading(true);
    try {
      const [database, resources, studio, settings, providers, probes] = await Promise.all([
        timedJson<DatabasePayload>(API_PATHS.database),
        timedJson<ResourcePayload>(API_PATHS.resources),
        timedJson<StudioPayload>(API_PATHS.studio),
        timedJson<SettingsPayload>(API_PATHS.settings),
        timedJson<ProviderPayload>(API_PATHS.providers),
        timedJson<SystemProbes>("/api/admin/system-probes", false),
      ]);
      setTelemetry({ database, resources, studio, settings, providers, probes });
      setSecondsSinceCheck(0);
    } finally {
      loadInFlight.current = false;
      if (!silent) setLoading(false);
    }
  }, [timedJson]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => setSecondsSinceCheck((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => void load(true), 15_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, load]);

  useEffect(() => {
    if (!fullscreen && !selectedServiceId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (selectedServiceId) setSelectedServiceId(null);
      else if (fullscreen) setFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen, selectedServiceId]);

  const db = telemetry?.database.value ?? null;
  const resources = telemetry?.resources.value ?? null;
  const settings = telemetry?.settings.value ?? null;
  const probes = telemetry?.probes.value ?? null;
  const external = probes?.services;
  const readiness = external?.apiReadiness.details;
  const apiProbe = external?.api ?? null;
  const websiteProbe = external?.website ?? null;
  const appProbe = external?.app ?? null;
  const studioProbe = external?.studio ?? null;
  const adminProbe = external?.admin ?? null;
  const dbResultState = stateFromApi(telemetry?.database);
  const resourceResultState = stateFromApi(telemetry?.resources);
  const javaRuntime = stringValue(resources?.java_version, "");
  const javaAdminState = resourceResultState === "LIVE" && javaRuntime ? "LIVE" : resourceResultState;
  const maintenanceMode = telemetry?.studio.value?.config?.maintenance_mode === true;
  const r2Integration = integration(settings, "r2");
  const adminRedisIntegration = integration(settings, "admin redis");
  const r2Configured = r2Integration?.configured === true;
  const adminRedisState = adminRedisIntegration?.status === "online"
    ? "LIVE"
    : adminRedisIntegration?.status === "offline"
      ? "DOWN"
      : "UNSET";
  const customerDatabaseState = booleanState(readiness?.database);
  const customerRedisState = booleanState(readiness?.redis);
  const activeGpuJobs = readiness?.gpuWorker.activeJobs ?? null;
  const gpuState: ServiceState = readiness?.gpuWorker.online === true
    ? "LIVE"
    : readiness?.gpuWorker.online === false && activeGpuJobs === 0
      ? "STANDBY"
      : readiness?.gpuWorker.online === false && activeGpuJobs !== null && activeGpuJobs > 0
        ? "DOWN"
        : "UNSET";
  const publicDomains = [websiteProbe, appProbe, studioProbe, adminProbe].filter((probe): probe is HttpProbe => probe !== null);
  const cloudflareProbe = publicDomains.find((probe) => probe.viaCloudflare) ?? null;
  const vercelProbe = publicDomains.find((probe) => probe.viaVercel) ?? null;
  const cloudflareState: ServiceState = cloudflareProbe ? "LIVE" : "UNSET";
  const vercelState: ServiceState = probes?.hosting?.vercelConfigured && vercelProbe ? "LIVE" : "UNSET";
  const apiState: ServiceState = apiProbe?.status ?? "UNSET";
  const studioState: ServiceState = maintenanceMode && studioProbe?.status === "LIVE"
    ? "DEGRADED"
    : studioProbe?.status ?? "UNSET";
  const neonSignals = [
    customerDatabaseState,
    db?.connected === true ? "LIVE" : db?.connected === false ? "DOWN" : "UNSET",
  ];
  const neonLiveSignals = neonSignals.filter((state) => state === "LIVE").length;
  const neonDownSignals = neonSignals.filter((state) => state === "DOWN").length;
  const neonProviderState: ServiceState = neonLiveSignals === 2
    ? "LIVE"
    : neonLiveSignals > 0
      ? "DEGRADED"
      : neonDownSignals > 0
        ? "DOWN"
        : "UNSET";
  const gpuRuntimeLabel = readiness?.gpuWorker.provider
    ? `Backend reports ${readiness.gpuWorker.provider}`
    : "Provider not reported";

  const serviceItems: ServiceItem[] = useMemo(() => {
    const probeService = (
      id: string,
      name: string,
      category: string,
      role: string,
      probe: HttpProbe | null,
      source: string,
      group: ServiceItem["group"] = "internal"
    ): ServiceItem => ({
      id,
      name,
      category,
      role,
      state: probe?.status ?? "UNSET",
      url: probe?.url ?? null,
      latencyMs: probe?.latencyMs ?? null,
      checkedAt: probe?.checkedAt ?? null,
      error: probe?.error ?? null,
      summary: probe?.error || (probe ? `${probe.method} probe · HTTP ${probe.httpStatus ?? "—"}` : "No direct probe result"),
      source,
      metrics: [
        { label: "HTTP status", value: probe?.httpStatus === null || probe?.httpStatus === undefined ? "—" : String(probe.httpStatus) },
        { label: "Probe method", value: probe?.method ?? "—" },
      ],
      group,
    });

    const website = probeService("website", "Public Website", "Frontend hosting", "Public site · musickh.com", websiteProbe, "Server-side HEAD/GET probe", "external");
    const appSite = probeService("app-site", "Public App & Authentication", "Frontend hosting", "Public app · app.musickh.com", appProbe, "Server-side HEAD/GET probe", "external");
    const studioSite = probeService("studio-site", "AI Studio", "Frontend hosting", "Studio · studio.musickh.com", studioProbe, "Server-side HEAD/GET probe", "external");
    if (maintenanceMode && studioSite.state === "LIVE") {
      studioSite.state = "DEGRADED";
      studioSite.summary = "Studio responds, but maintenance mode is enabled";
    }
    const adminSite = probeService("admin-site", "Admin Console", "Frontend hosting", "Admin · admin.musickh.com", adminProbe, "Server-side HEAD/GET probe", "external");
    const fastapi = probeService("fastapi-api", "FastAPI Backend Gateway", "Internal service", "Python API · api.musickh.com", apiProbe, "Server-side GET /api/v1/health");
    const javaAdmin: ServiceItem = {
      id: "java-admin",
      name: "Java Admin Service",
      category: "Internal service",
      role: "Admin control plane · Java runtime and host telemetry",
      state: javaAdminState,
      url: `${getApiBase()}/admin/extended/system-resources`,
      latencyMs: telemetry?.resources.latencyMs ?? null,
      checkedAt: checkedAtOf(telemetry?.resources, resources?.checked_at),
      error: telemetry?.resources.error ?? null,
      summary: javaRuntime ? `Java ${javaRuntime} responding` : telemetry?.resources.error || "Java runtime details unavailable",
      source: "Authenticated Admin system-resources endpoint",
      metrics: [
        { label: "Java runtime", value: javaRuntime ? `Java ${javaRuntime}` : "UNSET" },
        { label: "CPU count", value: resources?.cpu_count == null ? "—" : String(resources.cpu_count) },
        { label: "Load average · 1m", value: resources?.load_avg_1m == null ? "UNSET" : displayNumber(numberValue(resources.load_avg_1m), 2) },
        { label: "JVM heap used", value: resources?.memory_used_percent == null ? "UNSET" : `${displayNumber(numberValue(resources.memory_used_percent))}%` },
        { label: "Host RAM used", value: resources?.host_memory_used_percent == null ? "UNSET" : `${displayNumber(numberValue(resources.host_memory_used_percent))}%` },
        { label: "Root filesystem used", value: resources?.disk_used_percent == null ? "UNSET" : `${displayNumber(numberValue(resources.disk_used_percent))}%` },
        { label: "Host uptime", value: resources?.uptime_seconds == null ? "UNSET" : `${displayNumber(numberValue(resources.uptime_seconds), 0)} s` },
      ],
      group: "internal",
    };
    const customerNeon: ServiceItem = {
      id: "customer-neon",
      name: "Neon PostgreSQL · Customer",
      category: "Database",
      role: "Customer API database readiness and SELECT 1 latency",
      state: customerDatabaseState,
      url: "https://api.musickh.com/api/v1/health/ready",
      latencyMs: readiness?.databaseLatencyMs ?? null,
      checkedAt: external?.apiReadiness.probe.checkedAt ?? null,
      error: readiness?.database === false ? "Customer database readiness query failed" : external?.apiReadiness.probe.error ?? null,
      summary: readiness?.database === true ? "Live SELECT 1 check from the Customer API" : readiness?.database === false ? "Customer database check failed" : "Customer database readiness is not reported",
      source: "Customer API /health/ready database probe",
      metrics: [
        { label: "Database query", value: readiness?.database === true ? "LIVE" : readiness?.database === false ? "DOWN" : "UNSET" },
        { label: "SELECT 1 latency", value: readiness?.databaseLatencyMs == null ? "—" : `${displayNumber(readiness.databaseLatencyMs, 2)} ms` },
        { label: "Health endpoint RTT", value: external?.apiReadiness.probe.latencyMs == null ? "—" : `${displayNumber(external.apiReadiness.probe.latencyMs, 2)} ms` },
      ],
      group: "internal",
    };
    const adminNeon: ServiceItem = {
      id: "admin-neon",
      name: "Neon PostgreSQL · Isolated Admin DB",
      category: "Database",
      role: "Dedicated Admin database · separate from Customer data",
      state: db?.connected === true ? "LIVE" : db?.connected === false ? "DOWN" : dbResultState,
      url: `${getApiBase()}${API_PATHS.database}`,
      latencyMs: numberValue(db?.query_latency_ms) ?? null,
      checkedAt: checkedAtOf(telemetry?.database, db?.checked_at),
      error: db?.connected === false ? "Admin database query failed" : telemetry?.database.error ?? null,
      summary: db?.connected === true ? "Live Admin database query; cache status is reported separately" : telemetry?.database.error || "Admin database health unavailable",
      source: "Authenticated Admin database-health endpoint",
      metrics: [
        { label: "Connection", value: db?.connected === true ? "LIVE" : db?.connected === false ? "DOWN" : "UNSET" },
        { label: "Public tables", value: db?.public_tables_count == null ? "—" : String(db.public_tables_count) },
        { label: "Query latency", value: db?.query_latency_ms == null ? "—" : `${displayNumber(numberValue(db.query_latency_ms), 2)} ms` },
        { label: "Cache hit", value: db?.cache_hit === true ? "Yes" : db?.cache_hit === false ? "No" : "Not reported" },
        { label: "Database", value: stringValue(db?.database, "—") },
      ],
      group: "internal",
    };
    const redisQueue: ServiceItem = {
      id: "redis-queue",
      name: "Redis Job Queue",
      category: "Queue",
      role: "Customer API Redis ping; queue counts are not part of the current health contract",
      state: customerRedisState,
      url: "https://api.musickh.com/api/v1/health/ready",
      latencyMs: readiness?.redisLatencyMs ?? null,
      checkedAt: external?.apiReadiness.probe.checkedAt ?? null,
      error: readiness?.redis === false ? "Customer Redis ping failed" : external?.apiReadiness.probe.error ?? null,
      summary: readiness?.redis === true ? "Redis responds to the Customer API health ping; job counts are UNSET" : readiness?.redis === false ? "Customer Redis health ping failed" : "Customer Redis health is not reported",
      source: "Customer API /health/ready Redis ping",
      metrics: [
        { label: "Redis ping", value: readiness?.redis === true ? "LIVE" : readiness?.redis === false ? "DOWN" : "UNSET" },
        { label: "Redis latency", value: readiness?.redisLatencyMs == null ? "—" : `${displayNumber(readiness.redisLatencyMs, 2)} ms` },
        { label: "Active jobs", value: "UNSET · not exposed" },
        { label: "Queued jobs", value: "UNSET · not exposed" },
        { label: "Failed jobs", value: "UNSET · not exposed" },
      ],
      group: "internal",
    };
    const adminRedis: ServiceItem = {
      id: "admin-redis",
      name: "Admin Redis",
      category: "Internal service",
      role: "Isolated Admin cache and rate limiter · not the Customer job queue",
      state: adminRedisState,
      url: `${getApiBase()}${API_PATHS.settings}`,
      latencyMs: telemetry?.settings.latencyMs ?? null,
      checkedAt: telemetry?.settings.checkedAt ?? null,
      error: null,
      summary: adminRedisIntegration?.status === "online" ? "Admin Redis responded to the Admin settings health check" : adminRedisIntegration?.status === "offline" ? "Admin Redis health check failed" : "Admin Redis health is not reported",
      source: "Authenticated Admin settings integration status",
      metrics: [
        { label: "Status", value: adminRedisIntegration?.status?.toUpperCase() ?? "UNSET" },
        { label: "Endpoint RTT", value: telemetry?.settings.latencyMs == null ? "—" : `${displayNumber(telemetry.settings.latencyMs, 2)} ms` },
        { label: "Purpose", value: "Admin cache & rate limiter" },
      ],
      group: "internal",
    };
    const r2: ServiceItem = {
      id: "r2-storage",
      name: "Cloudflare R2",
      category: "Object storage",
      role: "Audio outputs and authorized voice-model objects",
      state: "UNSET",
      url: null,
      latencyMs: null,
      checkedAt: telemetry?.settings.checkedAt ?? null,
      error: null,
      summary: r2Configured ? "Configured in Admin; no non-mutating R2 health probe is wired" : "R2 is not reported as configured; no live storage probe",
      source: "Admin integration configuration (not an object-store health check)",
      metrics: [
        { label: "Configured", value: r2Configured ? "Yes" : "No / unknown" },
        { label: "Live object probe", value: "UNSET" },
      ],
      group: "external",
    };
    const edge: ServiceItem = {
      id: "cloudflare-edge",
      name: "Cloudflare",
      category: "Edge & security",
      role: "DNS · WAF · Bot Fight Mode · rate limits · Web Analytics",
      state: cloudflareState,
      url: websiteProbe?.url ?? studioProbe?.url ?? adminProbe?.url ?? null,
      latencyMs: cloudflareProbe?.latencyMs ?? null,
      checkedAt: cloudflareProbe?.checkedAt ?? probes?.checkedAt ?? null,
      error: cloudflareProbe ? null : "No Cloudflare response header observed",
      summary: cloudflareProbe ? "A public endpoint returned Cloudflare edge headers" : "Edge/security configuration has no direct probe evidence",
      source: "Public response headers (no dashboard configuration/API probe)",
      metrics: [
        { label: "Edge response evidence", value: cloudflareProbe ? "Cloudflare header observed" : "UNSET" },
        { label: "Public response latency", value: cloudflareProbe?.latencyMs == null ? "—" : `${displayNumber(cloudflareProbe.latencyMs, 2)} ms` },
      ],
      group: "external",
    };
    const vercel: ServiceItem = {
      id: "vercel-hosting",
      name: "Vercel",
      category: "Compute & hosting",
      role: "Next.js frontend hosting · apps/web",
      state: vercelState,
      url: vercelProbe?.url ?? null,
      latencyMs: vercelProbe?.latencyMs ?? null,
      checkedAt: vercelProbe?.checkedAt ?? probes?.checkedAt ?? null,
      error: probes?.hosting?.vercelConfigured && !vercelProbe ? "Vercel response header not observed" : null,
      summary: vercelState === "LIVE" ? "Vercel runtime and response header both observed" : probes?.hosting?.vercelConfigured ? "Runtime indicates Vercel; no response header evidence" : "Vercel runtime is not configured in this environment",
      source: "Server runtime flag plus public response header",
      metrics: [
        { label: "Vercel runtime", value: probes?.hosting?.vercelConfigured ? "Configured" : "Not reported" },
        { label: "Provider response evidence", value: vercelProbe ? "Observed" : "UNSET" },
      ],
      group: "external",
    };
    const neonProvider: ServiceItem = {
      id: "neon-provider",
      name: "Neon",
      category: "Database & storage",
      role: "Managed PostgreSQL for Customer and isolated Admin databases",
      state: neonProviderState,
      url: null,
      latencyMs: readiness?.databaseLatencyMs ?? numberValue(db?.query_latency_ms),
      checkedAt: external?.apiReadiness.probe.checkedAt ?? checkedAtOf(telemetry?.database, db?.checked_at),
      error: customerDatabaseState === "DOWN" || db?.connected === false ? "At least one database connection probe failed" : null,
      summary: `Customer DB ${customerDatabaseState} · isolated Admin DB ${db?.connected === true ? "LIVE" : db?.connected === false ? "DOWN" : "UNSET"}`,
      source: "Customer readiness query and isolated Admin database-health query",
      metrics: [
        { label: "Customer DB query", value: readiness?.databaseLatencyMs == null ? "—" : `${displayNumber(readiness.databaseLatencyMs, 2)} ms` },
        { label: "Admin DB tables", value: db?.public_tables_count == null ? "—" : String(db.public_tables_count) },
        { label: "Admin DB cache hit", value: db?.cache_hit === true ? "Yes" : db?.cache_hit === false ? "No" : "Not reported" },
      ],
      group: "external",
    };
    const github: ServiceItem = {
      id: "github",
      name: "GitHub",
      category: "Compute & hosting",
      role: "Source repository and CI/CD · RithRatana/musickh",
      state: "UNSET",
      url: "https://github.com/RithRatana/musickh",
      latencyMs: null,
      checkedAt: null,
      error: null,
      summary: "Repository identity is known; no GitHub availability probe is configured",
      source: "Repository configuration",
      metrics: [{ label: "Repository", value: "RithRatana/musickh" }],
      link: "https://github.com/RithRatana/musickh",
      group: "external",
    };
    const contabo: ServiceItem = {
      id: "contabo-vps",
      name: "Contabo VPS · 4 vCPU",
      category: "Compute & hosting",
      role: "Backend API, Java Admin Service and Redis host",
      state: javaAdminState === "LIVE" || apiState === "LIVE" ? "LIVE" : javaAdminState === "DOWN" || apiState === "DOWN" ? "DOWN" : "UNSET",
      url: null,
      latencyMs: telemetry?.resources.latencyMs ?? apiProbe?.latencyMs ?? null,
      checkedAt: checkedAtOf(telemetry?.resources, resources?.checked_at) ?? apiProbe?.checkedAt ?? null,
      error: telemetry?.resources.error ?? apiProbe?.error ?? null,
      summary: `Java Admin ${javaAdminState} · FastAPI ${apiState}`,
      source: "Java Admin telemetry and FastAPI liveness probes",
      metrics: [
        { label: "Runtime processors", value: resources?.cpu_count == null ? "—" : String(resources.cpu_count) },
        { label: "CPU load average · 1m", value: resources?.load_avg_1m == null ? "UNSET" : displayNumber(numberValue(resources.load_avg_1m), 2) },
        { label: "Java host probe", value: javaAdminState },
      ],
      group: "external",
    };
    const vast: ServiceItem = {
      id: "gpu-worker",
      name: "Vast.ai / Colab",
      category: "GPU & AI APIs",
      role: "On-demand Tesla T4 worker · maximum one active job",
      state: gpuState,
      url: null,
      latencyMs: null,
      checkedAt: external?.apiReadiness.probe.checkedAt ?? null,
      error: gpuState === "DOWN" ? "GPU worker is offline while active jobs are reported" : null,
      summary: gpuState === "STANDBY" ? "Intentionally offline with zero active jobs" : readiness?.gpuWorker.online === true ? "Worker reports online" : readiness?.gpuWorker.online === false ? `${activeGpuJobs ?? "Unknown"} active job(s) while worker is offline` : "Worker state is not reported",
      source: "Customer API readiness GPU worker health check",
      metrics: [
        { label: "Worker state", value: gpuState },
        { label: "Active jobs", value: activeGpuJobs == null ? "UNSET" : String(activeGpuJobs) },
        { label: "Provider detail", value: gpuRuntimeLabel },
      ],
      group: "external",
    };
    const browserTools: ServiceItem = {
      id: "browser-tools",
      name: "Browser Audio Tools",
      category: "Studio tools",
      role: "Mix & Master · BPM & Key · Pitch & Speed · Audio Converter",
      state: studioState,
      url: studioProbe?.url ?? "https://studio.musickh.com",
      latencyMs: studioProbe?.latencyMs ?? null,
      checkedAt: studioProbe?.checkedAt ?? null,
      error: studioState === "DEGRADED" ? "Studio maintenance mode is enabled" : studioProbe?.error ?? null,
      summary: studioState === "LIVE" ? "Tools are served by the live Studio frontend; no inference is required" : maintenanceMode ? "Studio is in maintenance mode" : "Studio frontend probe unavailable",
      source: "Studio public endpoint probe",
      metrics: [{ label: "Studio frontend", value: studioState }],
      group: "internal",
    };
    const aiPipeline = (id: string, name: string, role: string): ServiceItem => ({
      id,
      name,
      category: "AI pipeline",
      role,
      state: "UNSET",
      url: null,
      latencyMs: null,
      checkedAt: telemetry?.providers.checkedAt ?? null,
      error: null,
      summary: "Model/inference health is not exposed by a read-only probe",
      source: "Pipeline architecture; no model health probe",
      metrics: [{ label: "Inference health", value: "UNSET · not directly probed" }],
      group: "internal",
    });
    const configuredProviders = (telemetry?.providers.value?.items ?? [])
      .filter((provider) => {
        const slug = (provider.slug || provider.name || "").toLowerCase();
        return slug && !["internal", "self-hosted", "local"].includes(slug);
      })
      .map((provider, index): ServiceItem => {
        const name = formatProviderName(provider, index);
        const statusNote = provider.enabled === true || provider.status === "available"
          ? "Configured in Admin; no provider health request was made"
          : "Listed in Admin; no provider health request was made";
        return {
          id: `ai-provider-${provider.slug || index}`,
          name,
          category: "External AI API",
          role: `Configured provider${provider.provider_kind ? ` · ${provider.provider_kind}` : ""}`,
          state: "UNSET",
          url: null,
          latencyMs: null,
          checkedAt: telemetry?.providers.checkedAt ?? null,
          error: null,
          summary: statusNote,
          source: "Admin AI providers inventory; credentials are not read or displayed",
          metrics: [
            { label: "Enabled", value: provider.enabled === true ? "Yes" : provider.enabled === false ? "No" : "Not reported" },
            { label: "Model", value: stringValue(provider.default_model_id, "—") },
            { label: "Live health", value: "UNSET · no test call made" },
          ],
          group: "external",
        };
      });

    return [
      edge,
      website,
      appSite,
      studioSite,
      adminSite,
      fastapi,
      javaAdmin,
      customerNeon,
      adminNeon,
      redisQueue,
      adminRedis,
      r2,
      vercel,
      github,
      contabo,
      neonProvider,
      vast,
      browserTools,
      aiPipeline("ai-music", "AI Music · ACE-Step", "Music generation pipeline"),
      aiPipeline("ai-cover", "AI Song Cover · SoulX-Singer-SVC / RVC v2 / RMVPE", "Authorized voice conversion pipeline"),
      aiPipeline("stem-splitter", "Stem Splitter · BS-RoFormer / Demucs", "Stem separation with Demucs fallback"),
      aiPipeline("ai-lyrics", "AI Lyrics", "Provider health not directly probed"),
      aiPipeline("ai-video", "AI Video", "Provider health not directly probed"),
      ...configuredProviders,
    ];
  }, [
    activeGpuJobs,
    adminProbe,
    appProbe,
    adminRedisIntegration?.status,
    adminRedisState,
    apiProbe,
    apiState,
    cloudflareProbe,
    cloudflareState,
    customerDatabaseState,
    customerRedisState,
    db,
    dbResultState,
    external,
    gpuRuntimeLabel,
    gpuState,
    javaAdminState,
    javaRuntime,
    maintenanceMode,
    neonProviderState,
    probes,
    readiness,
    resources,
    r2Configured,
    studioProbe,
    studioState,
    telemetry,
    vercelProbe,
    vercelState,
    websiteProbe,
  ]);

  const servicesById = useMemo(() => new Map(serviceItems.map((item) => [item.id, item])), [serviceItems]);
  const selectedService = selectedServiceId ? servicesById.get(selectedServiceId) ?? null : null;
  const configuredProviders = serviceItems.filter((item) => item.category === "External AI API");
  const externalProviders = serviceItems.filter((item) => item.group === "external" && item.category !== "External AI API");
  const internalServices = serviceItems.filter((item) => item.group === "internal" && !item.category.startsWith("AI pipeline") && item.id !== "browser-tools");
  const aiPipelineServices = serviceItems.filter((item) => item.category === "AI pipeline");
  const directProbes = [
    serviceItems.find((item) => item.id === "website"),
    serviceItems.find((item) => item.id === "app-site"),
    serviceItems.find((item) => item.id === "studio-site"),
    serviceItems.find((item) => item.id === "admin-site"),
    serviceItems.find((item) => item.id === "fastapi-api"),
    serviceItems.find((item) => item.id === "java-admin"),
    serviceItems.find((item) => item.id === "customer-neon"),
    serviceItems.find((item) => item.id === "admin-neon"),
    serviceItems.find((item) => item.id === "redis-queue"),
  ].filter((item): item is ServiceItem => Boolean(item));
  const incidentSources = new Set([
    "website",
    "app-site",
    "studio-site",
    "admin-site",
    "fastapi-api",
    "java-admin",
    "customer-neon",
    "admin-neon",
    "redis-queue",
    "admin-redis",
    "gpu-worker",
    "contabo-vps",
  ]);
  const incidents = serviceItems.filter(
    (item) => incidentSources.has(item.id) && (item.state === "DOWN" || item.state === "DEGRADED")
  );
  const resourceValues = resources;
  const cpuCount = numberValue(resourceValues?.cpu_count);
  const loadAvg = numberValue(resourceValues?.load_avg_1m);
  const cpuLoadPercent = cpuCount && loadAvg !== null ? Math.min(100, (loadAvg / cpuCount) * 100) : null;
  const ramPercent = numberValue(resourceValues?.host_memory_used_percent);
  const diskPercent = numberValue(resourceValues?.disk_used_percent);
  const jvmPercent = numberValue(resourceValues?.memory_used_percent);

  const tabItems: Array<{ id: DashboardTab; label: string; icon: LucideIcon }> = [
    { id: "flow", label: isKm ? "លំហូរប្រព័ន្ធ" : "System Flow", icon: Workflow },
    { id: "cloud", label: isKm ? "ប្រព័ន្ធ Cloud" : "Cloud Ecosystem", icon: Cloud },
    { id: "latency", label: isKm ? "ល្បឿន និងធនធាន" : "Latency & Resources", icon: Activity },
    { id: "incidents", label: isKm ? "បញ្ហា និងការជូនដំណឹង" : "Incidents & Alerts", icon: AlertTriangle },
  ];

  const stateForNode = (id: string): ServiceItem => servicesById.get(id) ?? {
    id,
    name: id,
    category: "System",
    role: "Telemetry unavailable",
    state: "UNSET",
    url: null,
    latencyMs: null,
    checkedAt: null,
    error: null,
    summary: "No direct probe result",
    source: "Not configured",
    metrics: [],
    group: "internal",
  };

  const content = (
    <>
      <main className="min-w-0 max-w-full space-y-4 overflow-x-hidden pb-8">
        <header className="flex min-w-0 flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-fuchsia-200/70">
              <Activity className="h-4 w-4" />
              {isKm ? "ប្រតិបត្តិការ MusicKH" : "MusicKH Operations"}
            </div>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
              {isKm ? "ស្ថានភាពម៉ាស៊ីនមេ" : "Server Status"}
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              {isKm ? "ផលិតកម្ម · ព័ត៌មានពី health probes និង runtime APIs ពិត" : "Production stack · sourced from health probes and runtime APIs"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden text-[11px] tabular-nums text-zinc-500 sm:inline">
              {isKm ? `បានពិនិត្យ ${secondsSinceCheck} វិនាទីមុន` : `Checked ${secondsSinceCheck}s ago`}
            </span>
            <button
              type="button"
              onClick={() => setAutoRefresh((value) => !value)}
              className={`h-9 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition ${autoRefresh ? "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-200" : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white"}`}
            >
              {autoRefresh
                ? isKm ? "ផ្សាយផ្ទាល់ · 15 វិនាទី" : "Live updates · 15s"
                : isKm ? "បានផ្អាកការធ្វើបច្ចុប្បន្នភាព" : "Updates paused"}
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 text-xs font-semibold text-zinc-100 transition hover:border-fuchsia-300/30 hover:bg-fuchsia-400/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {isKm ? "ពិនិត្យម្ដងទៀត" : "Re-check all"}
            </button>
            <button
              type="button"
              onClick={() => setFullscreen((value) => !value)}
              title={fullscreen ? (isKm ? "ចាកចេញពីពេញអេក្រង់ (Esc)" : "Exit fullscreen (Esc)") : (isKm ? "បង្ហាញពេញអេក្រង់" : "Fullscreen wallboard")}
              aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen wallboard"}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 text-xs font-semibold text-zinc-300 transition hover:border-fuchsia-300/30 hover:text-white"
            >
              {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{fullscreen ? (isKm ? "ចាកចេញ" : "Exit") : (isKm ? "ពេញអេក្រង់" : "Fullscreen")}</span>
            </button>
          </div>
        </header>

        <nav className="flex w-full min-w-0 flex-wrap gap-1.5 rounded-xl border border-white/[0.06] bg-[#0c0c14] p-1.5" aria-label="System status tabs">
          {tabItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition sm:flex-none ${
                tab === id ? "bg-fuchsia-500/15 text-fuchsia-100 ring-1 ring-fuchsia-300/20" : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-100"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </nav>

        {tab === "flow" && (
          <section className="min-h-[640px] min-w-0 rounded-2xl border border-white/[0.06] bg-[#0b0b13] p-3 sm:p-5">
            <div className="mb-4 flex min-w-0 flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">System Flow</h2>
                <p className="mt-1 text-xs text-zinc-500">Five production layers · select a node for measured details</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FLOW_FILTERS.map(({ id, labelEn, labelKm, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                      filter === id ? "border-fuchsia-300/30 bg-fuchsia-400/10 text-fuchsia-100" : "border-white/[0.06] bg-white/[0.02] text-zinc-500 hover:text-zinc-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {isKm ? labelKm : labelEn}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              {FLOW_LAYERS.map((layer, index) => (
                <React.Fragment key={layer.number}>
                  <section className="min-w-0 rounded-xl border border-white/[0.06] bg-[#10101a] p-3 sm:p-4">
                    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-[0.11em] text-zinc-200">
                        <span className="mr-2 font-mono text-fuchsia-200">{layer.number}</span>
                        {layer.title}
                      </h3>
                      <p className="text-[10px] text-zinc-600">{layer.description}</p>
                    </div>
                    {index === 1 && (
                      <div className="mb-3 grid grid-cols-2 gap-2 rounded-lg border border-white/[0.05] bg-[#0b0b13] p-2 sm:grid-cols-4">
                        <span className="text-[10px] text-zinc-500">CPU load <b className="ml-1 font-mono tabular-nums text-zinc-200">{loadAvg === null ? "UNSET" : `${displayNumber(loadAvg, 2)} · 1m`}</b></span>
                        <span className="text-[10px] text-zinc-500">RAM <b className="ml-1 font-mono tabular-nums text-zinc-200">{ramPercent === null ? "UNSET" : `${displayNumber(ramPercent)}%`}</b></span>
                        <span className="text-[10px] text-zinc-500">Root disk <b className="ml-1 font-mono tabular-nums text-zinc-200">{diskPercent === null ? "UNSET" : `${displayNumber(diskPercent)}%`}</b></span>
                        <span className="text-[10px] text-zinc-500">Host uptime <b className="ml-1 font-mono tabular-nums text-zinc-200">{resources?.uptime_seconds == null ? "UNSET" : `${displayNumber(numberValue(resources.uptime_seconds), 0)}s`}</b></span>
                      </div>
                    )}
                    <div className={`grid min-w-0 gap-2 ${layer.nodes.length >= 5 ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" : layer.nodes.length === 4 ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" : "grid-cols-1 md:grid-cols-2"}`}>
                      {layer.nodes.map((node) => {
                        const item = stateForNode(node.serviceId);
                        return (
                          <FlowNodeCard
                            key={node.serviceId}
                            node={node}
                            item={item}
                            selected={selectedServiceId === node.serviceId}
                            dimmed={filter !== "all" && !node.filters.includes(filter)}
                            onSelect={() => setSelectedServiceId(node.serviceId)}
                          />
                        );
                      })}
                    </div>
                  </section>
                  {index < FLOW_LAYERS.length - 1 && (
                    <div className={`flex h-7 items-center justify-center gap-2 transition-opacity ${filter === "all" || layer.connector.includes(filter) ? "opacity-100" : "opacity-20"}`}>
                      <span className="h-5 w-px bg-gradient-to-b from-fuchsia-400/50 to-cyan-300/40" />
                      <ArrowDown className="h-3.5 w-3.5 text-fuchsia-200/80" />
                      <span className="h-5 w-px bg-gradient-to-b from-cyan-300/40 to-fuchsia-400/50" />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          </section>
        )}

        {tab === "cloud" && (
          <div className="min-w-0 space-y-5">
            <section className="rounded-2xl border border-white/[0.06] bg-[#0b0b13] p-3 sm:p-5">
              <div className="mb-4 flex items-center gap-2">
                <Cloud className="h-4 w-4 text-fuchsia-200" />
                <div>
                  <h2 className="text-sm font-bold text-white">External Cloud & SaaS Providers</h2>
                  <p className="mt-1 text-[11px] text-zinc-500">Configured status is not treated as a successful health probe.</p>
                </div>
              </div>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {externalProviders.map((item) => (
                  <CloudServiceCard key={item.id} item={item} checkedLabel="Checked" locale={locale} onSelect={() => setSelectedServiceId(item.id)} />
                ))}
                {configuredProviders.map((item) => (
                  <CloudServiceCard key={item.id} item={item} checkedLabel="Config checked" locale={locale} onSelect={() => setSelectedServiceId(item.id)} />
                ))}
              </div>
              {configuredProviders.length === 0 && (
                <p className="mt-3 rounded-lg border border-white/[0.05] bg-white/[0.02] p-3 text-xs text-zinc-500">
                  No external AI provider records were returned by the Admin provider inventory.
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-white/[0.06] bg-[#0b0b13] p-3 sm:p-5">
              <div className="mb-4 flex items-center gap-2">
                <Server className="h-4 w-4 text-cyan-200" />
                <div>
                  <h2 className="text-sm font-bold text-white">Internal Services</h2>
                  <p className="mt-1 text-[11px] text-zinc-500">Customer and Admin data/queue boundaries are shown separately.</p>
                </div>
              </div>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {internalServices.map((item) => (
                  <CloudServiceCard key={item.id} item={item} checkedLabel="Checked" locale={locale} onSelect={() => setSelectedServiceId(item.id)} />
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === "latency" && (
          <div className="min-w-0 space-y-4">
            <section className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0b0b13]">
              <div className="border-b border-white/[0.06] p-4">
                <h2 className="text-sm font-bold text-white">Response-time breakdown</h2>
                <p className="mt-1 text-[11px] text-zinc-500">Domain/API RTT is measured from the server probe; DB and Redis values are measured by their health checks.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                  <thead className="bg-white/[0.02] text-[10px] uppercase tracking-[0.1em] text-zinc-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Service</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Latency</th>
                      <th className="px-4 py-3 font-semibold">Source</th>
                      <th className="px-4 py-3 font-semibold">Last checked</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {directProbes.map((item) => (
                      <tr key={item.id} className="cursor-pointer hover:bg-white/[0.025]" onClick={() => setSelectedServiceId(item.id)}>
                        <td className="px-4 py-3 font-semibold text-zinc-100">{item.name}</td>
                        <td className="px-4 py-3"><StatusBadge state={item.state} /></td>
                        <td className="px-4 py-3 font-mono tabular-nums text-zinc-200">{item.latencyMs === null ? "—" : `${displayNumber(item.latencyMs, 2)} ms`}</td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-zinc-500">{item.source}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-[10px] text-zinc-500">{formatTime(item.checkedAt, locale)}</td>
                      </tr>
                    ))}
                    <tr className="cursor-pointer hover:bg-white/[0.025]" onClick={() => setSelectedServiceId("redis-queue")}>
                      <td className="px-4 py-3 font-semibold text-zinc-100">Redis Job Queue · ping</td>
                      <td className="px-4 py-3"><StatusBadge state={customerRedisState} /></td>
                      <td className="px-4 py-3 font-mono tabular-nums text-zinc-200">{readiness?.redisLatencyMs == null ? "—" : `${displayNumber(readiness.redisLatencyMs, 2)} ms`}</td>
                      <td className="px-4 py-3 text-zinc-500">Customer API Redis health ping</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[10px] text-zinc-500">{formatTime(external?.apiReadiness.probe.checkedAt ?? null, locale)}</td>
                    </tr>
                    <tr className="cursor-pointer hover:bg-white/[0.025]" onClick={() => setSelectedServiceId("admin-neon")}>
                      <td className="px-4 py-3 font-semibold text-zinc-100">Isolated Admin PostgreSQL</td>
                      <td className="px-4 py-3"><StatusBadge state={db?.connected === true ? "LIVE" : db?.connected === false ? "DOWN" : dbResultState} /></td>
                      <td className="px-4 py-3 font-mono tabular-nums text-zinc-200">{db?.query_latency_ms == null ? "—" : `${displayNumber(numberValue(db.query_latency_ms), 2)} ms${db.cache_hit ? " · cached result" : ""}`}</td>
                      <td className="px-4 py-3 text-zinc-500">Admin DB health query · cache flag from server</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[10px] text-zinc-500">{formatTime(checkedAtOf(telemetry?.database, db?.checked_at), locale)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-white/[0.06] bg-[#0b0b13] p-4">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-white">Contabo VPS · Runtime resources</h2>
                  <p className="mt-1 text-[11px] text-zinc-500">Java Admin telemetry · sampled {formatTime(checkedAtOf(telemetry?.resources, resources?.checked_at), locale)}</p>
                </div>
                <StatusBadge state={javaAdminState} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricBar label="CPU Load · 1m / vCPU" value={loadAvg === null || cpuCount === null ? "UNSET" : `${displayNumber(loadAvg, 2)} / ${displayNumber(cpuCount, 0)}`} percent={cpuLoadPercent} tone="bg-cyan-300" />
                <MetricBar label="Host RAM" value={ramPercent === null ? "UNSET · not reported" : `${displayNumber(ramPercent)}%`} percent={ramPercent} tone="bg-emerald-300" />
                <MetricBar label="Root filesystem" value={diskPercent === null ? "UNSET" : `${displayNumber(diskPercent)}%`} percent={diskPercent} tone="bg-amber-300" />
                <MetricBar label="JVM Heap" value={jvmPercent === null ? "UNSET" : `${displayNumber(jvmPercent)}%`} percent={jvmPercent} tone="bg-fuchsia-300" />
              </div>
              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
                <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2 text-zinc-500">Java Runtime <span className="ml-2 font-mono tabular-nums text-zinc-200">{javaRuntime ? `Java ${javaRuntime}` : "UNSET"}</span></div>
                <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2 text-zinc-500">Host uptime <span className="ml-2 font-mono tabular-nums text-zinc-200">{resources?.uptime_seconds == null ? "UNSET" : `${displayNumber(numberValue(resources.uptime_seconds), 0)} s`}</span></div>
                <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2 text-zinc-500">Cache <span className="ml-2 font-mono tabular-nums text-zinc-200">No resource cache reported</span></div>
              </div>
            </section>
          </div>
        )}

        {tab === "incidents" && (
          <section className="min-h-[360px] rounded-2xl border border-white/[0.06] bg-[#0b0b13] p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-200" />
              <div>
                <h2 className="text-sm font-bold text-white">Incidents & Alerts</h2>
                <p className="mt-1 text-[11px] text-zinc-500">Only failed probes and real unavailable services are listed.</p>
              </div>
            </div>
            {incidents.length === 0 ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.07] bg-white/[0.015] px-4 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-300/80" />
                <h3 className="mt-3 text-sm font-semibold text-zinc-100">No active incidents</h3>
                <p className="mt-1 max-w-md text-xs leading-5 text-zinc-500">
                  No directly probed service is currently reporting DOWN or DEGRADED. UNSET means no health probe is wired, not that the service is healthy.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {incidents.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedServiceId(item.id)}
                    className="flex w-full min-w-0 items-start justify-between gap-3 rounded-xl border border-rose-400/10 bg-rose-400/[0.035] p-3 text-left transition hover:border-rose-300/25"
                  >
                    <span className="flex min-w-0 items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-zinc-100">{item.name}</span>
                        <span className="mt-1 block text-[11px] text-zinc-400">{item.error || item.summary}</span>
                        <span className="mt-1 block font-mono text-[10px] tabular-nums text-zinc-600">{formatTime(item.checkedAt, locale)}</span>
                      </span>
                    </span>
                    <StatusBadge state={item.state} />
                  </button>
                ))}
              </div>
            )}
            {gpuState === "STANDBY" && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/10 bg-amber-400/[0.035] p-3 text-xs text-amber-100/80">
                <Cpu className="mt-0.5 h-4 w-4 shrink-0" />
                <span>On-demand GPU worker is in STANDBY with zero active jobs. This is intentional and is not an incident.</span>
              </div>
            )}
          </section>
        )}

        {telemetry?.probes.error && (
          <p role="status" className="rounded-lg border border-amber-300/10 bg-amber-300/[0.04] px-3 py-2 text-[11px] text-amber-100/80">
            Public service probes could not be loaded: {telemetry.probes.error}
          </p>
        )}
      </main>

      {selectedService && (
        <div className="fixed inset-0 z-[90] flex justify-end bg-black/50" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedServiceId(null);
        }}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="system-service-details-title"
            className="flex h-full w-full max-w-[440px] flex-col border-l border-white/[0.08] bg-[#0c0c14] shadow-2xl shadow-black/50"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] p-5">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fuchsia-200/70">{selectedService.category}</div>
                <h2 id="system-service-details-title" className="mt-1 text-lg font-bold text-white">{selectedService.name}</h2>
                <p className="mt-1 text-xs leading-5 text-zinc-500">{selectedService.role}</p>
              </div>
              <button type="button" onClick={() => setSelectedServiceId(null)} aria-label="Close service details" className="rounded-lg p-2 text-zinc-500 hover:bg-white/[0.05] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              <div className="flex items-center justify-between gap-3">
                <StatusBadge state={selectedService.state} />
                <span className="font-mono text-xs tabular-nums text-zinc-400">{selectedService.latencyMs === null ? "—" : `${displayNumber(selectedService.latencyMs, 2)} ms`}</span>
              </div>
              <div className="space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">Host / URL</div>
                <div className="break-all rounded-lg border border-white/[0.06] bg-black/20 p-3 font-mono text-[11px] text-zinc-300">{selectedService.url || "Not configured / not directly probed"}</div>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-3">
                  <div className="text-[10px] text-zinc-600">Last checked</div>
                  <div className="mt-1 font-mono text-[11px] tabular-nums text-zinc-300">{formatTime(selectedService.checkedAt, locale)}</div>
                </div>
                <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-3">
                  <div className="text-[10px] text-zinc-600">Probe source</div>
                  <div className="mt-1 text-[11px] text-zinc-300">{selectedService.source}</div>
                </div>
              </div>
              <div>
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">Runtime details</div>
                <div className="space-y-1.5">
                  {selectedService.metrics.map((metric) => (
                    <div key={metric.label} className="flex items-start justify-between gap-3 rounded-lg border border-white/[0.04] px-3 py-2 text-xs">
                      <span className="text-zinc-500">{metric.label}</span>
                      <span className="max-w-[60%] break-words text-right font-mono tabular-nums text-zinc-200">{metric.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              {selectedService.error && (
                <div className="rounded-lg border border-rose-400/15 bg-rose-400/[0.04] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-rose-200">Probe result / reason</div>
                  <p className="mt-1 break-words text-xs leading-5 text-rose-100/80">{selectedService.error}</p>
                </div>
              )}
              <p className="text-xs leading-5 text-zinc-500">{selectedService.summary}</p>
              {selectedService.id === "redis-queue" && (
                <p className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-3 text-[11px] leading-5 text-zinc-500">
                  Active, queued, and failed job counts are UNSET because the current Customer API health contract does not expose them. No synthetic Admin metrics are substituted.
                </p>
              )}
            </div>
            <div className="border-t border-white/[0.06] p-4">
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-500 px-4 text-xs font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                {isKm ? "ពិនិត្យឥឡូវ" : "Re-check Now"}
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#07070d] p-4 sm:p-6">
        <div className="mx-auto max-w-[1440px]">{content}</div>
      </div>
    );
  }

  return <AdminShell>{content}</AdminShell>;
}
