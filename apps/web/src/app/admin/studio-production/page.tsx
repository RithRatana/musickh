"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  AudioWaveform,
  FileText,
  Image as ImageIcon,
  Layers,
  Mic2,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

const PRODUCTION_TOOLS = [
  {
    slug: "music-generator",
    cpKey: "ai_music_generator",
    titleKm: "ការបង្កើតចម្រៀង",
    titleEn: "AI Music Generator",
    studioRoute: "/create",
    jobTypes: ["music", "music_generation"],
    Icon: Sparkles,
  },
  {
    slug: "lyrics",
    cpKey: "lyrics_generator",
    titleKm: "ការបង្កើតទំនុកច្រៀង",
    titleEn: "AI Lyrics Generator",
    studioRoute: "/dashboard/lyrics-studio",
    jobTypes: ["lyrics", "lyrics_generation"],
    Icon: FileText,
  },
  {
    slug: "voice-conversion",
    cpKey: "voice_conversion",
    titleKm: "ការបំម្លែងសម្លេង",
    titleEn: "AI Voice Conversion",
    studioRoute: "/dashboard/voice-conversion",
    jobTypes: ["voice_conversion", "song_conversion"],
    Icon: Mic2,
  },
  {
    slug: "cover",
    cpKey: "music_cover_generator",
    titleKm: "ការបង្កើតគម្របរូបភាព",
    titleEn: "AI Cover Generator",
    studioRoute: "/dashboard/cover-art-studio",
    jobTypes: ["cover", "music_cover"],
    Icon: ImageIcon,
  },
  {
    slug: "stem-separation",
    cpKey: "vocal_separation",
    titleKm: "ការសម្រួលសម្លេង",
    titleEn: "Audio Enhancement & Separation",
    studioRoute: "/separation",
    jobTypes: ["separation", "vocal_separation", "stem_separation"],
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
            <span className="h-10 w-10 rounded-xl bg-[#B026FF]/12 border border-[#B026FF]/25 text-[#B026FF] inline-flex items-center justify-center">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B026FF]">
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
            <div className="text-2xl font-extrabold text-[#D896FF] mt-1.5 tabular-nums">{activeCount}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ឆាប់ៗនេះ / បិទ" : "Coming Soon / Disabled"}</div>
            <div className="text-2xl font-extrabold text-[#FF8CE8] mt-1.5 tabular-nums">
              {comingSoonCount} / {disabledCount}
            </div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ការងារ AI សរុប" : "Total AI Jobs"}</div>
            <div className="text-2xl font-extrabold text-[#B026FF] mt-1.5 tabular-nums">{jobs.length}</div>
          </div>
        </div>

        {/* 5 Tools Grid */}
        <div className="space-y-1.5">
          {PRODUCTION_TOOLS.map((tool, index) => {
            const Icon = tool.Icon;
            const status = getStatus(tool.cpKey);
            const policy = cpConfig?.tools?.[tool.cpKey];
            const toolJobsCount = jobs.filter((j) =>
              tool.jobTypes.some((jt) => (j.job_type || "").toLowerCase().includes(jt)),
            ).length;
            const isSaving = savingKey === tool.cpKey;

            return (
              <div
                key={tool.slug}
                className="admin-panel rounded-lg px-3 py-2 flex flex-col md:flex-row md:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`h-8 w-8 rounded-lg border inline-flex items-center justify-center shrink-0 ${
                      status === "enabled"
                        ? "bg-[#B026FF] border-[#B026FF] text-white"
                        : "bg-[#B026FF]/12 border-[#B026FF]/20 text-[#B026FF]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-[#737373] tabular-nums">0{index + 1}</span>
                      <h2 className="font-bold text-xs text-[#171717] truncate">
                        {isKm ? tool.titleKm : tool.titleEn}
                      </h2>
                    </div>
                    <div className="text-[10px] text-[#737373] mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono">{tool.studioRoute}</span>
                      <span>·</span>
                      <span>{policy?.credit_cost ?? 8} {isKm ? "ក្រេឌីត" : "credits"}</span>
                      <span>·</span>
                      <span>{toolJobsCount} {isKm ? "ការងារ" : "jobs"}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <div className="inline-flex items-center gap-1">
                    {(
                      [
                        { val: "enabled" as const, km: "សកម្ម", en: "Active", cls: "border-[#B026FF]/35 bg-[#B026FF]/15 text-[#D896FF]" },
                        { val: "coming_soon" as const, km: "ឆាប់ៗនេះ", en: "Coming Soon", cls: "border-[#FF2BD6]/35 bg-[#FF2BD6]/15 text-[#FF8CE8]" },
                        { val: "disabled" as const, km: "បិទ", en: "Disabled", cls: "border-[#FF2BD6]/35 bg-[#FF2BD6]/15 text-[#FF8CE8]" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        disabled={!cpConfig || isSaving}
                        onClick={() => void setToolAvailability(tool.cpKey, isKm ? tool.titleKm : tool.titleEn, opt.val)}
                        className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition disabled:opacity-50 ${
                          status === opt.val
                            ? opt.cls
                            : "border-[#E5E7EB] bg-white text-[#737373] hover:text-[#171717]"
                        }`}
                      >
                        {isKm ? opt.km : opt.en}
                      </button>
                    ))}
                  </div>

                  <Link
                    href={`/admin/studio-production/${tool.slug}`}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2 text-[10px] font-semibold text-[#171717] hover:border-[#B026FF]/45 transition"
                  >
                    <span>{isKm ? "គ្រប់គ្រង" : "Manage"}</span>
                    <ArrowUpRight className="h-3 w-3 text-[#B026FF]" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AdminShell>
  );
}
