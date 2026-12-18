"use client";

import React, { useState } from "react";
import { FolderKanban, Loader2, RotateCcw, Sliders, Music2, XCircle } from "lucide-react";
import { StudioAccordion, StudioSelect } from "@/components/StudioSelect";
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
  selectedEngine?: string;
  onEngineChange?: (v: string) => void;
  instrumentalOnly?: boolean;
  isKm: boolean;
}) {
  const projectOptions = [
    { value: "", label: isKm ? "គម្រោងទូទៅ" : "Default Workspace" },
    ...projects.map((p) => ({
      value: p.id,
      label: p.name || p.title || p.id,
    })),
  ];

  return (
    <StudioAccordion
      title={isKm ? "ការកំណត់បទចម្រៀង" : "Song Settings"}
      summary={`${duration}s · ${bpm} BPM`}
      icon={<Sliders className="h-3.5 w-3.5" />}
      defaultOpen={false}
    >
      <div className="pt-3 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1.5">
              {isKm ? "ចំណងជើងបទ" : "Track Title"}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder={isKm ? "រាត្រីមាត់ទន្លេ..." : "Mekong Midnight..."}
              className="w-full h-9 rounded-lg border border-white/[0.1] bg-[#080B1A] px-3 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#A855F7] focus:outline-none"
            />
          </div>
          <div>
            <StudioSelect
              label={isKm ? "គម្រោងតន្ត្រី" : "Save to Project"}
              value={projectId}
              onChange={onProjectIdChange}
              options={projectOptions}
              triggerClassName="h-9 rounded-lg text-xs"
              icon={<FolderKanban className="h-3.5 w-3.5" />}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1">
              {isKm ? "រយៈពេល (វិនាទី)" : "Duration"}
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
                        ? "border-white/[0.06] bg-[#080B1A] text-[#564F7A] cursor-not-allowed opacity-50"
                        : duration === sec
                          ? "border-[#A855F7]/60 bg-[#9333EA]/20 text-white"
                          : "border-white/[0.08] bg-[#080B1A] text-[#A1A1AA] hover:text-[#FAFAFA]"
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
              className="w-full h-8 rounded-lg border border-white/[0.1] bg-[#080B1A] px-3 text-xs tabular-nums text-[#FAFAFA] focus:border-[#A855F7] focus:outline-none"
            />
          </div>
        </div>
      </div>
    </StudioAccordion>
  );
}

export function GenerateButton({
  submitting,
  disabled,
  isKm,
}: {
  submitting: boolean;
  disabled: boolean;
  estimatedCost?: number;
  isKm: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={submitting || disabled}
      className="w-full h-9 rounded-lg font-semibold text-xs text-white inline-flex items-center justify-center gap-1.5 transition bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:brightness-100"
    >
      {submitting ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{isKm ? "កំពុងបញ្ជូនទៅផលិត..." : "Creating Music..."}</span>
        </>
      ) : (
        <>
          <Music2 className="h-3.5 w-3.5" />
          <span>
            {isKm ? "បង្កើតតន្ត្រី" : "Create Music"}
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
    <div className="rounded-lg border border-[#252D5C] bg-[#121733] p-4 space-y-2.5">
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
