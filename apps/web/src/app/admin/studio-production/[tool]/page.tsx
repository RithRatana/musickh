"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  AudioWaveform,
  CheckCircle2,
  Coins,
  Cpu,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Mic2,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminSelect } from "@/components/AdminSelect";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

interface StudioToolMeta {
  slug: string;
  cpKey: string;
  titleKm: string;
  titleEn: string;
  descKm: string;
  descEn: string;
  studioRoute: string;
  engineTypeKm: string;
  engineTypeEn: string;
  engineConfigHref: string;
  jobTypes: string[];
  Icon: React.ComponentType<{ className?: string }>;
}

const STUDIO_PRODUCTION_TOOLS: Record<string, StudioToolMeta> = {
  "music-generator": {
    slug: "music-generator",
    cpKey: "ai_music_generator",
    titleKm: "ការបង្កើតចម្រៀង",
    titleEn: "AI Music Generator",
    descKm: "គ្រប់គ្រងការបង្កើតបទចម្រៀង AI, តម្លៃក្រេឌីត, សិទ្ធិប្រើប្រាស់ និងជួរការងារ",
    descEn: "Manage AI Music Generation availability, credit cost, access control, and jobs",
    studioRoute: "/create",
    engineTypeKm: "AI Music Engine (ACE-Step / Lyria / External)",
    engineTypeEn: "AI Music Engine (ACE-Step / Lyria / External)",
    engineConfigHref: "/admin/music-engines/management",
    jobTypes: ["music", "music_generation"],
    Icon: Sparkles,
  },
  lyrics: {
    slug: "lyrics",
    cpKey: "lyrics_generator",
    titleKm: "ការបង្កើតទំនុកច្រៀង",
    titleEn: "AI Lyrics Generator",
    descKm: "គ្រប់គ្រងឧបករណ៍សរសេរទំនុកច្រៀង AI (ភាសាខ្មែរ/អង់គ្លេស), ក្រេឌីត និងសិទ្ធិប្រើប្រាស់",
    descEn: "Manage AI Lyrics Generator availability, credits, and access control",
    studioRoute: "/dashboard/lyrics-studio",
    engineTypeKm: "AI Language Model (Gemini / OpenAI / Claude)",
    engineTypeEn: "AI Language Model (Gemini / OpenAI / Claude)",
    engineConfigHref: "/admin/ai-management/providers",
    jobTypes: ["lyrics", "lyrics_generation"],
    Icon: FileText,
  },
  "voice-conversion": {
    slug: "voice-conversion",
    cpKey: "voice_conversion",
    titleKm: "ការបំម្លែងសម្លេង",
    titleEn: "AI Voice Conversion",
    descKm: "គ្រប់គ្រងមុខងារបម្លែងសំឡេង A → B, គំរូសំឡេង RVC, GPU Worker និងការងារបម្លែង",
    descEn: "Manage Voice Conversion A → B, RVC voice models, GPU worker, and conversion jobs",
    studioRoute: "/dashboard/voice-conversion",
    engineTypeKm: "GPU Audio Pipeline (Demucs + RVC v2 / SoulX-SVC)",
    engineTypeEn: "GPU Audio Pipeline (Demucs + RVC v2 / SoulX-SVC)",
    engineConfigHref: "/admin/infrastructure/gpu-workers",
    jobTypes: ["voice_conversion", "song_conversion"],
    Icon: Mic2,
  },
  cover: {
    slug: "cover",
    cpKey: "music_cover_generator",
    titleKm: "ការបង្កើតគម្របរូបភាព",
    titleEn: "AI Cover Art Generator",
    descKm: "គ្រប់គ្រងឧបករណ៍បង្កើតរូបភាពគម្របបទចម្រៀង, ក្រេឌីត និងសិទ្ធិប្រើប្រាស់",
    descEn: "Manage AI Cover Art Generator availability, credits, and access control",
    studioRoute: "/dashboard/cover-art-studio",
    engineTypeKm: "Image Generation & Studio Cover Canvas",
    engineTypeEn: "Image Generation & Studio Cover Canvas",
    engineConfigHref: "/admin/ai-management/providers",
    jobTypes: ["cover", "music_cover"],
    Icon: ImageIcon,
  },
  "stem-separation": {
    slug: "stem-separation",
    cpKey: "vocal_separation",
    titleKm: "ការសម្រួលសម្លេង",
    titleEn: "Audio Enhancement & Separation",
    descKm: "គ្រប់គ្រងមុខងារបំបែកសំឡេងច្រៀង/ភ្លេងសុទ្ធ (Demucs) និងការសម្រួលគុណភាពសំឡេង",
    descEn: "Manage Vocal/Stem Separation (Demucs) and audio enhancement jobs",
    studioRoute: "/separation",
    jobTypes: ["separation", "vocal_separation", "stem_separation", "audio_enhance"],
    engineTypeKm: "GPU Demucs + FFmpeg Mastering DSP",
    engineTypeEn: "GPU Demucs + FFmpeg Mastering DSP",
    engineConfigHref: "/admin/infrastructure/gpu-workers",
    Icon: AudioWaveform,
  },
};

export default function AdminStudioProductionToolPage() {
  const params = useParams<{ tool: string }>();
  const toolSlug = params?.tool || "voice-conversion";
  const meta = STUDIO_PRODUCTION_TOOLS[toolSlug] || STUDIO_PRODUCTION_TOOLS["voice-conversion"];
  const ToolIcon = meta.Icon;

  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  // Control plane policy state
  const [cpConfig, setCpConfig] = useState<any | null>(null);
  const [availability, setAvailability] = useState<"enabled" | "coming_soon" | "disabled">("coming_soon");
  const [creditCost, setCreditCost] = useState<number>(8);
  const [maxDuration, setMaxDuration] = useState<number>(300);
  const [defaultEngine, setDefaultEngine] = useState<string>("ace-step-local");
  const [allowedRoles, setAllowedRoles] = useState<string[]>(["user", "admin"]);
  const [changeReason, setChangeReason] = useState("");
  const [saving, setSaving] = useState(false);

  // Runtime & jobs state
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any | null>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [jobFilter, setJobFilter] = useState<"all" | "active" | "completed" | "failed">("all");
  const [voiceModels, setVoiceModels] = useState<any[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cpRes, ovRes, jobsRes, vmRes] = await Promise.all([
        apiFetch<any>("/admin/control-plane/config"),
        apiFetch<any>("/admin/overview").catch(() => null),
        apiFetch<{ items: any[] }>("/admin/jobs?page_size=50").catch(() => ({ items: [] })),
        meta.slug === "voice-conversion"
          ? apiFetch<{ items: any[] }>("/admin/voice-models").catch(() => ({ items: [] }))
          : Promise.resolve({ items: [] }),
      ]);
      const cfg = cpRes?.config || null;
      setCpConfig(cfg);
      setOverview(ovRes);
      const policy = cfg?.tools?.[meta.cpKey];
      if (policy) {
        setAvailability(policy.availability || (policy.enabled ? "enabled" : "coming_soon"));
        setCreditCost(Number(policy.credit_cost ?? 8));
        setMaxDuration(Number(policy.max_duration_seconds ?? 300));
        setDefaultEngine(policy.default_engine || "ace-step-local");
        setAllowedRoles(Array.isArray(policy.allowed_roles) && policy.allowed_roles.length ? policy.allowed_roles : ["user", "admin"]);
      }
      const allJobs = jobsRes.items || [];
      setJobs(
        allJobs.filter((j) =>
          meta.jobTypes.some((jt) => (j.job_type || "").toLowerCase().includes(jt)),
        ),
      );
      setVoiceModels(vmRes.items || []);
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចផ្ទុកទិន្នន័យបានទេ" : "Failed to load tool settings"), "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, meta.cpKey, meta.jobTypes, meta.slug, pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleRole = (role: "user" | "admin") => {
    setAllowedRoles((prev) => {
      if (prev.includes(role)) {
        const next = prev.filter((r) => r !== role);
        return next.length > 0 ? next : ["admin"];
      }
      return [...prev, role];
    });
  };

  const saveToolPolicy = async (nextAvailability?: "enabled" | "coming_soon" | "disabled") => {
    if (!cpConfig) return;
    const targetStatus = nextAvailability ?? availability;
    setSaving(true);
    try {
      const nextConfig = {
        ...cpConfig,
        tools: {
          ...(cpConfig.tools || {}),
          [meta.cpKey]: {
            ...(cpConfig.tools?.[meta.cpKey] || {}),
            availability: targetStatus,
            enabled: targetStatus === "enabled",
            maintenance: targetStatus === "disabled",
            credit_cost: creditCost,
            max_duration_seconds: maxDuration,
            default_engine: defaultEngine.trim() || "ace-step-local",
            allowed_roles: allowedRoles,
          },
        },
      };
      const res = await apiFetch<any>("/admin/control-plane/config", {
        method: "PUT",
        body: JSON.stringify({
          config: nextConfig,
          reason: changeReason.trim().length >= 3
            ? changeReason.trim()
            : `Admin updated ${meta.cpKey} (${targetStatus})`,
        }),
      });
      setCpConfig(res?.config || nextConfig);
      setAvailability(targetStatus);
      setChangeReason("");
      pushToast(
        isKm ? `បានរក្សាទុកការកំណត់ "${meta.titleKm}" ជោគជ័យ` : `Saved "${meta.titleEn}" settings`,
        "success",
      );
    } catch (err: any) {
      pushToast(err.message || (isKm ? "រក្សាទុកបរាជ័យ" : "Save failed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const updateVoiceModelStatus = async (id: string, nextStatus: string) => {
    try {
      await apiFetch(`/admin/voice-models/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      pushToast(isKm ? "បានប្ដូរស្ថានភាពគំរូសំឡេង" : "Voice model status updated", "success");
      void loadData();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  const cancelJob = async (jobId: string) => {
    try {
      await apiFetch(`/admin/jobs/${jobId}/cancel`, { method: "POST" });
      pushToast(isKm ? "បានបោះបង់ការងារជោគជ័យ" : "Job cancelled", "info");
      void loadData();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "ការបោះបង់បរាជ័យ" : "Cancel failed"), "error");
    }
  };

  const activeJobsCount = useMemo(
    () => jobs.filter((j) => j.status === "queued" || j.status === "processing").length,
    [jobs],
  );
  const completedJobsCount = useMemo(
    () => jobs.filter((j) => j.status === "completed").length,
    [jobs],
  );
  const failedJobsCount = useMemo(
    () => jobs.filter((j) => j.status === "failed").length,
    [jobs],
  );
  const successRate = jobs.length > 0 ? Math.round((completedJobsCount / jobs.length) * 100) : null;

  const filteredJobs = useMemo(() => {
    if (jobFilter === "active") return jobs.filter((j) => j.status === "queued" || j.status === "processing");
    if (jobFilter === "completed") return jobs.filter((j) => j.status === "completed");
    if (jobFilter === "failed") return jobs.filter((j) => j.status === "failed");
    return jobs;
  }, [jobFilter, jobs]);

  const infra = overview?.infrastructure;
  const gpuOnline = Boolean(infra && !infra.is_mock_mode && infra.gpu_worker?.online);

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-[#FFF5FA] border border-[#EC168C]/25 text-[#EC168C] inline-flex items-center justify-center shrink-0">
              <ToolIcon className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link
                  href="/admin/studio-production"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EC168C] hover:underline"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>{isKm ? "ទិដ្ឋភាពទូទៅស្ទូឌីយោផលិតចម្រៀង" : "Studio Production Overview"}</span>
                </Link>
              </div>
              <h1 className="text-xl font-bold text-[#171717] mt-0.5">
                {isKm ? meta.titleKm : meta.titleEn}
              </h1>
              <p className="text-xs text-[#737373] mt-0.5">{isKm ? meta.descKm : meta.descEn}</p>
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
          </div>
        </div>

        {/* SECTION 1: 4 Real KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "ស្ថានភាពបច្ចុប្បន្ន" : "Current Status"}</span>
              <Activity className="h-4 w-4 text-[#EC168C]" />
            </div>
            <div className="mt-2">
              <span
                className={`inline-flex rounded-md border px-2.5 py-0.5 text-xs font-bold ${
                  availability === "enabled"
                    ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-400"
                    : availability === "coming_soon"
                    ? "border-amber-500/35 bg-amber-500/15 text-amber-400"
                    : "border-rose-500/35 bg-rose-500/15 text-rose-400"
                }`}
              >
                {availability === "enabled"
                  ? isKm ? "សកម្ម" : "Active"
                  : availability === "coming_soon"
                  ? isKm ? "ឆាប់ៗនេះ" : "Coming Soon"
                  : isKm ? "បិទថែទាំ" : "Disabled"}
              </span>
            </div>
            <div className="text-[11px] text-[#737373] mt-1.5 font-mono truncate">{meta.studioRoute}</div>
          </div>

          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "ការងារសរុប" : "Total Jobs"}</span>
              <Cpu className="h-4 w-4 text-[#00B8CC]" />
            </div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">{jobs.length}</div>
            <div className="text-[11px] text-[#737373] mt-1">
              {activeJobsCount} {isKm ? "កំពុងរត់" : "active"} · {failedJobsCount} {isKm ? "បរាជ័យ" : "failed"}
            </div>
          </div>

          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "អត្រាជោគជ័យ" : "Success Rate"}</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">
              {successRate !== null ? `${successRate}%` : "—"}
            </div>
            <div className="text-[11px] text-[#737373] mt-1">
              {completedJobsCount} {isKm ? "បានបញ្ចប់" : "completed"}
            </div>
          </div>

          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "តម្លៃក្រេឌីត" : "Credit Cost"}</span>
              <Coins className="h-4 w-4 text-[#EC168C]" />
            </div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">
              {creditCost} <span className="text-xs font-semibold text-[#737373]">{isKm ? "ក្រេឌីត" : "cr"}</span>
            </div>
            <div className="text-[11px] text-[#737373] mt-1">
              {isKm ? `អតិបរមា ${maxDuration} វិនាទី` : `Max ${maxDuration}s`}
            </div>
          </div>
        </div>

        {/* SECTION 2 + 3: Policy Controls (Left) & Runtime/Engine Health (Right) */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Policy & Access Control */}
          <section className="lg:col-span-8 admin-panel rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
              <div>
                <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-[#EC168C]" />
                  <span>{isKm ? "ការគ្រប់គ្រងការបើកប្រើ និងគោលការណ៍" : "Availability, Limits & Access Policy"}</span>
                </h2>
                <p className="text-[11px] text-[#737373] mt-0.5">
                  {isKm ? "រាល់ការកែប្រែនឹងបង្ហាញលើ Studio ភ្លាមៗ និងមានកំណត់ត្រា Audit" : "Changes sync immediately to Studio with full audit logging"}
                </p>
              </div>

              <div className="inline-flex items-center gap-1.5">
                {(
                  [
                    { val: "enabled" as const, km: "សកម្ម", en: "Active", cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-400" },
                    { val: "coming_soon" as const, km: "ឆាប់ៗនេះ", en: "Coming Soon", cls: "border-amber-500/40 bg-amber-500/15 text-amber-400" },
                    { val: "disabled" as const, km: "បិទថែទាំ", en: "Disabled", cls: "border-rose-500/40 bg-rose-500/15 text-rose-400" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    disabled={saving || !cpConfig}
                    onClick={() => void saveToolPolicy(opt.val)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                      availability === opt.val
                        ? opt.cls
                        : "border-[#E5E7EB] bg-white text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    {isKm ? opt.km : opt.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1.5">
                  {isKm ? "តម្លៃក្រេឌីត / ការងារ" : "Credits per Job"}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={creditCost}
                  onChange={(e) => setCreditCost(Number(e.target.value))}
                  className="w-full h-9.5 rounded-lg admin-input px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1.5">
                  {isKm ? "រយៈពេលអតិបរមា (វិនាទី)" : "Max Duration (sec)"}
                </label>
                <input
                  type="number"
                  min={10}
                  max={3600}
                  value={maxDuration}
                  onChange={(e) => setMaxDuration(Number(e.target.value))}
                  className="w-full h-9.5 rounded-lg admin-input px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1.5">
                  {isKm ? "AI Engine លំនាំដើមសម្រាប់ Studio" : "Default Studio Engine"}
                </label>
                {meta.slug === "voice-conversion" ? (
                  <AdminSelect
                    size="md"
                    minMenuWidth={240}
                    value={defaultEngine}
                    ariaLabel={isKm ? "AI Engine លំនាំដើមសម្រាប់ Studio" : "Default Studio Engine"}
                    onChange={(next) => setDefaultEngine(next)}
                    options={[
                      {
                        value: "hybrid",
                        label: isKm ? "Hybrid (ទាំង A + B)" : "Hybrid (A + B)",
                        badge: isKm ? "ណែនាំ" : "Recommended",
                        badgeTone: "ok",
                        dot: "bg-[#EC168C]",
                      },
                      {
                        value: "soulx-singer-svc",
                        label: isKm ? "SoulX-SVC (15s+)" : "SoulX-SVC (15s+)",
                        dot: "bg-[#00B8CC]",
                      },
                      {
                        value: "rvc-v2",
                        label: isKm ? "RVC v2 (.pth)" : "RVC v2 (.pth)",
                        dot: "bg-emerald-400",
                      },
                    ]}
                  />
                ) : (
                  <input
                    type="text"
                    value={defaultEngine}
                    onChange={(e) => setDefaultEngine(e.target.value)}
                    className="w-full h-9.5 rounded-lg admin-input px-3 text-xs font-mono"
                  />
                )}
              </div>
            </div>

            {/* Allowed Roles */}
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
                <ShieldCheck className="h-4 w-4 text-[#00B8CC]" />
                <span>{isKm ? "សិទ្ធិអ្នកប្រើប្រាស់ដែលអាចប្រើ Tool នេះ" : "Allowed Roles"}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#737373]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowedRoles.includes("user")}
                    onChange={() => toggleRole("user")}
                    className="accent-[#EC168C]"
                  />
                  <span>{isKm ? "អ្នកប្រើទូទៅ (Customer / User)" : "Regular Users (user)"}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowedRoles.includes("admin")}
                    onChange={() => toggleRole("admin")}
                    className="accent-[#EC168C]"
                  />
                  <span>{isKm ? "អ្នកគ្រប់គ្រង (Admin — សម្រាប់សាកល្បង)" : "Administrators (admin)"}</span>
                </label>
              </div>
            </div>

            {/* Audit Reason + Save */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <input
                type="text"
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                placeholder={isKm ? "មូលហេតុនៃការកែប្រែ (ជម្រើសបន្ថែមសម្រាប់ Audit)..." : "Optional change reason for audit log..."}
                className="flex-1 h-9.5 rounded-lg admin-input px-3 text-xs"
              />
              <button
                type="button"
                disabled={saving || !cpConfig}
                onClick={() => void saveToolPolicy()}
                className="btn-primary inline-flex h-9.5 items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-semibold disabled:opacity-50 shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុកការកំណត់" : "Save Settings"}</span>
              </button>
            </div>
          </section>

          {/* Runtime & Engine Health */}
          <section className="lg:col-span-4 admin-panel rounded-xl p-5 space-y-4">
            <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2 pb-3 border-b border-[#E5E7EB]">
              <Cpu className="h-4 w-4 text-[#00B8CC]" />
              <span>{isKm ? "ស្ថានភាព Engine & GPU" : "Engine & GPU Health"}</span>
            </h2>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3">
                <div className="text-[11px] text-[#737373]">{isKm ? "ប្រភេទ AI Engine" : "Engine Stack"}</div>
                <div className="font-semibold text-[#171717] mt-0.5">
                  {isKm ? meta.engineTypeKm : meta.engineTypeEn}
                </div>
              </div>

              <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#737373]">Queue (Redis)</span>
                  <span className={`font-semibold ${infra?.redis_online ? "text-emerald-400" : "text-rose-400"}`}>
                    {infra?.redis_online ? "Online" : "Offline"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#737373]">GPU Worker</span>
                  <span className={`font-semibold ${gpuOnline ? "text-emerald-400" : "text-amber-400"}`}>
                    {gpuOnline ? "Online" : isKm ? "មិនទាន់ភ្ជាប់" : "Not Connected"}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <Link
                href={meta.engineConfigHref}
                className="w-full inline-flex h-9 items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 text-xs font-semibold text-[#171717] hover:border-[#EC168C]/45 transition"
              >
                <span>{isKm ? "កំណត់ Engine / GPU Worker" : "Configure Engine / GPU"}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#EC168C]" />
              </Link>
              <Link
                href="/admin/studio-management/navigation"
                className="w-full inline-flex h-9 items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 text-xs font-semibold text-[#171717] hover:border-[#00B8CC]/45 transition"
              >
                <span>{isKm ? "កែឈ្មោះ / Icon លើ Studio Menu" : "Edit Studio Menu Label"}</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#00B8CC]" />
              </Link>
            </div>
          </section>
        </div>

        {/* SECTION 4: Tool-Specific Assets (Voice Models for Voice Conversion) */}
        {meta.slug === "voice-conversion" && (
          <section className="admin-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
                <Mic2 className="h-4 w-4 text-[#EC168C]" />
                <span>{isKm ? "គំរូសំឡេង RVC ទាំងអស់" : "RVC Voice Models"} ({voiceModels.length})</span>
              </h2>
              <Link href="/admin/music-ops/voices" className="text-xs font-semibold text-[#EC168C] hover:underline">
                {isKm ? "បន្ថែម / គ្រប់គ្រងលម្អិត →" : "Full Voice Manager →"}
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {voiceModels.map((vm) => {
                const voiceStatus =
                  vm.availability_status === "maintenance"
                    ? "maintenance"
                    : vm.availability_status === "disabled"
                    ? "disabled"
                    : vm.is_active
                    ? "active"
                    : "disabled";
                return (
                <div
                  key={vm.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#171717] truncate">{vm.name}</div>
                    <div className="text-[11px] text-[#737373] truncate">
                      {vm.owner_name || "Galaxy Navatra"} · <span className="uppercase">{vm.language || "km"}</span>
                    </div>
                  </div>
                  <div className="shrink-0 w-[136px]">
                    <AdminSelect
                      size="xs"
                      minMenuWidth={168}
                      value={voiceStatus}
                      ariaLabel={isKm ? `ស្ថានភាព ${vm.name}` : `${vm.name} status`}
                      onChange={(next) => void updateVoiceModelStatus(vm.id, next)}
                      options={[
                        {
                          value: "active",
                          label: isKm ? "បើកប្រើ" : "Active",
                          dot: "bg-emerald-400",
                          pill: "border-emerald-500/35 bg-emerald-500/15 text-emerald-400",
                        },
                        {
                          value: "maintenance",
                          label: isKm ? "កំពុងជួសជុល" : "Maintenance",
                          dot: "bg-amber-400",
                          pill: "border-amber-500/35 bg-amber-500/15 text-amber-400",
                        },
                        {
                          value: "disabled",
                          label: isKm ? "បិទ" : "Disabled",
                          dot: "bg-zinc-400",
                          pill: "border-zinc-500/35 bg-zinc-500/10 text-zinc-400",
                        },
                      ]}
                    />
                  </div>
                </div>
                );
              })}
            </div>
          </section>
        )}

        {/* SECTION 5: Live Jobs Table with Filter & Cancel */}
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-sm text-[#171717]">
              {isKm ? `ប្រវត្តិការងារ — ${meta.titleKm}` : `Jobs History — ${meta.titleEn}`} ({filteredJobs.length})
            </h2>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
              {(
                [
                  { id: "all" as const, km: "ទាំងអស់", en: "All" },
                  { id: "active" as const, km: "កំពុងរត់", en: "Active" },
                  { id: "completed" as const, km: "ជោគជ័យ", en: "Completed" },
                  { id: "failed" as const, km: "បរាជ័យ", en: "Failed" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setJobFilter(tab.id)}
                  className={`rounded-lg border px-2.5 py-1 transition ${
                    jobFilter === tab.id
                      ? "border-[#EC168C]/50 bg-[#FFF5FA] text-[#EC168C]"
                      : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
                  }`}
                >
                  {isKm ? tab.km : tab.en}
                </button>
              ))}
            </div>
          </div>

          {filteredJobs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-6 text-center text-xs text-[#737373]">
              {isKm ? "មិនទាន់មានការងារសម្រាប់តម្រងនេះនៅឡើយទេ។" : "No jobs match this filter yet."}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredJobs.slice(0, 15).map((j) => (
                <div
                  key={j.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#171717] truncate">{j.title || j.id}</div>
                    <div className="text-[11px] text-[#737373]">
                      {j.user_email ? `${j.user_email} · ` : ""}
                      {j.created_at ? new Date(j.created_at).toLocaleString() : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={j.status} progress={j.progress} tone="admin" />
                    {(j.status === "queued" || j.status === "processing") && (
                      <button
                        type="button"
                        onClick={() => void cancelJob(j.id)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/20 transition"
                      >
                        <XCircle className="h-3 w-3" />
                        <span>{isKm ? "បោះបង់" : "Cancel"}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
