"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Clock,
  Disc3,
  Layers,
  Music2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

interface BatchDraftItem {
  id: string;
  title: string;
  prompt: string;
  duration_seconds: number;
  genre: string;
}

interface BatchJobStatusItem {
  id: string;
  job_type: string;
  title: string;
  status: string;
  progress: number;
  batch_id?: string | null;
  error_message?: string | null;
}

interface BatchSubmitResponse {
  batch_id: string;
  count: number;
  succeeded: number;
  failed: number;
  jobs: { index: number; job_id: string; status: string }[];
  errors: { index: number; detail: string }[];
}

export default function BatchProcessingPage() {
  const { pushToast } = useToast();
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [items, setItems] = useState<BatchDraftItem[]>([
    {
      id: "1",
      title: "Mekong Acoustic",
      prompt: "Khmer acoustic ballad with soft piano, 90 BPM",
      duration_seconds: 30,
      genre: "Khmer Ballad",
    },
  ]);
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [batchErrors, setBatchErrors] = useState<{ index: number; detail: string }[]>([]);
  const [batchJobs, setBatchJobs] = useState<BatchJobStatusItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const genreOptions: StudioSelectOption[] = [
    { value: "Khmer Ballad", label: isKm ? "មនោសញ្ចេតនា (Khmer Ballad)" : "Khmer Ballad" },
    { value: "Khmer Pop", label: isKm ? "ប៉ុបខ្មែរ (Khmer Pop)" : "Khmer Pop" },
    { value: "Modern Romvong", label: isKm ? "រាំវង់សម័យថ្មី (Romvong)" : "Modern Romvong" },
    { value: "Acoustic", label: isKm ? "អាគូស្ទីក (Acoustic)" : "Acoustic" },
    { value: "Lo-Fi Chill", label: isKm ? "ឡូហ្វាយ (Lo-Fi Chill)" : "Lo-Fi Chill" },
    { value: "Hip-Hop / Trap", label: isKm ? "ហ៊ីបហប (Hip-Hop / Trap)" : "Hip-Hop / Trap" },
    { value: "EDM / Dance", label: isKm ? "EDM / រាំកម្សាន្ត" : "EDM / Dance" },
    { value: "Cinematic", label: isKm ? "ភ្លេងភាពយន្ត (Cinematic)" : "Cinematic" },
  ];

  const durationOptions: StudioSelectOption[] = [
    { value: "30", label: isKm ? "៣០ វិនាទី (ខ្លី)" : "30 sec (Preview)" },
    { value: "60", label: isKm ? "១ នាទី (ស្តង់ដារ)" : "60 sec (Standard)" },
    { value: "120", label: isKm ? "២ នាទី (ពេញបទ)" : "120 sec (Full)" },
    { value: "180", label: isKm ? "៣ នាទី (វែង)" : "180 sec (Extended)" },
  ];

  const loadBatchJobs = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: BatchJobStatusItem[] }>("/jobs/history?limit=25");
      setBatchJobs(res.items.filter((j) => Boolean(j.batch_id)));
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load batch jobs.");
    }
  }, []);

  useEffect(() => {
    loadBatchJobs();
    const timer = setInterval(loadBatchJobs, 4000);
    return () => clearInterval(timer);
  }, [loadBatchJobs]);

  const addItem = () => {
    if (items.length >= 20) {
      pushToast(isKm ? "អតិបរមា 20 បទក្នុងមួយ Batch" : "Maximum 20 tracks per batch.", "error");
      return;
    }
    setItems((prev) => [
      ...prev,
      { id: Math.random().toString(36).slice(2), title: "", prompt: "", duration_seconds: 30, genre: "Khmer Pop" },
    ]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
    setItemErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const submitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    for (const it of items) {
      if (it.prompt.trim().length < 3) {
        errs[it.id] = isKm ? "សូមបញ្ចូលការពណ៌នាយ៉ាងតិច ៣ តួអក្សរ" : "Prompt must be at least 3 characters.";
      } else if (it.duration_seconds < 10 || it.duration_seconds > 300) {
        errs[it.id] = isKm ? "រយៈពេលត្រូវនៅចន្លោះ 10–300 វិនាទី" : "Duration must be 10–300 seconds.";
      }
    }
    setItemErrors(errs);
    if (Object.keys(errs).length > 0) {
      pushToast(isKm ? "សូមពិនិត្យបទដែលមានកំហុសជាមុនសិន" : "Please fix highlighted track validation errors.", "error");
      return;
    }

    setSubmitting(true);
    setBatchErrors([]);
    try {
      const payload = {
        items: items.map((it) => ({
          job_type: "music",
          params: {
            title: it.title.trim() || undefined,
            prompt: it.prompt.trim(),
            duration_seconds: it.duration_seconds,
            genre: it.genre.trim() || undefined,
          },
        })),
      };
      const res = await apiFetch<BatchSubmitResponse>("/jobs/batch", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (res.errors?.length) {
        setBatchErrors(res.errors);
        pushToast(
          isKm
            ? `បានបញ្ជូន ${res.succeeded} បទ • បរាជ័យ ${res.failed} បទ`
            : `Queued ${res.succeeded} tracks (${res.failed} failed validation/credits).`,
          "info"
        );
      } else {
        pushToast(`${t("batch.queuedToast")} (${res.batch_id} • ${res.count})`, "success");
      }
      loadBatchJobs();
    } catch (err: any) {
      pushToast(err.message || t("batch.failedToast"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const cancelJob = async (job: BatchJobStatusItem) => {
    try {
      await apiFetch(`/jobs/${job.job_type}/${job.id}/cancel`, { method: "POST" });
      pushToast(isKm ? "បានបោះបង់ការងារ" : "Batch job cancelled.", "info");
      loadBatchJobs();
    } catch (err: any) {
      pushToast(err.message || "Cancel failed", "error");
    }
  };

  const retryJob = async (job: BatchJobStatusItem) => {
    try {
      await apiFetch(`/jobs/${job.job_type}/${job.id}/retry`, { method: "POST" });
      pushToast(isKm ? "បានដាក់ការងារឡើងវិញ" : "Batch job retried.", "success");
      loadBatchJobs();
    } catch (err: any) {
      pushToast(err.message || "Retry failed", "error");
    }
  };

  return (
    <AppShell>
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 lg:h-full lg:overflow-hidden">
        {/* Left: Full-Height Batch Tracks Builder */}
        <form
          onSubmit={submitBatch}
          className="w-full lg:w-[58%] flex flex-col min-h-0 rounded-xl border border-white/[0.08] bg-[#0D1124]/85 overflow-hidden"
        >
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <h1 className="text-sm font-bold text-[#F5F3FF] flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#A855F7]" />
              <span>{t("batch.title")}</span>
            </h1>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] px-3 text-xs font-semibold text-[#F5F3FF] transition"
            >
              <Plus className="h-3.5 w-3.5 text-[#D8B4FE]" />
              <span>{t("batch.addTrack")}</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-3">
            {batchErrors.length > 0 && (
              <div className="rounded-lg border border-[#F43F5E]/30 bg-[#F43F5E]/10 p-3 space-y-1 text-xs text-[#FDA4AF]">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>{isKm ? "បទខ្លះមិនអាចដាក់ក្នុងជួរបានទេ" : "Some batch items could not be queued:"}</span>
                </div>
                {batchErrors.map((e, i) => (
                  <div key={i}>
                    Track #{e.index + 1}: {e.detail}
                  </div>
                ))}
              </div>
            )}

            {items.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-lg border border-white/[0.08] bg-[#080B1A]/75 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-[#9333EA]/15 border border-[#A855F7]/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#D8B4FE] tabular-nums">
                    {t("batch.trackNumber")} #{idx + 1}
                  </span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-1 rounded-md text-[#FDA4AF] hover:bg-[#F43F5E]/15 transition"
                      aria-label={t("batch.removeAria")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, title: e.target.value } : x))
                      )
                    }
                    placeholder={isKm ? "ចំណងជើងបទ (ស្រេចចិត្ត)" : "Track title (optional)"}
                    className="sm:col-span-5 h-9 rounded-lg border border-white/[0.1] bg-[#0D1124] px-3 text-xs text-[#F5F3FF] placeholder:text-[#6E6891] focus:border-[#A855F7] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={item.prompt}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, prompt: e.target.value } : x))
                      )
                    }
                    placeholder={t("batch.promptPlaceholder")}
                    className="sm:col-span-7 h-9 rounded-lg border border-white/[0.1] bg-[#0D1124] px-3 text-xs text-[#F5F3FF] placeholder:text-[#6E6891] focus:border-[#A855F7] focus:outline-none"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  <StudioSelect
                    label={t("batch.genre")}
                    value={item.genre}
                    onChange={(val) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, genre: val } : x))
                      )
                    }
                    options={genreOptions}
                    triggerClassName="h-9 rounded-lg text-xs"
                    icon={<Music2 className="h-3.5 w-3.5" />}
                  />
                  <StudioSelect
                    label={t("batch.durationSeconds")}
                    value={String(item.duration_seconds)}
                    onChange={(val) =>
                      setItems((prev) =>
                        prev.map((x) =>
                          x.id === item.id ? { ...x, duration_seconds: Number(val) } : x
                        )
                      )
                    }
                    options={durationOptions}
                    triggerClassName="h-9 rounded-lg text-xs"
                    icon={<Clock className="h-3.5 w-3.5" />}
                  />
                </div>

                {itemErrors[item.id] && (
                  <p className="text-xs text-[#FDA4AF] font-medium">{itemErrors[item.id]}</p>
                )}
              </div>
            ))}
          </div>

          <div className="shrink-0 p-4 border-t border-white/[0.06] bg-[#0A0E1F]/90">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex h-9.5 items-center justify-center gap-2 rounded-lg btn-primary font-semibold px-5 text-xs disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {submitting
                  ? t("batch.submitting")
                  : `${t("batch.submitAll")} (${items.length} ${t("batch.tracksUnit")})`}
              </span>
            </button>
          </div>
        </form>

        {/* Right: Full-Height Scrollable Batch Progress Pane */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col rounded-xl border border-white/[0.08] bg-[#0D1124]/85 overflow-hidden">
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
            <h2 className="font-semibold text-xs text-[#F5F3FF]">
              {isKm ? "ស្ថានភាព Batch Jobs" : "Batch Job Progress"} ({batchJobs.length})
            </h2>
            <Link
              href="/library"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#D8B4FE] hover:underline"
            >
              <Disc3 className="h-3.5 w-3.5" />
              <span>{isKm ? "បណ្ណាល័យ" : "Library"}</span>
            </Link>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-2.5">
            {loadError && (
              <div className="rounded-lg border border-[#F43F5E]/30 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FDA4AF]">
                {loadError}
              </div>
            )}

            {batchJobs.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center gap-2 text-xs text-[#8E88AD]">
                <Layers className="h-6 w-6 text-[#6E6891]" />
                <p>
                  {isKm
                    ? "មិនទាន់មាន Batch Jobs នៅឡើយទេ។ បន្ថែមបទខាងឆ្វេង រួចចុចបញ្ជូន។"
                    : "No batch jobs queued yet. Add tracks on the left and submit."}
                </p>
              </div>
            ) : (
              batchJobs.map((j) => (
                <div
                  key={j.id}
                  className="rounded-lg border border-white/[0.07] bg-[#080B1A]/75 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F5F3FF] truncate">{j.title}</span>
                    <StatusBadge status={j.status} progress={j.progress} />
                  </div>
                  {j.error_message && (
                    <p className="text-[11px] text-[#FDA4AF]">{j.error_message}</p>
                  )}
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#8E88AD]">
                    <span className="font-mono truncate">{j.batch_id}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(j.status === "queued" || j.status === "processing") && (
                        <button
                          type="button"
                          onClick={() => cancelJob(j)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#F43F5E]/30 bg-[#F43F5E]/12 px-2 py-0.5 text-[11px] font-medium text-[#FDA4AF] hover:bg-[#F43F5E]/20"
                        >
                          <XCircle className="h-3 w-3" /> {isKm ? "បោះបង់" : "Cancel"}
                        </button>
                      )}
                      {(j.status === "failed" || j.status === "cancelled") && (
                        <button
                          type="button"
                          onClick={() => retryJob(j)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#F5F3FF] hover:border-[#A855F7]/50"
                        >
                          <RotateCcw className="h-3 w-3" /> {isKm ? "ព្យាយាមម្ដងទៀត" : "Retry"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
