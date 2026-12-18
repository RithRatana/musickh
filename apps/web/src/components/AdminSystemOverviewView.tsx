"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Cloud,
  Cpu,
  Database,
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
import { CloudEcosystemOrbit } from "./AdminSystemOverview/CloudEcosystemOrbit";
import { IncidentsTerminalView } from "./AdminSystemOverview/IncidentsTerminalView";
import { LatencyResourcesView } from "./AdminSystemOverview/LatencyResourcesView";
import { StatusBadge } from "./AdminSystemOverview/StatusBadge";
import { SystemFlowMap } from "./AdminSystemOverview/SystemFlowMap";
import {
  displayNum,
  formatTimestamp,
  type DashboardTab,
  type FlowFilter,
  type FlowLayerDef,
  type ProbeLogEntry,
  type ServiceItem,
  type ServiceState,
  type SparklineSeries,
} from "./AdminSystemOverview/types";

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
  checked_at?: string;
}

interface IntegrationItem {
  name?: string;
  configured?: boolean;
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

const API_PATHS = {
  database: "/admin/extended/database-health",
  resources: "/admin/extended/system-resources",
  studio: "/admin/control-plane/config",
  settings: "/admin/settings",
  providers: "/admin/ai/providers",
} as const;

const FLOW_FILTERS: Array<{ id: FlowFilter; labelKey: string; icon: LucideIcon }> = [
  { id: "all", labelKey: "serverStatus.filters.all", icon: Layers },
  { id: "website", labelKey: "serverStatus.filters.website", icon: Globe2 },
  { id: "studio", labelKey: "serverStatus.filters.studio", icon: Sparkles },
  { id: "admin", labelKey: "serverStatus.filters.admin", icon: Shield },
  { id: "ai", labelKey: "serverStatus.filters.ai", icon: Cpu },
];

const FLOW_LAYERS: FlowLayerDef[] = [
  {
    number: "01",
    titleKey: "serverStatus.flow.layers.l01Title",
    descKey: "serverStatus.flow.layers.l01Desc",
    nodes: [
      { serviceId: "cloudflare-edge", title: "Cloudflare Edge", subtitle: "DNS · WAF · Rate Limits", icon: Shield, filters: ["website", "studio", "admin", "ai"] },
      { serviceId: "website", title: "musickh.com", subtitle: "Vercel · Next.js", icon: Globe2, filters: ["website"] },
      { serviceId: "app-site", title: "app.musickh.com", subtitle: "Vercel · Next.js", icon: Globe2, filters: ["website"] },
      { serviceId: "studio-site", title: "studio.musickh.com", subtitle: "Vercel · Next.js", icon: Sparkles, filters: ["studio"] },
      { serviceId: "admin-site", title: "admin.musickh.com", subtitle: "Vercel · Next.js", icon: Workflow, filters: ["admin"] },
    ],
  },
  {
    number: "02",
    titleKey: "serverStatus.flow.layers.l02Title",
    descKey: "serverStatus.flow.layers.l02Desc",
    nodes: [
      { serviceId: "fastapi-api", title: "FastAPI Backend Gateway", subtitle: "api.musickh.com", icon: Server, filters: ["website", "studio", "ai"] },
      { serviceId: "java-admin", title: "Java Admin Service", subtitle: "admin-service · JVM", icon: Cpu, filters: ["admin"] },
    ],
  },
  {
    number: "03",
    titleKey: "serverStatus.flow.layers.l03Title",
    descKey: "serverStatus.flow.layers.l03Desc",
    nodes: [
      { serviceId: "customer-neon", title: "Neon PostgreSQL", subtitle: "Customer DB", icon: Database, filters: ["website", "studio", "ai"] },
      { serviceId: "admin-neon", title: "Admin PostgreSQL", subtitle: "Isolated Admin DB", icon: Database, filters: ["admin"] },
      { serviceId: "redis-queue", title: "Redis Job Queue", subtitle: "Customer API Redis", icon: Layers, filters: ["studio", "ai"] },
      { serviceId: "admin-redis", title: "Admin Redis", subtitle: "Control-plane cache", icon: Layers, filters: ["admin"] },
      { serviceId: "r2-storage", title: "Cloudflare R2", subtitle: "Audio & .pth/.index", icon: HardDrive, filters: ["studio", "ai"] },
    ],
  },
  {
    number: "04",
    titleKey: "serverStatus.flow.layers.l04Title",
    descKey: "serverStatus.flow.layers.l04Desc",
    nodes: [
      { serviceId: "ai-music", title: "ACE-Step", subtitle: "AI Music", icon: Sparkles, filters: ["studio", "ai"] },
      { serviceId: "ai-cover", title: "SoulX-SVC / RVC v2", subtitle: "AI Song Cover", icon: Mic2, filters: ["studio", "ai"] },
      { serviceId: "stem-splitter", title: "BS-RoFormer / Demucs", subtitle: "Stem Splitter", icon: Layers, filters: ["studio", "ai"] },
      { serviceId: "ai-lyrics", title: "AI Lyrics", subtitle: "LLM Pipeline", icon: Workflow, filters: ["studio", "ai"] },
      { serviceId: "ai-video", title: "AI Video", subtitle: "Video Pipeline", icon: Activity, filters: ["studio", "ai"] },
      { serviceId: "browser-tools", title: "Web Audio DSP", subtitle: "Mix · BPM · Pitch · Convert", icon: Activity, filters: ["studio"] },
    ],
  },
  {
    number: "05",
    titleKey: "serverStatus.flow.layers.l05Title",
    descKey: "serverStatus.flow.layers.l05Desc",
    nodes: [
      { serviceId: "gpu-worker", title: "Colab / Vast.ai GPU", subtitle: "Tesla T4 · 1 job/GPU", icon: Cpu, filters: ["ai"] },
    ],
  },
];

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown, fallback = "—"): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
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
  const rawName = stringValue(provider.slug, stringValue(provider.name, `AI ${index + 1}`));
  const normalized = rawName.toLowerCase().replace(/[_-]+/g, " ").trim();
  if (normalized.includes("gemini")) return "Google Gemini";
  if (normalized.includes("google")) return "Google";
  return normalized.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function shortClock(iso: string | null): string {
  const date = iso ? new Date(iso) : new Date();
  if (!Number.isFinite(date.getTime())) return "--:--:--";
  return date.toTimeString().slice(0, 8);
}

export function AdminSystemOverviewView() {
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [tab, setTab] = useState<DashboardTab>("flow");
  const [filter, setFilter] = useState<FlowFilter>("all");
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [secondsSinceCheck, setSecondsSinceCheck] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [logsPaused, setLogsPaused] = useState(false);
  const [probeLogs, setProbeLogs] = useState<ProbeLogEntry[]>([]);
  const [historyMap, setHistoryMap] = useState<Record<string, number[]>>({});

  const loadInFlight = useRef(false);
  const logsPausedRef = useRef(false);
  useEffect(() => {
    logsPausedRef.current = logsPaused;
  }, [logsPaused]);

  const timedJson = useCallback(
    async <T,>(url: string, useApiBase = true): Promise<ApiResult<T>> => {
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
          return { value: null, status: response.status, latencyMs, checkedAt, error: String(message) };
        }
        return { value: body as T, status: response.status, latencyMs, checkedAt, error: null };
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
    },
    [locale]
  );

  const load = useCallback(
    async (silent = false) => {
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
        const nextTelemetry: Telemetry = { database, resources, studio, settings, providers, probes };
        setTelemetry(nextTelemetry);
        setSecondsSinceCheck(0);

        // Append real measured latencies to rolling sparkline history (max 30 samples)
        const ext = probes.value?.services;
        const ready = ext?.apiReadiness.details;
        const newPoints: Array<[string, number | null | undefined]> = [
          ["website", ext?.website.latencyMs],
          ["app-site", ext?.app.latencyMs],
          ["studio-site", ext?.studio.latencyMs],
          ["admin-site", ext?.admin.latencyMs],
          ["fastapi-api", ext?.api.latencyMs],
          ["java-admin", resources.latencyMs],
          ["customer-neon", ready?.databaseLatencyMs],
          ["admin-neon", numberValue(database.value?.query_latency_ms)],
          ["redis-queue", ready?.redisLatencyMs],
        ];
        setHistoryMap((prev) => {
          const next = { ...prev };
          for (const [id, val] of newPoints) {
            if (typeof val === "number" && Number.isFinite(val)) {
              const existing = next[id] || [];
              next[id] = [...existing.slice(-29), val];
            }
          }
          return next;
        });

        // Append real probe events to terminal stream
        if (!logsPausedRef.current) {
          const nowClock = shortClock(probes.value?.checkedAt ?? new Date().toISOString());
          const batch: ProbeLogEntry[] = [];
          const pushHttp = (name: string, probe?: HttpProbe) => {
            if (!probe) return;
            const sev: ProbeLogEntry["severity"] =
              probe.status === "LIVE" ? "OK" : probe.status === "DEGRADED" ? "WARN" : "ERR";
            const msg = probe.error
              ? `${probe.error} (${probe.latencyMs ?? "—"} ms)`
              : `HTTP ${probe.httpStatus ?? "—"} · ${probe.latencyMs ?? "—"} ms`;
            batch.push({
              id: `${Date.now()}-${name}-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: nowClock,
              severity: sev,
              service: name,
              message: msg,
            });
          };
          pushHttp("musickh.com", ext?.website);
          pushHttp("app.musickh.com", ext?.app);
          pushHttp("studio.musickh.com", ext?.studio);
          pushHttp("admin.musickh.com", ext?.admin);
          pushHttp("api.musickh.com", ext?.api);
          if (ready) {
            batch.push({
              id: `${Date.now()}-db-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: nowClock,
              severity: ready.database === true ? "OK" : ready.database === false ? "ERR" : "WARN",
              service: "Neon DB",
              message:
                ready.database === true
                  ? `SELECT 1 · ${ready.databaseLatencyMs ?? "—"} ms`
                  : "DB readiness failed / UNSET",
            });
            batch.push({
              id: `${Date.now()}-gpu-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: nowClock,
              severity:
                ready.gpuWorker.online === true
                  ? "OK"
                  : ready.gpuWorker.online === false && (ready.gpuWorker.activeJobs ?? 0) === 0
                    ? "WARN"
                    : "ERR",
              service: "GPU Worker",
              message:
                ready.gpuWorker.online === true
                  ? `LIVE (${ready.gpuWorker.provider || "gpu"}) · jobs=${ready.gpuWorker.activeJobs ?? 0}`
                  : `STANDBY/OFFLINE (${ready.gpuWorker.provider || "—"}) · jobs=${ready.gpuWorker.activeJobs ?? 0}`,
            });
          }
          if (batch.length > 0) {
            setProbeLogs((prev) => [...batch, ...prev].slice(0, 120));
          }
        }
      } finally {
        loadInFlight.current = false;
        if (!silent) setLoading(false);
      }
    },
    [timedJson]
  );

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
  const adminRedisState: ServiceState =
    adminRedisIntegration?.status === "online"
      ? "LIVE"
      : adminRedisIntegration?.status === "offline"
        ? "DOWN"
        : "UNSET";
  const customerDatabaseState = booleanState(readiness?.database);
  const customerRedisState = booleanState(readiness?.redis);
  const activeGpuJobs = readiness?.gpuWorker.activeJobs ?? null;
  const gpuState: ServiceState =
    readiness?.gpuWorker.online === true
      ? "LIVE"
      : readiness?.gpuWorker.online === false && activeGpuJobs === 0
        ? "STANDBY"
        : readiness?.gpuWorker.online === false && activeGpuJobs !== null && activeGpuJobs > 0
          ? "DOWN"
          : "UNSET";

  const publicDomains = [websiteProbe, appProbe, studioProbe, adminProbe].filter(
    (probe): probe is HttpProbe => probe !== null
  );
  const cloudflareProbe = publicDomains.find((probe) => probe.viaCloudflare) ?? null;
  const vercelProbe = publicDomains.find((probe) => probe.viaVercel) ?? null;
  const cloudflareState: ServiceState = cloudflareProbe ? "LIVE" : "UNSET";
  const vercelState: ServiceState = probes?.hosting?.vercelConfigured && vercelProbe ? "LIVE" : "UNSET";
  const apiState: ServiceState = apiProbe?.status ?? "UNSET";
  const studioState: ServiceState =
    maintenanceMode && studioProbe?.status === "LIVE" ? "DEGRADED" : studioProbe?.status ?? "UNSET";

  const neonSignals = [
    customerDatabaseState,
    db?.connected === true ? "LIVE" : db?.connected === false ? "DOWN" : "UNSET",
  ];
  const neonLiveSignals = neonSignals.filter((s) => s === "LIVE").length;
  const neonDownSignals = neonSignals.filter((s) => s === "DOWN").length;
  const neonProviderState: ServiceState =
    neonLiveSignals === 2 ? "LIVE" : neonLiveSignals > 0 ? "DEGRADED" : neonDownSignals > 0 ? "DOWN" : "UNSET";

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
      summary:
        probe?.error ||
        (probe
          ? `${probe.method} · HTTP ${probe.httpStatus ?? "—"}`
          : isKm
            ? "មិនទាន់មានលទ្ធផលពិនិត្យ"
            : "No direct probe result"),
      source,
      metrics: [
        { label: "HTTP", value: probe?.httpStatus == null ? "—" : String(probe.httpStatus) },
        { label: isKm ? "វិធីពិនិត្យ" : "Method", value: probe?.method ?? "—" },
      ],
      group,
    });

    const website = probeService(
      "website",
      "musickh.com",
      isKm ? "គេហទំព័រ" : "Frontend",
      isKm ? "គេហទំព័រសាធារណៈ · Vercel" : "Public website · Vercel",
      websiteProbe,
      "GET /api/health",
      "external"
    );
    const appSite = probeService(
      "app-site",
      "app.musickh.com",
      isKm ? "គេហទំព័រ" : "Frontend",
      isKm ? "កម្មវិធីសាធារណៈ និងចូលគណនី" : "Public app & authentication",
      appProbe,
      "GET /api/health",
      "external"
    );
    const studioSite = probeService(
      "studio-site",
      "studio.musickh.com",
      isKm ? "ស្ទូឌីយោ" : "Studio",
      isKm ? "ស្ទូឌីយោផលិតតន្ត្រី AI" : "AI Music Studio frontend",
      studioProbe,
      "GET /api/health",
      "external"
    );
    if (maintenanceMode && studioSite.state === "LIVE") {
      studioSite.state = "DEGRADED";
      studioSite.summary = isKm ? "របៀបថែទាំកំពុងបើក" : "Maintenance mode enabled";
    }
    const adminSite = probeService(
      "admin-site",
      "admin.musickh.com",
      isKm ? "អ្នកគ្រប់គ្រង" : "Admin",
      isKm ? "ផ្ទាំងគ្រប់គ្រងប្រព័ន្ធ" : "Admin Console frontend",
      adminProbe,
      "GET /api/health",
      "external"
    );
    const fastapi = probeService(
      "fastapi-api",
      "FastAPI Backend Gateway",
      "API",
      "api.musickh.com · Contabo VPS",
      apiProbe,
      "GET /api/v1/health"
    );

    const javaAdmin: ServiceItem = {
      id: "java-admin",
      name: "Java Admin Service",
      category: "Admin",
      role: isKm ? "សេវាគ្រប់គ្រង Java និងទិន្នន័យ VPS" : "Admin control plane & VPS telemetry",
      state: javaAdminState,
      url: `${getApiBase()}/admin/extended/system-resources`,
      latencyMs: telemetry?.resources.latencyMs ?? null,
      checkedAt: checkedAtOf(telemetry?.resources, resources?.checked_at),
      error: telemetry?.resources.error ?? null,
      summary: javaRuntime
        ? `Java ${javaRuntime}`
        : telemetry?.resources.error || (isKm ? "មិនមានទិន្នន័យ Java" : "Java runtime unavailable"),
      source: "/admin/extended/system-resources",
      metrics: [
        { label: "Java", value: javaRuntime ? `Java ${javaRuntime}` : "UNSET" },
        { label: "CPU", value: resources?.cpu_count == null ? "—" : `${resources.cpu_count} vCPU` },
        { label: "RAM", value: resources?.host_memory_used_percent == null ? "UNSET" : `${displayNum(numberValue(resources.host_memory_used_percent))}%` },
        { label: "Disk", value: resources?.disk_used_percent == null ? "UNSET" : `${displayNum(numberValue(resources.disk_used_percent))}%` },
      ],
      group: "internal",
    };

    const customerNeon: ServiceItem = {
      id: "customer-neon",
      name: "Neon PostgreSQL",
      category: "DB",
      role: isKm ? "មូលដ្ឋានទិន្នន័យអតិថិជន" : "Customer PostgreSQL database",
      state: customerDatabaseState,
      url: "https://api.musickh.com/api/v1/health/ready",
      latencyMs: readiness?.databaseLatencyMs ?? null,
      checkedAt: external?.apiReadiness.probe.checkedAt ?? null,
      error: readiness?.database === false ? (isKm ? "ការតភ្ជាប់ DB បរាជ័យ" : "Database readiness failed") : external?.apiReadiness.probe.error ?? null,
      summary:
        readiness?.database === true
          ? isKm
            ? "SELECT 1 ដំណើរការល្អ"
            : "SELECT 1 check healthy"
          : isKm
            ? "មិនមានស្ថានភាព DB"
            : "Database readiness UNSET",
      source: "GET /api/v1/health/ready",
      metrics: [
        { label: "DB", value: customerDatabaseState },
        { label: "SELECT 1", value: readiness?.databaseLatencyMs == null ? "—" : `${displayNum(readiness.databaseLatencyMs, 2)} ms` },
      ],
      group: "internal",
    };

    const adminNeon: ServiceItem = {
      id: "admin-neon",
      name: "Admin PostgreSQL",
      category: "DB",
      role: isKm ? "មូលដ្ឋានទិន្នន័យអ្នកគ្រប់គ្រងដាច់ដោយឡែក" : "Isolated Admin PostgreSQL database",
      state: db?.connected === true ? "LIVE" : db?.connected === false ? "DOWN" : dbResultState,
      url: `${getApiBase()}${API_PATHS.database}`,
      latencyMs: numberValue(db?.query_latency_ms) ?? null,
      checkedAt: checkedAtOf(telemetry?.database, db?.checked_at),
      error: db?.connected === false ? (isKm ? "ការតភ្ជាប់ Admin DB បរាជ័យ" : "Admin DB query failed") : telemetry?.database.error ?? null,
      summary:
        db?.connected === true
          ? isKm
            ? `តារាង ${db?.public_tables_count ?? "—"} · ដំណើរការល្អ`
            : `${db?.public_tables_count ?? "—"} tables · healthy`
          : telemetry?.database.error || "UNSET",
      source: "/admin/extended/database-health",
      metrics: [
        { label: "Tables", value: db?.public_tables_count == null ? "—" : String(db.public_tables_count) },
        { label: "Latency", value: db?.query_latency_ms == null ? "—" : `${displayNum(numberValue(db.query_latency_ms), 2)} ms` },
      ],
      group: "internal",
    };

    const redisQueue: ServiceItem = {
      id: "redis-queue",
      name: "Redis Job Queue",
      category: "Redis",
      role: isKm ? "ជួរការងារ API អតិថិជន" : "Customer API Redis job queue",
      state: customerRedisState,
      url: "https://api.musickh.com/api/v1/health/ready",
      latencyMs: readiness?.redisLatencyMs ?? null,
      checkedAt: external?.apiReadiness.probe.checkedAt ?? null,
      error: readiness?.redis === false ? (isKm ? "Redis ping បរាជ័យ" : "Redis ping failed") : external?.apiReadiness.probe.error ?? null,
      summary: readiness?.redis === true ? (isKm ? "Redis ឆ្លើយតបល្អ" : "Redis ping healthy") : "UNSET",
      source: "GET /api/v1/health/ready",
      metrics: [
        { label: "Ping", value: customerRedisState },
        { label: "Latency", value: readiness?.redisLatencyMs == null ? "—" : `${displayNum(readiness.redisLatencyMs, 2)} ms` },
      ],
      group: "internal",
    };

    const adminRedis: ServiceItem = {
      id: "admin-redis",
      name: "Admin Redis",
      category: "Redis",
      role: isKm ? "Cache និងកំណត់អត្រាអ្នកគ្រប់គ្រង" : "Admin cache & rate limiter",
      state: adminRedisState,
      url: `${getApiBase()}${API_PATHS.settings}`,
      latencyMs: telemetry?.settings.latencyMs ?? null,
      checkedAt: telemetry?.settings.checkedAt ?? null,
      error: null,
      summary: adminRedisState === "LIVE" ? (isKm ? "Admin Redis ដំណើរការល្អ" : "Admin Redis online") : "UNSET",
      source: "/admin/settings",
      metrics: [{ label: "Status", value: adminRedisState }],
      group: "internal",
    };

    const r2: ServiceItem = {
      id: "r2-storage",
      name: "Cloudflare R2",
      category: isKm ? "កន្លែងផ្ទុក" : "Storage",
      role: isKm ? "ឯកសារសំឡេង និងម៉ូដែល .pth/.index" : "Audio outputs & .pth/.index models",
      state: "UNSET",
      url: null,
      latencyMs: null,
      checkedAt: telemetry?.settings.checkedAt ?? null,
      error: null,
      summary: r2Configured
        ? isKm
          ? "បានកំណត់រួច · មិនទាន់មានការពិនិត្យផ្ទាល់"
          : "Configured · no live storage probe"
        : isKm
          ? "មិនទាន់កំណត់ · មិនទាន់មានការពិនិត្យផ្ទាល់"
          : "Not configured · no live probe",
      source: "/admin/settings",
      metrics: [{ label: isKm ? "ការកំណត់" : "Configured", value: r2Configured ? "Yes" : "No" }],
      group: "external",
    };

    const edge: ServiceItem = {
      id: "cloudflare-edge",
      name: "Cloudflare",
      category: "DNS · WAF",
      role: "DNS · WAF · Bot Fight Mode · Rate Limit · Web Analytics",
      state: cloudflareState,
      url: websiteProbe?.url ?? studioProbe?.url ?? null,
      latencyMs: cloudflareProbe?.latencyMs ?? null,
      checkedAt: cloudflareProbe?.checkedAt ?? probes?.checkedAt ?? null,
      error: cloudflareProbe ? null : isKm ? "មិនឃើញ Cloudflare header" : "No Cloudflare header observed",
      summary: cloudflareProbe
        ? isKm
          ? "Cloudflare Edge កំពុងដំណើរការ"
          : "Cloudflare edge headers observed"
        : "UNSET",
      source: "HTTP cf-ray header",
      metrics: [{ label: "Edge", value: cloudflareState }],
      group: "external",
    };

    const vercel: ServiceItem = {
      id: "vercel-hosting",
      name: "Vercel",
      category: isKm ? "គេហទំព័រ" : "Hosting",
      role: "Next.js · apps/web",
      state: vercelState,
      url: vercelProbe?.url ?? null,
      latencyMs: vercelProbe?.latencyMs ?? null,
      checkedAt: vercelProbe?.checkedAt ?? probes?.checkedAt ?? null,
      error: null,
      summary: vercelState === "LIVE" ? (isKm ? "Vercel កំពុងដំណើរការ" : "Vercel runtime & header live") : "UNSET",
      source: "x-vercel-id header",
      metrics: [{ label: "Hosting", value: vercelState }],
      group: "external",
    };

    const contabo: ServiceItem = {
      id: "contabo-vps",
      name: "Contabo VPS · 4 vCPU",
      category: "VPS",
      role: "FastAPI · Java Admin Service · Redis",
      state: javaAdminState === "LIVE" || apiState === "LIVE" ? "LIVE" : javaAdminState === "DOWN" || apiState === "DOWN" ? "DOWN" : "UNSET",
      url: null,
      latencyMs: telemetry?.resources.latencyMs ?? apiProbe?.latencyMs ?? null,
      checkedAt: checkedAtOf(telemetry?.resources, resources?.checked_at) ?? apiProbe?.checkedAt ?? null,
      error: telemetry?.resources.error ?? apiProbe?.error ?? null,
      summary: `Java Admin ${javaAdminState} · FastAPI ${apiState}`,
      source: "Java Admin & FastAPI probes",
      metrics: [
        { label: "vCPU", value: resources?.cpu_count == null ? "—" : String(resources.cpu_count) },
        { label: "RAM", value: resources?.host_memory_used_percent == null ? "UNSET" : `${displayNum(numberValue(resources.host_memory_used_percent))}%` },
      ],
      group: "external",
    };

    const neonProvider: ServiceItem = {
      id: "neon-provider",
      name: "Neon PostgreSQL",
      category: "DB",
      role: isKm ? "PostgreSQL សម្រាប់អតិថិជន និងអ្នកគ្រប់គ្រង" : "Managed PostgreSQL (Customer + Admin)",
      state: neonProviderState,
      url: null,
      latencyMs: readiness?.databaseLatencyMs ?? numberValue(db?.query_latency_ms),
      checkedAt: external?.apiReadiness.probe.checkedAt ?? checkedAtOf(telemetry?.database, db?.checked_at),
      error: customerDatabaseState === "DOWN" || db?.connected === false ? (isKm ? "DB មានបញ្ហា" : "Database probe failed") : null,
      summary: `Customer ${customerDatabaseState} · Admin ${db?.connected === true ? "LIVE" : db?.connected === false ? "DOWN" : "UNSET"}`,
      source: "SELECT 1 readiness probes",
      metrics: [{ label: "Neon", value: neonProviderState }],
      group: "external",
    };

    const vast: ServiceItem = {
      id: "gpu-worker",
      name: "Colab / Vast.ai GPU",
      category: "GPU",
      role: "Tesla T4 · 1 job/GPU",
      state: gpuState,
      url: null,
      latencyMs: null,
      checkedAt: external?.apiReadiness.probe.checkedAt ?? null,
      error: gpuState === "DOWN" ? (isKm ? "ម៉ាស៊ីន GPU ដាច់ខណៈមានការងារសកម្ម" : "GPU worker offline with active jobs") : null,
      summary:
        gpuState === "STANDBY"
          ? isKm
            ? "រង់ចាំតាមតម្រូវការ (0 ការងារ)"
            : "Standby on demand (0 active jobs)"
          : gpuState === "LIVE"
            ? isKm
              ? `កំពុងដំណើរការ (${readiness?.gpuWorker.provider || "GPU"})`
              : `Online (${readiness?.gpuWorker.provider || "GPU"})`
            : "UNSET",
      source: "GET /api/v1/health/ready",
      metrics: [
        { label: "Provider", value: readiness?.gpuWorker.provider || "UNSET" },
        { label: isKm ? "ការងារសកម្ម" : "Active jobs", value: activeGpuJobs == null ? "UNSET" : String(activeGpuJobs) },
      ],
      group: "external",
    };

    const github: ServiceItem = {
      id: "github",
      name: "GitHub",
      category: "CI / Git",
      role: "RithRatana/musickh",
      state: "UNSET",
      url: "https://github.com/RithRatana/musickh",
      latencyMs: null,
      checkedAt: null,
      error: null,
      summary: isKm ? "មិនទាន់មានការពិនិត្យផ្ទាល់" : "No live GitHub probe configured",
      source: "Repository config",
      metrics: [{ label: "Repo", value: "RithRatana/musickh" }],
      link: "https://github.com/RithRatana/musickh",
      group: "external",
    };

    const browserTools: ServiceItem = {
      id: "browser-tools",
      name: "Web Audio DSP",
      category: "Studio",
      role: "Mix & Master · BPM & Key · Pitch · Converter",
      state: studioState,
      url: studioProbe?.url ?? "https://studio.musickh.com",
      latencyMs: studioProbe?.latencyMs ?? null,
      checkedAt: studioProbe?.checkedAt ?? null,
      error: studioProbe?.error ?? null,
      summary: studioState === "LIVE" ? (isKm ? "ដំណើរការលើកម្មវិធីរុករក" : "Served by live Studio frontend") : studioState,
      source: "Studio probe",
      metrics: [{ label: "Studio", value: studioState }],
      group: "internal",
    };

    const aiPipeline = (id: string, name: string, role: string): ServiceItem => ({
      id,
      name,
      category: "AI",
      role,
      state: "UNSET",
      url: null,
      latencyMs: null,
      checkedAt: telemetry?.providers.checkedAt ?? null,
      error: null,
      summary: isKm ? "មិនទាន់មានការពិនិត្យម៉ូដែលផ្ទាល់" : "No read-only model probe wired",
      source: "Pipeline config",
      metrics: [{ label: "Probe", value: "UNSET" }],
      group: "internal",
    });

    const configuredProviders = (telemetry?.providers.value?.items ?? [])
      .filter((provider) => {
        const slug = (provider.slug || provider.name || "").toLowerCase();
        return slug && !["internal", "self-hosted", "local"].includes(slug);
      })
      .map((provider, index): ServiceItem => ({
        id: `ai-provider-${provider.slug || index}`,
        name: formatProviderName(provider, index),
        category: "External AI API",
        role: provider.provider_kind || "AI API",
        state: "UNSET",
        url: null,
        latencyMs: null,
        checkedAt: telemetry?.providers.checkedAt ?? null,
        error: null,
        summary: isKm ? "បានកំណត់ក្នុង Admin · មិនទាន់ហៅសាកល្បង" : "Configured in Admin · no live test call",
        source: "/admin/ai/providers",
        metrics: [
          { label: "Model", value: stringValue(provider.default_model_id, "—") },
          { label: "Probe", value: "UNSET" },
        ],
        group: "external",
      }));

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
      aiPipeline("ai-music", "ACE-Step", "AI Music"),
      aiPipeline("ai-cover", "SoulX-SVC / RVC v2", "AI Song Cover"),
      aiPipeline("stem-splitter", "BS-RoFormer / Demucs", "Stem Splitter"),
      aiPipeline("ai-lyrics", "AI Lyrics", "Lyrics API"),
      aiPipeline("ai-video", "AI Video", "Video API"),
      ...configuredProviders,
    ];
  }, [
    activeGpuJobs,
    adminProbe,
    adminRedisState,
    apiProbe,
    apiState,
    appProbe,
    cloudflareProbe,
    cloudflareState,
    customerDatabaseState,
    customerRedisState,
    db,
    dbResultState,
    external,
    gpuState,
    isKm,
    javaAdminState,
    javaRuntime,
    maintenanceMode,
    neonProviderState,
    probes,
    r2Configured,
    readiness,
    resources,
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

  const directProbes = [
    "website",
    "app-site",
    "studio-site",
    "admin-site",
    "fastapi-api",
    "java-admin",
    "customer-neon",
    "admin-neon",
    "redis-queue",
  ]
    .map((id) => servicesById.get(id))
    .filter((item): item is ServiceItem => Boolean(item));

  const sparklines: SparklineSeries[] = useMemo(
    () =>
      directProbes
        .map((svc) => ({
          id: svc.id,
          name: svc.name,
          state: svc.state,
          points: historyMap[svc.id] || [],
        }))
        .filter((s) => s.points.length > 0),
    [directProbes, historyMap]
  );

  const incidentIds = new Set([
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
    (item) => incidentIds.has(item.id) && (item.state === "DOWN" || item.state === "DEGRADED")
  );
  const unprobedServices = serviceItems.filter((item) => item.state === "UNSET");

  const cpuCount = numberValue(resources?.cpu_count);
  const loadAvg = numberValue(resources?.load_avg_1m);
  const cpuLoadPercent = cpuCount && loadAvg !== null ? Math.min(100, (loadAvg / cpuCount) * 100) : null;
  const ramPercent = numberValue(resources?.host_memory_used_percent);
  const diskPercent = numberValue(resources?.disk_used_percent);
  const uptimeSeconds = numberValue(resources?.uptime_seconds);

  const stateForNode = useCallback(
    (id: string): ServiceItem =>
      servicesById.get(id) ?? {
        id,
        name: id,
        category: "System",
        role: "UNSET",
        state: "UNSET",
        url: null,
        latencyMs: null,
        checkedAt: null,
        error: null,
        summary: "UNSET",
        source: "UNSET",
        metrics: [],
        group: "internal",
      },
    [servicesById]
  );

  const tabItems: Array<{ id: DashboardTab; label: string; icon: LucideIcon }> = [
    { id: "flow", label: t("serverStatus.tabs.flow"), icon: Workflow },
    { id: "cloud", label: t("serverStatus.tabs.cloud"), icon: Cloud },
    { id: "latency", label: t("serverStatus.tabs.latency"), icon: Activity },
    { id: "incidents", label: t("serverStatus.tabs.incidents"), icon: AlertTriangle },
  ];

  const content = (
    <div className="min-h-full bg-[#000000] text-[#ededed]">
      <main className="min-w-0 max-w-full space-y-4 overflow-x-hidden pb-8">
        {/* Crisp Monochrome Header */}
        <header className="flex min-w-0 flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#71717a]">
              <Activity className="h-3.5 w-3.5 text-[#ededed]" />
              {t("serverStatus.eyebrow")}
            </div>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#ededed] sm:text-2xl">
              {t("serverStatus.title")}
            </h1>
            <p className="mt-1 text-xs text-[#71717a]">{t("serverStatus.subtitle")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden font-mono text-[11px] tabular-nums text-[#71717a] sm:inline">
              {t("serverStatus.checkedAgo").replace("{s}", String(secondsSinceCheck))}
            </span>
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition ${
                autoRefresh
                  ? "border-[#10b981]/30 bg-[#10b981]/10 text-[#10b981]"
                  : "border-white/[0.08] bg-[#0a0a0a] text-[#a1a1aa] hover:border-white/[0.22] hover:text-[#ededed]"
              }`}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: autoRefresh ? "#10b981" : "#52525b" }}
              />
              {autoRefresh ? t("serverStatus.liveBadge") : t("serverStatus.pausedBadge")}
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#ededed] px-3 text-xs font-semibold text-[#000000] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {t("serverStatus.refreshBtn")}
            </button>
            <button
              type="button"
              onClick={() => setFullscreen((v) => !v)}
              aria-label={fullscreen ? t("serverStatus.exitFullscreenBtn") : t("serverStatus.fullscreenBtn")}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] bg-[#0a0a0a] px-3 text-xs font-medium text-[#d4d4d8] transition hover:border-white/[0.22] hover:bg-[#141416] hover:text-white"
            >
              {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">
                {fullscreen ? t("serverStatus.exitFullscreenBtn") : t("serverStatus.fullscreenBtn")}
              </span>
            </button>
          </div>
        </header>

        {/* 4 Tabs — Solid #ededed Active Pill */}
        <nav
          className="flex w-full min-w-0 flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-1"
          aria-label="Server status tabs"
        >
          {tabItems.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition sm:flex-none ${
                  active
                    ? "bg-[#ededed] text-[#000000]"
                    : "text-[#a1a1aa] hover:bg-[#141416] hover:text-[#ededed]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Tab 1: System Flow */}
        {tab === "flow" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#ededed]">{t("serverStatus.flow.heading")}</h2>
                <p className="mt-0.5 text-xs text-[#71717a]">{t("serverStatus.flow.subheading")}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FLOW_FILTERS.map(({ id, labelKey, icon: Icon }) => {
                  const active = filter === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFilter(id)}
                      className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[11px] font-semibold transition ${
                        active
                          ? "border-[#ededed] bg-[#ededed] text-[#000000]"
                          : "border-white/[0.08] bg-[#0a0a0a] text-[#a1a1aa] hover:border-white/[0.22] hover:text-[#ededed]"
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {t(labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>

            <SystemFlowMap
              layers={FLOW_LAYERS}
              filter={filter}
              selectedServiceId={selectedServiceId}
              fullscreen={fullscreen}
              stateForNode={stateForNode}
              onSelect={setSelectedServiceId}
              t={t}
              hostMetrics={{
                load: loadAvg === null ? "UNSET" : `${displayNum(loadAvg, 2)}`,
                ram: ramPercent === null ? "UNSET" : `${displayNum(ramPercent)}%`,
                disk: diskPercent === null ? "UNSET" : `${displayNum(diskPercent)}%`,
                uptime: uptimeSeconds === null ? "UNSET" : `${displayNum(uptimeSeconds, 0)}s`,
              }}
            />
          </div>
        )}

        {/* Tab 2: Cloud Ecosystem */}
        {tab === "cloud" && (
          <CloudEcosystemOrbit
            externalProviders={externalProviders}
            configuredProviders={configuredProviders}
            locale={locale}
            onSelectDetails={setSelectedServiceId}
            t={t}
          />
        )}

        {/* Tab 3: Latency & Resources */}
        {tab === "latency" && (
          <LatencyResourcesView
            cpuLoadPercent={cpuLoadPercent}
            loadAvg={loadAvg}
            cpuCount={cpuCount}
            diskPercent={diskPercent}
            ramPercent={ramPercent}
            uptimeSeconds={uptimeSeconds}
            javaRuntime={javaRuntime}
            sparklines={sparklines}
            probedServices={directProbes}
            onSelect={setSelectedServiceId}
            t={t}
          />
        )}

        {/* Tab 4: Incidents & Alerts */}
        {tab === "incidents" && (
          <IncidentsTerminalView
            incidents={incidents}
            unprobedServices={unprobedServices}
            gpuState={gpuState}
            probeLogs={probeLogs}
            logsPaused={logsPaused}
            onToggleLogsPaused={() => setLogsPaused((v) => !v)}
            locale={locale}
            onSelect={setSelectedServiceId}
            t={t}
          />
        )}
      </main>

      {/* Service Details Drawer */}
      {selectedService && (
        <div
          className="fixed inset-0 z-[90] flex justify-end bg-black/60 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedServiceId(null);
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="system-service-details-title"
            className="flex h-full w-full max-w-[420px] flex-col border-l border-white/[0.08] bg-[#0a0a0a] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] p-5">
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717a]">
                  {selectedService.category}
                </div>
                <h2 id="system-service-details-title" className="mt-1 text-base font-semibold text-[#ededed]">
                  {selectedService.name}
                </h2>
                <p className="mt-1 text-xs text-[#71717a]">{selectedService.role}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedServiceId(null)}
                aria-label={t("serverStatus.drawer.close")}
                className="rounded-lg border border-white/[0.08] p-1.5 text-[#a1a1aa] hover:border-white/[0.22] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              <div className="flex items-center justify-between">
                <StatusBadge state={selectedService.state} />
                <span className="font-mono text-xs tabular-nums text-[#d4d4d8]">
                  {selectedService.latencyMs === null ? "—" : `${displayNum(selectedService.latencyMs, 2)} ms`}
                </span>
              </div>

              <div>
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#71717a]">
                  {t("serverStatus.drawer.hostUrl")}
                </div>
                <div className="break-all rounded-lg border border-white/[0.08] bg-[#000000] p-3 font-mono text-[11px] text-[#d4d4d8]">
                  {selectedService.url || t("serverStatus.drawer.notConfigured")}
                </div>
              </div>

              <div className="grid gap-2">
                <div className="rounded-lg border border-white/[0.08] bg-[#0f0f10] p-3">
                  <div className="text-[10px] text-[#71717a]">{t("serverStatus.drawer.lastChecked")}</div>
                  <div className="mt-1 font-mono text-[11px] tabular-nums text-[#ededed]">
                    {formatTimestamp(selectedService.checkedAt, locale, t("serverStatus.drawer.notChecked"))}
                  </div>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#0f0f10] p-3">
                  <div className="text-[10px] text-[#71717a]">{t("serverStatus.drawer.probeSource")}</div>
                  <div className="mt-1 font-mono text-[11px] text-[#ededed]">{selectedService.source}</div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#71717a]">
                  {t("serverStatus.drawer.runtimeDetails")}
                </div>
                <div className="space-y-1.5">
                  {selectedService.metrics.map((metric) => (
                    <div
                      key={metric.label}
                      className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0f0f10] px-3 py-2 text-xs"
                    >
                      <span className="text-[#71717a]">{metric.label}</span>
                      <span className="font-mono tabular-nums text-[#ededed]">{metric.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedService.error && (
                <div className="rounded-lg border border-[#ef4444]/30 bg-[#ef4444]/[0.06] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#fca5a5]">
                    {t("serverStatus.drawer.probeReason")}
                  </div>
                  <p className="mt-1 break-words font-mono text-xs text-[#fecaca]">{selectedService.error}</p>
                </div>
              )}

              <p className="text-xs leading-5 text-[#71717a]">{selectedService.summary}</p>
            </div>

            <div className="border-t border-white/[0.08] p-4">
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#ededed] px-4 text-xs font-semibold text-[#000000] transition hover:bg-white disabled:opacity-50"
              >
                {loading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                {t("serverStatus.drawer.recheckNow")}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#000000] p-4 sm:p-6">
        <div className="mx-auto max-w-[1440px]">{content}</div>
      </div>
    );
  }

  return <AdminShell>{content}</AdminShell>;
}
