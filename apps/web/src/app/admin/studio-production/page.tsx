"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  AudioWaveform,
  FileText,
  Layers,
  Mic2,
  Music2,
  Plus,
  RefreshCw,
  Sliders,
  Video,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

const PRODUCTION_TOOLS = [
  {
    group: "CREATE",
    slug: "ai-music",
    cpKey: "ai_music_generator",
    titleKm: "ការបង្កើតចម្រៀង",
    titleEn: "AI Music Generator",
    studioRoute: "/create",
    jobTypes: ["music", "music_generation"],
    provider: "ACE-Step / External",
    Icon: Music2,
  },
  {
    group: "CREATE",
    slug: "ai-cover",
    cpKey: "voice_conversion",
    titleKm: "បំប្លែងចម្រៀង AI",
    titleEn: "AI Song Cover",
    studioRoute: "/dashboard/voice-conversion",
    jobTypes: ["voice_conversion", "song_conversion"],
    provider: "Demucs + RVC / SoulX-SVC",
    Icon: Mic2,
  },
  {
    group: "CREATE",
    slug: "ai-lyrics",
    cpKey: "lyrics_generator",
    titleKm: "ការបង្កើតទំនុកច្រៀង",
    titleEn: "AI Lyrics Generator",
    studioRoute: "/dashboard/lyrics-studio",
    jobTypes: ["lyrics", "lyrics_generation"],
    provider: "External LLM",
    Icon: FileText,
  },
  {
    group: "CREATE",
    slug: "ai-video",
    cpKey: "music_cover_generator",
    titleKm: "វីដេអូ AI",
    titleEn: "AI Video",
    studioRoute: "/dashboard/ai-video",
    jobTypes: ["video", "ai_video"],
    provider: "External Video AI",
    Icon: Video,
  },
  {
    group: "AUDIO TOOLS",
    slug: "stem-splitter",
    cpKey: "vocal_separation",
    titleKm: "ឧបករណ៍បំបែកសម្លេង",
    titleEn: "Stem Splitter",
    studioRoute: "/separation",
    jobTypes: ["separation", "vocal_separation", "stem_separation"],
    provider: "Demucs",
    Icon: AudioWaveform,
  },
  {
    group: "AUDIO TOOLS",
    slug: "mix-master",
    cpKey: "audio_enhancer",
    titleKm: "លាយ និង សម្រួលសំឡេង",
    titleEn: "Mix & Master",
    studioRoute: "/mixing-mastering",
    jobTypes: ["mix_master", "audio_enhance"],
    provider: "FFmpeg DSP",
    Icon: Layers,
  },
  {
    group: "AUDIO TOOLS",
    slug: "bpm-key",
    cpKey: "audio_converter",
    titleKm: "ចង្វាក់ & តុងភ្លេង",
    titleEn: "BPM & Key",
    studioRoute: "/bpm-key",
    jobTypes: ["bpm_key"],
    provider: "DSP",
    Icon: Activity,
  },
  {
    group: "AUDIO TOOLS",
    slug: "pitch-speed",
    cpKey: "audio_converter",
    titleKm: "កម្ពស់សំឡេង និង ល្បឿន",
    titleEn: "Pitch & Speed",
    studioRoute: "/pitch-speed",
    jobTypes: ["pitch_speed"],
    provider: "DSP",
    Icon: Sliders,
  },
  {
    group: "AUDIO TOOLS",
    slug: "audio-converter",
    cpKey: "audio_converter",
    titleKm: "បម្លែងឯកសារសំឡេង",
    titleEn: "Audio Converter",
    studioRoute: "/convert-audio",
    jobTypes: ["audio_converter"],
    provider: "FFmpeg",
    Icon: AudioWaveform,
  },
] as const;

export default function AdminStudioProductionOverviewPage() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [cpConfig, setCpConfig] = useState<any | null>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cpRes, jobsRes] = await Promise.all([
        apiFetch<any>("/admin/control-plane/config"),
        apiFetch<{ items: any[] }>("/admin/jobs?page_size=50").catch(() => ({ items: [] })),
      ]);
      setCpConfig(cpRes?.config || null);
      setJobs(jobsRes.items || []);
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចផ្ទុកទិន្នន័យបានទេ" : "Failed to load tools"), "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const setToolAvailability = async (
    cpKey: string,
    label: string,
    availability: "enabled" | "coming_soon" | "disabled",
  ) => {
    if (!cpConfig) return;
    setSavingKey(cpKey);
    try {
      const nextConfig = {
        ...cpConfig,
        tools: {
          ...(cpConfig.tools || {}),
          [cpKey]: {
            ...(cpConfig.tools?.[cpKey] || {}),
            availability,
            enabled: availability === "enabled",
            maintenance: availability === "disabled",
          },
        },
      };
      const res = await apiFetch<any>("/admin/control-plane/config", {
        method: "PUT",
        body: JSON.stringify({
          config: nextConfig,
          reason: `Admin set ${cpKey} to ${availability} from Studio Production Overview`,
        }),
      });
      setCpConfig(res?.config || nextConfig);
      pushToast(`${label} → ${availability === "enabled" ? (isKm ? "សកម្ម" : "Active") : availability === "coming_soon" ? (isKm ? "ឆាប់ៗនេះ" : "Coming Soon") : (isKm ? "បិទ" : "Disabled")}`, "success");
    } catch (err: any) {
      pushToast(err.message || (isKm ? "កែប្រែបរាជ័យ" : "Update failed"), "error");
    } finally {
      setSavingKey(null);
    }
  };

  const getStatus = (cpKey: string): "enabled" | "coming_soon" | "disabled" => {
    const p = cpConfig?.tools?.[cpKey];
    if (!p) return "coming_soon";
    return p.availability || (p.enabled ? "enabled" : "coming_soon");
  };

  const activeCount = PRODUCTION_TOOLS.filter((t) => getStatus(t.cpKey) === "enabled").length;
  const comingSoonCount = PRODUCTION_TOOLS.filter((t) => getStatus(t.cpKey) === "coming_soon").length;
  const disabledCount = PRODUCTION_TOOLS.filter((t) => getStatus(t.cpKey) === "disabled").length;

  return (
    <AdminShell>
        <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
                {isKm ? "ការគ្រប់គ្រងស្ទូឌីយោផលិតចម្រៀង" : "Studio Production Management"}
              </p>
              <h1 className="text-xl font-bold text-[#171717]">
                {isKm ? "ទិដ្ឋភាពទូទៅឧបករណ៍ផលិតចម្រៀងទាំង ៥" : "Studio Production Tools Overview"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#171717] hover:bg-[#FAFAFA] transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
            </button>
            <Link
              href="/admin/studio-management/navigation"
              className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isKm ? "បន្ថែម Tool ថ្មី" : "Add New Tool"}</span>
            </Link>
          </div>
        </div>

        {/* KPI Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ឧបករណ៍សរុប" : "Total Tools"}</div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">{PRODUCTION_TOOLS.length}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "កំពុងសកម្ម" : "Active"}</div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">{activeCount}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ឆាប់ៗនេះ / បិទ" : "Coming Soon / Disabled"}</div>
            <div className="text-2xl font-extrabold text-rose-500 mt-1.5 tabular-nums">
              {comingSoonCount} / {disabledCount}
            </div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ការងារ AI សរុប" : "Total AI Jobs"}</div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">{jobs.length}</div>
          </div>
        </div>

        <section className="admin-panel overflow-hidden rounded-xl border border-[var(--vc-border)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-xs">
              <thead className="border-b border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[10px] uppercase tracking-wider text-[var(--vc-muted)]">
                <tr>
                  <th className="px-3 py-2.5">Group</th>
                  <th className="px-3 py-2.5">Studio Tool</th>
                  <th className="px-3 py-2.5">Studio Route</th>
                  <th className="px-3 py-2.5">Credit Cost</th>
                  <th className="px-3 py-2.5">Provider / Engine</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vc-border)]">
                {PRODUCTION_TOOLS.map((tool) => {
                  const status = getStatus(tool.cpKey);
                  const policy = cpConfig?.tools?.[tool.cpKey];
                  const isSaving = savingKey === tool.cpKey;
                  return (
                    <tr key={tool.slug} className="hover:bg-[var(--vc-hover)]">
                      <td className="px-3 py-2 font-semibold text-[var(--vc-muted)]">{tool.group}</td>
                      <td className="px-3 py-2 font-bold text-[#171717]">{isKm ? tool.titleKm : tool.titleEn}</td>
                      <td className="px-3 py-2 font-mono text-[10px] text-[var(--vc-muted)]">{tool.studioRoute}</td>
                      <td className="px-3 py-2 tabular-nums">{policy?.credit_cost ?? 0}</td>
                      <td className="px-3 py-2 text-[11px]">{tool.provider}</td>
                      <td className="px-3 py-2">
                        <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${status === "enabled" ? "bg-emerald-500/15 text-emerald-600" : status === "disabled" ? "bg-rose-500/15 text-rose-600" : "bg-amber-500/15 text-amber-600"}`}>
                          {status}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={!cpConfig || isSaving}
                            onClick={() => void setToolAvailability(tool.cpKey, isKm ? tool.titleKm : tool.titleEn, status === "enabled" ? "disabled" : "enabled")}
                            className="rounded-md border border-[var(--vc-border)] px-2 py-1 text-[10px] font-semibold"
                          >
                            {status === "enabled" ? "Disable" : "Enable"}
                          </button>
                          <Link
                            href={`/studio-production-tools/${tool.slug}`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--vc-border)] px-2 text-[10px] font-semibold"
                          >
                            Manage <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
