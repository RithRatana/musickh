"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Server,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export type AdminVoiceJobsMode = "all" | "queue" | "failed";

export function AdminVoiceJobsView({ mode }: { mode: AdminVoiceJobsMode }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: any[] }>("/admin/jobs?page_size=100");
      setJobs(res.items || []);
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចផ្ទុកបញ្ជីការងារបានទេ" : "Failed to load jobs"), "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  // Auto-refresh only on live queue page when active jobs exist
  const activeCount = useMemo(
    () => jobs.filter((j) => j.status === "queued" || j.status === "processing").length,
    [jobs],
  );
  useEffect(() => {
    if (mode !== "queue" || activeCount === 0) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadJobs();
    }, 4000);
    return () => clearInterval(timer);
  }, [activeCount, loadJobs, mode]);

  const handleCancel = async (jobId: string) => {
    if (!window.confirm(isKm ? "តើអ្នកប្រាកដចង់បោះបង់ការងារនេះមែនទេ?" : "Cancel this active job?")) return;
    try {
      await apiFetch(`/admin/jobs/${jobId}/cancel`, { method: "POST" });
      pushToast(isKm ? "បានបោះបង់ការងារជោគជ័យ" : "Job cancelled", "info");
      void loadJobs();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "ការបោះបង់បរាជ័យ" : "Cancel failed"), "error");
    }
  };

  const completedCount = useMemo(() => jobs.filter((j) => j.status === "completed").length, [jobs]);
  const failedCount = useMemo(() => jobs.filter((j) => j.status === "failed").length, [jobs]);

  const jobTypes = useMemo(
    () => Array.from(new Set(jobs.map((j) => j.job_type).filter(Boolean))),
    [jobs],
  );

  const visibleJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      if (mode === "queue" && j.status !== "queued" && j.status !== "processing") return false;
      if (mode === "failed" && j.status !== "failed") return false;
      if (typeFilter !== "all" && j.job_type !== typeFilter) return false;
      if (!q) return true;
      return (
        (j.title || "").toLowerCase().includes(q) ||
        (j.job_type || "").toLowerCase().includes(q) ||
        (j.user_email || "").toLowerCase().includes(q) ||
        (j.error_message || "").toLowerCase().includes(q)
      );
    });
  }, [jobs, mode, search, typeFilter]);

  const meta = {
    all: {
      titleKm: "ការងារបំម្លែងសម្លេង និងតន្ត្រីទាំងអស់",
      titleEn: "All Voice Conversion & Music Jobs",
      descKm: "តាមដាន ស្វែងរក និងគ្រប់គ្រងការងារ AI ទាំងអស់ដែលអ្នកប្រើបានបង្កើត",
      descEn: "Monitor, search, and control all AI conversion and generation jobs",
      Icon: Server,
    },
    queue: {
      titleKm: "ជួររង់ចាំដំណើរការផ្ទាល់ (Live Queue)",
      titleEn: "Live Processing Queue",
      descKm: "តាមដានការងារដែលកំពុងរង់ចាំ (queued) និងកំពុងដំណើរការ (processing) លើ GPU Worker",
      descEn: "Monitor currently queued and processing jobs on GPU workers",
      Icon: Clock,
    },
    failed: {
      titleKm: "ការងារដែលបរាជ័យ (Failed Jobs)",
      titleEn: "Failed AI Jobs & Diagnostics",
      descKm: "ពិនិត្យសារកំហុស មូលហេតុបរាជ័យ និងផ្ទៀងផ្ទាត់ការសងក្រេឌីតជូនអ្នកប្រើវិញ",
      descEn: "Inspect error messages, failure causes, and credit refund status",
      Icon: AlertTriangle,
    },
  }[mode];
  const HeaderIcon = meta.Icon;

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center shrink-0">
              <HeaderIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
                {isKm ? "ការគ្រប់គ្រងសំឡេងច្រៀង" : "Voice & Vocal Management"}
              </p>
              <h1 className="text-xl font-bold text-[#171717]">{isKm ? meta.titleKm : meta.titleEn}</h1>
              <p className="text-xs text-[#737373] mt-0.5">{isKm ? meta.descKm : meta.descEn}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadJobs()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#171717] hover:bg-[#FAFAFA] transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
          </button>
        </div>

        {/* Sub-nav Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E7EB] pb-3">
          {[
            { id: "voices", href: "/admin/music-ops/voices", km: "គំរូសំឡេង RVC", en: "Voice Models" },
            { id: "all", href: "/admin/music-ops/jobs", km: "ការងារទាំងអស់", en: "All Jobs" },
            { id: "queue", href: "/admin/music-ops/queue", km: "ជួររង់ចាំ", en: "Live Queue" },
            { id: "failed", href: "/admin/music-ops/failed-jobs", km: "ការងារបរាជ័យ", en: "Failed Jobs" },
          ].map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                mode === tab.id
                  ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                  : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
              }`}
            >
              {isKm ? tab.km : tab.en}
            </Link>
          ))}
        </div>

        {/* KPI Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "ការងារសរុប" : "Total Jobs"}</span>
              <Server className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">{jobs.length}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "កំពុងរត់ / រង់ចាំ" : "Queued / Processing"}</span>
              <Activity className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">{activeCount}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "ជោគជ័យ" : "Completed"}</span>
              <CheckCircle2 className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">{completedCount}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "បរាជ័យ" : "Failed"}</span>
              <AlertTriangle className="h-4 w-4 text-rose-500" />
            </div>
            <div className="text-2xl font-extrabold text-rose-500 mt-1.5 tabular-nums">{failedCount}</div>
          </div>
        </div>

        {/* Jobs Table */}
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setTypeFilter("all")}
                className={`rounded-lg border px-2.5 py-1 transition ${
                  typeFilter === "all"
                    ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                    : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
                }`}
              >
                {isKm ? `ទាំងអស់ (${visibleJobs.length})` : `All (${visibleJobs.length})`}
              </button>
              {jobTypes.map((jt) => (
                <button
                  key={jt}
                  type="button"
                  onClick={() => setTypeFilter(jt)}
                  className={`rounded-lg border px-2.5 py-1 uppercase transition ${
                    typeFilter === jt
                      ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                      : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
                  }`}
                >
                  {jt}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isKm ? "ស្វែងរកឈ្មោះបទ ឬអ្នកប្រើ..." : "Search job, user, or error..."}
                className="w-full h-9 rounded-lg admin-input pl-8.5 pr-3 text-xs"
              />
            </div>
          </div>

          {visibleJobs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-8 text-center text-xs text-[#737373]">
              {mode === "queue"
                ? isKm ? "មិនមានការងារកំពុងរង់ចាំ ឬដំណើរការនៅពេលនេះទេ។" : "No active jobs in the processing queue."
                : mode === "failed"
                ? isKm ? "ល្អណាស់! មិនមានការងារបរាជ័យទេ។" : "Great! No failed jobs recorded."
                : isKm ? "មិនទាន់មានការងារបម្លែងសំឡេងនៅឡើយទេ។" : "No jobs recorded yet."}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[var(--vc-border)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                    <th className="w-10 px-3 py-2 text-center">#</th>
                    <th className="w-32 px-3 py-2">{isKm ? "ប្រភេទ" : "Type"}</th>
                    <th className="px-3 py-2">{isKm ? "ឈ្មោះ / សកម្មភាព" : "Title / Action"}</th>
                    <th className="w-40 px-3 py-2">{isKm ? "អ្នកប្រើ" : "User"}</th>
                    <th className="w-40 px-3 py-2 whitespace-nowrap">{isKm ? "កាលបរិច្ឆេទ" : "Created"}</th>
                    <th className="w-28 px-3 py-2 text-right">{isKm ? "ស្ថានភាព" : "Status"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--vc-border)]">
                  {visibleJobs.map((j, idx) => (
                    <tr key={j.id} className="hover:bg-[var(--vc-hover)] transition-colors">
                      <td className="px-3 py-2 text-center font-mono text-[11px] text-[var(--vc-muted)] tabular-nums">{idx + 1}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="inline-flex rounded border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--vc-muted)]">
                          {j.job_type}
                        </span>
                      </td>
                      <td className="px-3 py-2 max-w-[300px]">
                        <div className="truncate font-medium text-[var(--vc-text)]" title={String(j.title || j.id)}>{j.title || j.id}</div>
                        {j.error_message && (
                          <div className="truncate text-[10px] text-rose-400" title={String(j.error_message)}>{j.error_message}</div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-[11px] text-[var(--vc-muted)] truncate max-w-[160px]">{j.user_email || "—"}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[var(--vc-muted)] whitespace-nowrap tabular-nums">
                        {j.created_at ? new Date(j.created_at).toLocaleString() : "—"}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <StatusBadge status={j.status} progress={j.progress} tone="admin" />
                          {(j.status === "queued" || j.status === "processing") && (
                            <button
                              type="button"
                              onClick={() => void handleCancel(j.id)}
                              className="inline-flex h-6 items-center gap-1 rounded border border-rose-500/30 bg-rose-500/10 px-2 text-[10px] font-semibold text-rose-400 hover:bg-rose-500/20 transition"
                            >
                              <XCircle className="h-3 w-3" />
                              <span>{isKm ? "បោះបង់" : "Cancel"}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
