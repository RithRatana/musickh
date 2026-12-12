"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, AudioWaveform, Download, RotateCcw, Upload, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch, resolveFileUrl } from "@/lib/api";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export default function SeparationPage() {
  const { pushToast } = useToast();
  const { locale, t } = useI18n();
  const isKm = locale === "km";
  const [file, setFile] = useState<File | null>(null);
  const [engine, setEngine] = useState("demucs_htdemucs");
  const [stemsMode, setStemsMode] = useState("2stems");
  const [jobs, setJobs] = useState<any[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadJobs = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: any[] }>("/jobs/history?limit=15");
      setJobs(res.items.filter((j) => j.job_type === "separation"));
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load separation jobs.");
    }
  }, []);

  useEffect(() => {
    loadJobs();
    const timer = setInterval(loadJobs, 4000);
    return () => clearInterval(timer);
  }, [loadJobs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      pushToast(t("separation.chooseFileError"), "error");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      pushToast(isKm ? "ទំហំឯកសារលើសកំណត់ 50 MB" : "File exceeds 50 MB limit.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "audio");
      const uploaded = await apiFetch<{ id: string }>("/library/upload", {
        method: "POST",
        body: fd,
      });
      await apiFetch("/jobs/separation", {
        method: "POST",
        body: JSON.stringify({
          source_file_id: uploaded.id,
          engine_name: engine,
          stems_mode: stemsMode,
        }),
      });
      pushToast(t("separation.queuedToast"), "success");
      setFile(null);
      loadJobs();
    } catch (err: any) {
      pushToast(err.message || t("separation.failedToast"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const cancelJob = async (jobId: string) => {
    try {
      await apiFetch(`/jobs/separation/${jobId}/cancel`, { method: "POST" });
      pushToast(isKm ? "បានបោះបង់ការងារ និងបង្វិលក្រេឌីតវិញ" : "Job cancelled and credits refunded.", "info");
      loadJobs();
    } catch (err: any) {
      pushToast(err.message || "Cancel failed", "error");
    }
  };

  const retryJob = async (jobId: string) => {
    try {
      await apiFetch(`/jobs/separation/${jobId}/retry`, { method: "POST" });
      pushToast(isKm ? "បានដាក់ការងារឡើងវិញ" : "Separation job retried.", "success");
      loadJobs();
    } catch (err: any) {
      pushToast(err.message || "Retry failed", "error");
    }
  };

  const downloadStem = async (fileId: string) => {
    try {
      const res = await apiFetch<{ url: string }>(`/library/files/${fileId}/download`);
      window.open(resolveFileUrl(res.url), "_blank");
    } catch (err: any) {
      pushToast(err.message || t("separation.downloadFailedToast"), "error");
    }
  };

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 studio-panel rounded-xl p-6 space-y-5"
        >
          <div className="pb-4 border-b border-[#E5E7EB]">
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5 text-[#171717]">
              <span className="h-9 w-9 rounded-xl bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] inline-flex items-center justify-center">
                <AudioWaveform className="h-5 w-5" />
              </span>
              <span>{t("separation.title")}</span>
            </h1>
            <p className="text-sm text-[#737373] mt-1">{t("separation.subtitle")}</p>
          </div>

          <label className="flex flex-col sm:flex-row items-center justify-center gap-3 rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA] p-7 cursor-pointer hover:border-[#B026FF]/50 hover:bg-[#B026FF]/12 transition">
            <div className="h-10 w-10 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
              <Upload className="h-5 w-5" />
            </div>
            <div className="text-center sm:text-left">
              <div className="text-sm font-semibold text-[#171717]">
                {file ? file.name : t("separation.uploadLabel")}
              </div>
              <div className="text-xs text-[#737373]">{t("separation.uploadHint")}</div>
            </div>
            <input
              type="file"
              accept=".wav,.mp3,.flac,.ogg,.m4a"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#737373] mb-1.5">
                {t("separation.engineLabel")}
              </label>
              <select
                value={engine}
                onChange={(e) => setEngine(e.target.value)}
                className="w-full rounded-lg studio-input px-3.5 py-2.5 text-sm"
              >
                <option value="demucs_htdemucs">Demucs (htdemucs)</option>
                <option value="uvr_mdx">UVR MDX-Net</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#737373] mb-1.5">
                {t("separation.stemsModeLabel")}
              </label>
              <select
                value={stemsMode}
                onChange={(e) => setStemsMode(e.target.value)}
                className="w-full rounded-lg studio-input px-3.5 py-2.5 text-sm"
              >
                <option value="2stems">{t("separation.twoStems")}</option>
                <option value="4stems">{t("separation.fourStems")}</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="h-11 rounded-lg btn-primary font-semibold px-6 text-sm disabled:opacity-50"
          >
            {submitting ? t("separation.submitting") : t("separation.submitBtn")}
          </button>
        </form>

        <div className="lg:col-span-4 studio-panel rounded-xl p-6">
          <h2 className="font-bold text-base text-[#171717] mb-4">{t("separation.queueTitle")}</h2>
          {loadError && (
            <div className="mb-3 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-3 py-2 text-xs text-[#FF2BD6] flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}
          {jobs.length === 0 ? (
            <p className="text-sm text-[#737373]">{t("separation.emptyQueue")}</p>
          ) : (
            <div className="space-y-2.5">
              {jobs.map((j) => (
                <div
                  key={j.id}
                  className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#171717] truncate">{j.title}</span>
                    <StatusBadge status={j.status} progress={j.progress} />
                  </div>
                  {j.error_message && (
                    <p className="text-xs text-[#FF2BD6]">{j.error_message}</p>
                  )}
                  {(j.status === "queued" || j.status === "processing") && (
                    <button
                      type="button"
                      onClick={() => cancelJob(j.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-2.5 py-1 text-xs font-semibold text-[#FF2BD6] hover:bg-[#FF2BD6]/14 transition"
                    >
                      <XCircle className="h-3 w-3" /> {isKm ? "បោះបង់" : "Cancel"}
                    </button>
                  )}
                  {(j.status === "failed" || j.status === "cancelled") && (
                    <button
                      type="button"
                      onClick={() => retryJob(j.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#171717] hover:border-[#B026FF]/40 hover:text-[#B026FF] transition"
                    >
                      <RotateCcw className="h-3 w-3" /> {isKm ? "ព្យាយាមម្ដងទៀត" : "Retry"}
                    </button>
                  )}
                  {j.status === "completed" && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {j.vocals_file_id && (
                        <button
                          type="button"
                          onClick={() => downloadStem(j.vocals_file_id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#B026FF]/25 bg-[#B026FF]/10 px-2.5 py-1 text-xs font-semibold text-[#B026FF] hover:bg-[#B026FF]/15 transition"
                        >
                          <Download className="h-3 w-3" /> {t("separation.vocals")}
                        </button>
                      )}
                      {j.instrumental_file_id && (
                        <button
                          type="button"
                          onClick={() => downloadStem(j.instrumental_file_id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#B026FF]/35 bg-[#B026FF]/12 px-2.5 py-1 text-xs font-semibold text-[#B026FF] hover:bg-[#B026FF]/12 transition"
                        >
                          <Download className="h-3 w-3" /> {t("separation.instrumental")}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
