"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  AudioWaveform,
  Cpu,
  Download,
  Layers,
  Mic2,
  Music2,
  RotateCcw,
  Sparkles,
  Upload,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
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

  const engineOptions: StudioSelectOption[] = [
    {
      value: "demucs_htdemucs",
      label: "Demucs (htdemucs)",
      description: isKm ? "លំនឹងខ្ពស់ បំបែកសម្លេងច្រៀង និងភ្លេងស្អាត" : "Balanced studio separation for vocals & instruments",
      badge: "Recommended",
    },
    {
      value: "uvr_mdx",
      label: "UVR MDX-Net",
      description: isKm ? "ផ្តោតលើសម្លេងច្រៀងច្បាស់គ្មានសម្លេងភ្លេងលាយ" : "Ultra-clean vocal isolation with minimal bleed",
      badge: "HD Vocal",
    },
  ];

  const stemsOptions: StudioSelectOption[] = [
    {
      value: "2stems",
      label: t("separation.twoStems"),
      description: isKm ? "សម្លេងច្រៀង + ភ្លេងសុទ្ធ" : "Vocals + Instrumental (Karaoke & Acapella)",
      badge: "2 Stems",
    },
    {
      value: "4stems",
      label: t("separation.fourStems"),
      description: isKm ? "សម្លេងច្រៀង + ស្គរ + បាស + ឧបករណ៍ផ្សេងៗ" : "Vocals + Drums + Bass + Other",
      badge: "4 Stems",
    },
  ];

  const outputStemBadges =
    stemsMode === "4stems"
      ? [
          { label: isKm ? "សម្លេងច្រៀង" : "Vocals", color: "text-[#D8B4FE] border-[#A855F7]/30 bg-[#9333EA]/12" },
          { label: isKm ? "ស្គរ" : "Drums", color: "text-[#F9A8D4] border-[#EC4899]/30 bg-[#EC4899]/12" },
          { label: isKm ? "បាស" : "Bass", color: "text-[#93C5FD] border-[#3B82F6]/30 bg-[#3B82F6]/12" },
          { label: isKm ? "ឧបករណ៍ផ្សេងៗ" : "Other", color: "text-[#6EE7B7] border-[#10B981]/30 bg-[#10B981]/12" },
        ]
      : [
          { label: isKm ? "សម្លេងច្រៀង" : "Vocals", color: "text-[#D8B4FE] border-[#A855F7]/30 bg-[#9333EA]/12" },
          { label: isKm ? "ភ្លេងសុទ្ធ" : "Instrumental", color: "text-[#6EE7B7] border-[#10B981]/30 bg-[#10B981]/12" },
        ];

  const loadJobs = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: any[] }>("/jobs/history?limit=15");
      setJobs(res.items.filter((j) => j.job_type === "separation"));
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load separation jobs.");
    }
  }, []);

  const hasActiveSeparationJob = jobs.some((j) =>
    ["queued", "processing", "running", "pending"].includes(String(j.status || "").toLowerCase())
  );

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (!hasActiveSeparationJob) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void loadJobs();
    }, 3000);
    return () => clearInterval(timer);
  }, [hasActiveSeparationJob, loadJobs]);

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
      pushToast(isKm ? "បានបោះបង់ការងារ" : "Job cancelled.", "info");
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
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:h-full lg:overflow-hidden">
        {/* Left: Full-Height Separation Controls Pane */}
        <form
          onSubmit={handleSubmit}
          className="w-full lg:w-[56%] flex flex-col min-h-0 lg:border-r lg:border-white/[0.06] overflow-hidden"
        >
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <h1 className="text-sm font-bold text-[#F5F3FF] flex items-center gap-2">
              <AudioWaveform className="h-4 w-4 text-[#A855F7]" />
              <span>{t("separation.title")}</span>
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 text-[11px] font-medium text-[#6EE7B7]">
              <Sparkles className="h-3 w-3" />
              Studio Stem AI
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-4">
            <label className="flex items-center gap-3.5 rounded-lg border border-dashed border-white/[0.14] bg-white/[0.02] px-4 py-5 cursor-pointer hover:border-white/[0.2] hover:bg-[#111630] transition">
              <div className="h-9 w-9 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#D8B4FE] flex items-center justify-center shrink-0">
                <Upload className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#F5F3FF] truncate">
                  {file ? file.name : t("separation.uploadLabel")}
                </div>
                <div className="text-[11px] text-[#8E88AD] mt-0.5">{t("separation.uploadHint")}</div>
              </div>
              <input
                type="file"
                accept=".wav,.mp3,.flac,.ogg,.m4a"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
              <StudioSelect
                minMenuWidth={0}
                label={t("separation.engineLabel")}
                value={engine}
                onChange={setEngine}
                options={engineOptions}
                icon={<Cpu className="h-3.5 w-3.5" />}
              />
              <StudioSelect
                minMenuWidth={0}
                label={t("separation.stemsModeLabel")}
                value={stemsMode}
                onChange={setStemsMode}
                options={stemsOptions}
                icon={<Layers className="h-3.5 w-3.5" />}
              />
            </div>

            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#8E88AD] mr-1">
                {isKm ? "លទ្ធផល៖" : "Output Stems:"}
              </span>
              {outputStemBadges.map((item) => (
                <span
                  key={item.label}
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${item.color}`}
                >
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="shrink-0 px-4 pt-2.5 pb-4 border-t border-white/[0.08] bg-transparent">
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-9 rounded-lg font-semibold text-xs text-white inline-flex items-center justify-center gap-1.5 transition bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:brightness-100"
            >
              <AudioWaveform className="h-3.5 w-3.5" />
              <span>{submitting ? t("separation.submitting") : t("separation.submitBtn")}</span>
            </button>
          </div>
        </form>

        {/* Right: Full-Height Scrollable Queue Pane */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
            <h2 className="font-semibold text-xs text-[#F5F3FF] flex items-center gap-2">
              <Music2 className="h-3.5 w-3.5 text-[#A855F7]" />
              <span>{t("separation.queueTitle")}</span>
            </h2>
            <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium text-[#B8B3D1] tabular-nums">
              {jobs.length}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-2.5">
            {loadError && (
              <div className="rounded-lg border border-[#F43F5E]/30 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FDA4AF] flex items-center gap-2">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{loadError}</span>
              </div>
            )}

            {jobs.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center gap-2 text-xs text-[#8E88AD]">
                <Mic2 className="h-6 w-6 text-[#6E6891]" />
                <p>{t("separation.emptyQueue")}</p>
              </div>
            ) : (
              jobs.map((j) => (
                <div
                  key={j.id}
                  className="rounded-lg border border-white/[0.07] bg-[#080B1A]/75 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#F5F3FF] truncate">{j.title}</span>
                    <StatusBadge status={j.status} progress={j.progress} />
                  </div>
                  {j.error_message && (
                    <p className="text-[11px] text-[#FDA4AF]">{j.error_message}</p>
                  )}
                  {(j.status === "queued" || j.status === "processing") && (
                    <button
                      type="button"
                      onClick={() => cancelJob(j.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#F43F5E]/30 bg-[#F43F5E]/12 px-2 py-1 text-[11px] font-medium text-[#FDA4AF] hover:bg-[#F43F5E]/20 transition"
                    >
                      <XCircle className="h-3 w-3" /> {isKm ? "បោះបង់" : "Cancel"}
                    </button>
                  )}
                  {(j.status === "failed" || j.status === "cancelled") && (
                    <button
                      type="button"
                      onClick={() => retryJob(j.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.05] px-2 py-1 text-[11px] font-medium text-[#F5F3FF] hover:border-[#A855F7]/50 transition"
                    >
                      <RotateCcw className="h-3 w-3" /> {isKm ? "ព្យាយាមម្ដងទៀត" : "Retry"}
                    </button>
                  )}
                  {j.status === "completed" && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {j.vocals_file_id && (
                        <button
                          type="button"
                          onClick={() => downloadStem(j.vocals_file_id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#A855F7]/30 bg-[#9333EA]/12 px-2 py-1 text-[11px] font-medium text-[#D8B4FE] hover:bg-[#9333EA]/22 transition"
                        >
                          <Download className="h-3 w-3" /> {t("separation.vocals")}
                        </button>
                      )}
                      {j.instrumental_file_id && (
                        <button
                          type="button"
                          onClick={() => downloadStem(j.instrumental_file_id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/30 bg-[#10B981]/12 px-2 py-1 text-[11px] font-medium text-[#6EE7B7] hover:bg-[#10B981]/22 transition"
                        >
                          <Download className="h-3 w-3" /> {t("separation.instrumental")}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
