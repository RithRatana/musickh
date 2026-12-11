"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Disc3, Layers, Plus, RotateCcw, Sparkles, Trash2, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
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
      genre: "Ballad",
    },
  ]);
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [batchErrors, setBatchErrors] = useState<{ index: number; detail: string }[]>([]);
  const [batchJobs, setBatchJobs] = useState<BatchJobStatusItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      { id: Math.random().toString(36).slice(2), title: "", prompt: "", duration_seconds: 30, genre: "Pop" },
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
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2.5 text-[#171717]">
                <span className="h-9 w-9 rounded-xl bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] inline-flex items-center justify-center">
                  <Layers className="h-5 w-5" />
                </span>
                <span>{t("batch.title")}</span>
              </h1>
              <p className="text-sm text-[#737373] mt-1">{t("batch.subtitle")}</p>
            </div>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg btn-secondary px-4 text-xs font-semibold"
            >
              <Plus className="h-4 w-4 text-[#B026FF]" /> {t("batch.addTrack")}
            </button>
          </div>

          {batchErrors.length > 0 && (
            <div className="rounded-xl border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 p-4 space-y-1 text-xs text-[#FF2BD6]">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4" />
                <span>{isKm ? "បទខ្លះមិនអាចដាក់ក្នុងជួរបានទេ" : "Some batch items could not be queued:"}</span>
              </div>
              {batchErrors.map((e, i) => (
                <div key={i}>
                  Track #{e.index + 1}: {e.detail}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={submitBatch} className="space-y-4">
            {items.map((item, idx) => (
              <div key={item.id} className="studio-panel rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#B026FF] tabular-nums">
                    {t("batch.trackNumber")} #{idx + 1}
                  </span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-1.5 rounded-lg text-[#FF2BD6] hover:bg-[#FF2BD6]/14 transition"
                      aria-label={t("batch.removeAria")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={item.title}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) => (x.id === item.id ? { ...x, title: e.target.value } : x))
                    )
                  }
                  placeholder={isKm ? "ចំណងជើងបទ (ស្រេចចិត្ត)" : "Track title (optional)"}
                  className="w-full rounded-lg studio-input px-3.5 py-2 text-sm"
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
                  className="w-full rounded-lg studio-input px-3.5 py-2.5 text-sm"
                />

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#737373] mb-1">
                      {t("batch.genre")}
                    </label>
                    <input
                      type="text"
                      value={item.genre}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, genre: e.target.value } : x))
                        )
                      }
                      placeholder={t("batch.genre")}
                      className="w-full rounded-lg studio-input px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#737373] mb-1">
                      {t("batch.durationSeconds")}
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={300}
                      value={item.duration_seconds}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id ? { ...x, duration_seconds: Number(e.target.value) } : x
                          )
                        )
                      }
                      className="w-full rounded-lg studio-input px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>

                {itemErrors[item.id] && (
                  <p className="text-xs text-[#FF2BD6] font-medium">{itemErrors[item.id]}</p>
                )}
              </div>
            ))}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 items-center gap-2 rounded-lg btn-primary font-semibold px-6 text-sm disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {submitting
                  ? t("batch.submitting")
                  : `${t("batch.submitAll")} (${items.length} ${t("batch.tracksUnit")})`}
              </span>
            </button>
          </form>
        </div>

        {/* Live Per-Job Batch Progress Panel */}
        <div className="lg:col-span-5 studio-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-[#171717]">
              {isKm ? "ស្ថានភាព Batch Jobs" : "Batch Job Progress"} ({batchJobs.length})
            </h2>
            <Link
              href="/library"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B026FF] hover:underline"
            >
              <Disc3 className="h-3.5 w-3.5" />
              <span>{isKm ? "បណ្ណាល័យ" : "Library"}</span>
            </Link>
          </div>

          {loadError && (
            <div className="rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-3 py-2 text-xs text-[#FF2BD6]">
              {loadError}
            </div>
          )}

          {batchJobs.length === 0 ? (
            <p className="text-xs text-[#737373] py-6 text-center">
              {isKm
                ? "មិនទាន់មាន Batch Jobs នៅឡើយទេ។ បន្ថែមបទខាងឆ្វេង រួចចុចបញ្ជូន។"
                : "No batch jobs queued yet. Add tracks on the left and submit."}
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto studio-scroll pr-1">
              {batchJobs.map((j) => (
                <div
                  key={j.id}
                  className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#171717] truncate">{j.title}</span>
                    <StatusBadge status={j.status} progress={j.progress} />
                  </div>
                  {j.error_message && (
                    <p className="text-[11px] text-[#FF2BD6]">{j.error_message}</p>
                  )}
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#737373]">
                    <span className="font-mono truncate">{j.batch_id}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(j.status === "queued" || j.status === "processing") && (
                        <button
                          type="button"
                          onClick={() => cancelJob(j)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-2 py-0.5 text-[11px] font-semibold text-[#FF2BD6] hover:bg-[#FF2BD6]/14"
                        >
                          <XCircle className="h-3 w-3" /> {isKm ? "បោះបង់" : "Cancel"}
                        </button>
                      )}
                      {(j.status === "failed" || j.status === "cancelled") && (
                        <button
                          type="button"
                          onClick={() => retryJob(j)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#171717] hover:border-[#B026FF]/40 hover:text-[#B026FF]"
                        >
                          <RotateCcw className="h-3 w-3" /> {isKm ? "ព្យាយាមម្ដងទៀត" : "Retry"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
