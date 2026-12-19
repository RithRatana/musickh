"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw, XCircle } from "lucide-react";
import { StudioToolShell } from "@/components/StudioToolShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

interface QueueJobItem {
  id: string;
  job_type: string;
  title: string;
  engine: string;
  status: string;
  progress: number;
  credits_cost: number;
  error_message?: string | null;
  created_at: string;
}

export default function QueueAndJobsPage() {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [jobs, setJobs] = useState<QueueJobItem[]>([]);
  const [filter, setFilter] = useState<"active" | "all">("active");
  const [loading, setLoading] = useState(true);

  const loadJobs = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: QueueJobItem[] }>("/jobs/history?limit=40");
      setJobs(res.items);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, []);

  const activeJobs = jobs.filter((j) =>
    ["queued", "processing", "running", "pending"].includes(String(j.status || "").toLowerCase())
  );
  const hasActiveJobs = activeJobs.length > 0;

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void loadJobs();
    }, 4000);
    return () => clearInterval(timer);
  }, [hasActiveJobs, loadJobs]);

  const cancelJob = async (job: QueueJobItem) => {
    try {
      await apiFetch(`/jobs/${job.job_type}/${job.id}/cancel`, { method: "POST" });
      pushToast(isKm ? "បានបោះបង់ការងារ" : "Job cancelled.", "info");
      loadJobs();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Cancel failed", "error");
    }
  };

  const visible = filter === "active" ? activeJobs : jobs;

  return (
    <StudioToolShell
      title={isKm ? "ជួរ និងការងារ" : "Queue & Active Jobs"}
      description={
        isKm
          ? "តាមដានការងារផលិតតន្ត្រី ក្លូនសំឡេង និងបំបែកសំឡេងក្នុងពេលជាក់ស្ដែង ព្រមទាំងអាចបោះបង់ និងទទួលក្រេឌីតសងវិញ។"
          : "Monitor live music generation, singing voice conversion, and stem separation jobs with instant cancellation and automatic credit refunds."
      }
      icon={<Activity className="h-5 w-5" />}
      badgeText={`${activeJobs.length} Active`}
      actions={
        <button
          type="button"
          onClick={loadJobs}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 text-xs font-semibold hover:border-[#B026FF]/40"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
        </button>
      }
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter("active")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            filter === "active"
              ? "bg-[#B026FF] text-white border-[#B026FF]"
              : "bg-[var(--bg-panel)] text-[var(--text-muted)] border-[var(--border-subtle)]"
          }`}
        >
          {isKm ? "កំពុងដំណើរការ" : "Active Queue"} ({activeJobs.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            filter === "all"
              ? "bg-[#B026FF] text-white border-[#B026FF]"
              : "bg-[var(--bg-panel)] text-[var(--text-muted)] border-[var(--border-subtle)]"
          }`}
        >
          {isKm ? "ការងារទាំងអស់" : "All Recent Jobs"} ({jobs.length})
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="studio-panel rounded-xl h-20 animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="studio-panel rounded-xl p-12 text-center text-sm text-[var(--text-muted)]">
          {filter === "active"
            ? isKm
              ? "មិនមានការងារកំពុងដំណើរការក្នុងជួរទេ។"
              : "No active jobs currently in the queue."
            : isKm
            ? "មិនទាន់មានការងារនៅឡើយទេ។"
            : "No jobs found."}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((j) => (
            <div key={j.id} className="studio-panel rounded-xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">{j.title}</div>
                  <div className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
                    {j.job_type.toUpperCase()} • {j.engine} •{" "}
                    {new Date(j.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={j.status} progress={j.progress} />
                  {(j.status === "queued" || j.status === "processing") && (
                    <button
                      type="button"
                      onClick={() => cancelJob(j)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-2.5 text-[11px] font-semibold text-[#FF2BD6] hover:bg-[#FF2BD6]/20"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>{isKm ? "បោះបង់" : "Cancel"}</span>
                    </button>
                  )}
                </div>
              </div>
              {(j.status === "queued" || j.status === "processing") && (
                <div className="h-1.5 w-full rounded-full bg-slate-700/40 overflow-hidden">
                  <div
                    className="h-full bg-[#B026FF] transition-all duration-300"
                    style={{ width: `${Math.max(6, j.progress)}%` }}
                  />
                </div>
              )}
              {j.error_message && (
                <div className="text-xs text-[#FF2BD6]">{j.error_message}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </StudioToolShell>
  );
}
