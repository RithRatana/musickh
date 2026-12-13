"use client";

import React, { useState } from "react";
import { ChevronDown, Coins, FolderKanban, Loader2, RotateCcw, Sliders, Sparkles, XCircle } from "lucide-react";
import { StudioAiProviderSelector } from "@/components/StudioAiProviderSelector";
import { StudioSelect } from "@/components/StudioSelect";
import { StatusBadge } from "@/components/StatusBadge";

const DURATION_PRESETS = [30, 60, 120, 180];

export function AdvancedSettings({
  title,
  onTitleChange,
  projectId,
  onProjectIdChange,
  projects,
  duration,
  onDurationChange,
  maxDurationSeconds = 180,
  bpm,
  onBpmChange,
  selectedEngine,
  onEngineChange,
  instrumentalOnly,
  isKm,
}: {
  title: string;
  onTitleChange: (v: string) => void;
  projectId: string;
  onProjectIdChange: (v: string) => void;
  projects: Array<{ id: string; name?: string; title?: string }>;
  duration: number;
  onDurationChange: (v: number) => void;
  maxDurationSeconds?: number;
  bpm: number;
  onBpmChange: (v: number) => void;
  selectedEngine: string;
  onEngineChange: (v: string) => void;
  instrumentalOnly: boolean;
  isKm: boolean;
}) {
  const [open, setOpen] = useState(false);

  const projectOptions = [
    { value: "", label: isKm ? "គម្រោងទូទៅ" : "Default Workspace" },
    ...projects.map((p) => ({
      value: p.id,
      label: p.name || p.title || p.id,
    })),
  ];

  return (
    <div className="rounded-xl border border-[#252D5C] bg-[#121733] overflow-visible">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-[#FAFAFA] hover:bg-[#192044]/60 rounded-xl transition"
      >
        <span className="flex items-center gap-2">
          <Sliders className="h-3.5 w-3.5 text-[#B026FF]" />
          <span>{isKm ? "ការកំណត់កម្រិតខ្ពស់ និងម៉ាស៊ីន AI" : "Advanced Settings & Engine"}</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-[#9333EA]/15 border border-[#A855F7]/30 px-2 py-0.5 text-[11px] font-semibold text-[#D8B4FE] tabular-nums">
            {duration}s · {bpm} BPM
          </span>
          <ChevronDown className={`h-4 w-4 text-[#A1A1AA] transition-transform ${open ? "rotate-180 text-[#EC4899]" : ""}`} />
        </span>
      </button>

      {open && (
        <div className="px-4 sm:px-5 pb-5 pt-1 space-y-4 border-t border-[#252D5C]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
            <div>
              <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1.5">
                {isKm ? "ចំណងជើងបទ" : "Track Title"}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder={isKm ? "រាត្រីមាត់ទន្លេ..." : "Mekong Midnight..."}
                className="w-full h-[42px] rounded-xl border border-[#252D5C] bg-[#0B0F21] px-3 text-xs text-[#FAFAFA] placeholder:text-[#71717A]"
              />
            </div>
            <div>
              <StudioSelect
                label={isKm ? "គម្រោងតន្ត្រី" : "Save to Project"}
                value={projectId}
                onChange={onProjectIdChange}
                options={projectOptions}
                icon={<FolderKanban className="h-3.5 w-3.5" />}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1">
                {isKm ? "រយៈពេល (វិនាទី)" : "Duration (seconds)"}
              </label>
              <div className="flex gap-1.5">
                {DURATION_PRESETS.map((sec) => {
                  const exceedsMax = sec > maxDurationSeconds;
                  return (
                    <button
                      key={sec}
                      type="button"
                      disabled={exceedsMax}
                      title={
                        exceedsMax
                          ? isKm
                            ? `ដែនកំណត់អតិបរមា៖ ${maxDurationSeconds} វិនាទី`
                            : `Admin limit: max ${maxDurationSeconds}s`
                          : `${sec}s`
                      }
                      onClick={() => onDurationChange(sec)}
                      className={`flex-1 h-8 rounded-lg border text-[11px] font-semibold tabular-nums transition ${
                        exceedsMax
                          ? "border-[#252D5C] bg-[#121733] text-[#564F7A] cursor-not-allowed opacity-50"
                          : duration === sec
                            ? "border-[#B026FF] bg-[#B026FF]/15 text-[#D896FF]"
                            : "border-[#252D5C] bg-[#192044] text-[#A1A1AA] hover:text-[#FAFAFA]"
                      }`}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1">
                {isKm ? "ល្បឿនចង្វាក់ (BPM)" : "Tempo (BPM)"}
              </label>
              <input
                type="number"
                min={40}
                max={220}
                value={bpm}
                onChange={(e) => onBpmChange(Number(e.target.value))}
                className="w-full h-8 rounded-lg border border-[#252D5C] bg-[#0B0F21] px-3 text-xs tabular-nums text-[#FAFAFA]"
              />
            </div>
          </div>

          <StudioAiProviderSelector
            mode="music"
            value={selectedEngine}
            onChange={onEngineChange}
            instrumental={instrumentalOnly}
            language={isKm ? "km" : "en"}
            isKm={isKm}
          />
        </div>
      )}
    </div>
  );
}

export function CreditCostDisplay({
  estimatedCost,
  isKm,
}: {
  estimatedCost: number;
  isKm: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-xs px-1">
      <span className="text-[#A1A1AA]">
        {isKm ? "តម្លៃក្រេឌីតប៉ាន់ស្មាន" : "Estimated generation cost"}
      </span>
      <span className="inline-flex items-center gap-1.5 font-bold tabular-nums text-[#FAFAFA]">
        <Coins className="h-3.5 w-3.5 text-[#B026FF]" />
        <span>
          {estimatedCost} {isKm ? "ក្រេឌីត" : "credits"}
        </span>
      </span>
    </div>
  );
}

export function GenerateButton({
  submitting,
  disabled,
  estimatedCost,
  isKm,
}: {
  submitting: boolean;
  disabled: boolean;
  estimatedCost: number;
  isKm: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={submitting || disabled}
      className="w-full h-11 rounded-xl btn-primary font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-45"
    >
      {submitting ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{isKm ? "កំពុងបញ្ជូនទៅផលិត..." : "Creating Music..."}</span>
        </>
      ) : (
        <>
          <Sparkles className="h-4 w-4" />
          <span>
            {isKm ? `បង្កើតតន្ត្រី (${estimatedCost} ក្រេឌីត)` : `Create Music (${estimatedCost} credits)`}
          </span>
        </>
      )}
    </button>
  );
}

export interface MusicJobItem {
  id: string;
  status: string;
  progress?: number;
  credits_cost?: number;
  prompt?: string;
  error_message?: string;
  created_at?: string;
}

export function GenerationResultCard({
  job,
  onCancel,
  onRetry,
  isKm,
}: {
  job: MusicJobItem;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  isKm: boolean;
}) {
  const canCancel = job.status === "queued" || job.status === "processing";
  const canRetry = job.status === "failed" || job.status === "cancelled";

  return (
    <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <StatusBadge status={job.status} />
            <span className="text-[11px] font-mono text-[#71717A] truncate">
              #{job.id.slice(0, 8)}
            </span>
          </div>
          {job.prompt && (
            <p className="text-xs text-[#D4D4D8] line-clamp-2 mt-1.5 leading-relaxed">
              {job.prompt}
            </p>
          )}
        </div>
        <span className="text-[11px] font-semibold tabular-nums text-[#A1A1AA] shrink-0">
          {job.credits_cost ?? 0} {isKm ? "ក្រេឌីត" : "cr"}
        </span>
      </div>

      {canCancel && (
        <div className="w-full h-1.5 rounded-full bg-[#192044] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#B026FF] to-[#B026FF] transition-all duration-300"
            style={{ width: `${Math.max(12, Math.min(100, job.progress || 18))}%` }}
          />
        </div>
      )}

      {job.error_message && (
        <p className="text-[11px] text-[#FF8CE8] bg-[#FF2BD6]/10 border border-[#FF2BD6]/35 rounded-lg px-2.5 py-1.5">
          {job.error_message}
        </p>
      )}

      <div className="flex items-center justify-between pt-1">
        <span className="text-[10px] text-[#71717A]">
          {job.created_at ? new Date(job.created_at).toLocaleTimeString() : ""}
        </span>
        <div className="flex items-center gap-1.5">
          {canCancel && (
            <button
              type="button"
              onClick={() => onCancel(job.id)}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-2.5 text-[11px] font-semibold text-[#FF8CE8] hover:bg-[#FF2BD6]/20 transition"
            >
              <XCircle className="h-3 w-3" />
              <span>{isKm ? "បោះបង់" : "Cancel"}</span>
            </button>
          )}
          {canRetry && (
            <button
              type="button"
              onClick={() => onRetry(job.id)}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#252D5C] bg-[#192044] px-2.5 text-[11px] font-semibold text-[#FAFAFA] hover:border-[#B026FF]/40 transition"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{isKm ? "ព្យាយាមម្ដងទៀត" : "Retry"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
