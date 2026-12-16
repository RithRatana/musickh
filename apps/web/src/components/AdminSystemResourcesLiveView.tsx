"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  Code2,
  Cpu,
  Database,
  Download,
  HardDrive,
  MemoryStick,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Server,
  Terminal,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { adminApiFetch, apiFetch } from "@/lib/api";

interface SystemResourcesData {
  cpu_count?: number;
  load_avg_1m?: number;
  disk_used_percent?: number;
  memory_used_percent?: number;
  platform?: string;
  os?: string;
  java_version?: string;
  python_version?: string;
  uptime_seconds?: number;
  checked_at?: string;
}

interface ServiceHealthItem {
  id: string;
  name: string;
  category: string;
  status: "online" | "degraded" | "offline";
  latencyMs: number | null;
  detail: string;
}

interface TelemetrySample {
  time: string;
  loadPct: number;
  memPct: number;
  diskPct: number;
  avgLatencyMs: number;
}

interface StreamLogEntry {
  id: string;
  time: string;
  level: "ok" | "warn" | "error";
  message: string;
}

function formatUptime(seconds?: number): string {
  if (!seconds || seconds <= 0) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

function Sparkline({
  values,
  color,
  max = 100,
}: {
  values: number[];
  color: string;
  max?: number;
}) {
  if (values.length < 2) {
    return (
      <div className="h-12 flex items-center justify-center text-[11px] text-[#71717A]">
        Streaming...
      </div>
    );
  }
  const w = 220;
  const h = 48;
  const ceiling = Math.max(max, ...values, 1);
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - (Math.min(v, ceiling) / ceiling) * (h - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-12 overflow-visible" preserveAspectRatio="none">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function AdminSystemResourcesLiveView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [streaming, setStreaming] = useState(true);
  const [intervalSec, setIntervalSec] = useState<number>(3);
  const [loading, setLoading] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);

  const [resources, setResources] = useState<SystemResourcesData | null>(null);
  const [services, setServices] = useState<ServiceHealthItem[]>([]);
  const [history, setHistory] = useState<TelemetrySample[]>([]);
  const [logs, setLogs] = useState<StreamLogEntry[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("—");
  const [avgLatencyMs, setAvgLatencyMs] = useState<number | null>(null);

  const prevStatusRef = useRef<Record<string, ServiceHealthItem["status"]>>({});

  const pollTelemetry = useCallback(async () => {
    setLoading(true);
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const timed = async <T,>(path: string): Promise<{ ok: boolean; ms: number; data: T | null }> => {
      const start = performance.now();
      try {
        const data = await apiFetch<T>(path);
        return { ok: true, ms: Math.round(performance.now() - start), data };
      } catch {
        return { ok: false, ms: Math.round(performance.now() - start), data: null };
      }
    };

    const timedAdmin = async <T,>(path: string): Promise<{ ok: boolean; ms: number; data: T | null }> => {
      const start = performance.now();
      try {
        const data = await adminApiFetch<T>(path);
        return { ok: true, ms: Math.round(performance.now() - start), data };
      } catch {
        return { ok: false, ms: Math.round(performance.now() - start), data: null };
      }
    };

    try {
      const [adminDbProbe, resProbe, dbProbe, ovProbe, wkProbe, csProbe] = await Promise.all([
        timedAdmin<any>("/admin/auth/me"),
        timed<SystemResourcesData>("/admin/extended/system-resources"),
        timed<any>("/admin/extended/database-health"),
        timed<any>("/admin/overview"),
        timed<{ items?: any[] }>("/admin/workers"),
        timed<any>("/admin/extended/cloud-services"),
      ]);

      const sys = resProbe.data;
      if (sys) setResources(sys);

      const probesMs = [adminDbProbe, resProbe, dbProbe, ovProbe, wkProbe, csProbe]
        .filter((p) => p.ok)
        .map((p) => p.ms);
      const avgMs =
        probesMs.length > 0
          ? Math.round(probesMs.reduce((a, b) => a + b, 0) / probesMs.length)
          : null;
      setAvgLatencyMs(avgMs);
      setLastUpdated(nowLabel);

      // Build unified real-time service health list (strictly separating Admin DB vs Customer DB)
      const infra = ovProbe.data?.infrastructure;
      const dbOk = dbProbe.ok && dbProbe.data?.connected !== false && dbProbe.data?.status !== "error";
      const redisOnline = Boolean(infra?.redis_online);
      const gpuOnline = Boolean(infra && !infra.is_mock_mode && infra.gpu_worker?.online);
      const workersList = Array.isArray(wkProbe.data?.items) ? wkProbe.data.items : [];

      const nextServices: ServiceHealthItem[] = [
        {
          id: "admin-api",
          name: "Admin Backend (Java 21 Spring Boot)",
          category: "Admin Control Plane",
          status: resProbe.ok && adminDbProbe.ok ? "online" : "offline",
          latencyMs: resProbe.ms,
          detail: resProbe.ok
            ? `${sys?.os || "Linux"} · Java ${sys?.java_version || "21+"}`
            : "Admin service unreachable",
        },
        {
          id: "admin-db",
          name: "Admin PostgreSQL (music-ai-admin)",
          category: "Admin Database (Isolated)",
          status: adminDbProbe.ok ? "online" : "offline",
          latencyMs: adminDbProbe.ms,
          detail: adminDbProbe.ok
            ? "Dedicated Neon Admin DB · Session verified"
            : "Admin DB unreachable",
        },
        {
          id: "customer-api",
          name: "Customer Backend (Python FastAPI)",
          category: "Customer API",
          status: ovProbe.ok ? "online" : "offline",
          latencyMs: ovProbe.ms,
          detail: ovProbe.ok
            ? `Active jobs: ${ovProbe.data?.active_jobs ?? 0} · Failed: ${ovProbe.data?.failed_jobs ?? 0}`
            : "Customer API offline",
        },
        {
          id: "customer-db",
          name: "Customer PostgreSQL (music-ai)",
          category: "Customer Database (Isolated)",
          status: dbOk ? "online" : "offline",
          latencyMs: dbProbe.ms,
          detail: dbOk
            ? dbProbe.data?.alembic_revision
              ? `Dedicated Neon Customer DB · ${dbProbe.data.alembic_revision}`
              : "Dedicated Neon Customer DB · Connected"
            : "Customer DB connection failed",
        },
        {
          id: "redis-queue",
          name: "Redis Job Queue & Cache",
          category: "Queue",
          status: ovProbe.ok ? (redisOnline ? "online" : "offline") : "offline",
          latencyMs: ovProbe.ms,
          detail: redisOnline
            ? "Queue online & accepting jobs"
            : "Redis offline or not connected",
        },
        {
          id: "gpu-worker",
          name: "AI GPU Inference Worker",
          category: "AI Compute",
          status: gpuOnline ? "online" : workersList.length > 0 ? "degraded" : "offline",
          latencyMs: wkProbe.ms,
          detail: gpuOnline
            ? `${workersList.length || 1} GPU worker online`
            : workersList.length > 0
            ? `${workersList.length} registered (idle/offline)`
            : "No active GPU worker connected",
        },
      ];

      // Append cloud/external services from /admin/extended/cloud-services
      const cloudRows: any[] = Array.isArray(csProbe.data?.services)
        ? csProbe.data.services
        : Array.isArray(csProbe.data?.items)
        ? csProbe.data.items
        : [];
      for (const row of cloudRows) {
        const rawName = String(row.name || row.service || "").trim();
        if (!rawName) continue;
        const lower = rawName.toLowerCase();
        if (lower.includes("postgres") || lower.includes("redis") || lower.includes("gpu")) continue;
        const isUp = Boolean(
          row.configured || row.online || row.status === "online" || row.status === "configured" || row.status === "healthy"
        );
        nextServices.push({
          id: `cloud-${lower.replace(/[^a-z0-9]+/g, "-")}`,
          name: rawName,
          category: "Cloud / External",
          status: isUp ? "online" : "offline",
          latencyMs: csProbe.ms,
          detail: String(row.detail || row.status || (isUp ? "Configured & ready" : "Not configured / offline")),
        });
      }

      setServices(nextServices);

      // Append sparkline sample
      const cpuCores = Math.max(sys?.cpu_count || 1, 1);
      const loadPct = Math.min(100, Math.round(((sys?.load_avg_1m || 0) / cpuCores) * 100));
      const memPct = Number((sys?.memory_used_percent ?? 0).toFixed(1));
      const diskPct = Number((sys?.disk_used_percent ?? 0).toFixed(1));

      setHistory((prev) => [
        ...prev.slice(-23),
        {
          time: nowLabel,
          loadPct,
          memPct,
          diskPct,
          avgLatencyMs: avgMs ?? 0,
        },
      ]);

      // Detect status changes & push live log entry
      const newLogs: StreamLogEntry[] = [];
      for (const svc of nextServices) {
        const prev = prevStatusRef.current[svc.id];
        if (prev && prev !== svc.status) {
          newLogs.push({
            id: `${Date.now()}-${svc.id}`,
            time: nowLabel,
            level: svc.status === "online" ? "ok" : svc.status === "degraded" ? "warn" : "error",
            message: `${svc.name} changed status: ${prev.toUpperCase()} → ${svc.status.toUpperCase()}`,
          });
        }
        prevStatusRef.current[svc.id] = svc.status;
      }

      const upCount = nextServices.filter((s) => s.status === "online").length;
      const downCount = nextServices.filter((s) => s.status === "offline").length;
      newLogs.push({
        id: `${Date.now()}-tick`,
        time: nowLabel,
        level: downCount === 0 ? "ok" : upCount > 0 ? "warn" : "error",
        message: `Heartbeat · ${upCount}/${nextServices.length} UP · CPU load ${sys?.load_avg_1m ?? "—"} · RAM ${memPct}% · Disk ${diskPct}% · ${avgMs ?? "—"}ms`,
      });

      setLogs((prev) => [...newLogs, ...prev].slice(0, 30));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void pollTelemetry();
  }, [pollTelemetry]);

  useEffect(() => {
    if (!streaming) return;
    const timer = window.setInterval(() => {
      void pollTelemetry();
    }, intervalSec * 1000);
    return () => window.clearInterval(timer);
  }, [streaming, intervalSec, pollTelemetry]);

  const handleExport = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      resources,
      services,
      recent_samples: history,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `musickh-live-telemetry-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onlineCount = services.filter((s) => s.status === "online").length;
  const offlineCount = services.filter((s) => s.status === "offline").length;
  const cpuCores = Math.max(resources?.cpu_count || 1, 1);
  const cpuLoadPct = Math.min(100, Math.round(((resources?.load_avg_1m || 0) / cpuCores) * 100));
  const memPct = Number((resources?.memory_used_percent ?? 0).toFixed(1));
  const diskPct = Number((resources?.disk_used_percent ?? 0).toFixed(1));

  return (
    <AdminShell>
      <div className="space-y-5">
        {/* Top Header + Live Stream Controls */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
              <span className="h-2 w-2 rounded-full bg-[var(--vc-text)]" />
              <span>{isKm ? "ហេដ្ឋារចនាសម្ព័ន្ធ & ការតាមដានផ្ទាល់" : "INFRASTRUCTURE & SERVER MANAGEMENT"}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {isKm ? "Live Infrastructure Telemetry" : "Live Infrastructure Telemetry"}
            </h1>
            <p className="text-xs text-[#A1A1AA]">
              {isKm
                ? "តាមដានប្រព័ន្ធដែលកំពុងដំណើរការផ្ទាល់ (Real-time Stream) ដើម្បីដឹងភ្លាមៗថាសេវាណាកំពុងដើរ និងសេវាណាឈប់ដំណើរការ។"
                : "Real-time telemetry stream from live production services, host CPU/RAM/Disk, and response latency."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Status Pill */}
            <div
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold ${
                streaming
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                  : "border-[var(--vc-border)] bg-[var(--vc-card)] text-[#A1A1AA]"
              }`}
            >
              <Radio className={`h-3.5 w-3.5 ${streaming ? "animate-pulse text-emerald-400" : "text-[#71717A]"}`} />
              <span>{streaming ? (isKm ? `ផ្ទាល់ (${intervalSec}s)` : `LIVE · ${intervalSec}s`) : isKm ? "បានផ្អាក" : "PAUSED"}</span>
              <span className="text-[11px] opacity-75 font-mono">{lastUpdated}</span>
            </div>

            {/* Interval Selector */}
            <select
              aria-label="Stream interval"
              value={intervalSec}
              onChange={(e) => setIntervalSec(Number(e.target.value))}
              className="h-9 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-xs font-semibold text-[#E4E4F0] focus:border-[var(--vc-border-hover)] focus:outline-none"
            >
              <option value={3}>3s</option>
              <option value={5}>5s</option>
              <option value={10}>10s</option>
            </select>

            <button
              type="button"
              onClick={() => setStreaming((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-semibold text-white hover:border-[var(--vc-border-hover)] transition cursor-pointer"
            >
              {streaming ? <Pause className="h-3.5 w-3.5 text-amber-400" /> : <Play className="h-3.5 w-3.5 text-emerald-400" />}
              <span>{streaming ? (isKm ? "ផ្អាក" : "Pause") : isKm ? "បន្តផ្ទាល់" : "Resume"}</span>
            </button>

            <button
              type="button"
              onClick={() => void pollTelemetry()}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-semibold text-white hover:border-[var(--vc-border-hover)] transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[var(--vc-muted)] ${loading ? "animate-spin" : ""}`} />
              <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-semibold text-[#D4D4D8] hover:border-[var(--vc-border-hover)] hover:text-white transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isKm ? "ទាញយក" : "Export"}</span>
            </button>
          </div>
        </header>

        {/* Sub-Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/infrastructure"
            className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 py-1.5 text-xs font-semibold text-[#A1A1AA] hover:text-white transition"
          >
            {isKm ? "ទិដ្ឋភាពទូទៅ" : "Infrastructure Overview"}
          </Link>
          <Link
            href="/admin/infrastructure/cloud-services"
            className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 py-1.5 text-xs font-semibold text-[#A1A1AA] hover:text-white transition"
          >
            {isKm ? "សេវា Cloud" : "Cloud Services"}
          </Link>
          <span className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-1.5 text-xs font-semibold text-white">
            {isKm ? "Live System Telemetry" : "System Resources (Live)"}
          </span>
          <Link
            href="/admin/infrastructure/database-health"
            className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 py-1.5 text-xs font-semibold text-[#A1A1AA] hover:text-white transition"
          >
            {isKm ? "មូលដ្ឋានទិន្នន័យ" : "Database Health"}
          </Link>
          <Link
            href="/admin/infrastructure/gpu-workers"
            className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 py-1.5 text-xs font-semibold text-[#A1A1AA] hover:text-white transition"
          >
            {isKm ? "ម៉ាស៊ីន GPU" : "GPU Workers"}
          </Link>
        </div>

        {/* Summary Strip: Running vs Down + Latency + Uptime */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-4">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>{isKm ? "សេវាកំពុងដំណើរការ" : "Services Running"}</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-400 tabular-nums">{onlineCount}</span>
              <span className="text-xs text-[#71717A]">/ {services.length} {isKm ? "សេវា" : "total"}</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-4">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>{isKm ? "សេវាមិនដំណើរការ / ដាច់" : "Offline / Down"}</span>
              <XCircle className={`h-4 w-4 ${offlineCount > 0 ? "text-rose-400" : "text-[#71717A]"}`} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className={`text-2xl font-bold tabular-nums ${offlineCount > 0 ? "text-rose-400" : "text-white"}`}>
                {offlineCount}
              </span>
              <span className="text-xs text-[#71717A]">
                {offlineCount === 0 ? (isKm ? "ប្រព័ន្ធដំណើរការល្អ" : "All operational") : isKm ? "ត្រូវពិនិត្យ" : "Needs attention"}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-4">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>{isKm ? "ល្បឿនឆ្លើយតបមធ្យម" : "Avg Probe Latency"}</span>
              <Activity className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-white tabular-nums">{avgLatencyMs ?? "—"}</span>
              <span className="text-xs text-[#71717A]">ms</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-4">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>{isKm ? "រយៈពេលដំណើរការ (Uptime)" : "System Uptime"}</span>
              <Clock className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white tabular-nums">
              {formatUptime(resources?.uptime_seconds)}
            </div>
          </div>
        </div>

        {/* Live Service Status Matrix (Clearly shows What is Running vs What is Down) */}
        <section className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vc-border)] pb-3">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-[var(--vc-muted)]" />
              <h2 className="text-sm font-bold text-white">
                {isKm ? "ស្ថានភាពសេវាកម្មប្រព័ន្ធផ្ទាល់ (Running vs Down)" : "Live System Services Status"}
              </h2>
            </div>
            <span className="text-[11px] text-[#A1A1AA]">
              {isKm ? "បច្ចុប្បន្នភាពស្វ័យប្រវត្តិរៀងរាល់" : "Auto-probing every"} {intervalSec}s
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {services.map((svc) => {
              const isUp = svc.status === "online";
              const isDegraded = svc.status === "degraded";
              return (
                <div
                  key={svc.id}
                  className={`rounded-xl border p-3.5 transition ${
                    isUp
                      ? "border-emerald-500/25 bg-[#0B1024]"
                      : isDegraded
                      ? "border-amber-500/35 bg-amber-500/[0.04]"
                      : "border-rose-500/35 bg-rose-500/[0.05]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7E82A0]">
                        {svc.category}
                      </div>
                      <div className="mt-0.5 text-xs font-bold text-white truncate">{svc.name}</div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                        isUp
                          ? "bg-emerald-500/15 text-emerald-300"
                          : isDegraded
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isUp
                            ? "bg-emerald-400 animate-pulse"
                            : isDegraded
                            ? "bg-amber-400"
                            : "bg-rose-400"
                        }`}
                      />
                      {isUp
                        ? isKm ? "កំពុងដើរ" : "RUNNING"
                        : isDegraded
                        ? isKm ? "យឺត/ផ្អាក" : "DEGRADED"
                        : isKm ? "មិនដើរ" : "DOWN"}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
                    <span className="truncate">{svc.detail}</span>
                    {svc.latencyMs !== null && (
                      <span className="font-mono text-[10px] text-[#7E82A0] shrink-0">{svc.latencyMs}ms</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Host Resource Gauges + Live Sparklines */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* CPU Load */}
          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#D4D4D8]">
                <Cpu className="h-4 w-4 text-[var(--vc-muted)]" />
                {isKm ? "បន្ទុក CPU" : "CPU Load (1m)"}
              </span>
              <span className="font-mono text-sm font-bold text-white">
                {resources?.load_avg_1m ?? "—"} <span className="text-[11px] font-normal text-[#71717A]">/ {cpuCores} cores</span>
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--vc-canvas)] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#888888] to-[#EC168C] transition-all duration-500"
                style={{ width: `${cpuLoadPct}%` }}
              />
            </div>
            <Sparkline values={history.map((h) => h.loadPct)} color="#3B82F6" max={100} />
          </div>

          {/* Memory */}
          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#D4D4D8]">
                <MemoryStick className="h-4 w-4 text-sky-400" />
                {isKm ? "ការប្រើប្រាស់ RAM" : "Memory Usage"}
              </span>
              <span className="font-mono text-sm font-bold text-white">{memPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--vc-canvas)] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-500"
                style={{ width: `${Math.min(100, memPct)}%` }}
              />
            </div>
            <Sparkline values={history.map((h) => h.memPct)} color="#38BDF8" max={100} />
          </div>

          {/* Disk */}
          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#D4D4D8]">
                <HardDrive className="h-4 w-4 text-emerald-400" />
                {isKm ? "ទំហំថាស (Disk)" : "Disk Usage"}
              </span>
              <span className="font-mono text-sm font-bold text-white">{diskPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--vc-canvas)] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                style={{ width: `${Math.min(100, diskPct)}%` }}
              />
            </div>
            <Sparkline values={history.map((h) => h.diskPct)} color="#34D399" max={100} />
          </div>
        </div>

        {/* Bottom 2-Column: Live Telemetry Stream Log + Host Environment Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-8 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--vc-border)] pb-2.5">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[var(--vc-muted)]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                  {isKm ? "កំណត់ហេតុ Live Stream" : "Live Telemetry Stream Log"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowRawJson((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[#0B0F21] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] hover:text-white transition cursor-pointer"
              >
                <Code2 className="h-3 w-3" />
                <span>{showRawJson ? (isKm ? "លាក់ JSON" : "Hide Raw JSON") : isKm ? "មើល Raw JSON" : "Raw JSON"}</span>
              </button>
            </div>

            {showRawJson ? (
              <pre className="max-h-60 overflow-auto rounded-lg border border-[var(--vc-border)] bg-[var(--vc-canvas)] p-3 font-mono text-[11px] text-[#D4D4D8]">
                {JSON.stringify(resources, null, 2)}
              </pre>
            ) : (
              <div className="max-h-60 overflow-y-auto space-y-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-canvas)] p-3 font-mono text-[11px]">
                {logs.length === 0 ? (
                  <div className="text-[#71717A]">Waiting for telemetry heartbeat...</div>
                ) : (
                  logs.map((entry) => (
                    <div key={entry.id} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="text-[#71717A] shrink-0">[{entry.time}]</span>
                      <span
                        className={
                          entry.level === "ok"
                            ? "text-emerald-300"
                            : entry.level === "warn"
                            ? "text-amber-300"
                            : "text-rose-400"
                        }
                      >
                        {entry.level === "ok" ? "●" : entry.level === "warn" ? "▲" : "✕"} {entry.message}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>

          <section className="lg:col-span-4 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-[var(--vc-border)] pb-2.5">
              <Database className="h-4 w-4 text-[var(--vc-muted)]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                {isKm ? "ព័ត៌មានម៉ាស៊ីន Host" : "Host Environment"}
              </h2>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-[var(--vc-canvas)] px-3 py-2">
                <span className="text-[#9498B8]">Platform</span>
                <span className="font-mono font-semibold text-white">{resources?.platform || "—"}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[var(--vc-canvas)] px-3 py-2">
                <span className="text-[#9498B8]">OS</span>
                <span className="font-mono font-semibold text-white">{resources?.os || "—"}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[var(--vc-canvas)] px-3 py-2">
                <span className="text-[#9498B8]">Admin Runtime</span>
                <span className="font-mono font-semibold text-[var(--vc-muted)]">
                  Java {resources?.java_version || "21+"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[var(--vc-canvas)] px-3 py-2">
                <span className="text-[#9498B8]">CPU Cores</span>
                <span className="font-mono font-semibold text-white">{resources?.cpu_count ?? "—"}</span>
              </div>
            </div>
            {offlineCount > 0 && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2 text-[11px] text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  {isKm
                    ? `មាន ${offlineCount} សេវាកម្មមិនទាន់ដំណើរការ ឬមិនទាន់ភ្ជាប់។ សូមពិនិត្យក្នុង Integrations ឬ GPU Workers។`
                    : `${offlineCount} service(s) offline or unconfigured. Check Integrations or GPU Workers.`}
                </span>
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
