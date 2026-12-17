"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Cloud,
  Cpu,
  Database,
  HardDrive,
  Layers,
  RefreshCw,
  Server,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0.0 MB";
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AdminInfrastructureOverview() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [overview, setOverview] = useState<any | null>(null);
  const [workers, setWorkers] = useState<any[]>([]);
  const [storage, setStorage] = useState<any | null>(null);
  const [dbHealth, setDbHealth] = useState<any | null>(null);
  const [cloudServices, setCloudServices] = useState<any | null>(null);
  const [sysResources, setSysResources] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, wk, st, dbh, cs, sr] = await Promise.all([
        apiFetch<any>("/admin/overview").catch(() => null),
        apiFetch<{ items: any[] }>("/admin/workers").catch(() => ({ items: [] })),
        apiFetch<any>("/admin/storage?page_size=1").catch(() => null),
        apiFetch<any>("/admin/extended/database-health").catch(() => null),
        apiFetch<any>("/admin/extended/cloud-services").catch(() => null),
        apiFetch<any>("/admin/extended/system-resources").catch(() => null),
      ]);
      setOverview(ov);
      setWorkers(wk?.items || []);
      setStorage(st);
      setDbHealth(dbh);
      setCloudServices(cs);
      setSysResources(sr);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const infra = overview?.infrastructure;
  const gpuOnline = Boolean(infra && !infra.is_mock_mode && infra.gpu_worker?.online);
  const redisOnline = Boolean(infra?.redis_online);
  const dbOnline = dbHealth ? dbHealth.connected !== false && dbHealth.status !== "error" : true;
  const serviceRows: any[] = Array.isArray(cloudServices?.services)
    ? cloudServices.services
    : Array.isArray(cloudServices?.items)
    ? cloudServices.items
    : [];

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center shrink-0">
              <Cpu className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
                {isKm ? "ប្រព័ន្ធ MusicKH AI" : "MusicKH AI System"}
              </p>
              <h1 className="text-xl font-bold text-[var(--vc-text)]">
                {isKm ? "ស្ថានភាពប្រព័ន្ធ (System Status)" : "System Status"}
              </h1>
              <p className="text-xs text-[var(--vc-muted)] mt-0.5">
                {isKm
                  ? "តាមដាន និងគ្រប់គ្រងប្រព័ន្ធ ៣ ស្រទាប់របស់ MusicKH AI (Next.js · FastAPI/PostgreSQL/Redis/R2 · NVIDIA GPU Worker)"
                  : "Live telemetry across MusicKH AI's 3-layer stack (Next.js · FastAPI/PostgreSQL/Redis/R2 · NVIDIA GPU Worker)"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-semibold text-[var(--vc-text)] hover:bg-[var(--vc-hover)] transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
          </button>
        </div>

        {/* 3-Layer MusicKH AI Architecture Live Status */}
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <h2 className="font-bold text-sm text-[var(--vc-text)] flex items-center gap-2 pb-3 border-b border-[var(--vc-border)]">
            <Layers className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? "ស្ថានភាពបច្ចេកវិទ្យា ៣ ស្រទាប់របស់ MusicKH AI" : "MusicKH AI 3-Layer Architecture Status"}</span>
          </h2>

          <div className="grid lg:grid-cols-3 gap-4">
            {/* Layer 1: Frontend */}
            <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--vc-muted)]">Layer 1 · Frontend</span>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Online
                </span>
              </div>
              <div className="text-sm font-bold text-[var(--vc-text)]">Next.js 16 + React 19 + TypeScript</div>
              <p className="text-[11px] text-[var(--vc-muted)]">
                {isKm ? "Web Public, Studio, និង Admin Console (apps/web)" : "Public Web, Studio, and Admin Console (apps/web)"}
              </p>
            </div>

            {/* Layer 2: Business API & Data */}
            <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--vc-muted)]">Layer 2 · API & Data</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                    dbOnline && redisOnline
                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500"
                      : "bg-rose-500/10 border-rose-500/20 text-rose-500"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${dbOnline && redisOnline ? "bg-emerald-500" : "bg-rose-500"}`} />
                  {dbOnline && redisOnline ? "Healthy" : "Degraded"}
                </span>
              </div>
              <div className="text-sm font-bold text-[var(--vc-text)]">FastAPI + PostgreSQL + Redis + R2</div>
              <p className="text-[11px] text-[var(--vc-muted)]">
                DB: {dbOnline ? "Online" : "Error"} · Queue: {redisOnline ? "Online" : "Offline"} · Storage:{" "}
                {(storage?.storage_backend || "local").toUpperCase()}
              </p>
            </div>

            {/* Layer 3: AI & GPU Inference */}
            <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--vc-muted)]">Layer 3 · AI & GPU</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                    gpuOnline
                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500"
                      : "bg-rose-500/10 border-rose-500/20 text-rose-500"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${gpuOnline ? "bg-emerald-500" : "bg-rose-500"}`} />
                  {gpuOnline ? "GPU Online" : isKm ? "មិនទាន់ភ្ជាប់" : "Not Connected"}
                </span>
              </div>
              <div className="text-sm font-bold text-[var(--vc-text)]">Demucs + RVC v2 + SoulX-SVC</div>
              <p className="text-[11px] text-[var(--vc-muted)]">
                {isKm
                  ? `ម៉ាស៊ីន GPU បានចុះឈ្មោះ៖ ${workers.length} · ញែកដាច់ពី Web & API`
                  : `Registered GPU Workers: ${workers.length} · Isolated from Web & API`}
              </p>
            </div>
          </div>
        </section>

        {/* 4 Live Infrastructure KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Link href="/admin/infrastructure/gpu-workers" className="admin-panel rounded-xl p-4 hover:border-[var(--vc-border-hover)] transition group">
            <div className="flex items-center justify-between text-xs text-[var(--vc-muted)]">
              <span>{isKm ? "ម៉ាស៊ីន GPU Workers" : "GPU Workers"}</span>
              <Cpu className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className={`text-xl font-extrabold mt-2 ${gpuOnline ? "text-[var(--vc-muted)]" : "text-rose-500"}`}>
              {gpuOnline ? "Online" : isKm ? "មិនទាន់ភ្ជាប់" : "Offline"}
            </div>
            <div className="text-[11px] text-[var(--vc-muted)] mt-1 flex items-center justify-between">
              <span>{workers.length} {isKm ? "បានចុះឈ្មោះ" : "registered"}</span>
              <ArrowUpRight className="h-3.5 w-3.5 group-hover:text-[var(--vc-muted)]" />
            </div>
          </Link>

          <Link href="/admin/infrastructure/job-queue" className="admin-panel rounded-xl p-4 hover:border-[var(--vc-border-hover)] transition group">
            <div className="flex items-center justify-between text-xs text-[var(--vc-muted)]">
              <span>{isKm ? "ជួររង់ចាំ Redis" : "Redis Job Queue"}</span>
              <Server className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className={`text-xl font-extrabold mt-2 ${redisOnline ? "text-[var(--vc-muted)]" : "text-rose-500"}`}>
              {redisOnline ? "Online" : "Offline"}
            </div>
            <div className="text-[11px] text-[var(--vc-muted)] mt-1 flex items-center justify-between">
              <span>{overview?.active_jobs ?? 0} active · {overview?.failed_jobs ?? 0} failed</span>
              <ArrowUpRight className="h-3.5 w-3.5 group-hover:text-[var(--vc-muted)]" />
            </div>
          </Link>

          <Link href="/admin/infrastructure/storage" className="admin-panel rounded-xl p-4 hover:border-[var(--vc-border-hover)] transition group">
            <div className="flex items-center justify-between text-xs text-[var(--vc-muted)]">
              <span>{isKm ? "កន្លែងផ្ទុកសំឡេង" : "Audio Storage"}</span>
              <HardDrive className="h-4 w-4 text-rose-500" />
            </div>
            <div className="text-xl font-extrabold text-[var(--vc-text)] mt-2 tabular-nums">
              {formatBytes(storage?.total_bytes ?? 0)}
            </div>
            <div className="text-[11px] text-[var(--vc-muted)] mt-1 flex items-center justify-between">
              <span className="uppercase">{storage?.storage_backend || "local"}</span>
              <ArrowUpRight className="h-3.5 w-3.5 group-hover:text-[var(--vc-muted)]" />
            </div>
          </Link>

          <Link href="/admin/infrastructure/database-health" className="admin-panel rounded-xl p-4 hover:border-[var(--vc-border-hover)] transition group">
            <div className="flex items-center justify-between text-xs text-[var(--vc-muted)]">
              <span>{isKm ? "មូលដ្ឋានទិន្នន័យ" : "PostgreSQL DB"}</span>
              <Database className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className={`text-xl font-extrabold mt-2 ${dbOnline ? "text-[var(--vc-muted)]" : "text-rose-500"}`}>
              {dbOnline ? "Healthy" : "Error"}
            </div>
            <div className="text-[11px] text-[var(--vc-muted)] mt-1 flex items-center justify-between">
              <span className="font-mono truncate">{dbHealth?.alembic_revision || "PostgreSQL"}</span>
              <ArrowUpRight className="h-3.5 w-3.5 group-hover:text-[var(--vc-muted)]" />
            </div>
          </Link>
        </div>

        {/* Bottom 2-Column: Cloud Services Matrix + Host System Resources */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 admin-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--vc-border)]">
              <h2 className="font-bold text-sm text-[var(--vc-text)] flex items-center gap-2">
                <Cloud className="h-4 w-4 text-[var(--vc-muted)]" />
                <span>{isKm ? "ស្ថានភាពសេវាកម្ម Cloud & ការតភ្ជាប់" : "Cloud Services & Integrations"}</span>
              </h2>
              <Link href="/admin/infrastructure/cloud-services" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
                {isKm ? "មើលលម្អិត →" : "Full details →"}
              </Link>
            </div>
            {serviceRows.length === 0 ? (
              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  { name: "PostgreSQL / Neon", ok: dbOnline },
                  { name: "Redis Queue", ok: redisOnline },
                  { name: "NVIDIA GPU Worker", ok: gpuOnline },
                  { name: "Cloudflare R2 Storage", ok: storage?.storage_backend === "r2" },
                ].map((svc) => (
                  <div key={svc.name} className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-2.5 flex items-center justify-between">
                    <span className="font-semibold text-[var(--vc-text)]">{svc.name}</span>
                    <span className={`inline-flex items-center gap-1 font-semibold ${svc.ok ? "text-[var(--vc-muted)]" : "text-rose-500"}`}>
                      {svc.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                      {svc.ok ? "Configured" : "Not Configured"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                {serviceRows.slice(0, 8).map((svc: any, idx: number) => {
                  const ok = Boolean(svc.configured || svc.status === "online" || svc.status === "configured");
                  return (
                    <div key={svc.name || idx} className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--vc-text)] truncate">{svc.name || svc.service}</span>
                      <span className={`shrink-0 text-[11px] font-semibold ${ok ? "text-[var(--vc-muted)]" : "text-rose-500"}`}>
                        {ok ? "Configured" : "Not Configured"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 admin-panel rounded-xl p-6 space-y-4">
            <h2 className="font-bold text-sm text-[var(--vc-text)] flex items-center gap-2 pb-3 border-b border-[var(--vc-border)]">
              <Activity className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "ធនធានម៉ាស៊ីន Backend API" : "Backend Host Resources"}</span>
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-[var(--vc-muted)]">CPU Cores</span>
                <span className="font-bold text-[var(--vc-text)] tabular-nums">{sysResources?.cpu_count ?? "—"}</span>
              </div>
              <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-[var(--vc-muted)]">Disk Usage</span>
                <span className="font-bold text-[var(--vc-text)] tabular-nums">
                  {sysResources?.disk_used_percent !== undefined ? `${sysResources.disk_used_percent}%` : "—"}
                </span>
              </div>
              <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-[var(--vc-muted)]">Python Runtime</span>
                <span className="font-mono font-semibold text-[var(--vc-muted)] truncate max-w-[180px]">
                  {sysResources?.python_version || "Python 3.11+"}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
