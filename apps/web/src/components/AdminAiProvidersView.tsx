"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Edit3,
  KeyRound,
  Link2,
  Music2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Video,
  X,
  Zap,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminSelect } from "@/components/AdminSelect";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export type AiProviderSection =
  | "overview"
  | "ai-music"
  | "ai-song-cover"
  | "ai-lyrics"
  | "ai-video";

type ProviderKind = "music" | "llm" | "video";

interface MusicEngineItem {
  id: string;
  slug: string;
  name: string;
  api_base_url?: string | null;
  default_model?: string | null;
  is_enabled?: boolean;
  is_primary?: boolean;
  has_api_key?: boolean;
  api_key_hint?: string | null;
  health_status?: string | null;
  api_key?: string;
}

interface OtherAiProviderItem {
  id: string;
  slug: string;
  name: string;
  provider_type?: string | null;
  api_base_url?: string | null;
  default_model?: string | null;
  is_enabled?: boolean;
  has_api_key?: boolean;
  api_key_hint?: string | null;
  health_status?: string | null;
  api_key?: string;
}

interface VideoProviderItem {
  id: string;
  slug: string;
  name: string;
  api_base_url: string;
  default_model: string;
  is_enabled: boolean;
  has_api_key: boolean;
  api_key?: string;
}

interface ToolRoutingConfig {
  music_generator_engine_slug: string;
  lyrics_provider_slug: string;
  cover_provider_slug: string;
  video_provider_slug?: string;
}

interface UnifiedRow {
  uid: string;
  id: string;
  kind: ProviderKind;
  slug: string;
  name: string;
  baseUrl: string;
  model: string;
  enabled: boolean;
  hasKey: boolean;
  keyHint?: string | null;
  raw?: MusicEngineItem | OtherAiProviderItem | VideoProviderItem;
}

const SECTION_TABS: Array<{
  id: AiProviderSection;
  href: string;
  km: string;
  en: string;
}> = [
  { id: "overview", href: "/ai-providers", km: "ទិដ្ឋភាពទូទៅ", en: "Overview" },
  { id: "ai-music", href: "/ai-providers/ai-music", km: "តន្ត្រី AI", en: "AI Music" },
  { id: "ai-song-cover", href: "/ai-providers/ai-song-cover", km: "បំប្លែងចម្រៀង AI", en: "AI Song Cover" },
  { id: "ai-lyrics", href: "/ai-providers/ai-lyrics", km: "ទំនុកច្រៀង AI", en: "AI Lyrics" },
  { id: "ai-video", href: "/ai-providers/ai-video", km: "វីដេអូ AI", en: "AI Video" },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function AdminAiProvidersView({ section }: { section: AiProviderSection }) {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [musicEngines, setMusicEngines] = useState<MusicEngineItem[]>([]);
  const [otherProviders, setOtherProviders] = useState<OtherAiProviderItem[]>([]);
  const [videoProviders, setVideoProviders] = useState<VideoProviderItem[]>([]);

  const [routing, setRouting] = useState<ToolRoutingConfig>({
    music_generator_engine_slug: "",
    lyrics_provider_slug: "",
    cover_provider_slug: "",
    video_provider_slug: "",
  });
  const [savingRouting, setSavingRouting] = useState(false);

  // Add / Edit Provider Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<UnifiedRow | null>(null);
  const [formKind, setFormKind] = useState<ProviderKind>("music");
  const [formName, setFormName] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formBaseUrl, setFormBaseUrl] = useState("");
  const [formModel, setFormModel] = useState("");
  const [formApiKey, setFormApiKey] = useState("");
  const [formEnabled, setFormEnabled] = useState(true);
  const [savingProvider, setSavingProvider] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const activeSection = section;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const settingsRes = await apiFetch<{
        items?: Array<{ key: string; value_json?: Record<string, unknown> }>;
      }>("/admin/settings");

      const settingsItems = Array.isArray(settingsRes?.items) ? settingsRes.items : [];
      const musicRow = settingsItems.find((r) => r.key === "music_ai_providers_state");
      const llmRow = settingsItems.find((r) => r.key === "llm_ai_providers_state");
      const rawMusicItems = musicRow?.value_json?.items;
      const rawLlmItems = llmRow?.value_json?.items;
      setMusicEngines(
        Array.isArray(rawMusicItems)
          ? rawMusicItems.map((item: Record<string, unknown>) => ({
              id: String(item.id || item.slug || ""),
              slug: String(item.slug || item.id || ""),
              name: String(item.name || item.slug || "Music AI"),
              api_base_url: typeof item.api_base_url === "string" ? item.api_base_url : null,
              default_model: typeof item.default_model === "string" ? item.default_model : null,
              is_enabled: item.is_enabled !== false,
              has_api_key: Boolean(item.has_api_key || item.api_key),
              api_key_hint: typeof item.api_key_hint === "string" ? item.api_key_hint : null,
            }))
          : []
      );
      setOtherProviders(
        Array.isArray(rawLlmItems)
          ? rawLlmItems.map((item: Record<string, unknown>) => ({
              id: String(item.id || item.slug || ""),
              slug: String(item.slug || item.id || ""),
              name: String(item.name || item.slug || "LLM AI"),
              provider_type: "llm",
              api_base_url: typeof item.api_base_url === "string" ? item.api_base_url : null,
              default_model: typeof item.default_model === "string" ? item.default_model : null,
              is_enabled: item.is_enabled !== false,
              has_api_key: Boolean(item.has_api_key || item.api_key),
              api_key_hint: typeof item.api_key_hint === "string" ? item.api_key_hint : null,
            }))
          : []
      );
      const routeRow = settingsItems.find((r) => r.key === "ai_provider_routing");
      if (routeRow?.value_json) {
        const v = routeRow.value_json;
        setRouting({
          music_generator_engine_slug: String(v.music_generator_engine_slug || ""),
          lyrics_provider_slug: String(v.lyrics_provider_slug || ""),
          cover_provider_slug: String(v.cover_provider_slug || ""),
          video_provider_slug: String(v.video_provider_slug || ""),
        });
      }

      const videoRow = settingsItems.find((r) => r.key === "video_ai_providers_state");
      const rawVideoItems = videoRow?.value_json?.items;
      if (Array.isArray(rawVideoItems)) {
        setVideoProviders(
          rawVideoItems.map((item: Record<string, unknown>) => ({
            id: String(item.id || item.slug || ""),
            slug: String(item.slug || item.id || ""),
            name: String(item.name || item.slug || "Video AI"),
            api_base_url: String(item.api_base_url || ""),
            default_model: String(item.default_model || ""),
            is_enabled: item.is_enabled !== false,
            has_api_key: Boolean(item.has_api_key || item.api_key),
            api_key: typeof item.api_key === "string" ? item.api_key : "",
          }))
        );
      } else {
        setVideoProviders([]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isKm
          ? "មិនអាចផ្ទុកបញ្ជីអ្នកផ្ដល់ AI បានទេ"
          : "Failed to load AI providers"
      );
    } finally {
      setLoading(false);
    }
  }, [isKm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const allRows = useMemo<UnifiedRow[]>(() => {
    const music: UnifiedRow[] = musicEngines.map((m) => ({
      uid: `music:${m.id}`,
      id: m.id,
      kind: "music",
      slug: m.slug,
      name: m.name,
      baseUrl: m.api_base_url || "",
      model: m.default_model || "",
      enabled: m.is_enabled !== false,
      hasKey: Boolean(m.has_api_key),
      keyHint: m.api_key_hint,
      raw: m,
    }));
    const llm: UnifiedRow[] = otherProviders.map((p) => ({
      uid: `llm:${p.id}`,
      id: p.id,
      kind: "llm",
      slug: p.slug,
      name: p.name,
      baseUrl: p.api_base_url || "",
      model: p.default_model || "",
      enabled: p.is_enabled !== false,
      hasKey: Boolean(p.has_api_key),
      keyHint: p.api_key_hint,
      raw: p,
    }));
    const video: UnifiedRow[] = videoProviders.map((v) => ({
      uid: `video:${v.id}`,
      id: v.id,
      kind: "video",
      slug: v.slug,
      name: v.name,
      baseUrl: v.api_base_url || "",
      model: v.default_model || "",
      enabled: v.is_enabled !== false,
      hasKey: Boolean(v.has_api_key),
      keyHint: v.has_api_key ? "••••" : null,
      raw: v,
    }));
    const blockedSlugs = new Set(["keo-sarath", "musickh-vocal-core"]);
    return [...music, ...llm, ...video].filter(
      (row) =>
        !blockedSlugs.has(row.slug.toLowerCase()) &&
        !row.name.toLowerCase().includes("keo sarath")
    );
  }, [musicEngines, otherProviders, videoProviders]);

  const filteredRows = useMemo(() => {
    if (activeSection === "ai-music") return allRows.filter((r) => r.kind === "music");
    if (activeSection === "ai-lyrics") return allRows.filter((r) => r.kind === "llm");
    if (activeSection === "ai-video") return allRows.filter((r) => r.kind === "video");
    if (activeSection === "ai-song-cover") return [];
    return allRows;
  }, [activeSection, allRows]);

  const openAddModal = (defaultKind?: ProviderKind) => {
    setEditingRow(null);
    const kind =
      defaultKind ||
      (activeSection === "ai-music"
        ? "music"
        : activeSection === "ai-video"
        ? "video"
        : "llm");
    setFormKind(kind);
    setFormName("");
    setFormSlug("");
    setFormBaseUrl("");
    setFormModel("");
    setFormApiKey("");
    setFormEnabled(true);
    setModalOpen(true);
  };

  const openEditModal = (row: UnifiedRow) => {
    setEditingRow(row);
    setFormKind(row.kind);
    setFormName(row.name);
    setFormSlug(row.slug);
    setFormBaseUrl(row.baseUrl);
    setFormModel(row.model);
    setFormApiKey("");
    setFormEnabled(row.enabled);
    setModalOpen(true);
  };

  const handleSaveRouting = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRouting(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/admin/settings/ai_provider_routing", {
        method: "PUT",
        body: JSON.stringify({
          value_json: routing,
          description: "Studio tool to AI provider routing configuration",
        }),
      });
      setNotice(isKm ? "បានរក្សាទុកការភ្ជាប់ AI រួចរាល់" : "Tool routing saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save routing");
    } finally {
      setSavingRouting(false);
    }
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    const cleanSlug = (formSlug.trim() || slugify(cleanName)).slice(0, 64);
    if (!cleanName || !cleanSlug) {
      setError(isKm ? "សូមបញ្ចូលឈ្មោះ Provider" : "Provider name is required.");
      return;
    }

    setSavingProvider(true);
    setError(null);
    setNotice(null);
    try {
      if (formKind === "music") {
        const nextItem: MusicEngineItem = {
          id: editingRow?.kind === "music" ? editingRow.id : cleanSlug,
          slug: cleanSlug,
          name: cleanName,
          api_base_url: formBaseUrl.trim() || null,
          default_model: formModel.trim() || null,
          is_enabled: formEnabled,
          has_api_key: Boolean(formApiKey.trim() || (editingRow?.kind === "music" && editingRow.hasKey)),
          api_key: formApiKey.trim()
            ? formApiKey.trim()
            : ((editingRow?.raw as MusicEngineItem | undefined)?.api_key || ""),
        };
        const nextList = [...musicEngines];
        const idx = nextList.findIndex((item) => item.id === nextItem.id);
        if (idx >= 0) nextList[idx] = nextItem;
        else nextList.push(nextItem);
        await apiFetch("/admin/settings/music_ai_providers_state", {
          method: "PUT",
          body: JSON.stringify({
            value_json: { items: nextList },
            description: "Music AI external providers configuration",
          }),
        });
      } else if (formKind === "llm") {
        const nextItem: OtherAiProviderItem = {
          id: editingRow?.kind === "llm" ? editingRow.id : cleanSlug,
          slug: cleanSlug,
          name: cleanName,
          provider_type: "llm",
          api_base_url: formBaseUrl.trim() || null,
          default_model: formModel.trim() || null,
          is_enabled: formEnabled,
          has_api_key: Boolean(formApiKey.trim() || (editingRow?.kind === "llm" && editingRow.hasKey)),
          api_key: formApiKey.trim()
            ? formApiKey.trim()
            : ((editingRow?.raw as OtherAiProviderItem | undefined)?.api_key || ""),
        };
        const nextList = [...otherProviders];
        const idx = nextList.findIndex((item) => item.id === nextItem.id);
        if (idx >= 0) nextList[idx] = nextItem;
        else nextList.push(nextItem);
        await apiFetch("/admin/settings/llm_ai_providers_state", {
          method: "PUT",
          body: JSON.stringify({
            value_json: { items: nextList },
            description: "LLM AI external providers configuration",
          }),
        });
      } else {
        const nextList = [...videoProviders];
        const nextItem: VideoProviderItem = {
          id: editingRow?.kind === "video" ? editingRow.id : cleanSlug,
          slug: cleanSlug,
          name: cleanName,
          api_base_url: formBaseUrl.trim(),
          default_model: formModel.trim(),
          is_enabled: formEnabled,
          has_api_key: Boolean(
            formApiKey.trim() || (editingRow?.kind === "video" && editingRow.hasKey)
          ),
          api_key: formApiKey.trim()
            ? formApiKey.trim()
            : ((editingRow?.raw as VideoProviderItem | undefined)?.api_key || ""),
        };
        const idx = nextList.findIndex((item) => item.id === nextItem.id);
        if (idx >= 0) nextList[idx] = nextItem;
        else nextList.push(nextItem);

        await apiFetch("/admin/settings/video_ai_providers_state", {
          method: "PUT",
          body: JSON.stringify({
            value_json: { items: nextList },
            description: "Video AI providers configuration",
          }),
        });
      }

      setModalOpen(false);
      setNotice(
        editingRow
          ? isKm
            ? "បានកែប្រែ Provider និង Key រួចរាល់"
            : "Provider updated."
          : isKm
          ? "បានបន្ថែម Provider ថ្មីរួចរាល់"
          : "Provider added."
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save provider");
    } finally {
      setSavingProvider(false);
    }
  };

  const handleTest = async (row: UnifiedRow) => {
    setTestingId(row.uid);
    setError(null);
    setNotice(null);
    try {
      setNotice(
        row.hasKey
          ? `${row.name}: ${isKm ? "មាន API Key រួចរាល់" : "API Key configured"}`
          : `${row.name}: ${isKm ? "មិនទាន់មាន API Key" : "Missing API Key"}`
      );
    } catch (err) {
      setError(`${row.name}: ${err instanceof Error ? err.message : "Test failed"}`);
    } finally {
      setTestingId(null);
    }
  };

  const handleDelete = async (row: UnifiedRow) => {
    setDeletingId(row.uid);
    setError(null);
    setNotice(null);
    try {
      if (row.kind === "music") {
        await apiFetch("/admin/settings/music_ai_providers_state", {
          method: "PUT",
          body: JSON.stringify({
            value_json: { items: musicEngines.filter((m) => m.id !== row.id) },
            description: "Music AI external providers configuration",
          }),
        });
      } else if (row.kind === "llm") {
        await apiFetch("/admin/settings/llm_ai_providers_state", {
          method: "PUT",
          body: JSON.stringify({
            value_json: { items: otherProviders.filter((p) => p.id !== row.id) },
            description: "LLM AI external providers configuration",
          }),
        });
      } else {
        const nextList = videoProviders.filter((v) => v.id !== row.id);
        await apiFetch("/admin/settings/video_ai_providers_state", {
          method: "PUT",
          body: JSON.stringify({
            value_json: { items: nextList },
            description: "Video AI providers configuration",
          }),
        });
      }
      setNotice(isKm ? `បានលុប ${row.name}` : `Deleted ${row.name}`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete provider");
    } finally {
      setDeletingId(null);
    }
  };

  const kindLabel = (kind: ProviderKind) => {
    if (kind === "music") return isKm ? "តន្ត្រី AI" : "Music AI";
    if (kind === "video") return isKm ? "វីដេអូ AI" : "Video AI";
    return isKm ? "ទំនុកចម្រៀង AI" : "LLM AI";
  };

  return (
    <AdminShell>
      <div className="space-y-5">
        {/* Clean Header */}
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
              {isKm ? "AI & ម៉ាស៊ីនគណនា" : "AI & COMPUTE"}
            </p>
            <h1 className="mt-0.5 text-xl font-bold text-[var(--vc-text-strong)]">
              {isKm ? "អ្នកផ្ដល់ AI & API Keys" : "AI Providers & API Keys"}
            </h1>
            <p className="mt-1 text-xs text-[var(--vc-muted)]">
              {isKm
                ? "បន្ថែម API Key និងភ្ជាប់ AI ទៅកាន់ តន្ត្រី AI, ទំនុកចម្រៀង AI, វីដេអូ AI — ចំណែក AI Cover ប្រើ GPU Worker ផ្ទាល់។"
                : "Add API keys and assign providers to AI Music, AI Lyrics, and AI Video. AI Song Cover runs on your GPU Worker."}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeSection !== "ai-song-cover" && (
            <button
              type="button"
              onClick={() => openAddModal()}
              className="btn-primary inline-flex h-8.5 min-w-[144px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              {isKm ? "បន្ថែម Provider" : "Add Provider"}
            </button>
            )}
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex h-8.5 min-w-[104px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-semibold text-[var(--vc-text)] transition hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-subcard)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
            </button>
          </div>
        </header>

        {/* Compact Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1 w-fit">
          {SECTION_TABS.map((tab) => {
            const active = tab.id === activeSection;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? "bg-[var(--vc-subcard)] text-[var(--vc-text-strong)] border border-[var(--vc-border-hover)]"
                    : "text-[var(--vc-muted)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text)]"
                }`}
              >
                {isKm ? tab.km : tab.en}
              </Link>
            );
          })}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* 4-Tool Routing Card on Overview */}
        {activeSection === "overview" && (
          <form
            onSubmit={handleSaveRouting}
            className="admin-panel rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--vc-border)] pb-3">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[var(--vc-muted)]" />
                <div>
                  <h2 className="text-sm font-bold text-[var(--vc-text-strong)]">
                    {isKm ? "ការភ្ជាប់ AI ទៅកាន់ឧបករណ៍ទាំង ៤" : "Tool → AI Provider Routing"}
                  </h2>
                  <p className="text-[11px] text-[var(--vc-muted)]">
                    {isKm
                      ? "ជ្រើសរើស Provider ដែលមាន API Key សម្រាប់ឧបករណ៍នីមួយៗ"
                      : "Pick which provider with a valid API key powers each Studio tool."}
                  </p>
                </div>
              </div>
              <button
                type="submit"
                disabled={savingRouting}
                className="btn-primary inline-flex h-8.5 min-w-[144px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingRouting
                  ? isKm
                    ? "កំពុងរក្សាទុក..."
                    : "Saving..."
                  : isKm
                  ? "រក្សាទុកការភ្ជាប់"
                  : "Save Routing"}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {/* 1. AI Music */}
              <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--vc-text-strong)]">
                    <Music2 className="h-3.5 w-3.5 text-sky-400" />
                    {isKm ? "បង្កើតតន្ត្រី AI" : "AI Music"}
                  </span>
                  <button
                    type="button"
                    onClick={() => openAddModal("music")}
                    className="text-[11px] font-semibold text-sky-400 hover:underline"
                  >
                    + Key
                  </button>
                </div>
                <AdminSelect
                  size="md"
                  value={routing.music_generator_engine_slug}
                  ariaLabel="AI Music"
                  onChange={(next) =>
                    setRouting((r) => ({ ...r, music_generator_engine_slug: next }))
                  }
                  options={[
                    { value: "", label: isKm ? "ប្រើលំនាំដើម" : "Use Default Primary" },
                    ...musicEngines.map((m) => ({
                      value: m.slug,
                      label: `${m.name}${m.has_api_key ? " (Key OK)" : " (No Key)"}`,
                      dot: m.has_api_key ? "bg-emerald-400" : "bg-rose-400",
                    })),
                  ]}
                />
              </div>

              {/* 2. AI Lyrics */}
              <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--vc-text-strong)]">
                    <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                    {isKm ? "សរសេរទំនុកចម្រៀង" : "AI Lyrics"}
                  </span>
                  <button
                    type="button"
                    onClick={() => openAddModal("llm")}
                    className="text-[11px] font-semibold text-violet-400 hover:underline"
                  >
                    + Key
                  </button>
                </div>
                <AdminSelect
                  size="md"
                  value={routing.lyrics_provider_slug}
                  ariaLabel="AI Lyrics"
                  onChange={(next) =>
                    setRouting((r) => ({ ...r, lyrics_provider_slug: next }))
                  }
                  options={[
                    { value: "", label: isKm ? "ជ្រើសរើស Provider" : "Select Provider" },
                    ...otherProviders.map((p) => ({
                      value: p.slug,
                      label: `${p.name}${p.has_api_key ? " (Key OK)" : " (No Key)"}`,
                      dot: p.has_api_key ? "bg-emerald-400" : "bg-rose-400",
                    })),
                  ]}
                />
              </div>

              {/* 3. AI Video */}
              <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--vc-text-strong)]">
                    <Video className="h-3.5 w-3.5 text-amber-400" />
                    {isKm ? "បង្កើតវីដេអូ AI" : "AI Video"}
                  </span>
                  <button
                    type="button"
                    onClick={() => openAddModal("video")}
                    className="text-[11px] font-semibold text-amber-400 hover:underline"
                  >
                    + Key
                  </button>
                </div>
                <AdminSelect
                  size="md"
                  value={routing.video_provider_slug || ""}
                  ariaLabel="AI Video"
                  onChange={(next) =>
                    setRouting((r) => ({ ...r, video_provider_slug: next }))
                  }
                  options={[
                    { value: "", label: isKm ? "ជ្រើសរើស Provider" : "Select Provider" },
                    ...videoProviders.map((v) => ({
                      value: v.slug,
                      label: `${v.name}${v.has_api_key ? " (Key OK)" : " (No Key)"}`,
                      dot: v.has_api_key ? "bg-emerald-400" : "bg-rose-400",
                    })),
                  ]}
                />
              </div>

              {/* 4. AI Song Cover (Self-hosted GPU) */}
              <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-3.5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--vc-text-strong)]">
                    <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                    {isKm ? "ប្ដូរសំឡេង AI Cover" : "AI Song Cover"}
                  </span>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                    GPU Worker
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--vc-muted)]">
                  <span>Demucs + RVC / SoulX-SVC</span>
                  <Link
                    href="/infrastructure/gpu-workers"
                    className="font-semibold text-emerald-400 hover:underline shrink-0"
                  >
                    {isKm ? "គ្រប់គ្រង →" : "Manage →"}
                  </Link>
                </div>
              </div>
            </div>
          </form>
        )}

        {activeSection === "ai-song-cover" ? (
          <section className="admin-panel rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--vc-text-strong)]">
                  <Cpu className="h-4 w-4 text-emerald-400" />
                  {isKm ? "GPU Worker សម្រាប់ AI Song Cover" : "AI Song Cover GPU Worker"}
                </h2>
                <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-[var(--vc-muted)]">
                  Demucs + RVC / SoulX-SVC on Kaggle Tesla T4. Configure and monitor the worker connection in Infrastructure.
                </p>
              </div>
              <Link
                href="/infrastructure/gpu-workers"
                className="btn-primary inline-flex h-8.5 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
              >
                {isKm ? "បើក GPU Workers" : "Open GPU Workers"}
                <Link2 className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        ) : (
        /* Excel-Style Compact Providers Table */
        <section className="admin-panel overflow-hidden rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)]">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--vc-border)] px-4 py-2.5">
            <h2 className="text-xs font-bold text-[var(--vc-text-strong)]">
              {isKm ? "បញ្ជីអ្នកផ្ដល់ AI" : "Configured Providers"} ({filteredRows.length})
            </h2>
            <span className="text-[11px] text-[var(--vc-muted)]">
              {isKm ? "ចុច Edit ដើម្បីដាក់ ឬប្ដូរ API Key" : "Click Edit to add or rotate API key"}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead className="border-b border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                <tr>
                  <th className="w-10 px-3 py-2 text-center">#</th>
                  <th className="px-3 py-2">{isKm ? "ឈ្មោះ" : "Provider"}</th>
                  <th className="px-3 py-2">{isKm ? "ប្រភេទ" : "Type"}</th>
                  <th className="px-3 py-2">{isKm ? "ម៉ូដែល / URL" : "Model / Endpoint"}</th>
                  <th className="px-3 py-2">API Key</th>
                  <th className="px-3 py-2">{isKm ? "ស្ថានភាព" : "Status"}</th>
                  <th className="px-3 py-2 text-right">{isKm ? "សកម្មភាព" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vc-border)]">
                {loading && filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-[var(--vc-muted)]">
                      {isKm ? "កំពុងផ្ទុក..." : "Loading..."}
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-[var(--vc-muted)]">
                      {isKm
                        ? "មិនទាន់មាន Provider ទេ — ចុច «+ បន្ថែម Provider» ដើម្បីដាក់ API Key ដំបូង។"
                        : "No providers yet — click '+ Add Provider' to add your first API key."}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, idx) => (
                    <tr key={row.uid} className="hover:bg-[var(--vc-hover)] transition">
                      <td className="px-3 py-2 text-center font-mono text-[11px] text-[var(--vc-muted)]">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-[var(--vc-text-strong)]">{row.name}</div>
                        <div className="font-mono text-[10px] text-[var(--vc-muted)]">{row.slug}</div>
                      </td>
                      <td className="px-3 py-2">
                        <span className="rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2 py-0.5 text-[10px] font-semibold text-[var(--vc-text)]">
                          {kindLabel(row.kind)}
                        </span>
                      </td>
                      <td className="px-3 py-2 max-w-[220px]">
                        <div className="truncate font-mono text-[11px] text-[var(--vc-text)]">
                          {row.model || "—"}
                        </div>
                        {row.baseUrl && (
                          <div className="truncate font-mono text-[10px] text-[var(--vc-muted)]">
                            {row.baseUrl}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {row.hasKey ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
                            <KeyRound className="h-2.5 w-2.5" />
                            {row.keyHint || "OK"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-400">
                            {isKm ? "គ្មាន Key" : "No Key"}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                            row.enabled ? "text-emerald-400" : "text-[var(--vc-muted)]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              row.enabled ? "bg-emerald-400" : "bg-zinc-500"
                            }`}
                          />
                          {row.enabled ? (isKm ? "បើក" : "Active") : isKm ? "បិទ" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={testingId === row.uid}
                            onClick={() => void handleTest(row)}
                            className="inline-flex h-7 min-w-[60px] items-center justify-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 text-[11px] font-semibold text-[var(--vc-text)] transition hover:border-[var(--vc-border-hover)] disabled:opacity-50"
                          >
                            <Zap className="h-3 w-3" />
                            {testingId === row.uid ? "..." : "Test"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            className="inline-flex h-7 min-w-[58px] items-center justify-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 text-[11px] font-semibold text-[var(--vc-text)] transition hover:border-[var(--vc-border-hover)]"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === row.uid}
                            onClick={() => void handleDelete(row)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 disabled:opacity-50"
                            aria-label="Delete"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
        )}

        {/* Add / Edit Provider Modal */}
        {modalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
          >
            <form
              role="dialog"
              aria-modal="true"
              onSubmit={handleSaveProvider}
              className="admin-panel w-full max-w-lg rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[var(--vc-border)] pb-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[var(--vc-text-strong)]">
                    {editingRow
                      ? isKm
                        ? `កែប្រែ ${editingRow.name}`
                        : `Edit ${editingRow.name}`
                      : isKm
                      ? "បន្ថែម Provider & API Key"
                      : "Add Provider & API Key"}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[var(--vc-muted)]">
                    {isKm
                      ? "API Key ត្រូវបានរក្សាទុកដោយសុវត្ថិភាពលើ server។"
                      : "API keys are stored securely on the server."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)] transition hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-text-strong)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
                    {isKm ? "ប្រភេទ" : "Category"}
                  </label>
                  <AdminSelect
                    size="md"
                    disabled={Boolean(editingRow)}
                    value={formKind}
                    ariaLabel="Category"
                    onChange={(next) => setFormKind(next as ProviderKind)}
                    options={[
                      { value: "music", label: isKm ? "តន្ត្រី AI" : "Music AI" },
                      { value: "llm", label: isKm ? "ទំនុកចម្រៀង AI" : "LLM AI" },
                      { value: "video", label: isKm ? "វីដេអូ AI" : "Video AI" },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
                    {isKm ? "ឈ្មោះ Provider" : "Provider Name"} *
                  </label>
                  <input
                    required
                    value={formName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormName(val);
                      if (!editingRow) setFormSlug(slugify(val));
                    }}
                    placeholder={
                      formKind === "music"
                        ? "e.g. Suno / Udio / Mureka"
                        : formKind === "video"
                        ? "e.g. Runway / Kling / Veo"
                        : "e.g. Gemini / OpenAI / DeepSeek"
                    }
                    className="admin-input h-9.5 w-full rounded-lg px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
                    Slug
                  </label>
                  <input
                    value={formSlug}
                    onChange={(e) => setFormSlug(slugify(e.target.value))}
                    placeholder="gemini"
                    disabled={Boolean(editingRow)}
                    className="admin-input h-9.5 w-full rounded-lg px-3 font-mono text-xs disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
                    {isKm ? "ម៉ូដែលលំនាំដើម" : "Default Model"}
                  </label>
                  <input
                    value={formModel}
                    onChange={(e) => setFormModel(e.target.value)}
                    placeholder={
                      formKind === "music"
                        ? "v4 / custom"
                        : formKind === "video"
                        ? "gen3 / kling-v1"
                        : "gemini-2.5-flash"
                    }
                    className="admin-input h-9.5 w-full rounded-lg px-3 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
                    Base URL
                  </label>
                  <input
                    value={formBaseUrl}
                    onChange={(e) => setFormBaseUrl(e.target.value)}
                    placeholder="https://api.example.com/v1"
                    className="admin-input h-9.5 w-full rounded-lg px-3 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
                    API Key
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={formApiKey}
                    onChange={(e) => setFormApiKey(e.target.value)}
                    placeholder={
                      editingRow?.hasKey
                        ? isKm
                          ? "ទុកទទេដើម្បីរក្សា Key ចាស់..."
                          : "Leave blank to keep existing key..."
                        : "sk-... / AIza..."
                    }
                    className="admin-input h-9.5 w-full rounded-lg px-3 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--vc-border)] pt-3">
                <label className="inline-flex min-w-[96px] cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-semibold text-[var(--vc-text)]">
                  <input
                    type="checkbox"
                    checked={formEnabled}
                    onChange={(e) => setFormEnabled(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  {formEnabled ? (isKm ? "បើកប្រើ" : "Enabled") : isKm ? "បិទ" : "Disabled"}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="inline-flex h-9 min-w-[88px] items-center justify-center whitespace-nowrap rounded-lg border border-[var(--vc-border)] px-3 text-xs font-semibold text-[var(--vc-muted)] transition hover:bg-[var(--vc-subcard)] hover:text-[var(--vc-text-strong)]"
                  >
                    {isKm ? "បោះបង់" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    disabled={savingProvider}
                    className="btn-primary inline-flex h-9 min-w-[136px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingProvider
                      ? isKm
                        ? "កំពុងរក្សាទុក..."
                        : "Saving..."
                      : isKm
                      ? "រក្សាទុក"
                      : "Save"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
