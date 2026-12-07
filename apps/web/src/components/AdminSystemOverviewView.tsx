"use client";

import React, { useCallback, useEffect, useState } from "react";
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
  Database,
  HardDrive,
  Layers,
  Mic2,
  Pause,
  Play,
  RefreshCw,
  Workflow,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminAlertChannelsPanel } from "@/components/admin/ui/AdminAlertChannelsPanel";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { useAdminLiveStream } from "@/lib/use-admin-live-stream";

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
  apiError: string | null;
  checkedAt: Date;
}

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

function SvgStatusBadge({
  x,
  y,
  state,
  label,
  pulse = false,
}: {
  x: number;
  y: number;
  state: "live" | "warn" | "down";
  label: string;
  pulse?: boolean;
}) {
  const fill =
    state === "live"
      ? "#064E3B"
      : state === "warn"
        ? "#451A03"
        : "#4C0519";
  const stroke =
    state === "live"
      ? "#34D399"
      : state === "warn"
        ? "#FBBF24"
        : "#FB7185";
  const text =
    state === "live"
      ? "#6EE7B7"
      : state === "warn"
        ? "#FDE68A"
        : "#FDA4AF";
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
        fillOpacity="0.9"
        stroke={stroke}
        strokeOpacity="0.55"
        strokeWidth="0.9"
      />
      {pulse && state === "live" && (
        <circle cx="9" cy="8.5" r="3" fill={stroke} opacity="0.4">
          <animate attributeName="r" values="2.5;6;2.5" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.65;0;0.65" dur="1.8s" repeatCount="indefinite" />
        </circle>
      )}
      <circle cx="9" cy="8.5" r="2.6" fill={stroke} />
      <text x="16" y="11.6" fill={text} fontSize="8.5" fontWeight="800" letterSpacing="0.5">
        {label}
      </text>
    </g>
  );
}

interface DiagnosticIssue {
  id: string;
  severity: "critical" | "warning";
  component: string;
  message: string;
  href: string;
}

function StatusDot({ state }: { state: "online" | "warn" | "offline" }) {
  const color =
    state === "online"
      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]"
      : state === "warn"
        ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]"
        : "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.7)]";
  return <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${color}`} />;
}

export function AdminSystemOverviewView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [data, setData] = useState<SystemTelemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [showRawJson, setShowRawJson] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [diagramTab, setDiagramTab] = useState<"app" | "cloud" | "latency" | "incidents">("app");
  const [flowMode, setFlowMode] = useState<"all" | "studio" | "website" | "admin">("all");
  const [selectedNode, setSelectedNode] = useState<SystemNodeId>("api");
  const [secondsSinceCheck, setSecondsSinceCheck] = useState(0);
  const { snapshot: sseSnapshot, connected: sseConnected } = useAdminLiveStream(autoRefresh);

  useEffect(() => {
    if (!sseSnapshot) return;
    setSecondsSinceCheck(0);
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
        checkedAt: new Date(sseSnapshot.timestamp),
      };
    });
  }, [sseSnapshot]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    let apiError: string | null = null;
    let apiOnline = true;

    const timed = async <T,>(path: string): Promise<{ value: T | null; ms: number | null; error?: unknown }> => {
      const start = typeof performance !== "undefined" ? performance.now() : Date.now();
      try {
        const value = await apiFetch<T>(path);
        const ms = Math.max(1, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - start));
        return { value, ms };
      } catch (err) {
        return { value: null, ms: null, error: err };
      }
    };

    const [ovRes, dbRes, resRes, studioRes, settingsRes] = await Promise.all([
      timed<any>("/admin/overview"),
      timed<any>("/admin/extended/database-health"),
      timed<any>("/admin/extended/system-resources"),
      timed<any>("/admin/control-plane/config"),
      timed<any>("/admin/settings"),
    ]);

    const elapsed = Math.max(1, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0));

    const overview = ovRes.value;
    const database = dbRes.value;
    const resources = resRes.value;
    const studioRuntime = studioRes.value;
    const integrations = settingsRes.value?.integrations || [];

    if (!overview && !database && !resources) {
      apiOnline = false;
      apiError =
        ovRes.error instanceof Error
          ? ovRes.error.message
          : isKm
            ? "មិនអាចតភ្ជាប់ទៅ Backend API បានទេ"
            : "Backend API is unreachable";
    }

    setData({
      overview,
      database,
      resources,
      studioRuntime,
      integrations,
      apiOnline,
      apiLatencyMs: apiOnline ? elapsed : null,
      probeLatencies: {
        overviewMs: ovRes.ms,
        databaseMs: dbRes.ms,
        resourcesMs: resRes.ms,
        studioMs: studioRes.ms,
        settingsMs: settingsRes.ms,
      },
      apiError,
      checkedAt: new Date(),
    });
    setSecondsSinceCheck(0);
    if (!silent) setLoading(false);
  }, [isKm]);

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
  const dbOnline = apiOnline && (db?.connected === true || db?.status === "ok" || db?.status === "healthy");
  const redisOnline = apiOnline && Boolean(infra?.redis_online);
  const gpuMock = Boolean(infra?.is_mock_mode);
  const gpuOnline = apiOnline && Boolean(infra?.gpu_worker?.online) && !gpuMock;
  const studioMaintenance = Boolean(studioRuntime?.config?.maintenance_mode);
  const storageMb = ((ov?.storage_total_bytes || 0) / (1024 * 1024)).toFixed(1);
  const storageBackend = String(infra?.storage_backend || "local").toUpperCase();

  const jobsTotal = Number(ov?.total_jobs || 0);
  const failedJobs = Number(ov?.failed_jobs || 0);
  const musicJobs = Number(ov?.jobs_breakdown?.music || 0);
  const rvcJobs = Number(ov?.jobs_breakdown?.rvc || 0);
  const sepJobs = Number(ov?.jobs_breakdown?.separation || 0);
  const diskPct = Number(res?.disk_used_percent ?? res?.disk?.percent_used ?? 0);
  const storageHealthy = apiOnline && diskPct < 90;
  const probes = data?.probeLatencies;

  const nodeSpecs: Record<
    SystemNodeId,
    {
      title: string;
      state: "live" | "warn" | "down";
      badge: string;
      summary: string;
      href: string;
      metrics: Array<{ label: string; value: string }>;
    }
  > = {
    website: {
      title: isKm ? "វេបសាយសាធារណៈ (Public Website)" : "Public Website (Next.js 16)",
      state: apiOnline ? "live" : "warn",
      badge: apiOnline ? "LIVE" : "DEGRADED",
      summary: isKm
        ? "បម្រើទំព័រដើម តម្លៃកញ្ចប់ និងការចូលគណនីសាធារណៈ"
        : "Serving public storefront, landing, pricing, and public auth routes",
      href: "/admin/settings/general",
      metrics: [
        { label: isKm ? "ស្ថានភាព" : "Status", value: apiOnline ? "Online" : "API Unreachable" },
        { label: isKm ? "Runtime" : "Runtime", value: "Next.js 16 · React 19" },
        { label: isKm ? "Host" : "Host", value: isProdHost ? "musickh.com" : "localhost:3000" },
        { label: isKm ? "API Latency" : "API Latency", value: probes?.overviewMs ? `${probes.overviewMs} ms` : "—" },
      ],
    },
    studio: {
      title: "MusicKH AI Studio",
      state: !apiOnline ? "down" : studioMaintenance ? "warn" : "live",
      badge: !apiOnline ? "DOWN" : studioMaintenance ? "MAINT" : "LIVE",
      summary: studioMaintenance
        ? isKm ? "ស្ទូឌីយោកំពុងបើករបៀបថែទាំ (Maintenance Mode)" : "Studio is currently paused in Maintenance Mode"
        : isKm ? "ដំណើរការបង្កើតចម្រៀង AI, ទំនុកច្រៀង និងបំម្លែងសំឡេង (role=user)" : "Serving AI Music, Lyrics, and Voice tools (role=user)",
      href: "/admin/dashboard-tools/navigation",
      metrics: [
        { label: isKm ? "របៀបថែទាំ" : "Maintenance", value: studioMaintenance ? "ON" : "OFF" },
        { label: isKm ? "Probe Latency" : "Probe Latency", value: probes?.studioMs ? `${probes.studioMs} ms` : "—" },
        { label: isKm ? "អ្នកប្រើប្រាស់" : "Users", value: `${ov?.total_users ?? 0}` },
        { label: isKm ? "បទចម្រៀង" : "Tracks", value: `${ov?.total_songs ?? 0}` },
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
      metrics: [
        { label: isKm ? "ដែនសុវត្ថិភាព" : "Domain", value: isProdHost ? "admin.musickh.com" : "admin.localhost:3000" },
        { label: isKm ? "CSRF / RBAC" : "CSRF / RBAC", value: "Enforced" },
        { label: isKm ? "បរិស្ថាន" : "Env", value: String(infra?.app_env || "development") },
        { label: isKm ? "Latency" : "Latency", value: data?.apiLatencyMs ? `${data.apiLatencyMs} ms` : "—" },
      ],
    },
    api: {
      title: "Backend API Gateway & Control Plane",
      state: apiOnline ? "live" : "down",
      badge: apiOnline ? "LIVE" : "DOWN",
      summary: apiOnline
        ? isKm ? "FastAPI Gateway កំពុងឆ្លើយតបពិតប្រាកដពីម៉ាស៊ីនមេ" : "FastAPI Control Plane responding live with verified telemetry"
        : isKm ? "Backend API មិនឆ្លើយតបទេ" : "Backend API is unreachable",
      href: "/admin/infrastructure/system-resources",
      metrics: [
        { label: isKm ? "API Latency" : "API Latency", value: probes?.overviewMs ? `${probes.overviewMs} ms` : "—" },
        { label: isKm ? "Python" : "Python", value: String(res?.python_version || "3.11+") },
        { label: isKm ? "CPU / Load" : "CPU / Load", value: `${res?.cpu_count ?? "—"} vCPU · ${res?.load_avg_1m ?? "0"}` },
        { label: isKm ? "Env" : "Env", value: String(infra?.app_env || "development") },
      ],
    },
    postgres: {
      title: "PostgreSQL Database",
      state: dbOnline ? "live" : "down",
      badge: dbOnline ? "LIVE" : "DOWN",
      summary: dbOnline
        ? isKm ? "ការតភ្ជាប់ PostgreSQL ដំណើរការធម្មតា" : "PostgreSQL connection healthy and responding to live queries"
        : isKm ? "ដាច់ការតភ្ជាប់ PostgreSQL!" : "PostgreSQL connection failed!",
      href: "/admin/infrastructure/database-health",
      metrics: [
        { label: isKm ? "DB Probe" : "DB Probe", value: probes?.databaseMs ? `${probes.databaseMs} ms` : "—" },
        { label: isKm ? "តារាង (Tables)" : "Tables", value: `${db?.public_tables_count ?? db?.tables_count ?? "—"}` },
        { label: "Alembic Rev", value: String(db?.alembic_revision || "—").slice(0, 12) },
        { label: isKm ? "គណនី / បទ" : "Users / Tracks", value: `${ov?.total_users ?? 0} / ${ov?.total_songs ?? 0}` },
      ],
    },
    redis: {
      title: "Redis Job Queue",
      state: redisOnline ? "live" : "down",
      badge: redisOnline ? "LIVE" : "DOWN",
      summary: redisOnline
        ? isKm ? "Redis Broker កំពុងរង់ចាំ និងគ្រប់គ្រងជួរការងារ AI" : "Redis broker online and managing Studio/AI job queues"
        : isKm ? "Redis មិនដំណើរការទេ" : "Redis broker is offline",
      href: "/admin/infrastructure/queues",
      metrics: [
        { label: isKm ? "ស្ថានភាព" : "Status", value: redisOnline ? "Online" : "Offline" },
        { label: isKm ? "កំពុងរត់" : "Active Jobs", value: `${ov?.active_jobs ?? 0}` },
        { label: isKm ? "បរាជ័យ" : "Failed Jobs", value: `${failedJobs}` },
        { label: isKm ? "សរុប" : "Total Jobs", value: `${jobsTotal} (M:${musicJobs} R:${rvcJobs} S:${sepJobs})` },
      ],
    },
    storage: {
      title: "Audio Storage",
      state: storageHealthy ? "live" : "down",
      badge: storageHealthy ? "LIVE" : "WARN",
      summary: isKm
        ? `ផ្ទុកឯកសារសំឡេងលើ ${storageBackend} (${storageMb} MB)`
        : `Serving generated audio & cover assets via ${storageBackend}`,
      href: "/admin/infrastructure/storage",
      metrics: [
        { label: isKm ? "Driver" : "Driver", value: storageBackend },
        { label: isKm ? "ទំហំប្រើប្រាស់" : "Used Audio", value: `${storageMb} MB` },
        { label: isKm ? "ថាស Host" : "Host Disk", value: `${diskPct.toFixed(1)}%` },
        { label: "Cloudflare R2", value: isR2Configured ? "Configured" : "Not Configured" },
      ],
    },
    gpu: {
      title: "AI / GPU Workers",
      state: gpuOnline ? "live" : gpuMock ? "warn" : "down",
      badge: gpuOnline ? "LIVE" : gpuMock ? "MOCK" : "OFFLINE",
      summary: gpuOnline
        ? isKm ? "ម៉ាស៊ីន GPU ពិតកំពុងភ្ជាប់ និងដំណើរការ" : "Live GPU worker connected and ready for inference"
        : gpuMock
          ? isKm ? "កំពុងដំណើរការរបៀប Dev Mock (មិនទាន់ភ្ជាប់ GPU ពិត)" : "Running in Dev Mock mode (no live GPU worker attached)"
          : isKm ? "មិនមាន GPU Worker ភ្ជាប់ទេ" : "No live GPU worker connected",
      href: "/admin/infrastructure/workers",
      metrics: [
        { label: isKm ? "របៀប" : "Mode", value: gpuOnline ? "Live GPU" : gpuMock ? "Dev Mock" : "Offline" },
        { label: "RunPod Vault", value: runpodInt?.configured ? "Configured" : "Not Configured" },
        { label: isKm ? "ការងារកំពុងរត់" : "Active Jobs", value: `${ov?.active_jobs ?? 0}` },
        { label: isKm ? "បរាជ័យ" : "Failed", value: `${failedJobs}` },
      ],
    },
    github: {
      title: "GitHub Monorepo",
      state: "live",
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
      state: isProdHost ? "live" : "warn",
      badge: isProdHost ? "LIVE" : "LOCAL",
      summary: isProdHost
        ? isKm ? "Edge Production DNS, SSL និង WAF កំពុងការពារ" : "Production Edge DNS, SSL, and WAF active"
        : isKm ? "កំពុងប្រើ Local Dev (admin.localhost:3000)" : "Running in local development host (admin.localhost)",
      href: "/admin/infrastructure/cloud-services",
      metrics: [
        { label: isKm ? "របៀប" : "Mode", value: isProdHost ? "Edge Production" : "Local Dev" },
        { label: "SSL / WAF", value: isProdHost ? "Active" : "Dev Bypass" },
        { label: "R2 Bucket", value: isR2Configured ? "Configured" : "Not Configured" },
        { label: "Settings Probe", value: probes?.settingsMs ? `${probes.settingsMs} ms` : "—" },
      ],
    },
    oauth: {
      title: "Google OAuth / SSO",
      state: isOauthConfigured ? "live" : "warn",
      badge: isOauthConfigured ? "READY" : "UNSET",
      summary: isOauthConfigured
        ? isKm ? "Google OAuth ត្រូវបានកំណត់រួចរាល់ក្នុង Vault" : "Google OAuth credentials configured in encrypted Vault"
        : isKm ? "មិនទាន់កំណត់ Google OAuth ទេ" : "Google OAuth is not configured yet",
      href: "/admin/settings/integrations",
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
      metrics: [
        { label: "API Latency", value: probes?.overviewMs ? `${probes.overviewMs} ms` : "—" },
        { label: "Host CPU", value: `${res?.cpu_count ?? "—"} vCPU` },
        { label: "Load Avg 1m", value: `${res?.load_avg_1m ?? "0"}` },
        { label: "Env", value: String(infra?.app_env || "development") },
      ],
    },
    neon: {
      title: "Neon PostgreSQL",
      state: dbOnline ? "live" : "down",
      badge: !dbOnline ? "DOWN" : isNeonCloud ? "CLOUD" : "LOCAL",
      summary: !dbOnline
        ? isKm ? "ដាច់ការតភ្ជាប់ PostgreSQL" : "Database offline"
        : isNeonCloud
          ? isKm ? "ភ្ជាប់ Neon Cloud PostgreSQL ផ្ទាល់" : "Connected to Neon Cloud PostgreSQL"
          : isKm ? "ភ្ជាប់ PostgreSQL Local Dev" : "Connected to Local PostgreSQL",
      href: "/admin/infrastructure/database-health",
      metrics: [
        { label: "DB Probe", value: probes?.databaseMs ? `${probes.databaseMs} ms` : "—" },
        { label: "Tables", value: `${db?.public_tables_count ?? db?.tables_count ?? "—"}` },
        { label: "Mode", value: isNeonCloud ? "Neon Cloud" : "Local DB" },
        { label: "Users", value: `${ov?.total_users ?? 0}` },
      ],
    },
    r2: {
      title: "Cloudflare R2 Storage",
      state: isR2Configured ? "live" : "warn",
      badge: isR2Configured ? "LIVE" : "LOCAL",
      summary: isR2Configured
        ? isKm ? "ភ្ជាប់ Cloudflare R2 សម្រាប់ផ្ទុកឯកសារសំឡេង" : "Cloudflare R2 configured for audio & cover storage"
        : isKm ? "កំពុងប្រើថាស Local (R2 មិនទាន់កំណត់)" : "Using local disk fallback (R2 not configured)",
      href: "/admin/settings/integrations",
      metrics: [
        { label: "R2 Vault", value: isR2Configured ? "Configured" : "Not Configured" },
        { label: "Active Driver", value: storageBackend },
        { label: "Stored Size", value: `${storageMb} MB` },
        { label: "Disk Used", value: `${diskPct.toFixed(1)}%` },
      ],
    },
    "redis-cloud": {
      title: "Redis Queue",
      state: redisOnline ? "live" : "down",
      badge: redisOnline ? "LIVE" : "DOWN",
      summary: redisOnline
        ? isKm ? "Redis Queue ដំណើរការធម្មតា" : "Redis queue broker online"
        : isKm ? "Redis Queue បិទ" : "Redis queue broker offline",
      href: "/admin/infrastructure/queues",
      metrics: [
        { label: "Status", value: redisOnline ? "Online" : "Offline" },
        { label: "Active Jobs", value: `${ov?.active_jobs ?? 0}` },
        { label: "Failed Jobs", value: `${failedJobs}` },
        { label: "Total Jobs", value: `${jobsTotal}` },
      ],
    },
    runpod: {
      title: "RunPod / GPU Workers",
      state: gpuOnline ? "live" : gpuMock ? "warn" : "down",
      badge: gpuOnline ? "LIVE" : gpuMock ? "MOCK" : "OFF",
      summary: gpuOnline
        ? isKm ? "GPU Worker ភ្ជាប់រួចរាល់" : "GPU worker online and serving inference"
        : isKm ? "កំពុងប្រើ Dev Mock / មិនទាន់ភ្ជាប់ RunPod GPU" : "Dev Mock mode / RunPod GPU not connected",
      href: "/admin/settings/integrations",
      metrics: [
        { label: "GPU Status", value: gpuOnline ? "Online" : gpuMock ? "Dev Mock" : "Offline" },
        { label: "RunPod Vault", value: runpodInt?.configured ? "Configured" : "Not Configured" },
        { label: "Music Jobs", value: `${musicJobs}` },
        { label: "RVC / Sep", value: `${rvcJobs} / ${sepJobs}` },
      ],
    },
    payments: {
      title: "Payments & SMTP",
      state: isPaymentConfigured ? "live" : "warn",
      badge: isPaymentConfigured ? "READY" : "UNSET",
      summary: isPaymentConfigured
        ? isKm ? "ប្រព័ន្ធទូទាត់ត្រូវបានកំណត់រួចរាល់" : "Payment gateway credentials configured in Vault"
        : isKm ? "មិនទាន់កំណត់ប្រព័ន្ធទូទាត់ និង SMTP ទេ" : "Payments & SMTP are not configured yet",
      href: "/admin/settings/integrations",
      metrics: [
        { label: "Payments", value: isPaymentConfigured ? "Configured" : "Not Configured" },
        { label: "SMTP Mode", value: String(findIntegration("smtp")?.configured ? "Configured" : "Not Configured") },
        { label: "Vault", value: "Encrypted" },
        { label: "Probe", value: probes?.settingsMs ? `${probes.settingsMs} ms` : "—" },
      ],
    },
  };

  const activeNodeSpec = nodeSpecs[selectedNode] || nodeSpecs.api;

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
  if (data && apiOnline && !dbOnline) {
    diagnostics.push({
      id: "db-down",
      severity: "critical",
      component: "PostgreSQL Database",
      message: isKm ? "មិនអាចភ្ជាប់ទៅ PostgreSQL Database បានទេ — ការចូលគណនី និងទិន្នន័យទាំងអស់នឹងមិនដំណើរការ។" : "PostgreSQL connection failed — auth and data writes are impacted.",
      href: "/admin/infrastructure/database-health",
    });
  }
  if (data && apiOnline && !redisOnline) {
    diagnostics.push({
      id: "redis-down",
      severity: "critical",
      component: "Redis Job Queue",
      message: isKm ? "Redis Queue កំពុងបិទ — ការងារបង្កើតតន្ត្រី និងបំម្លែងសំឡេងមិនអាចចូលជួរបានទេ។" : "Redis Queue is offline — async music and voice jobs cannot be queued.",
      href: "/admin/infrastructure/job-queue",
    });
  }
  if (data && apiOnline && !gpuOnline) {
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
  if (failedJobs > 0) {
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
  if (diskPct >= 85) {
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

  // Helper: only animate packets when BOTH isPlaying AND the actual live connection is UP
  const canAnimateWebApi = isPlaying && apiOnline && (flowMode === "all" || flowMode === "website");
  const canAnimateStudioApi = isPlaying && apiOnline && !studioMaintenance && (flowMode === "all" || flowMode === "studio");
  const canAnimateAdminApi = isPlaying && apiOnline && (flowMode === "all" || flowMode === "admin");
  const canAnimateApiDb = isPlaying && apiOnline && dbOnline;
  const canAnimateApiRedis = isPlaying && apiOnline && redisOnline && (flowMode === "all" || flowMode === "studio");
  const canAnimateApiStorage = isPlaying && apiOnline && storageHealthy && (flowMode === "all" || flowMode === "studio");
  const canAnimateApiGpu = isPlaying && apiOnline && gpuOnline && (flowMode === "all" || flowMode === "studio");
  const canAnimateRedisGpu = isPlaying && redisOnline && gpuOnline && (flowMode === "all" || flowMode === "studio");

  return (
    <AdminShell>
      <div key={refreshTick} className="space-y-5 cascade-children">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#EC168C]">
              {isKm ? "ការត្រួតពិនិត្យប្រព័ន្ធផ្ទាល់ • LIVE DIAGNOSTICS" : "LIVE SYSTEM DIAGNOSTICS • REAL TELEMETRY"}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#F4F4F5]">
              {isKm ? "ទិដ្ឋភាព និងដំណើរការប្រព័ន្ធពិតប្រាកដ" : "Live System Health & Flow Monitor"}
            </h1>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              {isKm
                ? "ខ្សែចលនារត់តែពេលសេវាកម្មដំណើរការពិត — បើផ្នែកណាខូច ឬដាច់ ខ្សែនឹងឈប់រត់ និងប្រាប់មូលហេតុភ្លាមៗ។"
                : "Packets only flow across healthy live services — any broken or offline component stops animating and flags an alert immediately."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                autoRefresh
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-[#2B2B36] bg-[#18181F] text-[#A1A1AA]"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${autoRefresh ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"}`} />
              {autoRefresh ? (isKm ? "Auto 15វិ" : "Auto 15s") : isKm ? "ផ្អាក Auto" : "Auto Off"}
            </button>
            <button
              type="button"
              onClick={() => setShowRawJson((v) => !v)}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#2B2B36] bg-[#18181F] px-3 text-xs font-semibold text-[#D4D4D8] hover:border-[#00B8CC]/50 transition"
            >
              <Code2 className="h-3.5 w-3.5 text-[#00B8CC]" />
              {showRawJson ? (isKm ? "លាក់ JSON" : "Hide JSON") : "JSON"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRefreshTick((t) => t + 1);
                void load(false);
              }}
              disabled={loading}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#2B2B36] bg-[#18181F] px-3 text-xs font-semibold text-[#D4D4D8] hover:border-[#EC168C]/50 disabled:opacity-50 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#EC168C] ${loading ? "animate-spin" : ""}`} />
              {isKm ? "ពិនិត្យឥឡូវ" : "Check Now"}
            </button>
          </div>
        </header>

        {/* COMPACT REAL-TIME FAULT / DIAGNOSTIC LIST */}
        <section
          className={`rounded-xl border px-3.5 py-2.5 ${
            hasCritical
              ? "border-rose-500/40 bg-rose-500/10"
              : diagnostics.length > 0
                ? "border-amber-500/35 bg-amber-500/[0.07]"
                : "border-emerald-500/30 bg-emerald-500/[0.07]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              {hasCritical ? (
                <>
                  <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                  <span className="text-rose-300">
                    {isKm
                      ? `រកឃើញបញ្ហាធ្ងន់ធ្ងរ (${diagnostics.filter((d) => d.severity === "critical").length})`
                      : `Critical Outage (${diagnostics.filter((d) => d.severity === "critical").length})`}
                  </span>
                </>
              ) : diagnostics.length > 0 ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="text-amber-300">
                    {isKm
                      ? `ប្រព័ន្ធស្នូលដំណើរការល្អ · មានចំណុចព្រមាន (${diagnostics.length})`
                      : `Core Systems Healthy · ${diagnostics.length} Notice(s)`}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span className="text-emerald-300">
                    {isKm ? "គ្រប់ផ្នែកទាំងអស់ដំណើរការធម្មតា 100%" : "All Systems Operational 100%"}
                  </span>
                </>
              )}
            </div>
            <div className="text-[10px] text-[#A1A1AA] tabular-nums">
              {data?.apiLatencyMs !== null && data?.apiLatencyMs !== undefined && (
                <span className="mr-3 font-mono text-emerald-400">API: {data.apiLatencyMs} ms</span>
              )}
              {data?.checkedAt && (
                <span>
                  {isKm ? "ពិនិត្យចុងក្រោយ" : "Checked"}:{" "}
                  {data.checkedAt.toLocaleTimeString(isKm ? "km-KH" : "en-US", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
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
                      <span className={`font-semibold shrink-0 ${issue.severity === "critical" ? "text-rose-300" : "text-amber-300"}`}>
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
              <Layers className="h-4 w-4 text-[#EC168C]" />
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-extrabold text-white">
              <StatusDot state={apiOnline ? "online" : "offline"} />
              <span>{loading ? "—" : apiOnline ? (isKm ? "ដំណើរការល្អ" : "Online") : isKm ? "ដាច់" : "Offline"}</span>
            </div>
            <div className="mt-1 text-[10px] text-[#A1A1AA] tabular-nums">
              {data?.apiLatencyMs != null ? `${data.apiLatencyMs} ms · ` : ""}
              {infra?.environment || "development"}
            </div>
          </div>

          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
              <span>PostgreSQL</span>
              <Database className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-extrabold text-white">
              <StatusDot state={dbOnline ? "online" : "offline"} />
              <span>{loading ? "—" : dbOnline ? (isKm ? "ដំណើរការល្អ" : "Healthy") : isKm ? "ខូច / ដាច់" : "Offline"}</span>
            </div>
            <div className="mt-1 text-[10px] text-[#A1A1AA] tabular-nums">
              {ov?.total_users ?? 0} {isKm ? "គណនី" : "accounts"} · {ov?.total_songs ?? 0} {isKm ? "បទចម្រៀង" : "tracks"}
            </div>
          </div>

          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
              <span>Queue &amp; GPU</span>
              <Cpu className="h-4 w-4 text-[#00B8CC]" />
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-extrabold text-white">
              <StatusDot state={gpuOnline ? "online" : gpuMock ? "warn" : "offline"} />
              <span className="truncate text-base">
                {loading ? "—" : gpuOnline ? "GPU Online" : gpuMock ? "Dev Mock" : isKm ? "GPU ដាច់" : "GPU Offline"}
              </span>
            </div>
            <div className="mt-1 text-[10px] text-[#A1A1AA]">
              Redis: <span className={redisOnline ? "text-emerald-400 font-semibold" : "text-rose-400 font-semibold"}>{redisOnline ? "Online" : "Offline"}</span>
            </div>
          </div>

          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
              <span>{isKm ? "ការផ្ទុក & CPU" : "Storage & Host"}</span>
              <HardDrive className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 text-lg font-extrabold text-white tabular-nums">
              {loading ? "—" : `${storageMb} MB`}
            </div>
            <div className="mt-1 text-[10px] text-[#A1A1AA]">
              {storageBackend} · {res?.cpu_count ?? "—"} vCPU {diskPct ? `· Disk ${diskPct.toFixed(0)}%` : ""}
            </div>
          </div>
        </div>

        {/* UNIFIED SLEEK TABBED LIVE SYSTEM & CLOUD DIAGRAM */}
        <section className="admin-panel rounded-xl p-3.5 sm:p-4 space-y-3 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#2B2B36] pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap rounded-lg border border-[#2B2B36] bg-[#14141A] p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setDiagramTab("app");
                    setSelectedNode("api");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    diagramTab === "app"
                      ? "bg-[#EC168C] text-white"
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
                      ? "bg-[#00B8CC] text-[#09090B]"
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
                      ? "bg-violet-500 text-white"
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
                      ? "bg-amber-400 text-[#09090B]"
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
                          ? "bg-[#00B8CC] text-[#09090B]"
                          : key === "admin"
                            ? "bg-amber-400 text-[#09090B]"
                            : "bg-[#EC168C] text-white"
                        : "border border-[#2B2B36] bg-[#14141A] text-[#A1A1AA] hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              {diagramTab === "cloud" && (
                <Link
                  href="/admin/infrastructure/cloud-services"
                  className="inline-flex items-center gap-1 rounded-md border border-[#2B2B36] bg-[#14141A] px-2 py-1 text-[10px] font-semibold text-[#00B8CC] hover:border-[#00B8CC]/50 transition"
                >
                  {isKm ? "គ្រប់គ្រង Cloud" : "Manage Cloud"} <ArrowRight className="h-3 w-3" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1 rounded-md border border-[#2B2B36] bg-[#14141A] px-2 py-1 text-[10px] font-semibold text-white hover:border-[#EC168C]/50 transition"
              >
                {isPlaying ? <Pause className="h-3 w-3 text-[#EC168C]" /> : <Play className="h-3 w-3 text-emerald-400" />}
                {isPlaying ? (isKm ? "ផ្អាក" : "Pause") : isKm ? "លេង" : "Play"}
              </button>
            </div>
          </div>

          {(diagramTab === "app" || diagramTab === "cloud") && (
          <div className="relative rounded-lg border border-[#23232D] bg-[#0B0B10] p-2 overflow-x-auto">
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
                <filter id="glowCyan" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
                <filter id="glowPink" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
                <filter id="glowAmber" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
                <filter id="glowGreen" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
                <pattern id="techGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#1E1E28" strokeWidth="0.7" />
                </pattern>
              </defs>

              <rect x="0" y="0" width="980" height="440" rx="12" fill="url(#techGrid)" />
              <g transform="translate(10, 0)">

              <text x="18" y="24" fill="#00B8CC" fontSize="10" fontWeight="800" letterSpacing="1.4">LAYER 1 · FRONTEND (NEXT.JS 16)</text>
              <text x="18" y="180" fill="#EC168C" fontSize="10" fontWeight="800" letterSpacing="1.4">LAYER 2 · API &amp; CONTROL PLANE</text>
              <text x="18" y="328" fill="#34D399" fontSize="10" fontWeight="800" letterSpacing="1.4">LAYER 3 · DATA, QUEUE, STORAGE &amp; AI GPU</text>

              {/* LAYER 1 -> LAYER 2 PATHS (Bound to REAL status!) */}
              <path
                d="M 165 104 C 165 148, 370 142, 420 192"
                fill="none"
                stroke={!apiOnline ? "#FB7185" : "#00B8CC"}
                strokeOpacity={flowMode === "all" || flowMode === "website" ? 0.7 : 0.14}
                strokeWidth={2.2}
                className={canAnimateWebApi ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 480 104 L 480 192"
                fill="none"
                stroke={!apiOnline ? "#FB7185" : studioMaintenance ? "#FBBF24" : "#EC168C"}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.78 : 0.14}
                strokeWidth={2.4}
                className={canAnimateStudioApi ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 795 104 C 795 148, 590 142, 540 192"
                fill="none"
                stroke={!apiOnline ? "#FB7185" : "#F59E0B"}
                strokeOpacity={flowMode === "all" || flowMode === "admin" ? 0.7 : 0.14}
                strokeWidth={2.2}
                className={canAnimateAdminApi ? "flow-line-active" : "flow-line-static"}
              />

              {/* LAYER 2 -> LAYER 3 PATHS (Bound to REAL status!) */}
              <path
                d="M 380 264 C 330 302, 130 296, 130 346"
                fill="none"
                stroke={dbOnline ? "#34D399" : "#FB7185"}
                strokeOpacity={0.75}
                strokeWidth={2.2}
                className={canAnimateApiDb ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 455 264 C 440 302, 365 304, 365 346"
                fill="none"
                stroke={redisOnline ? "#00B8CC" : "#FB7185"}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.75 : 0.16}
                strokeWidth={2.2}
                className={canAnimateApiRedis ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 505 264 C 520 302, 595 304, 595 346"
                fill="none"
                stroke={storageHealthy ? "#F59E0B" : "#FB7185"}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.7 : 0.16}
                strokeWidth={2.2}
                className={canAnimateApiStorage ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 580 264 C 630 302, 830 296, 830 346"
                fill="none"
                stroke={gpuOnline ? "#EC168C" : gpuMock ? "#FBBF24" : "#FB7185"}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.75 : 0.16}
                strokeWidth={gpuOnline ? 2.4 : 1.6}
                className={canAnimateApiGpu ? "flow-line-active" : "flow-line-static"}
              />
              <path
                d="M 465 384 C 570 424, 650 424, 730 384"
                fill="none"
                stroke={gpuOnline && redisOnline ? "#EC168C" : gpuMock ? "#FBBF24" : "#FB7185"}
                strokeOpacity={flowMode === "all" || flowMode === "studio" ? 0.55 : 0.12}
                strokeWidth={1.6}
                className={canAnimateRedisGpu ? "flow-line-active" : "flow-line-static"}
              />

              {/* REAL-STATUS GLOWING PACKETS (ONLY ON LIVE HEALTHY LINKS!) */}
              {canAnimateWebApi && (
                <circle r="5" fill="#22D3EE" filter="url(#glowCyan)">
                  <animateMotion dur="2.2s" repeatCount="indefinite" path="M 165 104 C 165 148, 370 142, 420 192" />
                </circle>
              )}
              {canAnimateStudioApi && (
                <>
                  <circle r="5.5" fill="#EC168C" filter="url(#glowPink)">
                    <animateMotion dur="1.7s" repeatCount="indefinite" path="M 480 104 L 480 192" />
                  </circle>
                  <circle r="4" fill="#F472B6" filter="url(#glowPink)">
                    <animateMotion dur="2.1s" begin="0.8s" repeatCount="indefinite" path="M 480 192 L 480 104" />
                  </circle>
                </>
              )}
              {canAnimateAdminApi && (
                <circle r="5" fill="#FBBF24" filter="url(#glowAmber)">
                  <animateMotion dur="2.3s" repeatCount="indefinite" path="M 795 104 C 795 148, 590 142, 540 192" />
                </circle>
              )}
              {canAnimateApiDb && (
                <circle r="5" fill="#34D399" filter="url(#glowGreen)">
                  <animateMotion dur="2.4s" repeatCount="indefinite" path="M 380 264 C 330 302, 130 296, 130 346" />
                </circle>
              )}
              {canAnimateApiRedis && (
                <circle r="4.8" fill="#22D3EE" filter="url(#glowCyan)">
                  <animateMotion dur="1.9s" begin="0.3s" repeatCount="indefinite" path="M 455 264 C 440 302, 365 304, 365 346" />
                </circle>
              )}
              {canAnimateApiStorage && (
                <circle r="4.8" fill="#FBBF24" filter="url(#glowAmber)">
                  <animateMotion dur="2.1s" begin="0.6s" repeatCount="indefinite" path="M 505 264 C 520 302, 595 304, 595 346" />
                </circle>
              )}
              {canAnimateApiGpu && (
                <circle r="5.5" fill="#EC168C" filter="url(#glowPink)">
                  <animateMotion dur="2.2s" begin="0.4s" repeatCount="indefinite" path="M 580 264 C 630 302, 830 296, 830 346" />
                </circle>
              )}
              {canAnimateRedisGpu && (
                <circle r="4.5" fill="#F472B6" filter="url(#glowPink)">
                  <animateMotion dur="2.6s" begin="1.1s" repeatCount="indefinite" path="M 465 384 C 570 424, 650 424, 730 384" />
                </circle>
              )}

              {/* LAYER 1 NODES */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("website")}>
                <rect x="45" y="38" width="240" height="66" rx="12" fill="#131922" stroke="#00B8CC" strokeOpacity={selectedNode === "website" ? 0.9 : 0.32} strokeWidth={selectedNode === "website" ? 1.8 : 1} />
                <SvgStatusBadge x={275} y={46} state={apiOnline ? "live" : "warn"} label={apiOnline ? "LIVE" : "WARN"} pulse={isPlaying} />
                <text x="63" y="64" fill="#FAFAFA" fontSize="13" fontWeight="700">{isKm ? "វេបសាយសាធារណៈ" : "Public Website"}</text>
                <text x="63" y="84" fill="#94A3B8" fontSize="10.5">{isKm ? "ដំណើរការ • Next.js 16 Frontend" : "Serving • Next.js 16 Frontend"}</text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("studio")}>
                <rect x="360" y="38" width="240" height="66" rx="12" fill="#1E131D" stroke={studioMaintenance ? "#FBBF24" : "#EC168C"} strokeOpacity={selectedNode === "studio" ? 0.9 : 0.35} strokeWidth={selectedNode === "studio" ? 1.8 : 1} />
                <SvgStatusBadge x={590} y={46} state={!apiOnline ? "down" : studioMaintenance ? "warn" : "live"} label={!apiOnline ? "DOWN" : studioMaintenance ? "MAINT" : "LIVE"} pulse={isPlaying} />
                <text x="378" y="64" fill="#FAFAFA" fontSize="13" fontWeight="700">MusicKH AI Studio</text>
                <text x="378" y="84" fill={studioMaintenance ? "#FDE68A" : "#F9A8D4"} fontSize="10.5">
                  {studioMaintenance ? (isKm ? "កំពុងថែទាំ (Maintenance)" : "Maintenance Mode ON") : `AI Music · RVC · ${probes?.studioMs ? `${probes.studioMs} ms` : "role=user"}`}
                </text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("admin")}>
                <rect x="675" y="38" width="240" height="66" rx="12" fill="#1E1A12" stroke="#F59E0B" strokeOpacity={selectedNode === "admin" ? 0.9 : 0.32} strokeWidth={selectedNode === "admin" ? 1.8 : 1} />
                <SvgStatusBadge x={905} y={46} state={apiOnline ? "live" : "down"} label={apiOnline ? "LIVE" : "DOWN"} pulse={isPlaying} />
                <text x="693" y="64" fill="#FAFAFA" fontSize="13" fontWeight="700">Admin Console</text>
                <text x="693" y="84" fill="#FDE68A" fontSize="10.5">admin.musickh.com · role=admin</text>
              </g>

              {/* LAYER 2 CENTRAL HUB */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("api")}>
                <rect x="255" y="192" width="450" height="72" rx="14" fill="#181422" stroke={apiOnline ? "#EC168C" : "#FB7185"} strokeOpacity={selectedNode === "api" ? 0.92 : 0.38} strokeWidth={selectedNode === "api" ? 1.8 : 1} />
                <SvgStatusBadge x={693} y={202} state={apiOnline ? "live" : "down"} label={apiOnline ? `LIVE · ${probes?.overviewMs ?? data?.apiLatencyMs ?? "—"}ms` : "DOWN"} pulse={isPlaying} />
                <text x="278" y="220" fill="#FFFFFF" fontSize="14" fontWeight="800">
                  Backend API Gateway &amp; Control Plane
                </text>
                <text x="278" y="242" fill={apiOnline ? "#A1A1AA" : "#FDA4AF"} fontSize="11">
                  {apiOnline
                    ? `${res?.cpu_count ?? "—"} vCPU · load ${res?.load_avg_1m ?? "0"} · Auth/RBAC · CSRF · AI Orchestrator`
                    : isKm ? "ដាច់ការតភ្ជាប់ — Backend API មិនឆ្លើយតប!" : "OFFLINE — Backend API unreachable!"}
                </text>
              </g>

              {/* LAYER 3 NODES */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("postgres")}>
                <rect x="30" y="346" width="200" height="68" rx="12" fill="#121A17" stroke={dbOnline ? "#34D399" : "#FB7185"} strokeOpacity={selectedNode === "postgres" ? 0.9 : 0.32} strokeWidth={selectedNode === "postgres" ? 1.8 : 1} />
                <SvgStatusBadge x={220} y={354} state={dbOnline ? "live" : "down"} label={dbOnline ? `LIVE${probes?.databaseMs ? ` ${probes.databaseMs}ms` : ""}` : "DOWN"} pulse={isPlaying} />
                <text x="48" y="372" fill="#FAFAFA" fontSize="12.5" fontWeight="700">PostgreSQL DB</text>
                <text x="48" y="392" fill={dbOnline ? "#A1A1AA" : "#FDA4AF"} fontSize="10.5">
                  {dbOnline ? `${ov?.total_users ?? 0} users · ${db?.public_tables_count ?? db?.tables_count ?? "—"} tables` : isKm ? "ខូច / ដាច់ការតភ្ជាប់" : "OFFLINE / ERROR"}
                </text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("redis")}>
                <rect x="265" y="346" width="200" height="68" rx="12" fill="#12191E" stroke={redisOnline ? "#00B8CC" : "#FB7185"} strokeOpacity={selectedNode === "redis" ? 0.9 : 0.32} strokeWidth={selectedNode === "redis" ? 1.8 : 1} />
                <SvgStatusBadge x={455} y={354} state={redisOnline ? "live" : "down"} label={redisOnline ? "LIVE" : "DOWN"} pulse={isPlaying} />
                <text x="283" y="372" fill="#FAFAFA" fontSize="12.5" fontWeight="700">Redis Job Queue</text>
                <text x="283" y="392" fill={redisOnline ? "#A1A1AA" : "#FDA4AF"} fontSize="10.5">
                  {redisOnline ? `Active: ${ov?.active_jobs ?? 0} · Failed: ${failedJobs}` : isKm ? "Redis បិទ / ដាច់" : "OFFLINE / DOWN"}
                </text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("storage")}>
                <rect x="495" y="346" width="200" height="68" rx="12" fill="#1C1812" stroke={storageHealthy ? "#F59E0B" : "#FB7185"} strokeOpacity={selectedNode === "storage" ? 0.9 : 0.32} strokeWidth={selectedNode === "storage" ? 1.8 : 1} />
                <SvgStatusBadge x={685} y={354} state={storageHealthy ? "live" : "down"} label={storageHealthy ? "LIVE" : "WARN"} pulse={isPlaying} />
                <text x="513" y="372" fill="#FAFAFA" fontSize="12.5" fontWeight="700">Audio Storage</text>
                <text x="513" y="392" fill={storageHealthy ? "#A1A1AA" : "#FDA4AF"} fontSize="10.5">
                  {storageBackend} · {storageMb} MB · Disk {diskPct.toFixed(0)}%
                </text>
              </g>

              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("gpu")}>
                <rect x="730" y="346" width="200" height="68" rx="12" fill="#1D131C" stroke={gpuOnline ? "#34D399" : gpuMock ? "#FBBF24" : "#FB7185"} strokeOpacity={selectedNode === "gpu" ? 0.9 : 0.34} strokeWidth={selectedNode === "gpu" ? 1.8 : 1} />
                <SvgStatusBadge x={920} y={354} state={gpuOnline ? "live" : gpuMock ? "warn" : "down"} label={gpuOnline ? "LIVE" : gpuMock ? "MOCK" : "OFF"} pulse={isPlaying} />
                <text x="748" y="372" fill="#FAFAFA" fontSize="12.5" fontWeight="700">AI / GPU Workers</text>
                <text x="748" y="392" fill={gpuOnline ? "#6EE7B7" : gpuMock ? "#FDE68A" : "#FDA4AF"} fontSize="10.5">
                  {gpuOnline ? "GPU Online" : gpuMock ? (isKm ? "Dev Mock (ឈប់រត់)" : "Dev Mock (Idle)") : isKm ? "ដាច់ / មិនទាន់ភ្ជាប់" : "OFFLINE"}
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
                  <filter id="glowCyan" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                  <filter id="glowPink" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                  <filter id="glowAmber" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                  <filter id="glowGreen" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                  <pattern id="techGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                    <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#1E1E28" strokeWidth="0.7" />
                  </pattern>
                </defs>
              <rect x="0" y="0" width="980" height="440" rx="12" fill="url(#techGrid)" />
              <g transform="translate(0, 10)">

              <text x="18" y="24" fill="#A1A1AA" fontSize="10" fontWeight="800" letterSpacing="1.4">
                SOURCE CODE · EDGE CDN · IDENTITY
              </text>
              <text x="18" y="172" fill="#EC168C" fontSize="10" fontWeight="800" letterSpacing="1.4">
                CORE BACKEND &amp; ORCHESTRATION
              </text>
              <text x="18" y="306" fill="#00B8CC" fontSize="10" fontWeight="800" letterSpacing="1.4">
                CLOUD DATA · STORAGE · QUEUE · GPU · PAYMENTS
              </text>

              {/* PATHS: Row 1 -> Row 2 */}
              {/* GitHub -> Cloudflare */}
              <path
                d="M 275 72 L 350 72"
                fill="none"
                stroke="#A1A1AA"
                strokeOpacity={0.55}
                strokeWidth={1.6}
                className={isPlaying ? "flow-line-active" : "flow-line-static"}
              />
              {/* Cloudflare -> Backend API */}
              <path
                d="M 490 104 L 490 184"
                fill="none"
                stroke={apiOnline ? "#F97316" : "#FB7185"}
                strokeOpacity={0.65}
                strokeWidth={2}
                className={isPlaying && apiOnline ? "flow-line-active" : "flow-line-static"}
              />
              {/* Google OAuth -> Backend API */}
              <path
                d="M 815 104 C 815 148, 600 142, 565 184"
                fill="none"
                stroke={isOauthConfigured && apiOnline ? "#38BDF8" : "#FBBF24"}
                strokeOpacity={isOauthConfigured ? 0.65 : 0.3}
                strokeWidth={isOauthConfigured ? 2 : 1.4}
                className={isPlaying && isOauthConfigured && apiOnline ? "flow-line-active" : "flow-line-static"}
              />

              {/* PATHS: Row 2 -> Row 3 (5 cloud services) */}
              {/* API -> Neon PostgreSQL */}
              <path
                d="M 350 250 C 290 286, 110 282, 110 326"
                fill="none"
                stroke={dbOnline ? "#34D399" : "#FB7185"}
                strokeOpacity={0.7}
                strokeWidth={2}
                className={isPlaying && dbOnline ? "flow-line-active" : "flow-line-static"}
              />
              {/* API -> Cloudflare R2 */}
              <path
                d="M 430 250 C 395 286, 300 286, 300 326"
                fill="none"
                stroke={isR2Configured && apiOnline ? "#F97316" : "#FBBF24"}
                strokeOpacity={isR2Configured ? 0.7 : 0.35}
                strokeWidth={isR2Configured ? 2 : 1.4}
                className={isPlaying && isR2Configured && apiOnline ? "flow-line-active" : "flow-line-static"}
              />
              {/* API -> Redis */}
              <path
                d="M 490 250 L 490 326"
                fill="none"
                stroke={redisOnline ? "#00B8CC" : "#FB7185"}
                strokeOpacity={0.7}
                strokeWidth={2}
                className={isPlaying && redisOnline ? "flow-line-active" : "flow-line-static"}
              />
              {/* API -> RunPod / GPU */}
              <path
                d="M 550 250 C 585 286, 680 286, 680 326"
                fill="none"
                stroke={gpuOnline ? "#EC168C" : gpuMock ? "#FBBF24" : "#FB7185"}
                strokeOpacity={gpuOnline ? 0.75 : 0.35}
                strokeWidth={gpuOnline ? 2 : 1.4}
                className={isPlaying && gpuOnline ? "flow-line-active" : "flow-line-static"}
              />
              {/* API -> Payments / SMTP */}
              <path
                d="M 630 250 C 690 286, 870 282, 870 326"
                fill="none"
                stroke={isPaymentConfigured && apiOnline ? "#34D399" : "#FBBF24"}
                strokeOpacity={isPaymentConfigured ? 0.7 : 0.28}
                strokeWidth={isPaymentConfigured ? 2 : 1.3}
                className={isPlaying && isPaymentConfigured && apiOnline ? "flow-line-active" : "flow-line-static"}
              />

              {/* REAL-STATUS CLOUD PACKETS */}
              {isPlaying && (
                <>
                  <circle r="3.8" fill="#E4E4E7">
                    <animateMotion dur="2s" repeatCount="indefinite" path="M 275 72 L 350 72" />
                  </circle>
                  {apiOnline && (
                    <circle r="4.8" fill="#FB923C" filter="url(#glowAmber)">
                      <animateMotion dur="1.8s" repeatCount="indefinite" path="M 490 104 L 490 184" />
                    </circle>
                  )}
                  {isOauthConfigured && apiOnline && (
                    <circle r="4.5" fill="#38BDF8" filter="url(#glowCyan)">
                      <animateMotion dur="2.2s" repeatCount="indefinite" path="M 815 104 C 815 148, 600 142, 565 184" />
                    </circle>
                  )}
                  {dbOnline && (
                    <circle r="4.8" fill="#34D399" filter="url(#glowGreen)">
                      <animateMotion dur="2.2s" repeatCount="indefinite" path="M 350 250 C 290 286, 110 282, 110 326" />
                    </circle>
                  )}
                  {isR2Configured && apiOnline && (
                    <circle r="4.5" fill="#FB923C" filter="url(#glowAmber)">
                      <animateMotion dur="2s" begin="0.3s" repeatCount="indefinite" path="M 430 250 C 395 286, 300 286, 300 326" />
                    </circle>
                  )}
                  {redisOnline && (
                    <circle r="4.5" fill="#22D3EE" filter="url(#glowCyan)">
                      <animateMotion dur="1.7s" begin="0.2s" repeatCount="indefinite" path="M 490 250 L 490 326" />
                    </circle>
                  )}
                  {gpuOnline && (
                    <circle r="5" fill="#EC168C" filter="url(#glowPink)">
                      <animateMotion dur="2.1s" begin="0.4s" repeatCount="indefinite" path="M 550 250 C 585 286, 680 286, 680 326" />
                    </circle>
                  )}
                  {isPaymentConfigured && apiOnline && (
                    <circle r="4.5" fill="#34D399" filter="url(#glowGreen)">
                      <animateMotion dur="2.3s" begin="0.5s" repeatCount="indefinite" path="M 630 250 C 690 286, 870 282, 870 326" />
                    </circle>
                  )}
                </>
              )}

              {/* ROW 1 NODES */}
              {/* GitHub */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("github")}>
                <rect x="35" y="40" width="240" height="64" rx="12" fill="#14141A" stroke="#A1A1AA" strokeOpacity={selectedNode === "github" ? 0.9 : 0.32} strokeWidth={selectedNode === "github" ? 1.8 : 1} />
                <SvgStatusBadge x={265} y={48} state="live" label="SRC" />
                <text x="53" y="64" fill="#FAFAFA" fontSize="12.5" fontWeight="700">GitHub Monorepo</text>
                <text x="53" y="84" fill="#A1A1AA" fontSize="10">musickh-ai · CI/CD &amp; Source</text>
              </g>

              {/* Cloudflare */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("cloudflare")}>
                <rect x="350" y="40" width="280" height="64" rx="12" fill="#1B1510" stroke="#F97316" strokeOpacity={selectedNode === "cloudflare" ? 0.9 : 0.35} strokeWidth={selectedNode === "cloudflare" ? 1.8 : 1} />
                <SvgStatusBadge x={620} y={48} state={isProdHost ? "live" : "warn"} label={isProdHost ? "LIVE" : "LOCAL"} pulse={isPlaying} />
                <text x="368" y="64" fill="#FAFAFA" fontSize="12.5" fontWeight="700">Cloudflare Workers &amp; DNS</text>
                <text x="368" y="84" fill="#FDBA74" fontSize="10">
                  {isProdHost ? "Edge Production · SSL/WAF" : "Local Dev Mode (admin.localhost)"}
                </text>
              </g>

              {/* Google OAuth */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("oauth")}>
                <rect x="695" y="40" width="240" height="64" rx="12" fill="#121821" stroke={isOauthConfigured ? "#38BDF8" : "#FBBF24"} strokeOpacity={selectedNode === "oauth" ? 0.9 : 0.32} strokeWidth={selectedNode === "oauth" ? 1.8 : 1} />
                <SvgStatusBadge x={925} y={48} state={isOauthConfigured ? "live" : "warn"} label={isOauthConfigured ? "READY" : "UNSET"} pulse={isPlaying} />
                <text x="713" y="64" fill="#FAFAFA" fontSize="12.5" fontWeight="700">Google OAuth / SSO</text>
                <text x="713" y="84" fill={isOauthConfigured ? "#7DD3FC" : "#FDE68A"} fontSize="10">
                  {isOauthConfigured ? "Configured · Ready" : "Not Configured"}
                </text>
              </g>

              {/* ROW 2 CENTRAL BACKEND */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("backend-cloud")}>
                <rect x="285" y="184" width="410" height="66" rx="14" fill="#181422" stroke={apiOnline ? "#EC168C" : "#FB7185"} strokeOpacity={selectedNode === "backend-cloud" ? 0.92 : 0.38} strokeWidth={selectedNode === "backend-cloud" ? 1.8 : 1} />
                <SvgStatusBadge x={683} y={194} state={apiOnline ? "live" : "down"} label={apiOnline ? `LIVE · ${probes?.overviewMs ?? data?.apiLatencyMs ?? "—"}ms` : "DOWN"} pulse={isPlaying} />
                <text x="307" y="210" fill="#FFFFFF" fontSize="13.5" fontWeight="800">
                  MusicKH AI Backend Services
                </text>
                <text x="307" y="230" fill={apiOnline ? "#A1A1AA" : "#FDA4AF"} fontSize="10.5">
                  FastAPI + Java Spring Boot · API Gateway · {res?.cpu_count ?? "—"} vCPU
                </text>
              </g>

              {/* ROW 3: 5 CLOUD SERVICES */}
              {/* Neon PostgreSQL */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("neon")}>
                <rect x="24" y="326" width="172" height="68" rx="12" fill="#111A16" stroke={dbOnline ? "#34D399" : "#FB7185"} strokeOpacity={selectedNode === "neon" ? 0.9 : 0.34} strokeWidth={selectedNode === "neon" ? 1.8 : 1} />
                <SvgStatusBadge x={188} y={334} state={dbOnline ? "live" : "down"} label={!dbOnline ? "DOWN" : isNeonCloud ? "LIVE" : "LOCAL"} pulse={isPlaying} />
                <text x="38" y="356" fill="#FAFAFA" fontSize="12" fontWeight="700">Neon PostgreSQL</text>
                <text x="38" y="376" fill={dbOnline ? "#6EE7B7" : "#FDA4AF"} fontSize="10">
                  {!dbOnline ? "Offline" : `${probes?.databaseMs ?? "—"} ms · ${db?.public_tables_count ?? db?.tables_count ?? "—"} tables`}
                </text>
              </g>

              {/* Cloudflare R2 */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("r2")}>
                <rect x="214" y="326" width="172" height="68" rx="12" fill="#1B1510" stroke={isR2Configured ? "#F97316" : "#FBBF24"} strokeOpacity={selectedNode === "r2" ? 0.9 : 0.32} strokeWidth={selectedNode === "r2" ? 1.8 : 1} />
                <SvgStatusBadge x={378} y={334} state={isR2Configured ? "live" : "warn"} label={isR2Configured ? "LIVE" : "LOCAL"} pulse={isPlaying} />
                <text x="228" y="356" fill="#FAFAFA" fontSize="12" fontWeight="700">Cloudflare R2</text>
                <text x="228" y="376" fill="#FDBA74" fontSize="10">
                  {isR2Configured ? `R2 Live · ${storageMb} MB` : `Local Disk · ${storageMb} MB`}
                </text>
              </g>

              {/* Redis Queue */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("redis-cloud")}>
                <rect x="404" y="326" width="172" height="68" rx="12" fill="#11191E" stroke={redisOnline ? "#00B8CC" : "#FB7185"} strokeOpacity={selectedNode === "redis-cloud" ? 0.9 : 0.34} strokeWidth={selectedNode === "redis-cloud" ? 1.8 : 1} />
                <SvgStatusBadge x={568} y={334} state={redisOnline ? "live" : "down"} label={redisOnline ? "LIVE" : "DOWN"} pulse={isPlaying} />
                <text x="418" y="356" fill="#FAFAFA" fontSize="12" fontWeight="700">Redis Queue</text>
                <text x="418" y="376" fill={redisOnline ? "#67E8F9" : "#FDA4AF"} fontSize="10">
                  {redisOnline ? `Online · ${ov?.active_jobs ?? 0} active` : "Offline"}
                </text>
              </g>

              {/* RunPod / Vast.ai GPU */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("runpod")}>
                <rect x="594" y="326" width="172" height="68" rx="12" fill="#1C121B" stroke={gpuOnline ? "#EC168C" : gpuMock ? "#FBBF24" : "#FB7185"} strokeOpacity={selectedNode === "runpod" ? 0.9 : 0.34} strokeWidth={selectedNode === "runpod" ? 1.8 : 1} />
                <SvgStatusBadge x={758} y={334} state={gpuOnline ? "live" : gpuMock ? "warn" : "down"} label={gpuOnline ? "LIVE" : gpuMock ? "MOCK" : "OFF"} pulse={isPlaying} />
                <text x="608" y="356" fill="#FAFAFA" fontSize="12" fontWeight="700">RunPod / GPU</text>
                <text x="608" y="376" fill={gpuOnline ? "#F9A8D4" : "#FDE68A"} fontSize="10">
                  {gpuOnline ? "GPU Connected" : runpodInt?.configured ? "Configured (Idle)" : "Dev Mock / Off"}
                </text>
              </g>

              {/* Payments & SMTP */}
              <g className="topo-node cursor-pointer" onClick={() => setSelectedNode("payments")}>
                <rect x="784" y="326" width="172" height="68" rx="12" fill="#181612" stroke={isPaymentConfigured ? "#34D399" : "#FBBF24"} strokeOpacity={selectedNode === "payments" ? 0.9 : 0.3} strokeWidth={selectedNode === "payments" ? 1.8 : 1} />
                <SvgStatusBadge x={948} y={334} state={isPaymentConfigured ? "live" : "warn"} label={isPaymentConfigured ? "READY" : "UNSET"} pulse={isPlaying} />
                <text x="798" y="356" fill="#FAFAFA" fontSize="12" fontWeight="700">Payments &amp; SMTP</text>
                <text x="798" y="376" fill="#FDE68A" fontSize="10">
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
              { name: isKm ? "Admin Overview API" : "Admin Overview API", endpoint: "/api/v1/admin/overview", ms: probes?.overviewMs ?? null, target: 200 },
              { name: isKm ? "PostgreSQL / Neon Health" : "PostgreSQL / Neon Health", endpoint: "/api/v1/admin/extended/database-health", ms: probes?.databaseMs ?? null, target: 150 },
              { name: isKm ? "Host System Resources" : "Host System Resources", endpoint: "/api/v1/admin/extended/system-resources", ms: probes?.resourcesMs ?? null, target: 150 },
              { name: isKm ? "Studio Runtime Control" : "Studio Runtime Control", endpoint: "/api/v1/admin/studio-runtime", ms: probes?.studioMs ?? null, target: 200 },
              { name: isKm ? "System Settings & Vault" : "System Settings & Vault", endpoint: "/api/v1/admin/settings", ms: probes?.settingsMs ?? null, target: 200 },
            ];
            const validMs = probeRows.map((p) => p.ms).filter((v): v is number => typeof v === "number");
            const avgMs = validMs.length ? Math.round(validMs.reduce((a, b) => a + b, 0) / validMs.length) : null;
            const maxMs = validMs.length ? Math.max(...validMs) : null;
            const minMs = validMs.length ? Math.min(...validMs) : null;

            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[#23232D] bg-[#101016] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "ល្បឿនមធ្យម API (Avg)" : "Avg API Latency"}</div>
                    <div className={`mt-1 text-2xl font-extrabold tabular-nums ${avgMs !== null && avgMs < 250 ? "text-emerald-400" : "text-amber-400"}`}>
                      {avgMs !== null ? `${avgMs} ms` : "—"}
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">{isKm ? "វាស់ផ្ទាល់ពី 5 endpoints" : "Measured across 5 live probes"}</div>
                  </div>
                  <div className="rounded-xl border border-[#23232D] bg-[#101016] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "លឿនបំផុត / យឺតបំផុត" : "Min / Max Probe"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-[#00B8CC] tabular-nums">
                      {minMs !== null && maxMs !== null ? `${minMs} / ${maxMs} ms` : "—"}
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">{isKm ? "គម្លាតល្បឿនឆ្លើយតប" : "Live response spread"}</div>
                  </div>
                  <div className="rounded-xl border border-[#23232D] bg-[#101016] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "CPU & Load Average" : "CPU & Load Avg"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-white tabular-nums">
                      {res?.cpu_count ?? "—"} <span className="text-xs font-semibold text-[#A1A1AA]">vCPU</span>
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">Load 1m: {res?.load_avg_1m ?? "0.00"} · Python {res?.python_version || "3.11+"}</div>
                  </div>
                  <div className="rounded-xl border border-[#23232D] bg-[#101016] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "ការប្រើប្រាស់ Disk & DB" : "Disk & Database"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-[#EC168C] tabular-nums">
                      {diskPct ? `${diskPct.toFixed(1)}%` : "—"}
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">
                      {db?.public_tables_count ?? db?.tables_count ?? "—"} tables · Rev {String(db?.alembic_revision || "head").slice(0, 10)}
                    </div>
                  </div>
                </div>

                <div className="grid lg:grid-cols-12 gap-4">
                  {/* Per-Endpoint Latency Bars */}
                  <div className="lg:col-span-7 rounded-xl border border-[#23232D] bg-[#101016] p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[#23232D] pb-2.5">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Activity className="h-3.5 w-3.5 text-violet-400" />
                        {isKm ? "ល្បឿនឆ្លើយតប API Endpoint នីមួយៗ (Real-Time)" : "Per-Endpoint Live Probe Latency"}
                      </span>
                      <span className="text-[10px] font-mono text-[#71717A]">SLA &lt; 250ms</span>
                    </div>
                    <div className="space-y-3">
                      {probeRows.map((row) => {
                        const ms = row.ms;
                        const pct = ms !== null ? Math.min(100, Math.max(6, Math.round((ms / 500) * 100))) : 0;
                        const tone =
                          ms === null
                            ? "bg-zinc-600"
                            : ms <= 150
                              ? "bg-emerald-400"
                              : ms <= 350
                                ? "bg-amber-400"
                                : "bg-rose-400";
                        return (
                          <div key={row.endpoint} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <span className="font-semibold text-white">{row.name}</span>
                                <span className="ml-2 hidden sm:inline font-mono text-[10px] text-[#71717A]">{row.endpoint}</span>
                              </div>
                              <span className={`font-mono text-xs font-bold tabular-nums shrink-0 ${ms !== null && ms <= 150 ? "text-emerald-400" : ms !== null && ms <= 350 ? "text-amber-400" : "text-rose-400"}`}>
                                {ms !== null ? `${ms} ms` : isKm ? "បរាជ័យ" : "Failed"}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#1C1C26] overflow-hidden">
                              <div className={`h-full rounded-full ${tone} transition-all duration-500`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Host, Storage & Database Breakdown */}
                  <div className="lg:col-span-5 rounded-xl border border-[#23232D] bg-[#101016] p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[#23232D] pb-2.5">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <HardDrive className="h-3.5 w-3.5 text-[#00B8CC]" />
                        {isKm ? "ធនធាន Server & Database" : "Compute, Storage & DB Specs"}
                      </span>
                      <Link href="/admin/infrastructure/database-health" className="text-[10px] font-semibold text-[#00B8CC] hover:underline">
                        {isKm ? "លម្អិត →" : "Details →"}
                      </Link>
                    </div>
                    <div className="space-y-2 text-xs">
                      {[
                        [isKm ? "ប្រព័ន្ធប្រតិបត្តិការ" : "OS / Platform", String(res?.platform || "Linux / macOS")],
                        [isKm ? "បរិស្ថានប្រតិបត្តិការ" : "Runtime Env", String(infra?.app_env || "development")],
                        [isKm ? "Python Version" : "Python Runtime", String(res?.python_version || "3.11+")],
                        [isKm ? "Alembic Migration" : "Alembic Revision", String(db?.alembic_revision || "head")],
                        [isKm ? "តារាងក្នុង PostgreSQL" : "PostgreSQL Tables", String(db?.public_tables_count ?? db?.tables_count ?? "—")],
                        [isKm ? "ការផ្ទុក (Storage)" : "Storage Backend", isR2Configured ? "Cloudflare R2" : "Local Disk"],
                        [isKm ? "ការងារកំពុងដំណើរការ" : "Active / Failed Jobs", `${ov?.active_jobs ?? 0} active · ${failedJobs} failed`],
                      ].map(([k, v]) => (
                        <div key={String(k)} className="flex items-center justify-between gap-2 rounded-lg border border-[#1E1E28] bg-[#14141D] px-3 py-2">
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
            const diagnostics = [
              {
                id: "api",
                name: isKm ? "FastAPI Backend Gateway" : "FastAPI Backend Gateway",
                state: apiOnline ? "ok" : "critical",
                detail: apiOnline
                  ? isKm ? `ឆ្លើយតបធម្មតា (${data?.apiLatencyMs ?? "—"} ms)` : `Responding normally (${data?.apiLatencyMs ?? "—"} ms)`
                  : data?.apiError || (isKm ? "មិនអាចភ្ជាប់ទៅ Backend API បានទេ" : "Backend API unreachable"),
                href: "/admin/infrastructure",
                actionLabel: isKm ? "ពិនិត្យ API" : "Inspect API",
              },
              {
                id: "db",
                name: isKm ? "Neon PostgreSQL Database" : "Neon PostgreSQL Database",
                state: dbOnline ? "ok" : "critical",
                detail: dbOnline
                  ? isKm ? `តភ្ជាប់ល្អ · ${db?.public_tables_count ?? db?.tables_count ?? "—"} តារាង` : `Connected · ${db?.public_tables_count ?? db?.tables_count ?? "—"} tables`
                  : isKm ? "ដាច់ការតភ្ជាប់មូលដ្ឋានទិន្នន័យ!" : "Database connectivity failed!",
                href: "/admin/infrastructure/database-health",
                actionLabel: isKm ? "ពិនិត្យ DB" : "Inspect DB",
              },
              {
                id: "redis",
                name: isKm ? "Redis Queue & Rate Limiter" : "Redis Queue & Rate Limiter",
                state: redisOnline ? "ok" : "warn",
                detail: redisOnline
                  ? isKm ? "Redis កំពុងដំណើរការធម្មតា" : "Redis online and accepting jobs"
                  : isKm ? "Redis មិនតភ្ជាប់ — កំពុងប្រើ fallback" : "Redis offline — running in fallback mode",
                href: "/admin/infrastructure/job-queue",
                actionLabel: isKm ? "ពិនិត្យ Queue" : "Inspect Queue",
              },
              {
                id: "r2",
                name: isKm ? "Cloudflare R2 Object Storage" : "Cloudflare R2 Object Storage",
                state: isR2Configured ? "ok" : "warn",
                detail: isR2Configured
                  ? isKm ? "ភ្ជាប់ Cloudflare R2 រួចរាល់" : "Cloudflare R2 bucket configured"
                  : isKm ? "មិនទាន់ភ្ជាប់ R2 — កំពុងផ្ទុកលើ Local Disk" : "R2 Not Configured — using Local Disk fallback",
                href: "/admin/settings/integrations",
                actionLabel: isKm ? "ភ្ជាប់ R2" : "Configure R2",
              },
              {
                id: "gpu",
                name: isKm ? "AI / GPU Inference Worker" : "AI / GPU Inference Worker",
                state: gpuOnline ? "ok" : "warn",
                detail: gpuOnline
                  ? isKm ? "GPU Worker ភ្ជាប់សកម្ម" : "GPU Worker online and ready"
                  : isKm ? "កំពុងប្រើ Dev Mock Mode (មិនទាន់ភ្ជាប់ GPU ពិតប្រាកដ)" : "Running in Dev Mock Mode (no remote GPU connected)",
                href: "/admin/infrastructure/gpu-workers",
                actionLabel: isKm ? "កំណត់ GPU" : "Configure GPU",
              },
              {
                id: "jobs",
                name: isKm ? "ការងារ AI បរាជ័យ (Failed Jobs)" : "AI Pipeline Failed Jobs",
                state: failedJobs === 0 ? "ok" : "warn",
                detail:
                  failedJobs === 0
                    ? isKm ? "គ្មានការងារបរាជ័យទេ" : "Zero failed jobs in queue"
                    : isKm ? `មានការងារបរាជ័យចំនួន ${failedJobs} ត្រូវពិនិត្យ` : `${failedJobs} failed job(s) require review`,
                href: "/admin/music-ops/failed-jobs",
                actionLabel: isKm ? "មើលការងារបរាជ័យ" : "View Failed",
              },
              {
                id: "maint",
                name: isKm ? "របៀបថែទាំ Studio (Maintenance Mode)" : "Studio Maintenance Mode",
                state: studioMaintenance ? "warn" : "ok",
                detail: studioMaintenance
                  ? isKm ? "Studio កំពុងបិទបណ្ដោះអាសន្នក្នុងរបៀបថែទាំ" : "Studio is paused in Maintenance Mode"
                  : isKm ? "Studio បើកដំណើរការជាធម្មតា" : "Studio is open and serving users normally",
                href: "/admin/studio-management",
                actionLabel: isKm ? "គ្រប់គ្រង Studio" : "Studio Control",
              },
              {
                id: "payments",
                name: isKm ? "ប្រព័ន្ធទូទាត់ (Payment Gateway)" : "Payment Gateway",
                state: isPaymentConfigured ? "ok" : "warn",
                detail: isPaymentConfigured
                  ? isKm ? "បានភ្ជាប់ Payment Gateway រួចរាល់" : "Payment gateway configured"
                  : isKm ? "មិនទាន់ភ្ជាប់ Payment Gateway នៅឡើយទេ" : "Payment gateway Not Configured yet",
                href: "/admin/settings/integrations",
                actionLabel: isKm ? "កំណត់ការទូទាត់" : "Configure",
              },
            ] as const;

            const okCount = diagnostics.filter((d) => d.state === "ok").length;
            const warnCount = diagnostics.filter((d) => d.state === "warn").length;
            const critCount = diagnostics.filter((d) => d.state === "critical").length;
            const healthScore = Math.round((okCount / diagnostics.length) * 100);

            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[#23232D] bg-[#101016] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "ពិន្ទុសុខភាពប្រព័ន្ធ" : "System Health Score"}</div>
                    <div className={`mt-1 text-2xl font-extrabold tabular-nums ${healthScore >= 80 ? "text-emerald-400" : "text-amber-400"}`}>
                      {healthScore}%
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">{okCount}/{diagnostics.length} {isKm ? "សេវាល្អ" : "checks passed"}</div>
                  </div>
                  <div className="rounded-xl border border-[#23232D] bg-[#101016] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "សេវាដំណើរការល្អ" : "Healthy Checks"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-emerald-400 tabular-nums">{okCount}</div>
                    <div className="text-[10px] text-[#71717A] mt-1">{isKm ? "គ្មានបញ្ហា" : "Operating normally"}</div>
                  </div>
                  <div className="rounded-xl border border-[#23232D] bg-[#101016] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "ចំណុចព្រមាន / មិនទាន់ភ្ជាប់" : "Warnings / Unset"}</div>
                    <div className="mt-1 text-2xl font-extrabold text-amber-400 tabular-nums">{warnCount}</div>
                    <div className="text-[10px] text-[#71717A] mt-1">{isKm ? "គួរពិនិត្យមុន Production" : "Review before production"}</div>
                  </div>
                  <div className="rounded-xl border border-[#23232D] bg-[#101016] p-4">
                    <div className="text-[11px] text-[#71717A]">{isKm ? "បញ្ហាធ្ងន់ធ្ងរ (Critical)" : "Critical Outages"}</div>
                    <div className={`mt-1 text-2xl font-extrabold tabular-nums ${critCount > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                      {critCount}
                    </div>
                    <div className="text-[10px] text-[#71717A] mt-1">{critCount === 0 ? (isKm ? "គ្មានការដាច់សេវា" : "Zero outages") : (isKm ? "ត្រូវជួសជុលបន្ទាន់" : "Immediate action needed")}</div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#23232D] bg-[#101016] p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-[#23232D] pb-2.5">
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
                            ? "border-rose-500/40 bg-rose-500/10"
                            : d.state === "warn"
                              ? "border-amber-500/30 bg-amber-500/[0.06]"
                              : "border-[#23232D] bg-[#14141D]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {d.state === "ok" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            ) : d.state === "warn" ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                            )}
                            <span className="text-xs font-bold text-white truncate">{d.name}</span>
                          </div>
                          <div className="text-[11px] text-[#A1A1AA] mt-0.5 truncate">{d.detail}</div>
                        </div>
                        <Link
                          href={d.href}
                          className="shrink-0 inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-white hover:border-[#EC168C]/50 hover:text-[#F472B6] transition"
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
          <div className="rounded-lg border border-[#23232D] bg-[#101016] px-3.5 py-2.5 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusDot state={activeNodeSpec.state === "live" ? "online" : activeNodeSpec.state === "warn" ? "warn" : "offline"} />
                <span className="text-xs font-bold text-white truncate">{activeNodeSpec.title}</span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                    activeNodeSpec.state === "live"
                      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                      : activeNodeSpec.state === "warn"
                        ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                  }`}
                >
                  {activeNodeSpec.badge}
                </span>
                <span className="text-[10px] text-[#71717A] font-mono">
                  {data?.checkedAt ? data.checkedAt.toLocaleTimeString() : "—"}
                </span>
              </div>
              <p className="text-[11px] text-[#A1A1AA] truncate">{activeNodeSpec.summary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeNodeSpec.metrics.map((m) => (
                <div
                  key={m.label}
                  className="rounded-md border border-[#23232D] bg-[#16161F] px-2.5 py-1 text-[10px]"
                >
                  <span className="text-[#71717A]">{m.label}: </span>
                  <span className="font-semibold text-white font-mono">{m.value}</span>
                </div>
              ))}
              <Link
                href={activeNodeSpec.href}
                className="inline-flex items-center gap-1 rounded-md border border-[#EC168C]/35 bg-[#EC168C]/12 px-2.5 py-1 text-[10px] font-semibold text-[#F472B6] hover:bg-[#EC168C]/20 transition"
              >
                {isKm ? "បើកគ្រប់គ្រង" : "Inspect"} <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
          )}
        </section>

        {/* Bottom 2-Column Live Breakdown */}
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="admin-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#2B2B36] pb-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Mic2 className="h-4 w-4 text-[#EC168C]" />
                {isKm ? "បំណែងចែកការងារ AI Pipeline" : "AI Job Pipeline Breakdown"}
              </h2>
              <Link href="/admin/music-ops/jobs" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EC168C] hover:underline">
                {isKm ? "មើលទាំងអស់" : "View all"} <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="space-y-3">
              {[
                { label: isKm ? "បង្កើតតន្ត្រី (Music Generation)" : "Music Generation", count: musicJobs, color: "bg-[#EC168C]" },
                { label: isKm ? "បំម្លែងសំឡេង (RVC Voice Conversion)" : "Voice Conversion (RVC)", count: rvcJobs, color: "bg-[#00B8CC]" },
                { label: isKm ? "បំបែកសំឡេង & ភ្លេង (Vocal Separation)" : "Vocal Separation (Demucs)", count: sepJobs, color: "bg-emerald-400" },
              ].map((row) => {
                const pct = jobsTotal > 0 ? Math.round((row.count / jobsTotal) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#D4D4D8]">{row.label}</span>
                      <span className="font-bold text-white tabular-nums">{row.count} ({pct}%)</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#20202A]">
                      <div className={`h-full rounded-full ${row.color} transition-all duration-500`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="admin-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#2B2B36] pb-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Activity className="h-4 w-4 text-[#00B8CC]" />
                {isKm ? "ធនធានម៉ាស៊ីនមេ (Host Telemetry)" : "Host & Runtime Telemetry"}
              </h2>
              <Link href="/admin/infrastructure" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00B8CC] hover:underline">
                {isKm ? "ហេដ្ឋារចនាសម្ព័ន្ធ" : "Infrastructure"} <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-[#2B2B36] bg-[#14141A] p-3">
                <div className="text-[10px] text-[#A1A1AA]">OS / Platform</div>
                <div className="mt-1 font-semibold text-white truncate">{res?.platform || res?.os || "macOS / Linux"}</div>
              </div>
              <div className="rounded-lg border border-[#2B2B36] bg-[#14141A] p-3">
                <div className="text-[10px] text-[#A1A1AA]">Python Runtime</div>
                <div className="mt-1 font-semibold text-white">{res?.python_version || "3.11+"}</div>
              </div>
              <div className="rounded-lg border border-[#2B2B36] bg-[#14141A] p-3">
                <div className="text-[10px] text-[#A1A1AA]">CPU Cores</div>
                <div className="mt-1 font-semibold text-white tabular-nums">{res?.cpu_count ?? "—"}</div>
              </div>
              <div className="rounded-lg border border-[#2B2B36] bg-[#14141A] p-3">
                <div className="text-[10px] text-[#A1A1AA]">Disk Usage</div>
                <div className="mt-1 font-semibold text-white tabular-nums">
                  {diskPct ? `${diskPct.toFixed(1)}%` : "—"}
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
                <Code2 className="h-4 w-4 text-[#00B8CC]" />
                Live Infrastructure Telemetry (Raw JSON)
              </span>
              <ChevronDown className="h-4 w-4 text-[#A1A1AA] rotate-180" />
            </button>
            <pre className="max-h-80 overflow-auto rounded-lg border border-[#2B2B36] bg-[#0D0D12] p-3.5 text-[11px] font-mono text-[#D4D4D8]">
              {JSON.stringify(data, null, 2)}
            </pre>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
