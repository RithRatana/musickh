"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { redirect, useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Save } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";

type Status = "active" | "beta" | "maintenance" | "coming_soon" | "disabled";
type Access = "free" | "pro" | "admin";

interface ToolDefinition {
  slug: string;
  titleEn: string;
  titleKm: string;
  descriptionEn: string;
  descriptionKm: string;
  studioRoute: string;
  providerLinks: Array<{ label: string; href: string }>;
  defaults: Array<{ key: string; labelEn: string; labelKm: string; type: "text" | "number" | "select"; options?: string[] }>;
}

const TOOL_DEFINITIONS: Record<string, ToolDefinition> = {
  "ai-music": {
    slug: "ai-music",
    titleEn: "AI Music",
    titleKm: "បង្កើតតន្ត្រី AI",
    descriptionEn: "Create original music from prompts.",
    descriptionKm: "បង្កើតតន្ត្រីដើមពីការពណ៌នា។",
    studioRoute: "/create",
    providerLinks: [{ label: "AI Providers · AI Music", href: "/ai-providers/ai-music" }],
    defaults: [
      { key: "default_duration", labelEn: "Default duration (seconds)", labelKm: "រយៈពេលលំនាំដើម (វិនាទី)", type: "number" },
      { key: "output_format", labelEn: "Output format", labelKm: "ទម្រង់ Output", type: "select", options: ["MP3", "WAV", "FLAC"] },
    ],
  },
  "ai-cover": {
    slug: "ai-cover",
    titleEn: "AI Song Cover",
    titleKm: "ប្ដូរសំឡេង AI Cover",
    descriptionEn: "Create a song cover with a licensed voice and GPU pipeline.",
    descriptionKm: "បង្កើតចម្រៀង Cover ដោយសំឡេងមានការអនុញ្ញាត និង GPU pipeline។",
    studioRoute: "/voice-conversion",
    providerLinks: [
      { label: "AI Providers · AI Song Cover", href: "/ai-providers/ai-song-cover" },
      { label: "GPU Workers", href: "/infrastructure/gpu-workers" },
    ],
    defaults: [
      { key: "demucs_model", labelEn: "Default Demucs model", labelKm: "ម៉ូដែល Demucs លំនាំដើម", type: "text" },
      { key: "rvc_model", labelEn: "Default RVC model", labelKm: "ម៉ូដែល RVC លំនាំដើម", type: "text" },
      { key: "pitch_range", labelEn: "Pitch range", labelKm: "ជួរកម្ពស់សំឡេង", type: "text" },
    ],
  },
  "ai-lyrics": {
    slug: "ai-lyrics",
    titleEn: "AI Lyrics",
    titleKm: "សរសេរទំនុកចម្រៀង",
    descriptionEn: "Generate lyrics and song structures.",
    descriptionKm: "បង្កើតទំនុកចម្រៀង និងរចនាសម្ព័ន្ធបទ។",
    studioRoute: "/dashboard/lyrics-studio",
    providerLinks: [{ label: "AI Providers · AI Lyrics", href: "/ai-providers/ai-lyrics" }],
    defaults: [
      { key: "default_llm_model", labelEn: "Default LLM model", labelKm: "ម៉ូដែល LLM លំនាំដើម", type: "text" },
      { key: "default_language", labelEn: "Default language", labelKm: "ភាសាលំនាំដើម", type: "select", options: ["KM", "EN"] },
    ],
  },
  "ai-video": {
    slug: "ai-video",
    titleEn: "AI Video",
    titleKm: "បង្កើតវីដេអូ AI",
    descriptionEn: "Generate music and lyric videos.",
    descriptionKm: "បង្កើតវីដេអូតន្ត្រី និងទំនុកចម្រៀង។",
    studioRoute: "/ai-video",
    providerLinks: [{ label: "AI Providers · AI Video", href: "/ai-providers/ai-video" }],
    defaults: [
      { key: "resolution", labelEn: "Default resolution", labelKm: "គុណភាពលំនាំដើម", type: "select", options: ["720p", "1080p"] },
      { key: "aspect_ratio", labelEn: "Default aspect ratio", labelKm: "សមាមាត្រលំនាំដើម", type: "select", options: ["16:9", "9:16", "1:1"] },
      { key: "max_seconds", labelEn: "Maximum seconds", labelKm: "វិនាទីអតិបរមា", type: "number" },
    ],
  },
  "stem-splitter": {
    slug: "stem-splitter",
    titleEn: "Stem Splitter",
    titleKm: "បំបែកសំឡេង",
    descriptionEn: "Separate vocals and instruments.",
    descriptionKm: "បំបែកសំឡេងចម្រៀង និងភ្លេង។",
    studioRoute: "/separation",
    providerLinks: [{ label: "GPU Workers", href: "/infrastructure/gpu-workers" }],
    defaults: [{ key: "stem_preset", labelEn: "Stem preset", labelKm: "Stem preset", type: "select", options: ["2 stems", "4 stems", "5 stems"] }],
  },
  "mix-master": {
    slug: "mix-master",
    titleEn: "Mix & Master",
    titleKm: "លាយ & កែគុណភាព",
    descriptionEn: "Mix and master audio for release.",
    descriptionKm: "លាយ និងកែលម្អសំឡេងសម្រាប់ចេញផ្សាយ។",
    studioRoute: "/mixing-mastering",
    providerLinks: [{ label: "AI Providers", href: "/ai-providers" }],
    defaults: [
      { key: "target_lufs", labelEn: "Target LUFS", labelKm: "LUFS គោល", type: "number" },
      { key: "output_format", labelEn: "Output format", labelKm: "ទម្រង់ Output", type: "select", options: ["MP3", "WAV", "FLAC"] },
    ],
  },
  "bpm-key": {
    slug: "bpm-key",
    titleEn: "BPM & Key",
    titleKm: "ចង្វាក់ & តុងភ្លេង",
    descriptionEn: "Analyze tempo and musical key.",
    descriptionKm: "វិភាគចង្វាក់ និងតុងភ្លេង។",
    studioRoute: "/bpm-key",
    providerLinks: [{ label: "AI Providers", href: "/ai-providers" }],
    defaults: [{ key: "analysis_mode", labelEn: "Analysis mode", labelKm: "របៀបវិភាគ", type: "select", options: ["Fast", "Accurate"] }],
  },
  "pitch-speed": {
    slug: "pitch-speed",
    titleEn: "Pitch & Speed",
    titleKm: "កម្ពស់សំឡេង & ល្បឿន",
    descriptionEn: "Change pitch and tempo.",
    descriptionKm: "ប្តូរកម្ពស់សំឡេង និងល្បឿន។",
    studioRoute: "/pitch-speed",
    providerLinks: [{ label: "AI Providers", href: "/ai-providers" }],
    defaults: [
      { key: "semitone_limit", labelEn: "Semitone limit", labelKm: "ដែនកំណត់ Semitone", type: "number" },
      { key: "tempo_limit", labelEn: "Tempo limit (%)", labelKm: "ដែនកំណត់ល្បឿន (%)", type: "number" },
    ],
  },
  "audio-converter": {
    slug: "audio-converter",
    titleEn: "Audio Converter",
    titleKm: "បម្លែងឯកសារអូឌីយ៉ូ",
    descriptionEn: "Convert audio between formats.",
    descriptionKm: "បម្លែងឯកសារអូឌីយ៉ូទៅទម្រង់ផ្សេង។",
    studioRoute: "/convert-audio",
    providerLinks: [{ label: "AI Providers", href: "/ai-providers" }],
    defaults: [
      { key: "allowed_formats", labelEn: "Allowed formats (MP3/WAV/FLAC/OGG/M4A)", labelKm: "ទម្រង់អនុញ្ញាត (MP3/WAV/FLAC/OGG/M4A)", type: "text" },
      { key: "default_bitrate", labelEn: "Default bitrate", labelKm: "Bitrate លំនាំដើម", type: "text" },
    ],
  },
};

const LEGACY_SLUGS: Record<string, string> = {
  "music-generator": "ai-music",
  "ai-song-cover": "ai-cover",
  lyrics: "ai-lyrics",
  "voice-conversion": "ai-cover",
  "stem-separation": "stem-splitter",
};

export default function AdminStudioProductionToolPage() {
  const params = useParams<{ tool: string }>();
  const rawSlug = params?.tool || "";
  if (LEGACY_SLUGS[rawSlug]) redirect(`/studio-production-tools/${LEGACY_SLUGS[rawSlug]}`);
  const tool = TOOL_DEFINITIONS[rawSlug];
  if (!tool) redirect("/studio-production-tools");

  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [status, setStatus] = useState<Status>("active");
  const [showInSidebar, setShowInSidebar] = useState(true);
  const [access, setAccess] = useState<Access>("free");
  const [titleEn, setTitleEn] = useState(tool.titleEn);
  const [titleKm, setTitleKm] = useState(tool.titleKm);
  const [descriptionEn, setDescriptionEn] = useState(tool.descriptionEn);
  const [descriptionKm, setDescriptionKm] = useState(tool.descriptionKm);
  const [creditCost, setCreditCost] = useState(0);
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(100);
  const [maxDurationSeconds, setMaxDurationSeconds] = useState(300);
  const [dailyRateLimit, setDailyRateLimit] = useState(20);
  const [toolDefaults, setToolDefaults] = useState<Record<string, string | number>>({});

  const settingKey = `studio_tool_${tool.slug}`;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items?: Array<{ key: string; value_json?: Record<string, unknown> }> }>("/admin/settings");
      const row = (res.items || []).find((item) => item.key === settingKey);
      const v = row?.value_json || {};
      setStatus((v.status as Status) || "active");
      setEnabled(v.enabled !== false);
      setShowInSidebar(v.show_in_sidebar !== false);
      setAccess((v.access as Access) || "free");
      setTitleEn(String(v.title_en || tool.titleEn));
      setTitleKm(String(v.title_km || tool.titleKm));
      setDescriptionEn(String(v.description_en || tool.descriptionEn));
      setDescriptionKm(String(v.description_km || tool.descriptionKm));
      setCreditCost(Number(v.credit_cost ?? 0));
      setMaxFileSizeMb(Number(v.max_file_size_mb ?? 100));
      setMaxDurationSeconds(Number(v.max_duration_seconds ?? 300));
      setDailyRateLimit(Number(v.daily_rate_limit ?? 20));
      setToolDefaults((v.tool_defaults as Record<string, string | number>) || {});
    } catch (err: any) {
      pushToast(err?.message || "Failed to load tool settings", "error");
    } finally {
      setLoading(false);
    }
  }, [pushToast, settingKey, tool]);

  useEffect(() => { void load(); }, [load]);

  const defaultsWithValues = useMemo(
    () => tool.defaults.map((field) => [field, toolDefaults[field.key] ?? field.options?.[0] ?? (field.type === "number" ? 0 : "")] as const),
    [tool.defaults, toolDefaults]
  );

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/admin/settings/${settingKey}`, {
        method: "PUT",
        body: JSON.stringify({
          value_json: {
            enabled,
            status,
            show_in_sidebar: showInSidebar,
            access,
            title_en: titleEn,
            title_km: titleKm,
            description_en: descriptionEn,
            description_km: descriptionKm,
            credit_cost: creditCost,
            max_file_size_mb: maxFileSizeMb,
            max_duration_seconds: maxDurationSeconds,
            daily_rate_limit: dailyRateLimit,
            tool_defaults: toolDefaults,
          },
        }),
      });
      pushToast(isKm ? "បានរក្សាទុក" : "Settings saved", "success");
    } catch (err: any) {
      pushToast(err?.message || "Failed to save", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell>
      <form onSubmit={save} className="mx-auto max-w-5xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/studio-production-tools" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)]">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--vc-muted)]">Studio Production Tool</p>
              <h1 className="text-xl font-bold">{isKm ? titleKm : titleEn}</h1>
            </div>
          </div>
          <button type="submit" disabled={saving || loading} className="btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold disabled:opacity-50">
            <Save className="h-3.5 w-3.5" />{saving ? "Saving..." : "Save"}
          </button>
        </div>

        <section className="admin-panel rounded-xl border border-[var(--vc-border)] p-5 space-y-4">
          <h2 className="text-sm font-bold">Feature Flag</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="flex items-center gap-2 rounded-lg border border-[var(--vc-border)] px-3 py-2 text-xs">
              <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
              Enabled / Disabled
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-[var(--vc-border)] px-3 py-2 text-xs">
              <input type="checkbox" checked={showInSidebar} onChange={(e) => setShowInSidebar(e.target.checked)} />
              Show in Studio Sidebar
            </label>
            <label className="space-y-1 text-xs"><span>Visibility / Rollout</span>
              <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className="studio-input w-full">
                <option value="active">Active</option>
                <option value="beta">Beta (Admin Only)</option>
                <option value="coming_soon">Coming Soon</option>
                <option value="maintenance">Maintenance</option>
                <option value="disabled">Disabled</option>
              </select>
            </label>
          </div>
        </section>

        <section className="admin-panel rounded-xl border border-[var(--vc-border)] p-5 space-y-4">
          <h2 className="text-sm font-bold">Page Settings · ការកំណត់ទំព័រ Studio</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-xs"><span>Access Control</span>
              <select value={access} onChange={(e) => setAccess(e.target.value as Access)} className="studio-input w-full">
                <option value="free">Free</option><option value="pro">Pro</option><option value="admin">Admin only</option>
              </select>
            </label>
          </div>
          <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3 py-2 text-xs">
            Studio route: <span className="font-mono">{tool.studioRoute}</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-xs"><span>Title (English)</span><input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="studio-input w-full" /></label>
            <label className="space-y-1 text-xs"><span>ចំណងជើង (ខ្មែរ)</span><input value={titleKm} onChange={(e) => setTitleKm(e.target.value)} className="studio-input w-full" /></label>
            <label className="space-y-1 text-xs"><span>Description (English)</span><textarea value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} className="studio-input w-full min-h-20" /></label>
            <label className="space-y-1 text-xs"><span>ពិពណ៌នា (ខ្មែរ)</span><textarea value={descriptionKm} onChange={(e) => setDescriptionKm(e.target.value)} className="studio-input w-full min-h-20" /></label>
          </div>
        </section>

        <section className="admin-panel rounded-xl border border-[var(--vc-border)] p-5 space-y-4">
          <h2 className="text-sm font-bold">Tool Settings · ការកំណត់មុខងារ Tool</h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs"><span>Credit cost / run</span><input type="number" min={0} value={creditCost} onChange={(e) => setCreditCost(Number(e.target.value))} className="studio-input w-full" /></label>
            <label className="space-y-1 text-xs"><span>Max file size (MB)</span><input type="number" min={1} value={maxFileSizeMb} onChange={(e) => setMaxFileSizeMb(Number(e.target.value))} className="studio-input w-full" /></label>
            <label className="space-y-1 text-xs"><span>Max duration (seconds)</span><input type="number" min={1} value={maxDurationSeconds} onChange={(e) => setMaxDurationSeconds(Number(e.target.value))} className="studio-input w-full" /></label>
            <label className="space-y-1 text-xs"><span>Daily rate limit</span><input type="number" min={0} value={dailyRateLimit} onChange={(e) => setDailyRateLimit(Number(e.target.value))} className="studio-input w-full" /></label>
          </div>
          <div className="flex flex-wrap gap-2">
            {tool.providerLinks.map((link) => (
              <Link key={link.href} href={link.href} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] px-3 text-xs font-semibold">
                {link.label}<ExternalLink className="h-3 w-3" />
              </Link>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {defaultsWithValues.map(([field, value]) => (
              <label key={field.key} className="space-y-1 text-xs">
                <span>{field.labelEn} / {field.labelKm}</span>
                {field.type === "select" ? (
                  <select value={String(value)} onChange={(e) => setToolDefaults((prev) => ({ ...prev, [field.key]: e.target.value }))} className="studio-input w-full">
                    {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                ) : (
                  <input type={field.type === "number" ? "number" : "text"} value={String(value)} onChange={(e) => setToolDefaults((prev) => ({ ...prev, [field.key]: field.type === "number" ? Number(e.target.value) : e.target.value }))} className="studio-input w-full" />
                )}
              </label>
            ))}
          </div>
        </section>
      </form>
    </AdminShell>
  );
}
