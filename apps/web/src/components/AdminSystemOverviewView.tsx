"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Code2,
  Cpu,
  CreditCard,
  Database,
  GitBranch,
  Globe2,
  HardDrive,
  KeyRound,
  Layers,
  Mic2,
  RefreshCw,
  Server,
  Shield,
  Workflow,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminAlertChannelsPanel } from "@/components/admin/ui/AdminAlertChannelsPanel";
import { useI18n } from "@/i18n/I18nProvider";
import { getApiBase } from "@/lib/api";
import { useAdminLiveStream } from "@/lib/use-admin-live-stream";

type ProbeId = "overview" | "database" | "resources" | "studio" | "settings";

const PROBE_PATHS: Record<ProbeId, string> = {
  overview: "/admin/overview",
  database: "/admin/extended/database-health",
  resources: "/admin/extended/system-resources",
  studio: "/admin/control-plane/config",
  settings: "/admin/settings",
};

interface ProbeState {
  status: number | null;
  error: string | null;
}

interface SystemTelemetry {
  overview: any;
  database: any;
  resources: any;
  studioRuntime: any;
  integrations: Array<{ name: string; configured: boolean; mode: string }>;
  apiOnline: boolean;
  apiLatencyMs: number | null;
  probeLatencies: {
    overviewMs: number | null;
    databaseMs: number | null;
    resourcesMs: number | null;
    studioMs: number | null;
    settingsMs: number | null;
  };
  probeStates: Record<ProbeId, ProbeState>;
  apiError: string | null;
  checkedAt: Date;
}

type ProbeHistory = Record<ProbeId, number[]>;

const emptyProbeHistory = (): ProbeHistory => ({
  overview: [],
  database: [],
  resources: [],
  studio: [],
  settings: [],
});

type SystemNodeId =
  | "website"
  | "studio"
  | "admin"
  | "api"
  | "postgres"
  | "redis"
  | "storage"
  | "gpu"
  | "github"
  | "cloudflare"
  | "oauth"
  | "backend-cloud"
  | "neon"
  | "r2"
  | "redis-cloud"
  | "runpod"
  | "payments";

function semanticColor(state: "live" | "warn" | "down" | "unset"): string {
  return {
    live: "#34D399",
    warn: "#FBBF24",
    down: "#FB7185",
    unset: "#71717A",
  }[state];
}

function SvgStatusBadge({
  x,
  y,
  state,
  label,
}: {
  x: number;
  y: number;
  state: "live" | "warn" | "down" | "unset";
  label: string;
  pulse?: boolean;
}) {
  const stroke = semanticColor(state);
  const fill = `${stroke}1F`;
  const text = stroke;
  const width = Math.max(46, label.length * 6.5 + 18);
  return (
    <g transform={`translate(${x - width}, ${y})`}>
      <rect
        x="0"
        y="0"
        width={width}
        height="17"
        rx="8.5"
        fill={fill}
        stroke={stroke}
        strokeOpacity="0.45"
        strokeWidth="0.9"
      />
      <circle cx="9" cy="8.5" r="2.6" fill={stroke} />
      <text x="16" y="11.6" fill={text} fontSize="8.5" fontWeight="700" letterSpacing="0.5">
        {label}
      </text>
    </g>
  );
}

function SvgNodeIcon({
  x,
  y,
  icon: Icon,
  state = "live",
}: {
  x: number;
  y: number;
  icon: LucideIcon;
  state?: "live" | "warn" | "down" | "unset";
}) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <Icon size={15} strokeWidth={1.8} color={semanticColor(state)} />
    </g>
  );
}

function LatencySparkline({ values, color = "#34D399" }: { values: number[]; color?: string }) {
  if (values.length === 0) {
    return <span className="text-xs font-mono text-zinc-500">—</span>;
  }

  const width = 140;
  const height = 32;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const spread = high - low || 1;
  const points = values
    .map((value, index) => {
      const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
      const y = height - 3 - ((value - low) / spread) * (height - 6);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-8 w-[140px] overflow-visible"
      role="img"
      aria-label={`Last ${values.length} live latency measurements`}
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

interface DiagnosticIssue {
  id: string;
  severity: "critical" | "warning";
  component: string;
  message: string;
  href: string;
}

function StatusDot({ state }: { state: "online" | "warn" | "offline" | "unset" }) {
  const color =
    state === "online"
      ? "bg-emerald-500"
      : state === "warn"
        ? "bg-amber-400"
        : state === "offline"
          ? "bg-rose-400"
          : "bg-zinc-500";
  return <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${color}`} />;
}

export function AdminSystemOverviewView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [data, setData] = useState<SystemTelemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [showRawJson, setShowRawJson] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [diagramTab, setDiagramTab] = useState<"app" | "cloud" | "latency" | "incidents">("app");
  const [flowMode, setFlowMode] = useState<"all" | "studio" | "website" | "admin">("all");
  const [selectedNode, setSelectedNode] = useState<SystemNodeId>("api");
  const [secondsSinceCheck, setSecondsSinceCheck] = useState(0);
  const [probeHistory, setProbeHistory] = useState<ProbeHistory>(emptyProbeHistory);
  const loadInFlight = useRef(false);
  const { snapshot: sseSnapshot, connected: sseConnected } = useAdminLiveStream(autoRefresh);

  useEffect(() => {
    if (!sseSnapshot) return;
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        overview: prev.overview
          ? {
              ...prev.overview,
              total_users: sseSnapshot.total_users,
              active_users: sseSnapshot.active_users,
              total_songs: sseSnapshot.total_songs,
              active_jobs: sseSnapshot.active_jobs,
              failed_jobs: sseSnapshot.failed_jobs,
            }
          : prev.overview,
        resources: prev.resources
          ? {
              ...prev.resources,
              load_avg_1m: sseSnapshot.load_avg_1m,
              cpu_count: sseSnapshot.cpu_count,
            }
          : prev.resources,
        database: prev.database
          ? { ...prev.database, ok: sseSnapshot.database_ok }
          : prev.database,
      };
    });
  }, [sseSnapshot]);

  const load = useCallback(async (silent = false) => {
    if (loadInFlight.current) return;
    loadInFlight.current = true;
    if (!silent) setLoading(true);
    const timed = async <T,>(path: string): Promise<{
      value: T | null;
      ms: number | null;
      status: number | null;
      error: string | null;
    }> => {
      const start = performance.now();
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 12_000);
      try {
        const response = await fetch(`${getApiBase()}${path}`, {
          method: "GET",
          cache: "no-store",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "Accept-Language": locale,
          },
          signal: controller.signal,
        });
        const ms = Math.round(performance.now() - start);
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          const message = body?.detail || body?.message || `HTTP ${response.status}`;
          return { value: null, ms, status: response.status, error: String(message) };
        }
        return { value: body as T, ms, status: response.status, error: null };
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err);
        return { value: null, ms: null, status: null, error };
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    try {
      const [ovRes, dbRes, resRes, studioRes, settingsRes] = await Promise.all([
        timed<any>(PROBE_PATHS.overview),
        timed<any>(PROBE_PATHS.database),
        timed<any>(PROBE_PATHS.resources),
        timed<any>(PROBE_PATHS.studio),
        timed<any>(PROBE_PATHS.settings),
      ]);

      const results: Record<ProbeId, typeof ovRes> = {
        overview: ovRes,
        database: dbRes,
        resources: resRes,
        studio: studioRes,
        settings: settingsRes,
      };
      const apiOnline = ovRes.status !== null && ovRes.status >= 200 && ovRes.status < 300;
      const apiError = apiOnline
        ? null
        : ovRes.error || (isKm ? "មិនអាចតភ្ជាប់ទៅ Backend API បានទេ" : "Backend API is unreachable");
      const overview = ovRes.value;
      const database = dbRes.value;
      const resources = resRes.value;
      const studioRuntime = studioRes.value;
      const integrations = settingsRes.value?.integrations || [];

      setProbeHistory((previous) => {
        const next = { ...previous };
        for (const id of Object.keys(results) as ProbeId[]) {
          const ms = results[id].ms;
          if (ms !== null) next[id] = [...previous[id], ms].slice(-20);
        }
        return next;
      });

      setData({
        overview,
        database,
        resources,
        studioRuntime,
        integrations,
        apiOnline,
        apiLatencyMs: ovRes.ms,
        probeLatencies: {
          overviewMs: ovRes.ms,
          databaseMs: dbRes.ms,
          resourcesMs: resRes.ms,
          studioMs: studioRes.ms,
          settingsMs: settingsRes.ms,
        },
        probeStates: {
          overview: { status: ovRes.status, error: ovRes.error },
          database: { status: dbRes.status, error: dbRes.error },
          resources: { status: resRes.status, error: resRes.error },
          studio: { status: studioRes.status, error: studioRes.error },
          settings: { status: settingsRes.status, error: settingsRes.error },
        },
        apiError,
        checkedAt: new Date(),
      });
      setSecondsSinceCheck(0);
    } finally {
      loadInFlight.current = false;
      if (!silent) setLoading(false);
    }
  }, [isKm, locale]);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const tick = window.setInterval(() => {
      setSecondsSinceCheck((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void load(true);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, load]);

  const ov = data?.overview;
  const db = data?.database;
  const res = data?.resources;
  const studioRuntime = data?.studioRuntime;
  const integrations = data?.integrations || [];
  const infra = ov?.infrastructure;

  const findIntegration = (keyword: string) =>
    integrations.find((item) => item.name.toLowerCase().includes(keyword.toLowerCase()));

  const neonInt = findIntegration("neon");
  const r2Int = findIntegration("r2");
  const runpodInt = findIntegration("runpod");
  const oauthInt = findIntegration("oauth");
  const paymentInt = findIntegration("payment");
  const isNeonCloud = neonInt?.mode === "production";
  const isR2Configured = Boolean(r2Int?.configured);
  const isOauthConfigured = Boolean(oauthInt?.configured);
  const isPaymentConfigured = Boolean(paymentInt?.configured);
  const isProdHost = typeof window !== "undefined" && !window.location.hostname.includes("localhost") && window.location.hostname !== "127.0.0.1";

  const apiOnline = Boolean(data?.apiOnline);
  const databaseProbeStatus = data?.probeStates.database.status ?? null;
  const databaseProbeKnown = databaseProbeStatus !== null && databaseProbeStatus >= 200 && databaseProbeStatus < 300;
  const dbOnline = databaseProbeKnown && (db?.connected === true || db?.ok === true || db?.status === "ok" || db?.status === "healthy");
  const redisConfigured = typeof infra?.redis_online === "boolean" || typeof infra?.redis_connected === "boolean";
  const redisOnline = apiOnline && (infra?.redis_online === true || infra?.redis_connected === true);
  const gpuMock = Boolean(infra?.is_mock_mode);
  const gpuWorker = infra?.gpu_worker || {};
  const gpuConfigured = gpuWorker.configured === true || runpodInt?.configured === true;
  const gpuOnline = apiOnline && gpuWorker.online === true && !gpuMock;
  const studioProbeStatus = data?.probeStates.studio.status ?? null;
  const studioProbeOnline = studioProbeStatus !== null && studioProbeStatus >= 200 && studioProbeStatus < 300;
  const studioMaintenance = Boolean(studioRuntime?.config?.maintenance_mode);
  const storageBytes = typeof ov?.storage_total_bytes === "number" ? ov.storage_total_bytes : null;
  const storageMb = storageBytes === null ? null : (storageBytes / (1024 * 1024)).toFixed(1);
  const storageBackend = infra?.storage_backend ? String(infra.storage_backend).toUpperCase() : "—";
  const metricNumber = (value: unknown): number | null => {
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  const displayValue = (value: unknown): string =>
    value === null || value === undefined || value === "" ? "—" : String(value);
  const jobsTotal = metricNumber(ov?.total_jobs);
  const failedJobs = metricNumber(ov?.failed_jobs);
  const musicJobs = metricNumber(ov?.jobs_breakdown?.music);
  const rvcJobs = metricNumber(ov?.jobs_breakdown?.rvc);
  const sepJobs = metricNumber(ov?.jobs_breakdown?.separation);
  const rawDiskPct =
    res?.disk_used_percent ??
    res?.disk?.percent_used ??
    (metricNumber(res?.disk_total_gb) && metricNumber(res?.disk_used_gb) !== null
      ? (Number(res.disk_used_gb) / Number(res.disk_total_gb)) * 100
      : null);
  const diskPct = metricNumber(rawDiskPct);
  const storageHealthy = diskPct !== null && diskPct < 90;
  const runtimeLabel = res?.java_version
    ? `Java ${res.java_version}`
    : res?.python_version
      ? `Python ${res.python_version}`
      : "—";
  const migrationRevision = String(db?.alembic_revision ?? db?.flyway_version ?? "").trim();
  const hasMigrationRevision = migrationRevision !== "" && !["none", "unknown", "null"].includes(migrationRevision.toLowerCase());
  const databaseEngine = isNeonCloud ? "PostgreSQL (Neon)" : displayValue(db?.dialect || db?.engine || db?.database || (dbOnline ? "PostgreSQL" : null));
  const gpuDetails = [
    gpuWorker.gpu_name,
    gpuWorker.vram_gb != null ? `${gpuWorker.vram_gb} GB VRAM` : null,
    gpuWorker.latency_ms != null ? `${gpuWorker.latency_ms} ms` : null,
  ].filter(Boolean).join(" · ") || "—";
  const probes = data?.probeLatencies;

  const nodeSpecs: Record<
    SystemNodeId,
    {
      title: string;
      state: "live" | "warn" | "down" | "unset";
      badge: string;
      summary: string;
      href: string;
      metrics: Array<{ label: string; value: string }>;
      probeId?: ProbeId;
      endpoint?: string;
    }
  > = {
    website: {
      title: isKm ? "វេបសាយសាធារណៈ (Public Website)" : "Public Website (Next.js 16)",
      state: "unset",
      badge: "UNSET",
      summary: isKm
        ? "មិនទាន់មាន health endpoint សម្រាប់វាស់វេបសាយសាធារណៈដោយឡែកទេ"
        : "No dedicated health endpoint is configured for the public website",
      href: "/admin/settings/general",
      metrics: [
        { label: isKm ? "ស្ថានភាព" : "Status", value: isKm ? "មិនទាន់ត្រួតពិនិត្យ" : "Not directly probed" },
        { label: isKm ? "Runtime" : "Runtime", value: "Next.js 16 · React 19" },
        { label: isKm ? "Host" : "Host", value: typeof window !== "undefined" ? window.location.hostname : "—" },
      ],
    },
    studio: {
      title: "MusicKH AI Studio",
      state: !studioProbeOnline ? "unset" : studioMaintenance ? "warn" : "live",
      badge: !studioProbeOnline ? "UNSET" : studioMaintenance ? "MAINT" : "LIVE",
      summary: studioMaintenance
        ? isKm ? "ស្ទូឌីយោកំពុងបើករបៀបថែទាំ (Maintenance Mode)" : "Studio is currently paused in Maintenance Mode"
        : !studioProbeOnline
          ? isKm ? "មិនអាចផ្ទៀងផ្ទាត់ Studio Runtime បានទេ" : "Studio runtime probe is unavailable"
          : isKm ? "ដំណើរការបង្កើតចម្រៀង AI, ទំនុកច្រៀង និងបំម្លែងសំឡេង (role=user)" : "Serving AI Music, Lyrics, and Voice tools (role=user)",
      href: "/studio-management",
      probeId: "studio",
      endpoint: "/api/v1/admin/control-plane/config",
      metrics: [
        { label: isKm ? "របៀបថែទាំ" : "Maintenance", value: studioMaintenance ? "ON" : "OFF" },
        { label: isKm ? "Probe Latency" : "Probe Latency", value: probes?.studioMs !== null && probes?.studioMs !== undefined ? `${probes.studioMs} ms` : "—" },
        { label: isKm ? "អ្នកប្រើប្រាស់" : "Users", value: displayValue(ov?.total_users) },
        { label: isKm ? "បទចម្រៀង" : "Tracks", value: displayValue(ov?.total_songs) },
      ],
    },
    admin: {
      title: "Admin Console",
      state: apiOnline ? "live" : "down",
      badge: apiOnline ? "LIVE" : "DOWN",
      summary: isKm
        ? "ផ្ទាំងគ្រប់គ្រងផ្ទៃក្នុងដាច់ដោយឡែក (role=admin · Host-only Cookie)"
        : "Isolated internal control plane (role=admin · Host-only session)",
      href: "/admin/admin-accounts",
      probeId: "overview",
      endpoint: "/api/v1/admin/overview",
      metrics: [
        { label: isKm ? "ដែនសុវត្ថិភាព" : "Domain", value: typeof window !== "undefined" ? window.location.hostname : "—" },
        { label: isKm ? "CSRF / RBAC" : "CSRF / RBAC", value: "Enforced" },
        { label: isKm ? "បរិស្ថាន" : "Env", value: displayValue(infra?.app_env) },
        { label: isKm ? "Latency" : "Latency", value: data?.apiLatencyMs !== null && data?.apiLatencyMs !== undefined ? `${data.apiLatencyMs} ms` : "—" },
      ],
    },
    api: {
      title: "Backend API Gateway & Control Plane",
      state: apiOnline ? "live" : "down",
      badge: apiOnline ? "LIVE" : "DOWN",
      summary: apiOnline
        ? isKm ? `Backend API កំពុងឆ្លើយតប (${runtimeLabel})` : `Backend API responding · ${runtimeLabel}`
        : isKm ? "Backend API មិនឆ្លើយតបទេ" : "Backend API is unreachable",
      href: "/admin/infrastructure/system-resources",
      probeId: "overview",
      endpoint: "/api/v1/admin/overview",
      metrics: [
        { label: isKm ? "API Latency" : "API Latency", value: probes?.overviewMs !== null && probes?.overviewMs !== undefined ? `${probes.overviewMs} ms` : "—" },
        { label: isKm ? "Runtime" : "Runtime", value: runtimeLabel },
        { label: isKm ? "CPU / Load" : "CPU / Load", value: `${displayValue(res?.cpu_count)} vCPU · ${displayValue(res?.load_avg_1m)}` },
        { label: isKm ? "Env" : "Env", value: displayValue(infra?.app_env) },
      ],
    },
    postgres: {
      title: "PostgreSQL Database",
      state: !databaseProbeKnown ? "unset" : dbOnline ? "live" : "down",
      badge: !databaseProbeKnown ? "UNSET" : dbOnline ? "LIVE" : "DOWN",
      summary: dbOnline
        ? isKm ? "ការតភ្ជាប់ PostgreSQL ដំណើរការធម្មតា" : "PostgreSQL connection healthy and responding to live queries"
        : databaseProbeKnown
          ? isKm ? "ដាច់ការតភ្ជាប់ PostgreSQL!" : "PostgreSQL connection failed!"
          : isKm ? "មិនមានទិន្នន័យ health សម្រាប់ Database" : "Database health data unavailable",
      href: "/admin/infrastructure/database-health",
      probeId: "database",
      endpoint: "/api/v1/admin/extended/database-health",
      metrics: [
        { label: isKm ? "DB Probe" : "DB Probe", value: probes?.databaseMs !== null && probes?.databaseMs !== undefined ? `${probes.databaseMs} ms` : "—" },
        { label: isKm ? "Database Engine" : "Database Engine", value: databaseEngine },
        { label: isKm ? "តារាង (Tables)" : "Tables", value: displayValue(db?.public_tables_count ?? db?.tables_count) },
        ...(hasMigrationRevision ? [{ label: "Migration", value: migrationRevision.slice(0, 12) }] : []),
      ],
    },
    redis: {
      title: "Redis Job Queue",
      summary: redisOnline
        ? isKm ? "Redis Broker កំពុងរង់ចាំ និងគ្រប់គ្រងជួរការងារ AI" : "Redis broker online and managing Studio/AI job queues"
        : redisConfigured
          ? isKm ? "Redis មិនដំណើរការទេ" : "Redis broker is offline"
          : isKm ? "មិនទាន់កំណត់ Redis" : "Redis status not configured",
      state: redisOnline ? "live" : redisConfigured ? "down" : "unset",
      badge: redisOnline ? "LIVE" : redisConfigured ? "DOWN" : "UNSET",
      href: "/infrastructure/job-queue",
      probeId: "overview",
      endpoint: "/api/v1/admin/overview",
      metrics: [
        { label: isKm ? "ស្ថានភាព" : "Status", value: redisOnline ? "Online" : redisConfigured ? "Offline" : "Not configured" },
        { label: isKm ? "កំពុងរត់" : "Active Jobs", value: displayValue(ov?.active_jobs) },
        { label: isKm ? "បរាជ័យ" : "Failed Jobs", value: displayValue(failedJobs) },
        { label: isKm ? "សរុប" : "Total Jobs", value: `${displayValue(jobsTotal)} (M:${displayValue(musicJobs)} R:${displayValue(rvcJobs)} S:${displayValue(sepJobs)})` },
      ],
    },
    storage: {
      title: "Audio Storage",
      state: diskPct === null ? "unset" : storageHealthy ? "live" : "down",
      badge: diskPct === null ? "UNSET" : storageHealthy ? "LIVE" : "DEGRADED",
      summary: isKm
        ? `ផ្ទុកឯកសារសំឡេងលើ ${storageBackend} (${storageMb ?? "—"} MB)`
        : `Audio storage via ${storageBackend} · ${storageMb ?? "—"} MB`,
      href: "/admin/infrastructure/storage",
      probeId: "resources",
      endpoint: "/api/v1/admin/extended/system-resources",
      metrics: [
        { label: isKm ? "Driver" : "Driver", value: storageBackend },
        { label: isKm ? "ទំហំប្រើប្រាស់" : "Used Audio", value: `${storageMb ?? "—"} MB` },
        { label: isKm ? "ថាស Host" : "Host Disk", value: diskPct === null ? "—" : `${diskPct.toFixed(1)}%` },
        { label: "Cloudflare R2", value: isR2Configured ? "Configured" : "Not Configured" },
      ],
    },
    gpu: {
      title: "GPU Worker",
      state: gpuOnline ? "live" : gpuConfigured ? "down" : gpuMock ? "warn" : "unset",
      badge: gpuOnline ? "LIVE" : gpuConfigured ? "DOWN" : gpuMock ? "STANDBY" : "UNSET",
      summary: gpuOnline
        ? gpuDetails
        : gpuMock
          ? isKm ? "កំពុងប្រើ Mock Worker — មិនទាន់មានការតភ្ជាប់ GPU ផ្ទាល់ទេ" : "Mock worker selected; no live GPU connection"
          : gpuConfigured
            ? isKm ? "GPU Worker ដែលបានកំណត់មិនឆ្លើយតប" : "Configured GPU worker is not responding"
            : isKm ? "មិនទាន់កំណត់ GPU Worker" : "GPU worker not configured",
      href: "/infrastructure/gpu-workers",
      probeId: "overview",
      endpoint: "/api/v1/admin/overview",
      metrics: [
        { label: isKm ? "ម៉ូដែល GPU" : "GPU Model", value: displayValue(gpuWorker.gpu_name) },
        { label: isKm ? "VRAM" : "VRAM", value: gpuWorker.vram_gb != null ? `${gpuWorker.vram_gb} GB` : "—" },
        { label: isKm ? "Worker RTT" : "Worker RTT", value: gpuWorker.latency_ms != null ? `${gpuWorker.latency_ms} ms` : "—" },
        { label: isKm ? "ការងារកំពុងរត់" : "Active Jobs", value: displayValue(ov?.active_jobs) },
      ],
    },
    github: {
      title: "GitHub Monorepo",
      state: "unset",
      badge: "SOURCE",
      summary: isKm ? "ឃ្លាំងកូដដើម musickh-ai និង CI/CD pipeline" : "Source repository musickh-ai with CI/CD workflows",
      href: "/admin/infrastructure/cloud-services",
      metrics: [
        { label: "Repository", value: "musickh-ai" },
        { label: "Frontend", value: "apps/web (Next.js 16)" },
        { label: "Backend", value: "apps/api (FastAPI)" },
        { label: "Services", value: "Java + Python AI" },
      ],
    },
    cloudflare: {
      title: "Cloudflare Workers & DNS",
      state: "unset",
      badge: "UNSET",
      summary: isKm
        ? "មិនមាន health endpoint ដោយផ្ទាល់សម្រាប់ត្រួតពិនិត្យ Cloudflare Edge ទេ"
        : "No direct health endpoint is configured for Cloudflare Edge",
      href: "/admin/infrastructure/cloud-services",
      metrics: [
        { label: isKm ? "Host" : "Host", value: typeof window !== "undefined" ? window.location.hostname : "—" },
        { label: "Edge health", value: isKm ? "មិនទាន់ត្រួតពិនិត្យ" : "Not directly probed" },
        { label: "R2 Bucket", value: isR2Configured ? "Configured" : "Not Configured" },
        { label: "Settings Probe", value: probes?.settingsMs !== null && probes?.settingsMs !== undefined ? `${probes.settingsMs} ms` : "—" },
      ],
    },
    oauth: {
      title: "Google OAuth / SSO",
      state: isOauthConfigured ? "warn" : "unset",
      badge: isOauthConfigured ? "READY" : "UNSET",
      summary: isOauthConfigured
        ? isKm ? "Google OAuth ត្រូវបានកំណត់រួចរាល់ក្នុង Vault" : "Google OAuth credentials configured in encrypted Vault"
        : isKm ? "មិនទាន់កំណត់ Google OAuth ទេ" : "Google OAuth is not configured yet",
      href: "/admin/settings/integrations",
      probeId: "settings",
      endpoint: "/api/v1/admin/settings",
      metrics: [
        { label: isKm ? "ស្ថានភាព" : "Status", value: isOauthConfigured ? "Configured" : "Not Configured" },
        { label: "Vault", value: "AES-256-GCM" },
        { label: "Mode", value: String(oauthInt?.mode || "unset") },
        { label: "Scope", value: "User Studio Login" },
      ],
    },
    "backend-cloud": {
      title: "MusicKH AI Backend Services",
      state: apiOnline ? "live" : "down",
      badge: apiOnline ? "LIVE" : "DOWN",
      summary: isKm
        ? "API Gateway និងសេវាកម្ម Backend សម្រាប់ Website, Studio និង Admin"
        : "Core API Gateway & backend services powering Website, Studio, and Admin",
      href: "/admin/infrastructure/system-resources",
      probeId: "overview",
      endpoint: "/api/v1/admin/overview",
      metrics: [
        { label: "API Latency", value: probes?.overviewMs !== null && probes?.overviewMs !== undefined ? `${probes.overviewMs} ms` : "—" },
        { label: "Runtime", value: runtimeLabel },
        { label: "Host CPU", value: `${displayValue(res?.cpu_count)} vCPU` },
        { label: "Load Avg 1m", value: displayValue(res?.load_avg_1m) },
      ],
    },
    neon: {
      title: "Neon PostgreSQL",
      state: dbOnline ? "live" : "down",
      badge: !databaseProbeKnown ? "UNSET" : !dbOnline ? "DOWN" : "LIVE",
      summary: !dbOnline
        ? isKm ? "ដាច់ការតភ្ជាប់ PostgreSQL" : "Database offline"
        : isNeonCloud
          ? isKm ? "ភ្ជាប់ Neon Cloud PostgreSQL ផ្ទាល់" : "Connected to Neon Cloud PostgreSQL"
          : isKm ? "ភ្ជាប់ PostgreSQL Local Dev" : "Connected to Local PostgreSQL",
      href: "/admin/infrastructure/database-health",
      probeId: "database",
      endpoint: "/api/v1/admin/extended/database-health",
      metrics: [
        { label: "DB Probe", value: probes?.databaseMs !== null && probes?.databaseMs !== undefined ? `${probes.databaseMs} ms` : "—" },
        { label: "Database Engine", value: databaseEngine },
        { label: "Tables", value: displayValue(db?.public_tables_count ?? db?.tables_count) },
      ],
    },
    r2: {
      title: "Cloudflare R2 Storage",
      state: isR2Configured ? "warn" : "unset",
      badge: isR2Configured ? "READY" : "UNSET",
      summary: isR2Configured
        ? isKm ? "ភ្ជាប់ Cloudflare R2 សម្រាប់ផ្ទុកឯកសារសំឡេង" : "Cloudflare R2 configured for audio & cover storage"
        : isKm ? "កំពុងប្រើថាស Local (R2 មិនទាន់កំណត់)" : "Using local disk fallback (R2 not configured)",
      href: "/admin/settings/integrations",
      probeId: "settings",
      endpoint: "/api/v1/admin/settings",
      metrics: [
        { label: "R2 Vault", value: isR2Configured ? "Configured" : "Not Configured" },
        { label: "Active Driver", value: storageBackend },
        { label: "Stored Size", value: `${storageMb ?? "—"} MB` },
        { label: "Disk Used", value: diskPct === null ? "—" : `${diskPct.toFixed(1)}%` },
      ],
    },
    "redis-cloud": {
      title: "Redis Queue",
      state: redisOnline ? "live" : redisConfigured ? "down" : "unset",
      badge: redisOnline ? "LIVE" : redisConfigured ? "DOWN" : "UNSET",
      summary: redisOnline
        ? isKm ? "Redis Queue ដំណើរការធម្មតា" : "Redis queue broker online"
        : redisConfigured
          ? isKm ? "Redis Queue បិទ" : "Redis queue broker offline"
          : isKm ? "មិនទាន់កំណត់ Redis" : "Redis status not configured",
      href: "/infrastructure/job-queue",
      probeId: "overview",
      endpoint: "/api/v1/admin/overview",
      metrics: [
        { label: "Status", value: redisOnline ? "Online" : "Offline" },
        { label: "Active Jobs", value: displayValue(ov?.active_jobs) },
        { label: "Failed Jobs", value: displayValue(failedJobs) },
        { label: "Total Jobs", value: displayValue(jobsTotal) },
      ],
    },
    runpod: {
      title: "GPU Worker",
      state: gpuOnline ? "live" : gpuConfigured ? "down" : gpuMock ? "warn" : "unset",
      badge: gpuOnline ? "LIVE" : gpuConfigured ? "DOWN" : gpuMock ? "STANDBY" : "UNSET",
      summary: gpuOnline
        ? gpuDetails
        : gpuMock
          ? isKm ? "កំពុងប្រើ Mock Worker — មិនទាន់មានការតភ្ជាប់ GPU ផ្ទាល់ទេ" : "Mock worker selected; no live GPU connection"
          : gpuConfigured
            ? isKm ? "GPU Worker ដែលបានកំណត់មិនឆ្លើយតប" : "Configured GPU worker is not responding"
            : isKm ? "មិនទាន់កំណត់ GPU Worker" : "GPU worker not configured",
      href: "/infrastructure/gpu-workers",
      probeId: "overview",
      endpoint: "/api/v1/admin/overview",
      metrics: [
        { label: "GPU Model", value: displayValue(gpuWorker.gpu_name) },
        { label: "VRAM", value: gpuWorker.vram_gb != null ? `${gpuWorker.vram_gb} GB` : "—" },
        { label: "Worker RTT", value: gpuWorker.latency_ms != null ? `${gpuWorker.latency_ms} ms` : "—" },
        { label: "Models Loaded", value: displayValue(gpuWorker.models_loaded) },
      ],
    },
    payments: {
      title: "Payments & SMTP",
      state: isPaymentConfigured ? "warn" : "unset",
      badge: isPaymentConfigured ? "READY" : "UNSET",
      summary: isPaymentConfigured
        ? isKm ? "ប្រព័ន្ធទូទាត់ត្រូវបានកំណត់រួចរាល់" : "Payment gateway credentials configured in Vault"
        : isKm ? "មិនទាន់កំណត់ប្រព័ន្ធទូទាត់ និង SMTP ទេ" : "Payments & SMTP are not configured yet",
      href: "/admin/settings/integrations",
      probeId: "settings",
      endpoint: "/api/v1/admin/settings",
      metrics: [
        { label: "Payments", value: isPaymentConfigured ? "Configured" : "Not Configured" },
        { label: "SMTP Mode", value: String(findIntegration("smtp")?.configured ? "Configured" : "Not Configured") },
        { label: "Vault", value: "Encrypted" },
        { label: "Probe", value: probes?.settingsMs ? `${probes.settingsMs} ms` : "—" },
      ],
    },
  };

  const activeNodeSpec = nodeSpecs[selectedNode] || nodeSpecs.api;
  const activeProbeId = activeNodeSpec.probeId;
  const activeProbeState = activeProbeId ? data?.probeStates[activeProbeId] : undefined;
  const activeProbeSamples = activeProbeId ? probeHistory[activeProbeId] : [];
  const activeProbeCurrent = activeProbeSamples[activeProbeSamples.length - 1] ?? null;
  const activeProbeMin = activeProbeSamples.length ? Math.min(...activeProbeSamples) : null;
  const activeProbeMax = activeProbeSamples.length ? Math.max(...activeProbeSamples) : null;
  const activeProbeAvg = activeProbeSamples.length
    ? Math.round(activeProbeSamples.reduce((sum, sample) => sum + sample, 0) / activeProbeSamples.length)
    : null;
  const activeProbeColor = activeProbeCurrent === null
    ? semanticColor("unset")
    : activeProbeCurrent < 250
      ? semanticColor("live")
      : activeProbeCurrent <= 1000
        ? semanticColor("warn")
        : semanticColor("down");

  // Build REAL live diagnostics list so admin knows immediately WHAT is broken
  const diagnostics: DiagnosticIssue[] = [];
  if (data && !apiOnline) {
    diagnostics.push({
      id: "api-down",
      severity: "critical",
      component: "Backend API (/api/v1)",
      message: data.apiError || (isKm ? "ម៉ាស៊ីនមេ API មិនឆ្លើយតបទេ — សូមពិនិត្យ FastAPI / Backend server។" : "Backend API is not responding — check FastAPI / API server."),
      href: "/admin/infrastructure",
    });
  }
  if (data && apiOnline && databaseProbeKnown && !dbOnline) {
    diagnostics.push({
      id: "db-down",
      severity: "critical",
      component: "PostgreSQL Database",
      message: isKm ? "មិនអាចភ្ជាប់ទៅ PostgreSQL Database បានទេ — ការចូលគណនី និងទិន្នន័យទាំងអស់នឹងមិនដំណើរការ។" : "PostgreSQL connection failed — auth and data writes are impacted.",
      href: "/admin/infrastructure/database-health",
    });
  }
  if (data && apiOnline && redisConfigured && !redisOnline) {
    diagnostics.push({
      id: "redis-down",
      severity: "warning",
      component: "Redis Job Queue",
      message: isKm ? "Redis Queue កំពុងបិទ — ការងារបង្កើតតន្ត្រី និងបំម្លែងសំឡេងមិនអាចចូលជួរបានទេ។" : "Redis Queue is offline — async music and voice jobs cannot be queued.",
      href: "/admin/infrastructure/job-queue",
    });
  }
  if (data && apiOnline && (gpuConfigured || gpuMock) && !gpuOnline) {
    diagnostics.push({
      id: "gpu-status",
      severity: "warning",
      component: "AI / GPU Workers",
      message: gpuMock
        ? isKm
          ? "កំពុងប្រើ Dev Mock Mode (មិនទាន់ភ្ជាប់ GPU Worker ពិតប្រាកដទេ)។"
          : "Running in Dev Mock Mode (no live GPU worker connected)."
        : isKm
          ? "GPU Worker ដាច់ការតភ្ជាប់ — ការផលិតចម្រៀង/សំឡេង AI នឹងមិនដំណើរការ។"
          : "GPU Worker is offline — AI music/vocal inference cannot run.",
      href: "/admin/infrastructure/gpu-workers",
    });
  }
  if (failedJobs !== null && failedJobs > 0) {
    diagnostics.push({
      id: "failed-jobs",
      severity: "warning",
      component: isKm ? "ការងារ AI បរាជ័យ" : "Failed AI Jobs",
      message: isKm
        ? `មានការងារ AI ចំនួន ${failedJobs} បានបរាជ័យ — ចុចមើលមូលហេតុ និងស្ថានភាពសងក្រេឌីត។`
        : `${failedJobs} AI job(s) failed — inspect error traces and refund status.`,
      href: "/admin/music-ops/failed-jobs",
    });
  }
  if (studioMaintenance) {
    diagnostics.push({
      id: "studio-maint",
      severity: "warning",
      component: "MusicKH AI Studio",
      message: isKm ? "របៀបថែទាំ Studio កំពុងបើក — អ្នកប្រើប្រាស់មិនអាចប្រើ Studio បានទេ។" : "Studio Maintenance Mode is enabled — customers are blocked from Studio.",
      href: "/admin/studio-management",
    });
  }
  if (diskPct !== null && diskPct >= 85) {
    diagnostics.push({
      id: "disk-high",
      severity: diskPct >= 95 ? "critical" : "warning",
      component: "Audio Storage / Disk",
      message: isKm
        ? `ទំហំ Disk ប្រើអស់ ${diskPct.toFixed(1)}% ហើយ — គួរសម្អាតឯកសារចាស់ៗ។`
        : `Host disk utilization is ${diskPct.toFixed(1)}% — consider cleaning up old assets.`,
      href: "/admin/infrastructure/storage",
    });
  }

  const hasCritical = diagnostics.some((d) => d.severity === "critical");

  const canAnimateWebApi = false;
  const canAnimateStudioApi = autoRefresh && studioProbeOnline && !studioMaintenance && (flowMode === "all" || flowMode === "studio");
  const canAnimateAdminApi = autoRefresh && apiOnline && (flowMode === "all" || flowMode === "admin");
  const canAnimateApiDb = autoRefresh && apiOnline && dbOnline;
  const canAnimateApiRedis = autoRefresh && apiOnline && redisOnline && (flowMode === "all" || flowMode === "studio");
  const canAnimateApiStorage = autoRefresh && apiOnline && storageHealthy && (flowMode === "all" || flowMode === "studio");
  const canAnimateApiGpu = autoRefresh && apiOnline && gpuOnline && (flowMode === "all" || flowMode === "studio");
  const canAnimateRedisGpu = autoRefresh && redisOnline && gpuOnline && (flowMode === "all" || flowMode === "studio");

  return (
    <AdminShell>
      <div className="space-y-5 cascade-children">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
              {isKm ? "ការត្រួតពិនិត្យប្រព័ន្ធផ្ទាល់ • LIVE DIAGNOSTICS" : "LIVE SYSTEM DIAGNOSTICS • REAL TELEMETRY"}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#F4F4F5]">
              {isKm ? "ទិដ្ឋភាព និងដំណើរការប្រព័ន្ធពិតប្រាកដ" : "Live System Health & Flow Monitor"}
            </h1>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              {isKm
                ? "ស្ថានភាពផ្អែកលើ Health Probe ផ្ទាល់។ សេវាដែលមិនមាន Probe នឹងបង្ហាញថាមិនទាន់វាស់។"
                : "Statuses reflect live health probes; services without a direct probe remain unmeasured."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                autoRefresh
                  ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                  : "border-[var(--vc-border)] bg-[var(--vc-card)] text-[#A1A1AA]"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${autoRefresh ? "bg-[var(--vc-text)] animate-pulse" : "bg-zinc-500"}`} />
              {autoRefresh ? (isKm ? "ផ្ទាល់ · ផ្អាក" : "Live · Pause") : isKm ? "ផ្អាក" : "Paused"}
            </button>
            <button
              type="button"
              onClick={() => setShowRawJson((v) => !v)}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-semibold text-[#D4D4D8] hover:border-[var(--vc-border-hover)] transition"
            >
              <Code2 className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
              {showRawJson ? (isKm ? "លាក់ JSON" : "Hide JSON") : "JSON"}
            </button>
            <button
              type="button"
              onClick={() => void load(false)}
              disabled={loading}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-semibold text-[#D4D4D8] hover:border-[var(--vc-border-hover)] disabled:opacity-50 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[var(--vc-muted)] ${loading ? "animate-spin" : ""}`} />
              {isKm ? "ធ្វើបច្ចុប្បន្នភាព" : "Refresh"}
            </button>
          </div>
        </header>

        {/* COMPACT REAL-TIME FAULT / DIAGNOSTIC LIST */}
        <section
          className={`rounded-xl border px-3.5 py-2.5 ${
            hasCritical
              ? "border-[var(--vc-border)] bg-[var(--vc-subcard)]"
              : diagnostics.length > 0
                ? "border-[var(--vc-border)] bg-[var(--vc-text)]/[0.07]"
                : "border-[var(--vc-border)] bg-[var(--vc-text)]/[0.07]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              {hasCritical ? (
                <>
                  <XCircle className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                  <span className="text-rose-500">
                    {isKm
                      ? `រកឃើញបញ្ហាធ្ងន់ធ្ងរ (${diagnostics.filter((d) => d.severity === "critical").length})`
                      : `Critical Outage (${diagnostics.filter((d) => d.severity === "critical").length})`}
                  </span>
                </>
              ) : diagnostics.length > 0 ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="text-amber-400">
                    {isKm
                      ? `ប្រព័ន្ធស្នូលដំណើរការល្អ · មានចំណុចព្រមាន (${diagnostics.length})`
                      : `Core Systems Healthy · ${diagnostics.length} Notice(s)`}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--vc-muted)] shrink-0" />
                  <span className="text-[var(--vc-muted)]">
                    {isKm ? "មិនមាន Incident ធ្ងន់ធ្ងរដែលបានវាស់ឃើញទេ" : "No measured critical incidents"}
                  </span>
                </>
              )}
            </div>
            <div className="text-[10px] text-[#A1A1AA] tabular-nums">
              {data?.apiLatencyMs !== null && data?.apiLatencyMs !== undefined && (
                <span className="mr-3 font-mono text-[var(--vc-muted)]">API: {data.apiLatencyMs} ms</span>
              )}
              {data?.checkedAt && (
                <span>{isKm ? "ធ្វើបច្ចុប្បន្នភាព" : "Updated"} {secondsSinceCheck}s {isKm ? "មុន" : "ago"}</span>
              )}
            </div>
          </div>

          {diagnostics.length > 0 && (
            <ul className="mt-2 divide-y divide-white/[0.06] border-t border-white/[0.08]">
              {diagnostics.map((issue) => (
                <li key={issue.id}>
                  <Link
                    href={issue.href}
                    className="flex items-center justify-between gap-3 py-1.5 text-[11px] transition hover:opacity-90"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <StatusDot state={issue.severity === "critical" ? "offline" : "warn"} />
                      <span className={`font-semibold shrink-0 ${issue.severity === "critical" ? "text-rose-400" : "text-amber-400"}`}>
                        {issue.component}
                      </span>
                      <span className="text-[#71717A]">—</span>
                      <span className="truncate text-[#D4D4D8]">{issue.message}</span>
                    </div>
                    <ArrowRight className="h-3 w-3 shrink-0 text-[#A1A1AA]" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Top 4 Live KPIs */}
        <div className="cascade-drop grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
              <span>Backend API</span>
              <Layers className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-extrabold text-white">
              <StatusDot state={apiOnline ? "online" : "offline"} />
              <span>{loading ? "—" : apiOnline ? (isKm ? "ដំណើរការល្អ" : "Online") : isKm ? "ដាច់" : "Offline"}</span>
            </div>
            <div className="mt-1 text-[10px] text-[#A1A1AA] tabular-nums">
              {data?.apiLatencyMs != null ? `${data.apiLatencyMs} ms · ` : ""}
              {displayValue(infra?.environment ?? infra?.app_env)}
            </div>
          </div>

          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
              <span>PostgreSQL</span>
              <Database className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-extrabold text-white">
              <StatusDot state={!databaseProbeKnown ? "unset" : dbOnline ? "online" : "offline"} />
              <span>{loading ? "—" : !databaseProbeKnown ? (isKm ? "មិនទាន់មានទិន្នន័យ" : "Not measured") : dbOnline ? (isKm ? "ដំណើរការល្អ" : "Healthy") : isKm ? "ខូច / ដាច់" : "Offline"}</span>
            </div>
            <div className="mt-1 text-[10px] text-[#A1A1AA] tabular-nums">
              {displayValue(ov?.total_users)} {isKm ? "គណនី" : "accounts"} · {displayValue(ov?.total_songs)} {isKm ? "បទចម្រៀង" : "tracks"}
            </div>
          </div>

          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
              <span>Queue &amp; GPU</span>
              <Cpu className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-extrabold text-white">
              <StatusDot state={gpuOnline ? "online" : gpuMock ? "warn" : gpuConfigured ? "offline" : "unset"} />
              <span className="truncate text-base">
                {loading ? "—" : gpuOnline ? gpuDetails : gpuMock ? "Mock / Standby" : gpuConfigured ? (isKm ? "GPU ដាច់" : "GPU Offline") : "Not configured"}
              </span>
            </div>
            <div className="mt-1 text-[10px] text-[#A1A1AA]">
              Redis: <span className={`font-semibold ${redisOnline ? "text-emerald-500" : redisConfigured ? "text-rose-500" : "text-zinc-500"}`}>{redisOnline ? "Online" : redisConfigured ? "Offline" : "Not configured"}</span>
            </div>
          </div>

          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
              <span>{isKm ? "ការផ្ទុក & CPU" : "Storage & Host"}</span>
              <HardDrive className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="mt-2 text-lg font-extrabold text-white tabular-nums">
              {loading ? "—" : `${storageMb ?? "—"} MB`}
            </div>
            <div className="mt-1 text-[10px] text-[#A1A1AA]">
              {storageBackend} · {displayValue(res?.cpu_count)} vCPU {diskPct !== null ? `· Disk ${diskPct.toFixed(0)}%` : ""}
            </div>
          </div>
        </div>

        {/* UNIFIED SLEEK TABBED LIVE SYSTEM & CLOUD DIAGRAM */}
        <section className="admin-panel rounded-xl p-3.5 sm:p-4 space-y-3 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--vc-border)] pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setDiagramTab("app");
                    setSelectedNode("api");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    diagramTab === "app"
                      ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]"
                      : "text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  <Workflow className="h-3.5 w-3.5" />
                  {isKm ? "ដំណើរការប្រព័ន្ធ" : "System Flow"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDiagramTab("cloud");
                    setSelectedNode("backend-cloud");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    diagramTab === "cloud"
                      ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]"
                      : "text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  <Cloud className="h-3.5 w-3.5" />
                  {isKm ? "ប្រព័ន្ធ Cloud" : "Cloud Ecosystem"}
                </button>
                <button
                  type="button"
                  onClick={() => setDiagramTab("latency")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    diagramTab === "latency"
                      ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]"
                      : "text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  <Activity className="h-3.5 w-3.5" />
                  {isKm ? "ល្បឿន & ធនធាន" : "Latency & Resources"}
                </button>
                <button
                  type="button"
                  onClick={() => setDiagramTab("incidents")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    diagramTab === "incidents"
                      ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]"
                      : "text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {isKm ? "ព្រឹត្តិការណ៍ & ការព្រមាន" : "Incidents & Alerts"}
                </button>
              </div>
              <span className="hidden 2xl:inline text-[10px] text-[#71717A]">
                {sseConnected ? "● SSE Stream · " : "Live · "}
                {diagramTab === "app"
                  ? isKm
                    ? `ពិនិត្យមុន ${secondsSinceCheck}s · ចុចលើប្រអប់នីមួយៗដើម្បីមើលទិន្នន័យពិត`
                    : `Checked ${secondsSinceCheck}s ago · Click any node to inspect live telemetry`
                  : diagramTab === "cloud"
                    ? isKm
                      ? `ពិនិត្យមុន ${secondsSinceCheck}s · Vercel · Contabo · Neon · R2 · Redis · GPU`
                      : `Checked ${secondsSinceCheck}s ago · Vercel · Contabo · Neon · R2 · Redis · GPU`
                    : diagramTab === "latency"
                      ? isKm
                        ? `ពិនិត្យមុន ${secondsSinceCheck}s · ល្បឿន API Probes, CPU, Disk & PostgreSQL`
                        : `Checked ${secondsSinceCheck}s ago · Live API Probe Latencies, CPU, Disk & PostgreSQL`
                      : isKm
                        ? `ពិនិត្យមុន ${secondsSinceCheck}s · ពិនិត្យបញ្ហា សេវា និងសកម្មភាពជួសជុលរហ័ស`
                        : `Checked ${secondsSinceCheck}s ago · Service Diagnostics, Alerts & Remediation`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {diagramTab === "app" &&
                (
                  [
                    ["all", isKm ? "ទាំងអស់" : "All"],
                    ["website", isKm ? "វេបសាយ" : "Website"],
                    ["studio", isKm ? "ស្ទូឌីយោ" : "Studio"],
                    ["admin", isKm ? "អ្នកគ្រប់គ្រង" : "Admin"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFlowMode(key)}
                    className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                      flowMode === key
                        ? key === "website"
                          ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]"
                          : key === "admin"
                            ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]"
                            : "bg-[var(--vc-text)] text-[var(--vc-canvas)]"
                        : "border border-[var(--vc-border)] bg-[var(--vc-card)] text-[#A1A1AA] hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              {diagramTab === "cloud" && (
                <Link
                  href="/admin/infrastructure/cloud-services"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] px-2 py-1 text-[10px] font-semibold text-[var(--vc-muted)] hover:border-[var(--vc-border-hover)] transition"
                >
                  {isKm ? "គ្រប់គ្រង Cloud" : "Manage Cloud"} <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </div>

          {(diagramTab === "app" || diagramTab === "cloud") && (
          <div className="relative rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-2 overflow-x-auto">
            <style>{`
              @keyframes flowDash {
                to { stroke-dashoffset: -32; }
              }
              .flow-line-active {
                stroke-dasharray: 6 10;
                animation: flowDash 1.1s linear infinite;
              }
              .flow-line-static {
                stroke-dasharray: 4 6;
              }
              .topo-node rect {
                transition: stroke-opacity 180ms ease, fill 180ms ease;
              }
              .topo-node:hover rect {
                stroke-opacity: 0.65;
              }
            `}</style>
            {diagramTab === "app" ? (
              <svg
                viewBox="0 0 980 440"
                preserveAspectRatio="xMidYMid meet"
                className="w-full min-w-[680px] h-[430px] select-none"
                role="img"
                aria-label="MusicKH AI Real-Status Live System Topology"
              >
              <defs>
                <pattern id="techGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#111111" strokeWidth="0.7" />
                </pattern>
              </defs>

              <rect x="0" y="0" width="980" height="440" rx="12" fill="url(#techGrid)" />
              <g transform="translate(10, 0)">

              <text x="18" y="24" fill="#71717A" fontSize="10" fontWeight="800" letterSpacing="1.4">01 · EDGE &amp; FRONTEND</text>
              <text x="18" y="180" fill="#71717A" fontSize="10" fontWeight="800" letterSpacing="1.4">02 · API &amp; CONTROL PLANE</text>
              <text x="18" y="328" fill="#71717A" fontSize="10" fontWeight="800" letterSpacing="1.4">03 · DATA, QUEUE &amp; GPU</text>

              {/* LAYER 1 -> LAYER 2 PATHS (Bound to REAL status!) */}
              <path
                d="M 165 104 C 165 148, 370 142, 420 192"
                fill="none"
                stroke={semanticColor("unset")}
                strokeOpacity={flowMode === "all" || flowMode === "website" ? 0.7 : 0.14}
                strokeWidth={1.5}
                className={canAnimateWebApi ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 480 104 L 480 192"
                fill="none"
                stroke={semanticColor(!studioProbeOnline ? "unset" : studioMaintenance ? "warn" : "live")}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.78 : 0.14}
                strokeWidth={1.5}
                className={canAnimateStudioApi ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 795 104 C 795 148, 590 142, 540 192"
                fill="none"
                stroke={semanticColor(apiOnline ? "live" : "down")}
                strokeOpacity={flowMode === "all" || flowMode === "admin" ? 0.7 : 0.14}
                strokeWidth={1.5}
                className={canAnimateAdminApi ? "flow-line-active" : "flow-line-static"}
              />

              {/* LAYER 2 -> LAYER 3 PATHS (Bound to REAL status!) */}
              <path
                d="M 380 264 C 330 302, 130 296, 130 346"
                fill="none"
                stroke={semanticColor(dbOnline ? "live" : databaseProbeKnown ? "down" : "unset")}
                strokeOpacity={0.75}
                strokeWidth={1.5}
                className={canAnimateApiDb ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 455 264 C 440 302, 365 304, 365 346"
                fill="none"
                stroke={semanticColor(redisOnline ? "live" : redisConfigured ? "down" : "unset")}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.75 : 0.16}
                strokeWidth={1.5}
                className={canAnimateApiRedis ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 505 264 C 520 302, 595 304, 595 346"
                fill="none"
                stroke={semanticColor(diskPct === null ? "unset" : storageHealthy ? "live" : "down")}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.7 : 0.16}
                strokeWidth={1.5}
                className={canAnimateApiStorage ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 580 264 C 630 302, 830 296, 830 346"
                fill="none"
                stroke={semanticColor(gpuOnline ? "live" : gpuConfigured ? "down" : gpuMock ? "warn" : "unset")}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.75 : 0.16}
                strokeWidth={1.5}
                className={canAnimateApiGpu ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 465 384 C 570 424, 650 424, 730 384"
                fill="none"
                stroke={semanticColor(gpuOnline && redisOnline ? "live" : gpuConfigured ? "down" : "unset")}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.55 : 0.12}
                strokeWidth={1.6}
                className={canAnimateRedisGpu ? "flow-line-active" : "flow-line-static"}
              />

              {/* Status pulses follow live health checks; they do not represent traffic volume. */}
              {canAnimateWebApi && (
                <circle r="5" fill="#34D399">
                  <animateMotion dur="2.2s" repeatCount="indefinite" path="M 165 104 C 165 148, 370 142, 420 192" />
                </circle>
              )}
              {canAnimateStudioApi && (
                <>
                  <circle r="5.5" fill="#10B981">
                    <animateMotion dur="1.7s" repeatCount="indefinite" path="M 480 104 L 480 192" />
                  </circle>
                  <circle r="4" fill="#10B981">
                    <animateMotion dur="2.1s" begin="0.8s" repeatCount="indefinite" path="M 480 192 L 480 104" />
                  </circle>
                </>
              )}
              {canAnimateAdminApi && (
                <circle r="5" fill="#34D399">
                  <animateMotion dur="2.3s" repeatCount="indefinite" path="M 795 104 C 795 148, 590 142, 540 192" />
                </circle>
              )}
              {canAnimateApiDb && (
                <circle r="5" fill="#10B981">
                  <animateMotion dur="2.4s" repeatCount="indefinite" path="M 380 264 C 330 302, 130 296, 130 346" />
                </circle>
              )}
              {canAnimateApiRedis && (
                <circle r="4.8" fill="#34D399">
                  <animateMotion dur="1.9s" begin="0.3s" repeatCount="indefinite" path="M 455 264 C 440 302, 365 304, 365 346" />
                </circle>
              )}
              {canAnimateApiStorage && (
                <circle r="4.8" fill="#34D399">
                  <animateMotion dur="2.1s" begin="0.6s" repeatCount="indefinite" path="M 505 264 C 520 302, 595 304, 595 346" />
                </circle>
              )}
              {canAnimateApiGpu && (
                <circle r="5.5" fill="#10B981">
                  <animateMotion dur="2.2s" begin="0.4s" repeatCount="indefinite" path="M 580 264 C 630 302, 830 296, 830 346" />
                </circle>
              )}
              {canAnimateRedisGpu && (
                <circle r="4.5" fill="#10B981">
                  <animateMotion dur="2.6s" begin="1.1s" repeatCount="indefinite" path="M 465 384 C 570 424, 650 424, 730 384" />
                </circle>
              )}

              {/* LAYER 1 NODES */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("website")}>
                <rect x="45" y="38" width="240" height="66" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "website" ? 0.9 : 0.32} strokeWidth={selectedNode === "website" ? 1.8 : 1} />
                <SvgStatusBadge x={275} y={46} state="unset" label="UNSET" />
                <SvgNodeIcon x={63} y={57} icon={Globe2} state="unset" />
                <text x="84" y="64" fill="var(--vc-text-strong)" fontSize="13" fontWeight="700">{isKm ? "វេបសាយសាធារណៈ" : "Public Website"}</text>
                <text x="84" y="84" fill="var(--vc-muted)" fontSize="10.5">{isKm ? "មិនទាន់មាន Health Probe" : "No direct health probe"}</text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("studio")}>
                <rect x="360" y="38" width="240" height="66" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "studio" ? 0.9 : 0.35} strokeWidth={selectedNode === "studio" ? 1.8 : 1} />
                <SvgStatusBadge x={590} y={46} state={!studioProbeOnline ? "unset" : studioMaintenance ? "warn" : "live"} label={!studioProbeOnline ? "UNSET" : studioMaintenance ? "MAINT" : "LIVE"} pulse={autoRefresh} />
                <SvgNodeIcon x={378} y={57} icon={Workflow} state={!studioProbeOnline ? "unset" : studioMaintenance ? "warn" : "live"} />
                <text x="399" y="64" fill="var(--vc-text-strong)" fontSize="13" fontWeight="700">MusicKH AI Studio</text>
                <text x="399" y="84" fill={studioMaintenance ? semanticColor("warn") : "var(--vc-muted)"} fontSize="10.5">
                  {studioMaintenance ? (isKm ? "កំពុងថែទាំ (Maintenance)" : "Maintenance Mode ON") : `AI Music · RVC · ${probes?.studioMs ? `${probes.studioMs} ms` : "role=user"}`}
                </text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("admin")}>
                <rect x="675" y="38" width="240" height="66" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "admin" ? 0.9 : 0.32} strokeWidth={selectedNode === "admin" ? 1.8 : 1} />
                <SvgStatusBadge x={905} y={46} state={apiOnline ? "live" : "down"} label={apiOnline ? "LIVE" : "DOWN"} pulse={autoRefresh} />
                <SvgNodeIcon x={693} y={57} icon={Shield} state={apiOnline ? "live" : "down"} />
                <text x="714" y="64" fill="var(--vc-text-strong)" fontSize="13" fontWeight="700">Admin Console</text>
                <text x="714" y="84" fill="var(--vc-muted)" fontSize="10.5">admin.musickh.com · role=admin</text>
              </g>

              {/* LAYER 2 CENTRAL HUB */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("api")}>
                <rect x="255" y="192" width="450" height="72" rx="14" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "api" ? 0.92 : 0.38} strokeWidth={selectedNode === "api" ? 1.8 : 1} />
                <SvgStatusBadge x={693} y={202} state={apiOnline ? "live" : "down"} label={apiOnline ? "LIVE" : "DOWN"} pulse={autoRefresh} />
                <SvgNodeIcon x={278} y={210} icon={Server} state={apiOnline ? "live" : "down"} />
                <text x="302" y="220" fill="var(--vc-text-strong)" fontSize="14" fontWeight="800">
                  Backend API Gateway &amp; Control Plane
                </text>
                <text x="302" y="242" fill={apiOnline ? "var(--vc-muted)" : semanticColor("down")} fontSize="11">
                  {apiOnline
                    ? `${displayValue(res?.cpu_count)} vCPU · load ${displayValue(res?.load_avg_1m)} · ${runtimeLabel}`
                    : isKm ? "ដាច់ការតភ្ជាប់ — Backend API មិនឆ្លើយតប!" : "OFFLINE — Backend API unreachable!"}
                </text>
              </g>

              {/* LAYER 3 NODES */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("postgres")}>
                <rect x="30" y="346" width="200" height="68" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "postgres" ? 0.9 : 0.32} strokeWidth={selectedNode === "postgres" ? 1.8 : 1} />
                <SvgStatusBadge x={220} y={354} state={!databaseProbeKnown ? "unset" : dbOnline ? "live" : "down"} label={!databaseProbeKnown ? "UNSET" : dbOnline ? "LIVE" : "DOWN"} pulse={autoRefresh} />
                <SvgNodeIcon x={48} y={361} icon={Database} state={!databaseProbeKnown ? "unset" : dbOnline ? "live" : "down"} />
                <text x="70" y="372" fill="var(--vc-text-strong)" fontSize="12.5" fontWeight="700">PostgreSQL DB</text>
                <text x="70" y="392" fill={dbOnline ? "var(--vc-muted)" : databaseProbeKnown ? semanticColor("down") : semanticColor("unset")} fontSize="10.5">
                  {dbOnline ? `${displayValue(db?.public_tables_count ?? db?.tables_count)} tables` : databaseProbeKnown ? (isKm ? "ខូច / ដាច់ការតភ្ជាប់" : "OFFLINE / ERROR") : "—"}
                </text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("redis")}>
                <rect x="265" y="346" width="200" height="68" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "redis" ? 0.9 : 0.32} strokeWidth={selectedNode === "redis" ? 1.8 : 1} />
                <SvgStatusBadge x={455} y={354} state={redisOnline ? "live" : redisConfigured ? "down" : "unset"} label={redisOnline ? "LIVE" : redisConfigured ? "DOWN" : "UNSET"} pulse={autoRefresh} />
                <SvgNodeIcon x={283} y={361} icon={Layers} state={redisOnline ? "live" : redisConfigured ? "down" : "unset"} />
                <text x="305" y="372" fill="var(--vc-text-strong)" fontSize="12.5" fontWeight="700">Redis Job Queue</text>
                <text x="305" y="392" fill={redisOnline ? "var(--vc-muted)" : redisConfigured ? semanticColor("down") : semanticColor("unset")} fontSize="10.5">
                  {redisOnline ? `Active: ${displayValue(ov?.active_jobs)}` : redisConfigured ? (isKm ? "Redis បិទ / ដាច់" : "OFFLINE / DOWN") : "—"}
                </text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("storage")}>
                <rect x="495" y="346" width="200" height="68" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "storage" ? 0.9 : 0.32} strokeWidth={selectedNode === "storage" ? 1.8 : 1} />
                <SvgStatusBadge x={685} y={354} state={diskPct === null ? "unset" : storageHealthy ? "live" : "down"} label={diskPct === null ? "UNSET" : storageHealthy ? "LIVE" : "DOWN"} pulse={autoRefresh} />
                <SvgNodeIcon x={513} y={361} icon={HardDrive} state={diskPct === null ? "unset" : storageHealthy ? "live" : "down"} />
                <text x="535" y="372" fill="var(--vc-text-strong)" fontSize="12.5" fontWeight="700">Audio Storage</text>
                <text x="535" y="392" fill={diskPct === null ? semanticColor("unset") : storageHealthy ? "var(--vc-muted)" : semanticColor("down")} fontSize="10.5">
                  {storageBackend} · {storageMb ?? "—"} MB · Disk {diskPct === null ? "—" : `${diskPct.toFixed(0)}%`}
                </text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("gpu")}>
                <rect x="730" y="346" width="200" height="68" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "gpu" ? 0.9 : 0.34} strokeWidth={selectedNode === "gpu" ? 1.8 : 1} />
                <SvgStatusBadge x={920} y={354} state={gpuOnline ? "live" : gpuConfigured ? "down" : gpuMock ? "warn" : "unset"} label={gpuOnline ? "LIVE" : gpuConfigured ? "DOWN" : gpuMock ? "STANDBY" : "UNSET"} pulse={autoRefresh} />
                <SvgNodeIcon x={748} y={361} icon={Cpu} state={gpuOnline ? "live" : gpuConfigured ? "down" : gpuMock ? "warn" : "unset"} />
                <text x="770" y="372" fill="var(--vc-text-strong)" fontSize="12.5" fontWeight="700">GPU Worker</text>
                <text x="770" y="392" fill={gpuOnline ? semanticColor("live") : gpuConfigured ? semanticColor("down") : gpuMock ? semanticColor("warn") : semanticColor("unset")} fontSize="10.5">
                  {gpuOnline ? gpuDetails : gpuConfigured ? "Worker offline" : gpuMock ? "Mock / Standby" : "Not configured"}
                </text>
              </g>
              </g>
              </svg>
            ) : (
              <svg
                viewBox="0 0 980 440"
                preserveAspectRatio="xMidYMid meet"
                className="w-full min-w-[680px] h-[430px] select-none"
                role="img"
                aria-label="MusicKH AI Cloud Ecosystem Live Diagram"
              >
                <defs>
                  <pattern id="techGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                    <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#111111" strokeWidth="0.7" />
                  </pattern>
                </defs>
              <rect x="0" y="0" width="980" height="440" rx="12" fill="url(#techGrid)" />
              <g transform="translate(0, 10)">

              <text x="18" y="24" fill="#A1A1AA" fontSize="10" fontWeight="800" letterSpacing="1.4">
                SOURCE CODE · EDGE CDN · IDENTITY
              </text>
              <text x="18" y="172" fill="#71717A" fontSize="10" fontWeight="800" letterSpacing="1.4">
                CORE BACKEND &amp; ORCHESTRATION
              </text>
              <text x="18" y="306" fill="#71717A" fontSize="10" fontWeight="800" letterSpacing="1.4">
                CLOUD DATA · STORAGE · QUEUE · GPU · PAYMENTS
              </text>

              {/* PATHS: Row 1 -> Row 2 */}
              {/* GitHub -> Cloudflare */}
              <path
                d="M 275 72 L 350 72"
                fill="none"
                stroke={semanticColor("unset")}
                strokeOpacity={0.55}
                strokeWidth={1.5}
                className="flow-line-static"
              />
              {/* Cloudflare -> Backend API */}
              <path
                d="M 490 104 L 490 184"
                fill="none"
                stroke={semanticColor(apiOnline ? "live" : "down")}
                strokeOpacity={0.65}
                strokeWidth={1.5}
                className={autoRefresh && apiOnline ? "flow-line-active" : "flow-line-static"}
              />
              {/* Google OAuth -> Backend API */}
              <path
                d="M 815 104 C 815 148, 600 142, 565 184"
                fill="none"
                stroke={semanticColor(isOauthConfigured ? "warn" : "unset")}
                strokeOpacity={isOauthConfigured ? 0.65 : 0.3}
                strokeWidth={1.5}
                className="flow-line-static"
              />

              {/* PATHS: Row 2 -> Row 3 (5 cloud services) */}
              {/* API -> Neon PostgreSQL */}
              <path
                d="M 350 250 C 290 286, 110 282, 110 326"
                fill="none"
                stroke={semanticColor(!databaseProbeKnown ? "unset" : dbOnline ? "live" : "down")}
                strokeOpacity={0.7}
                strokeWidth={1.5}
                className={autoRefresh && dbOnline ? "flow-line-active" : "flow-line-static"}
              />
              {/* API -> Cloudflare R2 */}
              <path
                d="M 430 250 C 395 286, 300 286, 300 326"
                fill="none"
                stroke={semanticColor(isR2Configured ? "warn" : "unset")}
                strokeOpacity={isR2Configured ? 0.7 : 0.35}
                strokeWidth={1.5}
                className="flow-line-static"
              />
              {/* API -> Redis */}
              <path
                d="M 490 250 L 490 326"
                fill="none"
                stroke={semanticColor(redisOnline ? "live" : redisConfigured ? "down" : "unset")}
                strokeOpacity={0.7}
                strokeWidth={1.5}
                className={autoRefresh && redisOnline ? "flow-line-active" : "flow-line-static"}
              />
              {/* API -> GPU Worker */}
              <path
                d="M 550 250 C 585 286, 680 286, 680 326"
                fill="none"
                stroke={semanticColor(gpuOnline ? "live" : gpuConfigured ? "down" : gpuMock ? "warn" : "unset")}
                strokeOpacity={gpuOnline ? 0.75 : 0.35}
                strokeWidth={1.5}
                className={autoRefresh && gpuOnline ? "flow-line-active" : "flow-line-static"}
              />
              {/* API -> Payments / SMTP */}
              <path
                d="M 630 250 C 690 286, 870 282, 870 326"
                fill="none"
                stroke={semanticColor(isPaymentConfigured ? "warn" : "unset")}
                strokeOpacity={isPaymentConfigured ? 0.7 : 0.28}
                strokeWidth={1.5}
                className="flow-line-static"
              />

              {/* Status pulses follow live health checks; configuration-only integrations stay static. */}
              {autoRefresh && (
                <>
                  {apiOnline && (
                    <circle r="4.8" fill="#34D399">
                      <animateMotion dur="1.8s" repeatCount="indefinite" path="M 490 104 L 490 184" />
                    </circle>
                  )}
                  {dbOnline && (
                    <circle r="4.8" fill="#34D399">
                      <animateMotion dur="2.2s" repeatCount="indefinite" path="M 350 250 C 290 286, 110 282, 110 326" />
                    </circle>
                  )}
                  {redisOnline && (
                    <circle r="4.5" fill="#34D399">
                      <animateMotion dur="1.7s" begin="0.2s" repeatCount="indefinite" path="M 490 250 L 490 326" />
                    </circle>
                  )}
                  {gpuOnline && (
                    <circle r="5" fill="#34D399">
                      <animateMotion dur="2.1s" begin="0.4s" repeatCount="indefinite" path="M 550 250 C 585 286, 680 286, 680 326" />
                    </circle>
                  )}
                </>
              )}

              {/* ROW 1 NODES */}
              {/* GitHub */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("github")}>
                <rect x="35" y="40" width="240" height="64" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "github" ? 0.9 : 0.32} strokeWidth={selectedNode === "github" ? 1.8 : 1} />
                <SvgStatusBadge x={265} y={48} state="unset" label="SRC" />
                <SvgNodeIcon x={53} y={58} icon={Code2} state="unset" />
                <text x="75" y="64" fill="var(--vc-text-strong)" fontSize="12.5" fontWeight="700">GitHub Monorepo</text>
                <text x="75" y="84" fill="var(--vc-muted)" fontSize="10">musickh-ai · CI/CD &amp; Source</text>
              </g>

              {/* Cloudflare */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("cloudflare")}>
                <rect x="350" y="40" width="280" height="64" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "cloudflare" ? 0.9 : 0.35} strokeWidth={selectedNode === "cloudflare" ? 1.8 : 1} />
                <SvgStatusBadge x={620} y={48} state="unset" label="UNSET" />
                <SvgNodeIcon x={368} y={58} icon={Cloud} state="unset" />
                <text x="390" y="64" fill="var(--vc-text-strong)" fontSize="12.5" fontWeight="700">Cloudflare Workers &amp; DNS</text>
                <text x="390" y="84" fill="var(--vc-muted)" fontSize="10">
                  {isProdHost ? "Production hostname · Edge not probed" : "Local host · Edge not probed"}
                </text>
              </g>

              {/* Google OAuth */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("oauth")}>
                <rect x="695" y="40" width="240" height="64" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "oauth" ? 0.9 : 0.32} strokeWidth={selectedNode === "oauth" ? 1.8 : 1} />
                <SvgStatusBadge x={925} y={48} state={isOauthConfigured ? "warn" : "unset"} label={isOauthConfigured ? "READY" : "UNSET"} />
                <SvgNodeIcon x={713} y={58} icon={KeyRound} state={isOauthConfigured ? "warn" : "unset"} />
                <text x="735" y="64" fill="var(--vc-text-strong)" fontSize="12.5" fontWeight="700">Google OAuth / SSO</text>
                <text x="735" y="84" fill={semanticColor(isOauthConfigured ? "warn" : "unset")} fontSize="10">
                  {isOauthConfigured ? "Configured · Ready" : "Not Configured"}
                </text>
              </g>

              {/* ROW 2 CENTRAL BACKEND */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("backend-cloud")}>
                <rect x="285" y="184" width="410" height="66" rx="14" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "backend-cloud" ? 0.92 : 0.38} strokeWidth={selectedNode === "backend-cloud" ? 1.8 : 1} />
                <SvgStatusBadge x={683} y={194} state={apiOnline ? "live" : "down"} label={apiOnline ? "LIVE" : "DOWN"} pulse={autoRefresh} />
                <SvgNodeIcon x={307} y={200} icon={Server} state={apiOnline ? "live" : "down"} />
                <text x="331" y="210" fill="var(--vc-text-strong)" fontSize="13.5" fontWeight="800">
                  MusicKH AI Backend Services
                </text>
                <text x="331" y="230" fill={apiOnline ? "var(--vc-muted)" : semanticColor("down")} fontSize="10.5">
                  {runtimeLabel} · API Gateway · {displayValue(res?.cpu_count)} vCPU
                </text>
              </g>

              {/* ROW 3: 5 CLOUD SERVICES */}
              {/* Neon PostgreSQL */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("neon")}>
                <rect x="24" y="326" width="172" height="68" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "neon" ? 0.9 : 0.34} strokeWidth={selectedNode === "neon" ? 1.8 : 1} />
                <SvgStatusBadge x={188} y={334} state={!databaseProbeKnown ? "unset" : dbOnline ? "live" : "down"} label={!databaseProbeKnown ? "UNSET" : !dbOnline ? "DOWN" : isNeonCloud ? "LIVE" : "READY"} pulse={autoRefresh} />
                <SvgNodeIcon x={38} y={344} icon={Database} state={!databaseProbeKnown ? "unset" : dbOnline ? "live" : "down"} />
                <text x="60" y="356" fill="var(--vc-text-strong)" fontSize="12" fontWeight="700">Neon PostgreSQL</text>
                <text x="60" y="376" fill={semanticColor(!databaseProbeKnown ? "unset" : dbOnline ? "live" : "down")} fontSize="10">
                  {!databaseProbeKnown ? "Not measured" : !dbOnline ? "Offline" : `${probes?.databaseMs ?? "—"} ms · ${displayValue(db?.public_tables_count ?? db?.tables_count)} tables`}
                </text>
              </g>

              {/* Cloudflare R2 */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("r2")}>
                <rect x="214" y="326" width="172" height="68" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "r2" ? 0.9 : 0.32} strokeWidth={selectedNode === "r2" ? 1.8 : 1} />
                <SvgStatusBadge x={378} y={334} state={isR2Configured ? "warn" : "unset"} label={isR2Configured ? "READY" : "UNSET"} />
                <SvgNodeIcon x={228} y={344} icon={HardDrive} state={isR2Configured ? "warn" : "unset"} />
                <text x="250" y="356" fill="var(--vc-text-strong)" fontSize="12" fontWeight="700">Cloudflare R2</text>
                <text x="250" y="376" fill={semanticColor(isR2Configured ? "warn" : "unset")} fontSize="10">
                  {isR2Configured ? "Configured · not probed" : `Local Disk · ${storageMb ?? "—"} MB`}
                </text>
              </g>

              {/* Redis Queue */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("redis-cloud")}>
                <rect x="404" y="326" width="172" height="68" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "redis-cloud" ? 0.9 : 0.34} strokeWidth={selectedNode === "redis-cloud" ? 1.8 : 1} />
                <SvgStatusBadge x={568} y={334} state={redisOnline ? "live" : redisConfigured ? "down" : "unset"} label={redisOnline ? "LIVE" : redisConfigured ? "DOWN" : "UNSET"} pulse={autoRefresh} />
                <SvgNodeIcon x={418} y={344} icon={Layers} state={redisOnline ? "live" : redisConfigured ? "down" : "unset"} />
                <text x="440" y="356" fill="var(--vc-text-strong)" fontSize="12" fontWeight="700">Redis Queue</text>
                <text x="440" y="376" fill={semanticColor(redisOnline ? "live" : redisConfigured ? "down" : "unset")} fontSize="10">
                  {redisOnline ? `Online · ${displayValue(ov?.active_jobs)} active` : redisConfigured ? "Offline" : "Not configured"}
                </text>
              </g>

              {/* GPU Worker */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("runpod")}>
                <rect x="594" y="326" width="172" height="68" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "runpod" ? 0.9 : 0.34} strokeWidth={selectedNode === "runpod" ? 1.8 : 1} />
                <SvgStatusBadge x={758} y={334} state={gpuOnline ? "live" : gpuConfigured ? "down" : gpuMock ? "warn" : "unset"} label={gpuOnline ? "LIVE" : gpuConfigured ? "DOWN" : gpuMock ? "STANDBY" : "UNSET"} pulse={autoRefresh} />
                <SvgNodeIcon x={608} y={344} icon={Cpu} state={gpuOnline ? "live" : gpuConfigured ? "down" : gpuMock ? "warn" : "unset"} />
                <text x="630" y="356" fill="var(--vc-text-strong)" fontSize="12" fontWeight="700">GPU Worker</text>
                <text x="608" y="376" fill={semanticColor(gpuOnline ? "live" : gpuConfigured ? "down" : gpuMock ? "warn" : "unset")} fontSize="10">
                  {gpuOnline ? gpuDetails : gpuConfigured ? "Worker offline" : gpuMock ? "Mock / Standby" : "Not configured"}
                </text>
              </g>

              {/* Payments & SMTP */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("payments")}>
                <rect x="784" y="326" width="172" height="68" rx="12" fill="var(--vc-card)" stroke="var(--vc-border)" strokeOpacity={selectedNode === "payments" ? 0.9 : 0.3} strokeWidth={selectedNode === "payments" ? 1.8 : 1} />
                <SvgStatusBadge x={948} y={334} state={isPaymentConfigured ? "warn" : "unset"} label={isPaymentConfigured ? "READY" : "UNSET"} />
                <SvgNodeIcon x={798} y={344} icon={CreditCard} state={isPaymentConfigured ? "warn" : "unset"} />
                <text x="820" y="356" fill="var(--vc-text-strong)" fontSize="12" fontWeight="700">Payments &amp; SMTP</text>
                <text x="798" y="376" fill={semanticColor(isPaymentConfigured ? "warn" : "unset")} fontSize="10">
                  {isPaymentConfigured ? "Configured" : "Not Configured"}
                </text>
              </g>
              </g>
            </svg>
            )}
          </div>
          )}

          {/* TAB 3: ULTRA-DETAILED LATENCY & RESOURCES */}
          {diagramTab === "latency" && (() => {
            const probeRows = [
              { name: "Admin Overview API", endpoint: "/api/v1/admin/overview", ms: probes?.overviewMs ?? null, status: data?.probeStates.overview.status },
              { name: "PostgreSQL / Neon Health", endpoint: "/api/v1/admin/extended/database-health", ms: probes?.databaseMs ?? null, status: data?.probeStates.database.status },
              { name: "Host System Resources", endpoint: "/api/v1/admin/extended/system-resources", ms: probes?.resourcesMs ?? null, status: data?.probeStates.resources.status },
              { name: "Studio Runtime Control", endpoint: "/api/v1/admin/control-plane/config", ms: probes?.studioMs ?? null, status: data?.probeStates.studio.status },
              { name: "System Settings & Vault", endpoint: "/api/v1/admin/settings", ms: probes?.settingsMs ?? null, status: data?.probeStates.settings.status },
            ];
            const validMs = probeRows.map((p) => p.ms).filter((v): v is number => typeof v === "number");
            const avgMs = validMs.length ? Math.round(validMs.reduce((a, b) => a + b, 0) / validMs.length) : null;
            const maxMs = validMs.length ? Math.max(...validMs) : null;
            const minMs = validMs.length ? Math.min(...validMs) : null;

            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "ល្បឿនមធ្យម API (Avg)" : "Avg API Latency"}</div>
                    <div className={`mt-1 text-2xl font-extrabold tabular-nums ${avgMs === null ? "text-zinc-500" : avgMs < 250 ? "text-emerald-400" : avgMs <= 1000 ? "text-amber-400" : "text-rose-400"}`}>
                      {avgMs !== null ? `${avgMs} ms` : "—"}
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">{isKm ? "វាស់ផ្ទាល់ពី 5 endpoints" : "Measured across 5 live probes"}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "លឿនបំផុត / យឺតបំផុត" : "Min / Max Probe"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-[var(--vc-muted)] tabular-nums">
                      {minMs !== null && maxMs !== null ? `${minMs} / ${maxMs} ms` : "—"}
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">{isKm ? "គម្លាតល្បឿនឆ្លើយតប" : "Live response spread"}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "CPU & Load Average" : "CPU & Load Avg"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-white tabular-nums">
                      {displayValue(res?.cpu_count)} <span className="text-xs font-semibold text-[#A1A1AA]">vCPU</span>
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">Load 1m: {displayValue(res?.load_avg_1m)} · {runtimeLabel}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "ការប្រើប្រាស់ Disk & DB" : "Disk & Database"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-[var(--vc-muted)] tabular-nums">
                      {diskPct !== null ? `${diskPct.toFixed(1)}%` : "—"}
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">
                      {displayValue(db?.public_tables_count ?? db?.tables_count)} tables · {databaseEngine}
                    </div>
                  </div>
                </div>

                <div className="grid lg:grid-cols-12 gap-4">
                  {/* Per-Endpoint Latency Bars */}
                  <div className="lg:col-span-7 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[var(--vc-border)] pb-2.5">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Activity className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                        {isKm ? "ល្បឿនឆ្លើយតប API Endpoint នីមួយៗ (Real-Time)" : "Per-Endpoint Live Probe Latency"}
                      </span>
                      <span className="text-[10px] font-mono text-[#71717A]">SLA &lt; 250ms</span>
                    </div>
                    <div className="space-y-3">
                      {probeRows.map((row) => {
                        const ms = row.ms;
                        const pct = ms !== null ? Math.min(100, Math.max(6, Math.round((ms / 2500) * 100))) : 0;
                        const tone =
                          ms === null
                            ? "bg-zinc-600"
                            : ms < 250
                              ? "bg-emerald-400"
                              : ms <= 1000
                                ? "bg-amber-400"
                                : "bg-rose-400";
                        const valueTone = ms === null
                          ? "text-zinc-500"
                          : ms < 250
                            ? "text-emerald-400"
                            : ms <= 1000
                              ? "text-amber-400"
                              : "text-rose-400";
                        return (
                          <div key={row.endpoint} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <span className="font-semibold text-white">{row.name}</span>
                                <span className="ml-2 hidden sm:inline font-mono text-[10px] text-[#71717A]">{row.endpoint}</span>
                              </div>
                              <span className={`font-mono text-xs font-bold tabular-nums shrink-0 ${valueTone}`}>
                                {ms !== null ? `${ms} ms${row.status ? ` · HTTP ${row.status}` : ""}` : "—"}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[var(--vc-subcard)] overflow-hidden">
                              <div className={`h-full rounded-full ${tone} transition-all duration-500`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Host, Storage & Database Breakdown */}
                  <div className="lg:col-span-5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[var(--vc-border)] pb-2.5">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <HardDrive className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                        {isKm ? "ធនធាន Server & Database" : "Compute, Storage & DB Specs"}
                      </span>
                      <Link href="/admin/infrastructure/database-health" className="text-[10px] font-semibold text-[var(--vc-muted)] hover:underline">
                        {isKm ? "លម្អិត →" : "Details →"}
                      </Link>
                    </div>
                    <div className="space-y-2 text-xs">
                      {[
                        [isKm ? "ប្រព័ន្ធប្រតិបត្តិការ" : "OS / Platform", String(res?.platform || res?.os || "—")],
                        [isKm ? "បរិស្ថានប្រតិបត្តិការ" : "Runtime Env", String(infra?.app_env || "—")],
                        [isKm ? "Runtime" : "Runtime", runtimeLabel],
                        [isKm ? "ម៉ាស៊ីនមូលដ្ឋានទិន្នន័យ" : "Database Engine", databaseEngine],
                        ...(hasMigrationRevision ? [[isKm ? "Migration" : "Migration", migrationRevision]] : []),
                        [isKm ? "តារាងក្នុង PostgreSQL" : "PostgreSQL Tables", displayValue(db?.public_tables_count ?? db?.tables_count)],
                        [isKm ? "ការផ្ទុក (Storage)" : "Storage Backend", storageBackend],
                        [isKm ? "ការងារកំពុងដំណើរការ" : "Active / Failed Jobs", `${displayValue(ov?.active_jobs)} active · ${displayValue(failedJobs)} failed`],
                      ].map(([k, v]) => (
                        <div key={String(k)} className="flex items-center justify-between gap-2 rounded-lg border border-[#111111] bg-[var(--vc-subcard)] px-3 py-2">
                          <span className="text-[#A1A1AA]">{k}</span>
                          <span className="font-mono font-semibold text-white truncate max-w-[58%]">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 4: ULTRA-DETAILED INCIDENTS, ALERTS & REMEDIATION */}
          {diagramTab === "incidents" && (() => {
            const overviewStatus = data?.probeStates.overview.status ?? null;
            const databaseStatus = data?.probeStates.database.status ?? null;
            const apiState = !data || overviewStatus === 403 || overviewStatus === 404
              ? "unset"
              : apiOnline
                ? "ok"
                : "critical";
            const databaseState = !data || databaseStatus === 403 || databaseStatus === 404
              ? "unset"
              : dbOnline
                ? "ok"
                : databaseStatus === null || databaseStatus >= 500
                  ? "critical"
                  : "critical";
            const gatewayName = runtimeLabel.startsWith("Java") ? "Java Spring Boot" : "Admin Backend Gateway";
            const diagnostics = [
              {
                id: "api",
                name: gatewayName,
                state: apiState,
                detail: apiOnline
                  ? isKm ? `ឆ្លើយតបធម្មតា (${data?.apiLatencyMs ?? "—"} ms)` : `Responding normally (${data?.apiLatencyMs ?? "—"} ms)`
                  : apiState === "unset"
                    ? isKm ? "មិនទាន់មានទិន្នន័យ Health Probe" : "Backend health probe not available"
                    : data?.apiError || (isKm ? "មិនអាចភ្ជាប់ទៅ Backend API បានទេ" : "Backend API unreachable"),
                href: "/admin/infrastructure",
                actionLabel: isKm ? "ពិនិត្យ API" : "Inspect API",
              },
              {
                id: "db",
                name: isKm ? "Neon PostgreSQL Database" : "Neon PostgreSQL Database",
                state: databaseState,
                detail: dbOnline
                  ? isKm ? `តភ្ជាប់ល្អ · ${displayValue(db?.public_tables_count ?? db?.tables_count)} តារាង` : `Connected · ${displayValue(db?.public_tables_count ?? db?.tables_count)} tables`
                  : databaseState === "unset"
                    ? isKm ? "មិនទាន់មានទិន្នន័យ Database Health" : "Database health data unavailable"
                    : isKm ? "ដាច់ការតភ្ជាប់មូលដ្ឋានទិន្នន័យ!" : "Database connectivity failed!",
                href: "/admin/infrastructure/database-health",
                actionLabel: isKm ? "ពិនិត្យ DB" : "Inspect DB",
              },
              {
                id: "redis",
                name: isKm ? "Redis Queue & Rate Limiter" : "Redis Queue & Rate Limiter",
                state: redisOnline ? "ok" : redisConfigured ? "warn" : "unset",
                detail: redisOnline
                  ? isKm ? "Redis កំពុងដំណើរការធម្មតា" : "Redis online and accepting jobs"
                  : redisConfigured
                    ? isKm ? "Redis មិនតភ្ជាប់ — កំពុងប្រើ fallback" : "Redis offline — running in fallback mode"
                    : isKm ? "មិនទាន់កំណត់ Redis" : "Redis not configured",
                href: "/admin/infrastructure/job-queue",
                actionLabel: isKm ? "ពិនិត្យ Queue" : "Inspect Queue",
              },
              {
                id: "r2",
                name: isKm ? "Cloudflare R2 Object Storage" : "Cloudflare R2 Object Storage",
                state: isR2Configured ? "warn" : "unset",
                detail: isR2Configured
                  ? isKm ? "បានកំណត់ Cloudflare R2 (មិនមាន Health Probe)" : "Cloudflare R2 configured; no live health probe"
                  : isKm ? "មិនទាន់កំណត់ R2" : "Cloudflare R2 not configured",
                href: "/admin/settings/integrations",
                actionLabel: isKm ? "ភ្ជាប់ R2" : "Configure R2",
              },
              {
                id: "gpu",
                name: isKm ? "AI / GPU Inference Worker" : "AI / GPU Inference Worker",
                state: gpuOnline ? "ok" : gpuConfigured || gpuMock ? "warn" : "unset",
                detail: gpuOnline
                  ? gpuDetails
                  : gpuConfigured
                    ? isKm ? "GPU Worker ដែលបានកំណត់មិនដំណើរការ" : "Configured GPU worker is offline"
                    : gpuMock
                      ? isKm ? "កំពុងប្រើ Mock Worker" : "Mock worker selected; no live GPU connected"
                      : isKm ? "មិនទាន់កំណត់ GPU Worker" : "GPU worker not configured",
                href: "/admin/infrastructure/gpu-workers",
                actionLabel: isKm ? "កំណត់ GPU" : "Configure GPU",
              },
              {
                id: "jobs",
                name: isKm ? "ការងារ AI បរាជ័យ (Failed Jobs)" : "AI Pipeline Failed Jobs",
                state: failedJobs === null ? "unset" : failedJobs === 0 ? "ok" : "warn",
                detail:
                  failedJobs === null
                    ? isKm ? "មិនមានទិន្នន័យការងារ" : "Job status unavailable"
                    : failedJobs === 0
                    ? isKm ? "គ្មានការងារបរាជ័យទេ" : "Zero failed jobs in queue"
                    : isKm ? `មានការងារបរាជ័យចំនួន ${failedJobs} ត្រូវពិនិត្យ` : `${failedJobs} failed job(s) require review`,
                href: "/admin/music-ops/failed-jobs",
                actionLabel: isKm ? "មើលការងារបរាជ័យ" : "View Failed",
              },
              {
                id: "maint",
                name: isKm ? "របៀបថែទាំ Studio (Maintenance Mode)" : "Studio Maintenance Mode",
                state: !studioProbeOnline ? "unset" : studioMaintenance ? "warn" : "ok",
                detail: !studioProbeOnline
                  ? isKm ? "មិនអាចផ្ទៀងផ្ទាត់ Studio Runtime" : "Studio runtime probe unavailable"
                  : studioMaintenance
                    ? isKm ? "Studio កំពុងបិទបណ្ដោះអាសន្នក្នុងរបៀបថែទាំ" : "Studio is paused in Maintenance Mode"
                    : isKm ? "Studio បើកដំណើរការជាធម្មតា" : "Studio is open and serving users normally",
                href: "/admin/studio-management",
                actionLabel: isKm ? "គ្រប់គ្រង Studio" : "Studio Control",
              },
              {
                id: "payments",
                name: isKm ? "ប្រព័ន្ធទូទាត់ (Payment Gateway)" : "Payment Gateway",
                state: isPaymentConfigured ? "warn" : "unset",
                detail: isPaymentConfigured
                  ? isKm ? "បានកំណត់ Payment Gateway (មិនមាន Health Probe)" : "Payment gateway configured; no live health probe"
                  : isKm ? "មិនទាន់កំណត់ Payment Gateway" : "Payment gateway not configured",
                href: "/admin/settings/integrations",
                actionLabel: isKm ? "កំណត់ការទូទាត់" : "Configure",
              },
            ] as const;

            const okCount = diagnostics.filter((d) => d.state === "ok").length;
            const warnCount = diagnostics.filter((d) => d.state === "warn").length;
            const critCount = diagnostics.filter((d) => d.state === "critical").length;
            const measuredCount = diagnostics.filter((d) => d.state !== "unset").length;
            const healthScore = measuredCount ? Math.round((okCount / measuredCount) * 100) : null;

            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "ពិន្ទុសុខភាពប្រព័ន្ធ" : "System Health Score"}</div>
                    <div className={`mt-1 text-2xl font-extrabold tabular-nums ${healthScore === null ? "text-zinc-500" : healthScore >= 80 ? "text-emerald-400" : "text-amber-400"}`}>
                      {healthScore === null ? "—" : `${healthScore}%`}
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">{okCount}/{measuredCount} {isKm ? "សេវាល្អ" : "measured checks passed"}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "សេវាដំណើរការល្អ" : "Healthy Checks"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-[var(--vc-muted)] tabular-nums">{okCount}</div>
                    <div className="text-[10px] text-[#71717A] mt-1">{isKm ? "គ្មានបញ្ហា" : "Operating normally"}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "ចំណុចព្រមាន / មិនទាន់ភ្ជាប់" : "Warnings / Unset"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-amber-400 tabular-nums">{warnCount}</div>
                    <div className="text-[10px] text-[#71717A] mt-1">{isKm ? "គួរពិនិត្យមុន Production" : "Review before production"}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "បញ្ហាធ្ងន់ធ្ងរ (Critical)" : "Critical Outages"}</div>
                    <div className={`mt-1 text-2xl font-extrabold tabular-nums ${critCount > 0 ? "text-rose-500" : "text-[var(--vc-muted)]"}`}>
                      {critCount}
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">{critCount === 0 ? (isKm ? "គ្មានការដាច់សេវា" : "Zero outages") : (isKm ? "ត្រូវជួសជុលបន្ទាន់" : "Immediate action needed")}</div>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-[var(--vc-border)] pb-2.5">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                      {isKm ? "បញ្ជីពិនិត្យសុខភាពសេវា និងសកម្មភាពជួសជុលផ្ទាល់" : "Live Service Diagnostics & Quick Remediation"}
                    </span>
                    <span className="text-[10px] font-mono text-[#71717A]">
                      {data?.checkedAt ? data.checkedAt.toLocaleTimeString() : "—"}
                    </span>
                  </div>
                  <div className="grid md:grid-cols-2 gap-2.5">
                    {diagnostics.map((d) => (
                      <div
                        key={d.id}
                        className={`rounded-lg border p-3 flex items-center justify-between gap-3 ${
                          d.state === "critical"
                            ? "border-rose-500/25 bg-rose-500/[0.04]"
                            : d.state === "warn"
                              ? "border-amber-500/20 bg-amber-500/[0.04]"
                              : "border-[var(--vc-border)] bg-[var(--vc-subcard)]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {d.state === "ok" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--vc-muted)] shrink-0" />
                            ) : d.state === "warn" ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                            ) : d.state === "critical" ? (
                              <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                            ) : (
                              <span className="h-2 w-2 rounded-full bg-zinc-500 shrink-0" />
                            )}
                            <span className="text-xs font-bold text-white truncate">{d.name}</span>
                          </div>
                          <div className="text-[11px] text-[#A1A1AA] mt-0.5 truncate">{d.detail}</div>
                        </div>
                        <Link
                          href={d.href}
                          className="shrink-0 inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-white hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)] transition"
                        >
                          {d.actionLabel} <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Owner Real-Time Alert Dispatch Channels (Telegram & Webhook) */}
                <AdminAlertChannelsPanel />
              </div>
            );
          })()}

          {/* Live Selected Node Telemetry Inspector (shown on Topology & Cloud tabs) */}
          {(diagramTab === "app" || diagramTab === "cloud") && (
          <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusDot state={activeNodeSpec.state === "live" ? "online" : activeNodeSpec.state === "warn" ? "warn" : activeNodeSpec.state === "down" ? "offline" : "unset"} />
                  <h3 className="text-sm font-bold text-white">{activeNodeSpec.title}</h3>
                  <span className={`rounded-md border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                    activeNodeSpec.state === "live"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                      : activeNodeSpec.state === "warn"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                        : activeNodeSpec.state === "down"
                          ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
                          : "border-zinc-500/30 bg-zinc-500/10 text-zinc-400"
                  }`}>
                    {activeNodeSpec.badge}
                  </span>
                  <span className="text-[10px] text-zinc-500 font-mono">
                    {data?.checkedAt ? data.checkedAt.toLocaleTimeString() : "—"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--vc-muted)]">{activeNodeSpec.summary}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void load(false)}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--vc-muted)] hover:text-[var(--vc-text-strong)] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
                  {isKm ? "ពិនិត្យម្ដងទៀត" : "Re-check Now"}
                </button>
                <Link
                  href={activeNodeSpec.href}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--vc-muted)] hover:text-[var(--vc-text-strong)]"
                >
                  {isKm ? "គ្រប់គ្រង" : "Manage"} <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] p-3 sm:col-span-2 xl:col-span-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{isKm ? "Live Endpoint" : "Live Endpoint"}</div>
                <div className="mt-1 break-all font-mono text-[11px] text-[var(--vc-text-strong)]">{activeNodeSpec.endpoint ?? (isKm ? "មិនមាន Probe" : "Not directly probed")}</div>
                <div className="mt-1 text-[10px] text-zinc-500">
                  HTTP {activeProbeState?.status ?? (activeProbeState?.error ? "No response" : "—")}
                  {activeProbeState?.error ? ` · ${activeProbeState.error}` : ""}
                </div>
              </div>
              <div className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{isKm ? "Probe RTT" : "Probe RTT"}</div>
                <div className="mt-1 font-mono text-sm font-bold" style={{ color: activeProbeColor }}>
                  {activeProbeCurrent === null ? "—" : `${activeProbeCurrent} ms`}
                </div>
                <div className="mt-1 text-[10px] text-zinc-500">
                  Min {activeProbeMin ?? "—"} · Avg {activeProbeAvg ?? "—"} · Max {activeProbeMax ?? "—"} ms
                </div>
              </div>
              <div className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] p-3 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{isKm ? "ល្បឿន ២០ Probe ចុងក្រោយ" : "Last 20 Live Probe RTTs"}</div>
                  <LatencySparkline values={activeProbeSamples} color={activeProbeColor} />
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  {activeNodeSpec.metrics.map((metric) => (
                    <span key={metric.label} className="rounded border border-[var(--vc-border)] px-2 py-1 text-[10px]">
                      <span className="text-zinc-500">{metric.label}: </span>
                      <span className="font-mono font-semibold text-[var(--vc-text-strong)]">{metric.value}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          )}
        </section>

        {/* Bottom 2-Column Live Breakdown */}
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="admin-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--vc-border)] pb-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Mic2 className="h-4 w-4 text-[var(--vc-muted)]" />
                {isKm ? "បំណែងចែកការងារ AI Pipeline" : "AI Job Pipeline Breakdown"}
              </h2>
              <Link href="/admin/music-ops/jobs" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--vc-muted)] hover:underline">
                {isKm ? "មើលទាំងអស់" : "View all"} <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="space-y-3">
              {[
                { label: isKm ? "បង្កើតតន្ត្រី (Music Generation)" : "Music Generation", count: musicJobs, color: "bg-[var(--vc-text)]" },
                { label: isKm ? "បំម្លែងសំឡេង (RVC Voice Conversion)" : "Voice Conversion (RVC)", count: rvcJobs, color: "bg-[var(--vc-text)]" },
                { label: isKm ? "បំបែកសំឡេង & ភ្លេង (Vocal Separation)" : "Vocal Separation (Demucs)", count: sepJobs, color: "bg-[var(--vc-text)]" },
              ].map((row) => {
                const hasCounts = jobsTotal !== null && jobsTotal > 0 && row.count !== null;
                const pct = jobsTotal !== null && jobsTotal > 0 && row.count !== null
                  ? Math.round((row.count / jobsTotal) * 100)
                  : 0;
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#D4D4D8]">{row.label}</span>
                      <span className="font-bold text-white tabular-nums">{displayValue(row.count)} ({hasCounts ? `${pct}%` : "—"})</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--vc-subcard)]">
                      <div className={`h-full rounded-full ${row.color} transition-all duration-500`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="admin-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--vc-border)] pb-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Activity className="h-4 w-4 text-[var(--vc-muted)]" />
                {isKm ? "ធនធានម៉ាស៊ីនមេ (Host Telemetry)" : "Host & Runtime Telemetry"}
              </h2>
              <Link href="/admin/infrastructure" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--vc-muted)] hover:underline">
                {isKm ? "ហេដ្ឋារចនាសម្ព័ន្ធ" : "Infrastructure"} <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] p-3">
                <div className="text-[10px] text-[#A1A1AA]">OS / Platform</div>
                <div className="mt-1 font-semibold text-white truncate">{res?.platform || res?.os || "—"}</div>
              </div>
              <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] p-3">
                <div className="text-[10px] text-[#A1A1AA]">Runtime</div>
                <div className="mt-1 font-semibold text-white">{runtimeLabel}</div>
              </div>
              <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] p-3">
                <div className="text-[10px] text-[#A1A1AA]">CPU Cores</div>
                <div className="mt-1 font-semibold text-white tabular-nums">{res?.cpu_count ?? "—"}</div>
              </div>
              <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] p-3">
                <div className="text-[10px] text-[#A1A1AA]">Disk Usage</div>
                <div className="mt-1 font-semibold text-white tabular-nums">
                  {diskPct !== null ? `${diskPct.toFixed(1)}%` : "—"}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Optional Collapsible Raw JSON */}
        {showRawJson && (
          <section className="admin-panel rounded-xl p-4 space-y-2">
            <button
              type="button"
              onClick={() => setShowRawJson(false)}
              className="flex w-full items-center justify-between text-xs font-bold text-white"
            >
              <span className="inline-flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[var(--vc-muted)]" />
                Live Infrastructure Telemetry (Raw JSON)
              </span>
              <ChevronDown className="h-4 w-4 text-[#A1A1AA] rotate-180" />
            </button>
            <pre className="max-h-80 overflow-auto rounded-lg border border-[var(--vc-border)] bg-[#0D0D12] p-3.5 text-[11px] font-mono text-[#D4D4D8]">
              {JSON.stringify(data, null, 2)}
            </pre>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
