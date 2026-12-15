"use client";

import React, { useEffect, useState } from "react";
import { Clock, History, RefreshCw, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export default function HistoryPage() {
  const { pushToast } = useToast();
  const { locale, t } = useI18n();
  const isKm = locale === "km";
  const [activeTab, setActiveTab] = useState<"history" | "queue">("history");
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: any[] }>("/jobs/history?limit=50");
      setJobs(res.items || []);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const visibleJobs =
    activeTab === "queue"
      ? jobs.filter((j) => ["queued", "pending", "processing", "running"].includes(String(j.status || "").toLowerCase()))
      : jobs;

  const cancelJob = async (jobType: string, jobId: string) => {
    try {
      await apiFetch(`/jobs/${jobType}/${jobId}/cancel`, { method: "POST" });
      pushToast(t("history.cancelledToast"), "info");
      loadHistory();
    } catch (err: any) {
      pushToast(err.message || t("history.cancelFailedToast"), "error");
    }
  };

  return (
    <AppShell>
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2.5 text-[#171717]">
              <span className="h-9 w-9 rounded-xl bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] inline-flex items-center justify-center">
                {activeTab === "queue" ? <Clock className="h-5 w-5" /> : <History className="h-5 w-5" />}
              </span>
              <span>{isKm ? "ជួរការងារ និងប្រវត្តិ" : "Queue & History"}</span>
            </h1>
            <p className="text-sm text-[#737373] mt-1">{t("history.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadHistory()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[#B026FF]/40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
          </button>
        </div>

        <div className="flex items-center gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            onClick={() => setActiveTab("history")}
            className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "history"
                ? "border-[#B026FF]/50 bg-[#B026FF]/15 text-[#D896FF]"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[#B026FF]/30"
            }`}
          >
            {isKm ? `ប្រវត្តិ (${jobs.length})` : `History (${jobs.length})`}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "queue"}
            onClick={() => setActiveTab("queue")}
            className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "queue"
                ? "border-[#B026FF]/50 bg-[#B026FF]/15 text-[#D896FF]"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[#B026FF]/30"
            }`}
          >
            {isKm ? "ជួររង់ចាំ" : "Active Queue"}
          </button>
        </div>

        {loading ? (
          <div className="text-sm text-[#737373]">{t("history.loading")}</div>
        ) : visibleJobs.length === 0 ? (
          <div className="studio-panel rounded-xl p-12 text-center text-sm text-[#737373]">
            {activeTab === "queue"
              ? isKm ? "គ្មានការងារកំពុងរង់ចាំក្នុងជួរទេ" : "No active jobs currently in queue."
              : t("history.empty")}
          </div>
        ) : (
          <div className="studio-panel rounded-xl overflow-x-auto studio-scroll">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#E5E7EB] text-[11px] uppercase tracking-wider text-[#737373]">
                <tr>
                  <th className="px-5 py-3.5">{t("history.colJob")}</th>
                  <th className="px-5 py-3.5">{t("history.colEngine")}</th>
                  <th className="px-5 py-3.5">{t("history.colStatus")}</th>

                  <th className="px-5 py-3.5">{t("history.colCreated")}</th>
                  <th className="px-5 py-3.5 text-right">{t("history.colAction")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {visibleJobs.map((j) => (
                  <tr key={j.id} className="hover:bg-[#FAFAFA] transition">
                    <td className="px-5 py-3.5 font-medium text-[#171717] max-w-xs truncate">
                      {j.title}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-lg bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#737373]">
                        {j.job_type}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={j.status} progress={j.progress} />
                    </td>

                    <td className="px-5 py-3.5 text-xs text-[#737373] tabular-nums">
                      {new Date(j.created_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {(j.status === "queued" || j.status === "processing") && (
                        <button
                          type="button"
                          onClick={() => cancelJob(j.job_type, j.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-2.5 py-1 text-xs font-semibold text-[#FF2BD6] hover:bg-[#FF2BD6]/14 transition"
                        >
                          <XCircle className="h-3.5 w-3.5" /> {t("common.cancel")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
