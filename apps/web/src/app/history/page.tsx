"use client";

import React, { useEffect, useState } from "react";
import { History, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export default function HistoryPage() {
  const { pushToast } = useToast();
  const { t } = useI18n();
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    try {
      const res = await apiFetch<{ items: any[] }>("/jobs/history?limit=50");
      setJobs(res.items);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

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
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2.5 text-[#171717]">
            <span className="h-9 w-9 rounded-xl bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] inline-flex items-center justify-center">
              <History className="h-5 w-5" />
            </span>
            <span>{t("history.title")}</span>
          </h1>
          <p className="text-sm text-[#737373] mt-1">{t("history.subtitle")}</p>
        </div>

        {loading ? (
          <div className="text-sm text-[#737373]">{t("history.loading")}</div>
        ) : jobs.length === 0 ? (
          <div className="studio-panel rounded-xl p-12 text-center text-sm text-[#737373]">
            {t("history.empty")}
          </div>
        ) : (
          <div className="studio-panel rounded-xl overflow-x-auto studio-scroll">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#E5E7EB] text-[11px] uppercase tracking-wider text-[#737373]">
                <tr>
                  <th className="px-5 py-3.5">{t("history.colJob")}</th>
                  <th className="px-5 py-3.5">{t("history.colEngine")}</th>
                  <th className="px-5 py-3.5">{t("history.colStatus")}</th>
                  <th className="px-5 py-3.5">{t("history.colCredits")}</th>
                  <th className="px-5 py-3.5">{t("history.colCreated")}</th>
                  <th className="px-5 py-3.5 text-right">{t("history.colAction")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {jobs.map((j) => (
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
                    <td className="px-5 py-3.5 font-semibold text-[#B026FF] tabular-nums">
                      {j.credits_cost}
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
