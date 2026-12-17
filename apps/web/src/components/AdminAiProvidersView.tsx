"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  Clock3,
  Cpu,
  KeyRound,
  Link2,
  Music,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Star,
  TestTube2,
  Trash2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export type AiProviderSection = "overview" | "music-ai" | "music-video" | "other-ai" | "ai-assistant";

interface MusicEngineItem {
  id: string;
  slug: string;
  name: string;
  engine_kind: string;
  api_base_url?: string | null;
  docs_url?: string | null;
  default_model_id?: string | null;
  status: string;
  enabled: boolean;
  is_primary: boolean;
  has_api_key: boolean;
  key_hint?: string | null;
  capabilities?: {
    vocals?: boolean;
    instrumental?: boolean;
  };
  credits_per_generation?: number;
  monthly_budget_usd?: number;
  khmer_singing_status?: string;
}

interface OtherAiProviderItem {
  id: string;
  slug: string;
  name: string;
  provider_kind: string;
  api_base_url?: string | null;
  default_model_id?: string | null;
  status: string;
  enabled: boolean;
  has_api_key: boolean;
  key_hint?: string | null;
  monthly_budget_usd?: number;
  last_tested_at?: string | null;
  last_error?: string | null;
}

interface ToolRoutingConfig {
  music_generator_engine_slug: string;
  lyrics_provider_slug: string;
  cover_provider_slug: string;
}

interface AiToolPolicy {
  availability: "enabled" | "disabled" | "coming_soon";
  enabled: boolean;
  maintenance: boolean;
  maintenance_message?: string;
  available_from?: string | null;
  [key: string]: unknown;
}

interface ControlPlaneConfig {
  maintenance_mode: boolean;
  maintenance_message: string;
  max_upload_mb: number;
  max_concurrent_jobs: number;
  feature_flags: Record<string, boolean>;
  tools: Record<string, AiToolPolicy>;
  [key: string]: unknown;
}

interface ControlPlaneResponse {
  version: number;
  config: ControlPlaneConfig;
}

const AI_MENU_TOOLS = [
  { key: "ai_music_generator", km: "បង្កើតចម្រៀង AI", en: "AI Music Generator" },
  { key: "lyrics_generator", km: "បង្កើតទំនុកច្រៀង AI", en: "AI Lyrics Generator" },
  { key: "voice_conversion", km: "បម្លែងសំឡេង AI", en: "AI Voice Conversion" },
  { key: "vocal_separation", km: "បំបែកសំឡេង និងឧបករណ៍តន្ត្រី", en: "Vocal & Stem Separation" },
] as const;

function toLocalDateTime(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

const VIDEO_AI_PROVIDERS = [
  {
    slug: "google-veo",
    name: "Google Veo 3",
    model: "veo-3.0-generate-preview",
    endpoint: "https://generativelanguage.googleapis.com/v1beta",
    docsUrl: "https://ai.google.dev/gemini-api/docs/video",
    noteKm: "បង្កើតវីដេអូ HD + សម្លេង",
    noteEn: "HD Video + Native Audio",
  },
  {
    slug: "openai-sora",
    name: "OpenAI Sora 2",
    model: "sora-2",
    endpoint: "https://api.openai.com/v1/videos",
    docsUrl: "https://platform.openai.com/docs/guides/video-generation",
    noteKm: "វីដេអូភាពយន្ត & MV",
    noteEn: "Cinematic Video & MV",
  },
  {
    slug: "runway-gen4",
    name: "Runway Gen-4",
    model: "gen4_turbo",
    endpoint: "https://api.dev.runwayml.com/v1",
    docsUrl: "https://docs.dev.runwayml.com",
    noteKm: "Image-to-Video & MV Pro",
    noteEn: "Image-to-Video & MV Pro",
  },
  {
    slug: "kling-ai",
    name: "Kling AI Video",
    model: "kling-v2-master",
    endpoint: "https://api.klingai.com/v1/videos",
    docsUrl: "https://app.klingai.com/global/dev/document-api",
    noteKm: "ចលនារលូន & Lip-Sync",
    noteEn: "Smooth Motion & Lip-Sync",
  },
  {
    slug: "luma-ray2",
    name: "Luma Dream Machine",
    model: "ray-2",
    endpoint: "https://api.lumalabs.ai/dream-machine/v1",
    docsUrl: "https://docs.lumalabs.ai/docs/video-generation",
    noteKm: "កាមេរ៉ាភាពយន្ត Ray 2",
    noteEn: "Ray 2 Cinematic Camera",
  },
  {
    slug: "minimax-hailuo",
    name: "MiniMax Hailuo Video",
    model: "MiniMax-Hailuo-02",
    endpoint: "https://api.minimax.io/v1/video_generation",
    docsUrl: "https://www.minimax.io/platform/document/video_generation",
    noteKm: "វីដេអូតួអង្គ & ឈុត MV",
    noteEn: "Character & MV Scenes",
  },
  {
    slug: "seedance-video",
    name: "Seedance (ByteDance)",
    model: "seedance-1-pro",
    endpoint: "https://queue.fal.run/fal-ai/bytedance/seedance",
    docsUrl: "https://fal.ai/models/fal-ai/bytedance/seedance",
    noteKm: "បង្កើតវីដេអូច្រើនប្លង់",
    noteEn: "Multi-Shot MV Clips",
  },
  {
    slug: "pika-video",
    name: "Pika Labs",
    model: "pika-2.2",
    endpoint: "https://queue.fal.run/fal-ai/pika",
    docsUrl: "https://fal.ai/models/fal-ai/pika",
    noteKm: "Effects វីដេអូច្នៃប្រឌិត",
    noteEn: "Creative Video Effects",
  },
  {
    slug: "wan-video",
    name: "Wan 2.2 Video",
    model: "wan-2.2-t2v",
    endpoint: "https://queue.fal.run/fal-ai/wan",
    docsUrl: "https://fal.ai/models/fal-ai/wan",
    noteKm: "វីដេអូតម្លៃធូរថ្លៃ & លឿន",
    noteEn: "Fast & Cost-Effective",
  },
] as const;

type AiToolStatusValue = "enabled" | "disabled" | "coming_soon" | "maintenance";

interface PortalMenuPos {
  top: number;
  left: number;
  width: number;
  openUp: boolean;
}

function usePortalDropdown(estimatedHeight = 180) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<PortalMenuPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    setPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: Math.max(rect.width, 152),
      openUp,
    });
  }, [estimatedHeight]);

  const toggle = useCallback(() => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const el = triggerRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
          setPos({
            top: openUp ? rect.top - 6 : rect.bottom + 6,
            left: rect.left,
            width: Math.max(rect.width, 152),
            openUp,
          });
        }
      }
      return next;
    });
  }, [estimatedHeight]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScrollOrResize = () => updatePosition();
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, updatePosition]);

  return { open, setOpen, pos, triggerRef, menuRef, toggle };
}

function AiToolStatusDropdown({
  value,
  isKm,
  ariaLabel,
  onChange,
}: {
  value: AiToolStatusValue;
  isKm: boolean;
  ariaLabel: string;
  onChange: (next: AiToolStatusValue) => void;
}) {
  const { open, setOpen, pos, triggerRef, menuRef, toggle } = usePortalDropdown(172);

  const options: Array<{ value: AiToolStatusValue; label: string; dot: string; pill: string }> = [
    { value: "enabled", label: isKm ? "បើកប្រើ" : "Available", dot: "bg-[var(--vc-text)]", pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" },
    { value: "coming_soon", label: isKm ? "ឆាប់ៗនេះ" : "Coming soon", dot: "bg-[var(--vc-text)]", pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500" },
    { value: "maintenance", label: isKm ? "កំពុងជួសជុល" : "Maintenance", dot: "bg-[var(--vc-text)]", pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500" },
    { value: "disabled", label: isKm ? "បិទ" : "Disabled", dot: "bg-zinc-500", pill: "border-zinc-500/35 bg-zinc-500/15 text-zinc-400" },
  ];
  const current = options.find((o) => o.value === value) || options[1];

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-8 w-full items-center justify-between gap-2 rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap transition hover:brightness-110 ${current.pill}`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${current.dot}`} />
          <span className="truncate">{current.label}</span>
        </span>
        <ChevronDown className={`h-3 w-3 shrink-0 opacity-75 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && pos && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              transform: pos.openUp ? "translateY(-100%)" : undefined,
            }}
            className="popover-enter z-[9999] overflow-hidden rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1 shadow-2xl"
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setOpen(false);
                    if (opt.value !== value) onChange(opt.value);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                    active
                      ? "bg-[var(--vc-subcard)] text-[var(--vc-text-strong)] font-semibold"
                      : "text-[var(--vc-text)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text-strong)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${opt.dot}`} />
                    <span>{opt.label}</span>
                  </span>
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-[var(--vc-text)] shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

interface AiSelectOption {
  value: string;
  label: string;
  badge?: string;
  badgeTone?: "ok" | "muted";
}

function AiSelectDropdown({
  value,
  options,
  placeholder,
  ariaLabel,
  onChange,
}: {
  value: string;
  options: AiSelectOption[];
  placeholder: string;
  ariaLabel: string;
  onChange: (next: string) => void;
}) {
  const { open, setOpen, pos, triggerRef, menuRef, toggle } = usePortalDropdown(240);
  const current = options.find((o) => o.value === value);

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border px-3 text-left text-xs transition ${
          open
            ? "border-[var(--vc-border)] bg-[#16161C] text-white"
            : "border-[var(--vc-border)] bg-[var(--vc-card)] text-[#DDD6F3] hover:border-[var(--vc-border)]"
        }`}
      >
        <span className="inline-flex min-w-0 items-center gap-2 truncate">
          <span className={`truncate ${current && current.value !== "" ? "font-medium text-white" : "text-[#A1A1AA]"}`}>
            {current ? current.label : placeholder}
          </span>
          {current?.badge && (
            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${
                current.badgeTone === "ok"
                  ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                  : "bg-zinc-500/15 text-zinc-400"
              }`}
            >
              {current.badge}
            </span>
          )}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-[#A1A1AA] transition-transform ${open ? "rotate-180 text-[var(--vc-muted)]" : ""}`} />
      </button>
      {open && pos && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              transform: pos.openUp ? "translateY(-100%)" : undefined,
            }}
            className="popover-enter z-[9999] max-h-60 overflow-y-auto rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1 shadow-2xl"
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value || "__empty__"}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setOpen(false);
                    if (opt.value !== value) onChange(opt.value);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? "bg-[var(--vc-subcard)] font-semibold text-[var(--vc-text-strong)]"
                      : "text-[var(--vc-text)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text-strong)]"
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-2 truncate">
                    <span className="truncate">{opt.label}</span>
                    {opt.badge && (
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${
                          opt.badgeTone === "ok"
                            ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                            : "bg-zinc-500/15 text-zinc-400"
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}
                  </span>
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-[var(--vc-text)] shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

export function AdminAiProvidersView({ section }: { section: AiProviderSection }) {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [musicEngines, setMusicEngines] = useState<MusicEngineItem[]>([]);
  const [otherProviders, setOtherProviders] = useState<OtherAiProviderItem[]>([]);
  const [controlPlane, setControlPlane] = useState<ControlPlaneResponse | null>(null);
  const [savingAiTools, setSavingAiTools] = useState(false);

  // Tool-to-Provider routing (saved in system_settings key "ai_provider_routing")
  const [routing, setRouting] = useState<ToolRoutingConfig>({
    music_generator_engine_slug: "",
    lyrics_provider_slug: "",
    cover_provider_slug: "",
  });
  const [savingRouting, setSavingRouting] = useState(false);

  // Persisted ON/OFF & hidden state for Video AI providers (saved in system_settings key "video_ai_providers_state")
  const [videoEnabledMap, setVideoEnabledMap] = useState<Record<string, boolean>>({});
  const [videoHiddenSlugs, setVideoHiddenSlugs] = useState<string[]>([]);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "music" | "video" | "other";
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // API key modal state
  const [keyTarget, setKeyTarget] = useState<{
    kind: "music" | "other";
    id: string;
    name: string;
  } | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  // Busy item action
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  // Add Music AI Provider modal
  const [showAddMusic, setShowAddMusic] = useState(false);
  const [newMusicSlug, setNewMusicSlug] = useState("");
  const [newMusicName, setNewMusicName] = useState("");
  const [newMusicKind, setNewMusicKind] = useState("external_api");
  const [newMusicUrl, setNewMusicUrl] = useState("");
  const [newMusicModel, setNewMusicModel] = useState("");

  // Add Other AI Provider modal
  const [showAddOther, setShowAddOther] = useState(false);
  const [newOtherSlug, setNewOtherSlug] = useState("");
  const [newOtherName, setNewOtherName] = useState("");
  const [newOtherKind, setNewOtherKind] = useState("google_gemini");
  const [newOtherUrl, setNewOtherUrl] = useState("");
  const [newOtherModel, setNewOtherModel] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNowTs(Date.now());
    try {
      const [musicRes, otherRes, settingsRes, controlPlaneRes] = await Promise.all([
        apiFetch<{ items?: MusicEngineItem[] }>("/admin/music-engines").catch(() => ({ items: [] })),
        apiFetch<{ items?: OtherAiProviderItem[] }>("/admin/ai/providers").catch(() => ({ items: [] })),
        apiFetch<{ items?: Array<{ key: string; value_json: Record<string, unknown> }> }>("/admin/settings").catch(() => ({
          items: [],
        })),
        apiFetch<ControlPlaneResponse>("/admin/control-plane/config"),
      ]);

      // Show only full-song Music AI providers (vocals + lyrics + beat)
      setMusicEngines((musicRes.items || []).filter((e) => e.capabilities?.vocals !== false));
      setOtherProviders(otherRes.items || []);
      setControlPlane(controlPlaneRes);

      const routeRow = (settingsRes.items || []).find((r) => r.key === "ai_provider_routing");
      if (routeRow?.value_json) {
        setRouting({
          music_generator_engine_slug: String(routeRow.value_json.music_generator_engine_slug || ""),
          lyrics_provider_slug: String(routeRow.value_json.lyrics_provider_slug || ""),
          cover_provider_slug: String(routeRow.value_json.cover_provider_slug || ""),
        });
      }

      const videoRow = (settingsRes.items || []).find((r) => r.key === "video_ai_providers_state");
      if (videoRow?.value_json) {
        if (typeof videoRow.value_json.enabled_map === "object" && videoRow.value_json.enabled_map) {
          setVideoEnabledMap(videoRow.value_json.enabled_map as Record<string, boolean>);
        }
        if (Array.isArray(videoRow.value_json.hidden_slugs)) {
          setVideoHiddenSlugs(videoRow.value_json.hidden_slugs.map((s) => String(s)));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : isKm ? "មិនអាចផ្ទុកទិន្នន័យ AI Provider បានទេ" : "Failed to load AI providers");
    } finally {
      setLoading(false);
    }
  }, [isKm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
          description: "Mapping of Studio tools (Music, Lyrics, Cover) to configured AI Providers",
        }),
      });
      setNotice(isKm ? "បានរក្សាទុកការភ្ជាប់ AI Provider ទៅកាន់ Tools រួចរាល់" : "Tool-to-Provider routing saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save routing");
    } finally {
      setSavingRouting(false);
    }
  };

  const updateAiTool = (toolKey: string, patch: Partial<AiToolPolicy>) => {
    setControlPlane((current) => {
      if (!current) return current;
      const currentTool = current.config.tools?.[toolKey] || {
        availability: "coming_soon",
        enabled: true,
        maintenance: false,
      };
      return {
        ...current,
        config: {
          ...current.config,
          tools: {
            ...current.config.tools,
            [toolKey]: { ...currentTool, ...patch },
          },
        },
      };
    });
  };

  const setAiToolStatus = (toolKey: string, value: "enabled" | "disabled" | "coming_soon" | "maintenance") => {
    if (value === "maintenance") {
      updateAiTool(toolKey, { maintenance: true, availability: "enabled", enabled: true });
    } else {
      updateAiTool(toolKey, {
        maintenance: false,
        availability: value,
        enabled: value !== "disabled",
        ...(value === "disabled" || value === "coming_soon" ? { available_from: null } : {}),
      });
    }
  };

  const handleSaveAiTools = async () => {
    if (!controlPlane) return;
    setSavingAiTools(true);
    setError(null);
    setNotice(null);
    try {
      const result = await apiFetch<ControlPlaneResponse>("/admin/control-plane/config", {
        method: "PUT",
        body: JSON.stringify({
          config: controlPlane.config,
          reason: "Admin updated AI menu availability, schedules, and maintenance notices",
        }),
      });
      setControlPlane(result);
      setNotice(isKm ? "បានរក្សាទុកស្ថានភាព និងកាលវិភាគ AI ទាំងអស់រួចរាល់" : "AI menu availability and maintenance settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save AI menu settings");
    } finally {
      setSavingAiTools(false);
    }
  };

  const handleSaveApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyTarget || apiKeyInput.trim().length < 8) {
      setError(isKm ? "សូមបញ្ចូល API Key យ៉ាងតិច ៨ តួអក្សរ" : "API key must be at least 8 characters.");
      return;
    }
    setSavingKey(true);
    setError(null);
    setNotice(null);
    try {
      const endpoint =
        keyTarget.kind === "music"
          ? `/admin/music-engines/${keyTarget.id}/credentials`
          : `/admin/ai/providers/${keyTarget.id}/credentials`;
      await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ api_key: apiKeyInput.trim() }),
      });
      setApiKeyInput("");
      setKeyTarget(null);
      setNotice(
        isKm
          ? `បានរក្សាទុក API Key (Encrypted) សម្រាប់ ${keyTarget.name} រួចរាល់`
          : `Encrypted API key saved for ${keyTarget.name}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save API key");
    } finally {
      setSavingKey(false);
    }
  };

  const handleToggleMusic = async (engine: MusicEngineItem) => {
    setBusyId(engine.id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/admin/music-engines/${engine.id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: !engine.enabled }),
      });
      setNotice(
        !engine.enabled
          ? isKm
            ? `បានបើកដំណើរការ ${engine.name}`
            : `Enabled ${engine.name}`
          : isKm
          ? `បានផ្អាកដំណើរការ ${engine.name}`
          : `Disabled ${engine.name}`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update music engine");
    } finally {
      setBusyId(null);
    }
  };

  const handleSetPrimaryMusic = async (engine: MusicEngineItem) => {
    setBusyId(engine.id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/admin/music-engines/${engine.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_primary: true }),
      });
      setNotice(isKm ? `បានកំណត់ ${engine.name} ជា Primary Music AI` : `Set ${engine.name} as Primary Music AI.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set primary");
    } finally {
      setBusyId(null);
    }
  };

  const handleTestMusic = async (engine: MusicEngineItem) => {
    setBusyId(engine.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ status?: string; message?: string }>(
        `/admin/music-engines/${engine.id}/test-connection`,
        { method: "POST" }
      );
      setNotice(`${engine.name}: ${res.message || res.status || "Connection tested"}`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection test failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleOther = async (prov: OtherAiProviderItem) => {
    setBusyId(prov.id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/admin/ai/providers/${prov.id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: !prov.enabled }),
      });
      setNotice(
        !prov.enabled
          ? isKm
            ? `បានបើកដំណើរការ ${prov.name}`
            : `Enabled ${prov.name}`
          : isKm
          ? `បានផ្អាកដំណើរការ ${prov.name}`
          : `Disabled ${prov.name}`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update AI provider");
    } finally {
      setBusyId(null);
    }
  };

  const handleTestOther = async (prov: OtherAiProviderItem) => {
    setBusyId(prov.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ status?: string; message?: string }>(
        `/admin/ai/providers/${prov.id}/test-connection`,
        { method: "POST" }
      );
      setNotice(`${prov.name}: ${res.message || res.status || "Connection tested"}`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection test failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleVideo = async (slug: string, name: string) => {
    const nextVal = !videoEnabledMap[slug];
    const nextMap = { ...videoEnabledMap, [slug]: nextVal };
    setBusyId(slug);
    setError(null);
    setNotice(null);
    setVideoEnabledMap(nextMap);
    try {
      await apiFetch("/admin/settings/video_ai_providers_state", {
        method: "PUT",
        body: JSON.stringify({
          value_json: { enabled_map: nextMap, hidden_slugs: videoHiddenSlugs },
          description: "Per-provider ON/OFF and visibility state for Video AI providers",
        }),
      });
      setNotice(
        nextVal
          ? isKm
            ? `បានបើក ${name}`
            : `Enabled ${name}`
          : isKm
          ? `បានបិទ ${name}`
          : `Disabled ${name}`
      );
    } catch (err) {
      setVideoEnabledMap(videoEnabledMap);
      setError(err instanceof Error ? err.message : "Failed to update Video AI state");
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      if (deleteTarget.kind === "music") {
        await apiFetch(`/admin/music-engines/${deleteTarget.id}`, { method: "DELETE" });
      } else if (deleteTarget.kind === "other") {
        await apiFetch(`/admin/ai/providers/${deleteTarget.id}`, { method: "DELETE" });
      } else {
        const nextHidden = Array.from(new Set([...videoHiddenSlugs, deleteTarget.id]));
        setVideoHiddenSlugs(nextHidden);
        await apiFetch("/admin/settings/video_ai_providers_state", {
          method: "PUT",
          body: JSON.stringify({
            value_json: { enabled_map: videoEnabledMap, hidden_slugs: nextHidden },
            description: "Per-provider ON/OFF and visibility state for Video AI providers",
          }),
        });
      }
      setNotice(
        isKm
          ? `បានលុប ${deleteTarget.name} ចេញពីបញ្ជីរួចរាល់`
          : `Deleted ${deleteTarget.name}.`
      );
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete AI provider");
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateMusic = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/admin/music-engines", {
        method: "POST",
        body: JSON.stringify({
          slug: newMusicSlug.trim().toLowerCase(),
          name: newMusicName.trim(),
          engine_kind: newMusicKind,
          api_base_url: newMusicUrl.trim() || null,
          default_model_id: newMusicModel.trim() || null,
        }),
      });
      setShowAddMusic(false);
      setNewMusicSlug("");
      setNewMusicName("");
      setNewMusicUrl("");
      setNewMusicModel("");
      setNotice(isKm ? "បានបន្ថែម Music AI Provider ថ្មីរួចរាល់" : "Music AI provider added.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create Music AI provider");
    }
  };

  const handleCreateOther = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/admin/ai/providers", {
        method: "POST",
        body: JSON.stringify({
          slug: newOtherSlug.trim().toLowerCase(),
          name: newOtherName.trim(),
          provider_kind: newOtherKind,
          api_base_url: newOtherUrl.trim() || null,
          default_model_id: newOtherModel.trim() || null,
        }),
      });
      setShowAddOther(false);
      setNewOtherSlug("");
      setNewOtherName("");
      setNewOtherUrl("");
      setNewOtherModel("");
      setNotice(isKm ? "បានបន្ថែម AI Provider ថ្មីរួចរាល់" : "AI provider added.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create AI provider");
    }
  };

  const configuredMusicCount = musicEngines.filter((e) => e.has_api_key).length;
  const activeMusicCount = musicEngines.filter((e) => e.enabled).length;

  const pageTitle =
    section === "music-ai"
      ? isKm
        ? "ការគ្រប់គ្រង AI ផលិតចម្រៀង"
        : "Music AI Management"
      : section === "music-video"
      ? isKm
        ? "ការគ្រប់គ្រង AI ផលិតវីដេអូ (មិនទាន់ដាក់ឱ្យប្រើ)"
        : "Music Video AI Management (Coming Soon)"
      : section === "other-ai"
      ? isKm
        ? "AI ផ្សេងៗទៀត (LLM, Lyrics & Cover)"
        : "Other AI Providers (LLM, Lyrics & Cover)"
      : isKm
      ? "ការគ្រប់គ្រង AI Provider"
      : "AI Provider Management";

  const pageSubtitle =
    section === "music-ai"
      ? isKm
        ? "ភ្ជាប់ API Key របស់ Music AI ដើម្បីដំណើរការ Tool ទី ១ (ការបង្កើតចម្រៀង) និងកំណត់ Primary Engine"
        : "Configure Music AI API keys, test connections, and set the primary engine for Tool 1 (AI Music Generator)."
      : section === "music-video"
      ? isKm
        ? "មុខងារបង្កើតវីដេអូចម្រៀង AI មិនទាន់ដាក់ឱ្យប្រើប្រាស់នៅឡើយទេ — កំពុងរៀបចំសម្រាប់ជំហានបន្ទាប់"
        : "AI Music Video generation is not yet enabled — reserved for upcoming release."
      : section === "other-ai"
      ? isKm
        ? "គ្រប់គ្រង API Key សម្រាប់ LLM / Image AI (Gemini, OpenAI, DeepSeek, Groq, Custom) ដើម្បីដំណើរការ Tool ទី ២ (ទំនុកច្រៀង) និង Tool ទី ៤ (គម្របរូបភាព)"
        : "Manage LLM & Image AI API providers powering Tool 2 (Lyrics Generator), Tool 4 (Cover Generator), and Studio assistants."
      : isKm
      ? "មជ្ឈមណ្ឌលភ្ជាប់ API Key របស់ AI Provider ទាំងអស់ និងកំណត់ការបែងចែកទៅកាន់ Studio Tools នីមួយៗ"
      : "Central hub to connect external AI APIs (Music AI, LLMs, Image AI) and route them to Studio tools.";

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#171717]">{pageTitle}</h1>
            <p className="mt-1 text-xs text-[#737373]">{pageSubtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            {section === "music-ai" && (
              <button
                type="button"
                onClick={() => setShowAddMusic(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--vc-text)] px-3.5 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                {isKm ? "បន្ថែម Music AI" : "Add Music AI"}
              </button>
            )}
            {section === "other-ai" && (
              <button
                type="button"
                onClick={() => setShowAddOther(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--vc-text)] px-3.5 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                {isKm ? "បន្ថែម AI Provider" : "Add AI Provider"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] transition-colors hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-4 py-3 text-sm text-rose-500">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-4 py-3 text-sm text-[var(--vc-muted)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* ==================== OVERVIEW ==================== */}
        {section === "overview" && (
          <>
            {/* KPIs */}
            <div className="cascade-drop grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Link
                href="/admin/ai-providers/music-ai"
                className="rounded-xl border border-[#E5E7EB] bg-white p-4 transition-colors hover:border-[var(--vc-border-hover)]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#737373]">Music AI Providers</span>
                  <Music className="h-4 w-4 text-[var(--vc-muted)]" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-[#171717]">{musicEngines.length}</p>
                <p className="mt-1 text-[11px] text-[#737373]">
                  {isKm
                    ? `មាន API Key: ${configuredMusicCount} · សកម្ម: ${activeMusicCount}`
                    : `With API Key: ${configuredMusicCount} · Active: ${activeMusicCount}`}
                </p>
              </Link>

              <Link
                href="/admin/ai-providers/music-video"
                className="rounded-xl border border-[#E5E7EB] bg-white p-4 transition-colors hover:border-[var(--vc-border-hover)]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#737373]">Music Video AI</span>
                  <Clapperboard className="h-4 w-4 text-rose-500" />
                </div>
                <div className="mt-2">
                  <span className="rounded-md bg-[var(--vc-subcard)] px-2.5 py-0.5 text-xs font-bold text-rose-500">
                    {isKm ? "មិនទាន់ដាក់ឱ្យប្រើ" : "Not Yet Enabled"}
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-[#737373]">
                  {isKm ? "ត្រៀមសម្រាប់ AI MV & Lyric Video" : "Reserved for AI MV & Lyric Video"}
                </p>
              </Link>

              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#737373]">
                    {isKm ? "សុវត្ថិភាព API Key" : "API Key Security"}
                  </span>
                  <KeyRound className="h-4 w-4 text-[var(--vc-muted)]" />
                </div>
                <p className="mt-1.5 text-sm font-bold text-[var(--vc-muted)]">
                  {isKm ? "Encrypted Vault (Fernet)" : "Encrypted Vault"}
                </p>
                <p className="mt-1 text-[11px] text-[#737373]">
                  {isKm ? "មិនដែលបង្ហាញ Key ពេញឡើយ" : "Plaintext keys are never exposed"}
                </p>
              </div>
            </div>

            {/* AI Menu Availability & Maintenance */}
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
                <div>
                  <h2 className="text-sm font-bold text-[#171717]">
                    {isKm ? "ស្ថានភាព និងកាលវិភាគម៉ឺនុយ AI" : "AI Menu Availability & Schedule"}
                  </h2>
                  <p className="mt-1 text-[11px] text-[#737373]">
                    {isKm
                      ? "បើក/បិទ AI នីមួយៗ កំណត់ថ្ងៃចាប់ផ្ដើម និងសារជូនដំណឹងពេលថែទាំ។ ការកំណត់ប៉ះពាល់ដល់ម៉ឺនុយ Studio និងចំណុចប្រើ AI ដែលភ្ជាប់។"
                      : "Enable or disable each AI tool, schedule its launch, and publish a maintenance notice. Settings apply to Studio menus and connected AI operations."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveAiTools()}
                  disabled={!controlPlane || savingAiTools || loading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--vc-text)] px-4 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingAiTools ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុកការកំណត់ AI" : "Save AI Settings"}
                </button>
              </div>

              {!controlPlane ? (
                <div className="py-6 text-center text-xs text-[#737373]">
                  {loading ? (isKm ? "កំពុងផ្ទុកការកំណត់ AI..." : "Loading AI settings...") : isKm ? "មិនអាចផ្ទុកការកំណត់ AI បានទេ" : "AI settings are unavailable."}
                </div>
              ) : (
                <div>
                  <div className="hidden grid-cols-[minmax(0,1fr)_150px_215px_minmax(220px,1fr)] gap-2 px-3 pb-1.5 text-[10px] font-semibold text-[#737373] lg:grid">
                    <span>{isKm ? "ម៉ឺនុយ AI" : "AI tool"}</span>
                    <span>{isKm ? "ស្ថានភាព" : "Status"}</span>
                    <span>{isKm ? "ថ្ងៃ/ម៉ោងបើក" : "Launch date & time"}</span>
                    <span>{isKm ? "សារថែទាំ" : "Maintenance notice"}</span>
                  </div>
                  <div className="space-y-1.5">
                  {AI_MENU_TOOLS.map((item) => {
                    const policy = controlPlane.config.tools?.[item.key] || {
                      availability: "coming_soon" as const,
                      enabled: true,
                      maintenance: false,
                    };
                    const scheduledAt = policy.available_from ? new Date(policy.available_from) : null;
                    const isScheduled = Boolean(
                      policy.availability === "enabled" && scheduledAt && !Number.isNaN(scheduledAt.getTime()) && scheduledAt.getTime() > nowTs
                    );
                    const selectedStatus = policy.maintenance
                      ? "maintenance"
                      : policy.availability;
                    return (
                      <div key={item.key} className="grid grid-cols-1 gap-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 lg:grid-cols-[minmax(0,1fr)_150px_215px_minmax(220px,1fr)] lg:items-center">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#171717]">{isKm ? item.km : item.en}</p>
                          {isScheduled && scheduledAt && (
                            <p className="mt-0.5 inline-flex items-center gap-1 truncate text-[9px] font-semibold text-rose-500">
                              <Clock3 className="h-3 w-3" />
                              {isKm ? `នឹងបើក ${scheduledAt.toLocaleString()}` : `Opens ${scheduledAt.toLocaleString()}`}
                            </p>
                          )}
                        </div>
                        <AiToolStatusDropdown
                          value={selectedStatus}
                          isKm={isKm}
                          ariaLabel={`${isKm ? "ស្ថានភាព" : "Status"}: ${isKm ? item.km : item.en}`}
                          onChange={(next) => setAiToolStatus(item.key, next)}
                        />
                        <label>
                          <input
                            type="datetime-local"
                            aria-label={`${isKm ? "ថ្ងៃ និងម៉ោងបើកប្រើ" : "Launch date and time"}: ${isKm ? item.km : item.en}`}
                            title={isKm ? "ប្រើតំបន់ម៉ោងក្នុងឧបករណ៍នេះ" : "Uses your device's local time"}
                            value={toLocalDateTime(policy.available_from)}
                            disabled={selectedStatus !== "enabled"}
                            onChange={(e) => updateAiTool(item.key, { available_from: e.target.value ? new Date(e.target.value).toISOString() : null })}
                            className="h-8 w-full rounded-md border border-[#E5E7EB] bg-white px-2 text-[10px] text-[#171717] disabled:bg-neutral-100 disabled:text-neutral-400"
                          />
                        </label>
                        {selectedStatus === "maintenance" ? (
                          <label>
                            <input
                              type="text"
                              maxLength={400}
                              aria-label={`${isKm ? "សារថែទាំ" : "Maintenance notice"}: ${isKm ? item.km : item.en}`}
                              value={policy.maintenance_message || ""}
                              onChange={(e) => updateAiTool(item.key, { maintenance_message: e.target.value })}
                              placeholder={isKm ? "កំពុងជួសជុល សូមសាកល្បងម្ដងទៀតពេលក្រោយ" : "We are improving this AI tool. Please try again later."}
                              className="h-8 w-full rounded-md border border-[#E5E7EB] bg-white px-2 text-[11px] text-[#171717]"
                            />
                          </label>
                        ) : (
                          <span className="hidden text-[10px] text-[#A3A3A3] lg:block">—</span>
                        )}
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}
            </section>

            {/* Tool-to-Provider Routing Card */}
            <form
              onSubmit={handleSaveRouting}
              className="rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-[var(--vc-muted)]" />
                  <div>
                    <h2 className="text-sm font-bold text-[#171717]">
                      {isKm
                        ? "ការភ្ជាប់ AI Provider ទៅកាន់ Studio Tools នីមួយៗ"
                        : "Studio Tool → AI Provider Routing"}
                    </h2>
                    <p className="text-[11px] text-[#737373]">
                      {isKm
                        ? "ជ្រើសរើស AI Provider API ដែលត្រូវប្រើសម្រាប់ Tool ទី ១, ទី ២ និង Tool ផ្សេងៗទៀត"
                        : "Select which configured AI Provider API powers each Studio production tool."}
                    </p>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingRouting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--vc-text)] px-4 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90 disabled:opacity-50"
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

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {/* Tool 1: Music Generator */}
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#171717]">
                      {isKm ? "Tool ទី ១ · ការបង្កើតចម្រៀង" : "Tool 1 · AI Music Generator"}
                    </span>
                    <span className="rounded-md bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-bold text-[var(--vc-muted)]">
                      Music AI
                    </span>
                  </div>
                  <AiSelectDropdown
                    value={routing.music_generator_engine_slug}
                    placeholder={isKm ? "ប្រើ Primary Music AI ស្វ័យប្រវត្តិ" : "Use Primary Music AI"}
                    ariaLabel={isKm ? "Tool ទី ១ · ការបង្កើតចម្រៀង" : "Tool 1 · AI Music Generator"}
                    onChange={(next) =>
                      setRouting((r) => ({ ...r, music_generator_engine_slug: next }))
                    }
                    options={[
                      {
                        value: "",
                        label: isKm ? "ប្រើ Primary Music AI ស្វ័យប្រវត្តិ" : "Use Primary Music AI",
                      },
                      ...musicEngines.map((m) => ({
                        value: m.slug,
                        label: m.name,
                        badge: m.has_api_key ? "Key OK" : "No Key",
                        badgeTone: (m.has_api_key ? "ok" : "muted") as "ok" | "muted",
                      })),
                    ]}
                  />
                </div>

                {/* Tool 2: Lyrics Generator */}
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#171717]">
                      {isKm ? "Tool ទី ២ · ការបង្កើតទំនុកច្រៀង" : "Tool 2 · AI Lyrics Generator"}
                    </span>
                    <span className="rounded-md bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-bold text-[var(--vc-muted)]">
                      LLM AI
                    </span>
                  </div>
                  <AiSelectDropdown
                    value={routing.lyrics_provider_slug}
                    placeholder={isKm ? "ជ្រើសរើស LLM Provider" : "Select LLM Provider"}
                    ariaLabel={isKm ? "Tool ទី ២ · ការបង្កើតទំនុកច្រៀង" : "Tool 2 · AI Lyrics Generator"}
                    onChange={(next) =>
                      setRouting((r) => ({ ...r, lyrics_provider_slug: next }))
                    }
                    options={[
                      {
                        value: "",
                        label: isKm ? "ជ្រើសរើស LLM Provider" : "Select LLM Provider",
                      },
                      ...otherProviders.map((p) => ({
                        value: p.slug,
                        label: p.name,
                        badge: p.has_api_key ? "Key OK" : "No Key",
                        badgeTone: (p.has_api_key ? "ok" : "muted") as "ok" | "muted",
                      })),
                    ]}
                  />
                </div>

                {/* Tool 4: Cover Generator */}
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#171717]">
                      {isKm ? "Tool ទី ៤ · ការបង្កើតគម្របរូបភាព" : "Tool 4 · AI Cover Generator"}
                    </span>
                    <span className="rounded-md bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-bold text-[var(--vc-muted)]">
                      Image AI
                    </span>
                  </div>
                  <AiSelectDropdown
                    value={routing.cover_provider_slug}
                    placeholder={isKm ? "ជ្រើសរើស Image/Multimodal AI" : "Select Image/Multimodal AI"}
                    ariaLabel={isKm ? "Tool ទី ៤ · ការបង្កើតគម្របរូបភាព" : "Tool 4 · AI Cover Generator"}
                    onChange={(next) =>
                      setRouting((r) => ({ ...r, cover_provider_slug: next }))
                    }
                    options={[
                      {
                        value: "",
                        label: isKm ? "ជ្រើសរើស Image/Multimodal AI" : "Select Image/Multimodal AI",
                      },
                      ...otherProviders.map((p) => ({
                        value: p.slug,
                        label: p.name,
                        badge: p.has_api_key ? "Key OK" : "No Key",
                        badgeTone: (p.has_api_key ? "ok" : "muted") as "ok" | "muted",
                      })),
                    ]}
                  />
                </div>

                {/* Tool 3 & Tool 5 Info (GPU Worker) */}
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 md:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Cpu className="h-4 w-4 text-[var(--vc-muted)]" />
                    <p className="text-xs text-[#525252]">
                      <strong className="text-[#171717]">
                        {isKm
                          ? "Tool ទី ៣ (ការបំម្លែងសម្លេង) & Tool ទី ៥ (ការសម្រួលសម្លេង)"
                          : "Tool 3 (Voice Conversion) & Tool 5 (Audio Enhancement)"}
                      </strong>{" "}
                      —{" "}
                      {isKm
                        ? "ដំណើរការផ្ទាល់លើ Self-Hosted GPU Worker (Demucs + RVC / SoulX-SVC)។"
                        : "Powered directly by our Self-Hosted GPU Worker (Demucs + RVC / SoulX-SVC)."}
                    </p>
                  </div>
                  <Link
                    href="/admin/infrastructure/gpu-workers"
                    className="text-xs font-semibold text-[var(--vc-muted)] hover:underline"
                  >
                    {isKm ? "គ្រប់គ្រង GPU Worker →" : "Manage GPU Workers →"}
                  </Link>
                </div>
              </div>
            </form>
          </>
        )}

        {/* ==================== MUSIC AI (COMPACT LIST) ==================== */}
        {section === "music-ai" && (
          <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
            {musicEngines.length === 0 && !loading ? (
              <div className="p-8 text-center text-xs text-[#737373]">
                {isKm ? "មិនទាន់មាន Music AI Provider ទេ។ ចុច «បន្ថែម Music AI» ដើម្បីចាប់ផ្ដើម។" : "No Music AI providers found."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] table-fixed text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-[#FAFAFA] text-[11px] font-semibold text-[#737373]">
                      <th className="w-[26%] px-4 py-2.5">{isKm ? "ឈ្មោះ Provider" : "Provider"}</th>
                      <th className="w-[22%] px-3 py-2.5">{isKm ? "Model / Endpoint" : "Model / Endpoint"}</th>
                      <th className="w-[12%] px-3 py-2.5">{isKm ? "API Key" : "API Key"}</th>
                      <th className="w-[12%] px-3 py-2.5">{isKm ? "ស្ថានភាព" : "Status"}</th>
                      <th className="w-[28%] px-4 py-2.5 text-right">{isKm ? "សកម្មភាព" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {musicEngines.map((engine) => (
                      <tr
                        key={engine.id}
                        className="border-b border-[#E5E7EB] last:border-b-0 transition-colors hover:bg-[#FAFAFA]"
                      >
                        <td className="px-4 py-2.5 align-middle">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate font-semibold text-[#171717]" title={engine.name}>
                              {engine.name}
                            </span>
                            {engine.is_primary && (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--vc-muted)]">
                                <Star className="h-2.5 w-2.5" />
                                Primary
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 min-w-0">
                            <span className="truncate font-mono text-[10px] text-[#737373]">{engine.slug}</span>
                            {engine.docs_url && (
                              <a
                                href={engine.docs_url}
                                target="_blank"
                                rel="noreferrer"
                                className="shrink-0 text-[10px] font-semibold text-[var(--vc-muted)] hover:underline"
                              >
                                API
                              </a>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-2.5 align-middle">
                          <p className="truncate font-mono text-[11px] text-[#171717]" title={engine.default_model_id || ""}>
                            {engine.default_model_id || "—"}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-[#737373]" title={engine.api_base_url || ""}>
                            {engine.api_base_url || (isKm ? "មិនទាន់កំណត់ URL" : "No Base URL")}
                          </p>
                        </td>

                        <td className="px-3 py-2.5 align-middle">
                          <span
                            className={`inline-flex max-w-full truncate items-center rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              engine.has_api_key
                                ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                                : engine.slug === "ace-step-local"
                                ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                                : "bg-neutral-500/15 text-[#A1A1AA]"
                            }`}
                          >
                            {engine.has_api_key
                              ? `${isKm ? "មាន Key" : "Set"}${engine.key_hint ? ` · ${engine.key_hint}` : ""}`
                              : engine.slug === "ace-step-local"
                              ? "Local Worker"
                              : isKm
                              ? "មិនទាន់ដាក់"
                              : "Missing"}
                          </span>
                        </td>

                        <td className="px-3 py-2.5 align-middle">
                          {(() => {
                            const st = String(engine.status || "not_configured").toLowerCase();
                            const isAvail = st === "available" || st === "online" || st === "active" || st === "ready";
                            const isErr = st === "error" || st === "failed" || st === "offline";
                            const label = isAvail
                              ? isKm ? "ដំណើរការ" : "Available"
                              : isErr
                              ? isKm ? "មានបញ្ហា" : "Error"
                              : isKm ? "មិនទាន់កំណត់" : "Not Configured";
                            return (
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                                  isAvail
                                    ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                                    : isErr
                                    ? "bg-[var(--vc-subcard)] text-rose-500"
                                    : "bg-zinc-500/15 text-zinc-400"
                                }`}
                                title={engine.status}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    isAvail ? "bg-emerald-500" : isErr ? "bg-rose-500" : "bg-zinc-500"
                                  }`}
                                />
                                {label}
                              </span>
                            );
                          })()}
                        </td>

                        <td className="px-4 py-2.5 align-middle text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setKeyTarget({ kind: "music", id: engine.id, name: engine.name });
                                setApiKeyInput("");
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-1 text-[11px] font-semibold text-[#171717] hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)]"
                            >
                              <KeyRound className="h-3 w-3" />
                              Key
                            </button>

                            <button
                              type="button"
                              disabled={busyId === engine.id}
                              onClick={() => void handleTestMusic(engine)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-1 text-[11px] font-semibold text-[#171717] hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)] disabled:opacity-50"
                            >
                              <TestTube2 className="h-3 w-3" />
                              {isKm ? "តេស្ត" : "Test"}
                            </button>

                            {engine.is_primary ? (
                              <span className="inline-flex w-[62px] shrink-0 items-center justify-center gap-0.5 rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] py-1 text-[10px] font-bold text-[var(--vc-muted)]">
                                <Star className="h-2.5 w-2.5" />
                                Main
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === engine.id}
                                onClick={() => void handleSetPrimaryMusic(engine)}
                                className="w-[62px] shrink-0 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] py-1 text-center text-[11px] font-semibold text-[#525252] hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)] disabled:opacity-50"
                              >
                                Primary
                              </button>
                            )}

                            <button
                              type="button"
                              role="switch"
                              aria-checked={engine.enabled}
                              aria-label={engine.enabled ? "Disable provider" : "Enable provider"}
                              disabled={busyId === engine.id}
                              onClick={() => void handleToggleMusic(engine)}
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors disabled:opacity-50 ${
                                engine.enabled
                                  ? "border-emerald-500/60 bg-emerald-500"
                                  : "border-[var(--vc-border)] bg-[var(--vc-subcard)]"
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full shadow transition-transform ${
                                  engine.enabled
                                    ? "translate-x-[17px] bg-white"
                                    : "translate-x-[2px] bg-[var(--vc-muted)]"
                                }`}
                              />
                            </button>

                            {engine.slug !== "ace-step-local" ? (
                              <button
                                type="button"
                                title={isKm ? "លុប AI Provider" : "Delete AI Provider"}
                                disabled={busyId === engine.id}
                                onClick={() => setDeleteTarget({ kind: "music", id: engine.id, name: engine.name })}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500 transition-colors hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <span className="inline-block h-7 w-7 shrink-0" aria-hidden="true" />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ==================== MUSIC VIDEO (VIDEO AI ONLY · COMING SOON) ==================== */}
        {section === "music-video" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 shrink-0 text-rose-500" />
                <p className="text-xs text-[#171717]">
                  <strong className="text-rose-500">
                    {isKm ? "ឆាប់ៗនេះ · មិនទាន់ដាក់ឱ្យប្រើប្រាស់ទេ" : "Coming Soon · Not Yet Enabled"}
                  </strong>{" "}
                  —{" "}
                  <span className="text-[#525252]">
                    {isKm
                      ? "បញ្ជីខាងក្រោមជា Video AI Providers សុទ្ធ ដែលបានរៀបចំទុកសម្រាប់ជំហានបង្កើត Music Video ក្នុងស្ទូឌីយោ។"
                      : "Dedicated Video AI providers reserved for the upcoming Studio Music Video feature."}
                  </span>
                </p>
              </div>
              <span className="rounded-md bg-[var(--vc-subcard)] px-2.5 py-0.5 text-[10px] font-bold text-rose-500">
                {VIDEO_AI_PROVIDERS.filter((v) => !videoHiddenSlugs.includes(v.slug)).length} Video AI
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] table-fixed text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-[#FAFAFA] text-[11px] font-semibold text-[#737373]">
                      <th className="w-[26%] px-4 py-2.5">{isKm ? "Video AI Provider" : "Video AI Provider"}</th>
                      <th className="w-[28%] px-3 py-2.5">{isKm ? "Model / Endpoint" : "Model / Endpoint"}</th>
                      <th className="w-[22%] px-3 py-2.5">{isKm ? "សមត្ថភាព" : "Capability"}</th>
                      <th className="w-[12%] px-3 py-2.5">{isKm ? "ស្ថានភាព" : "Status"}</th>
                      <th className="w-[12%] px-4 py-2.5 text-right">{isKm ? "សកម្មភាព" : "Action"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VIDEO_AI_PROVIDERS.filter((v) => !videoHiddenSlugs.includes(v.slug)).map((v) => {
                      const isOn = Boolean(videoEnabledMap[v.slug]);
                      return (
                      <tr
                        key={v.slug}
                        className="border-b border-[#E5E7EB] last:border-b-0 transition-colors hover:bg-[#FAFAFA]"
                      >
                        <td className="px-4 py-2.5 align-middle">
                          <div className="truncate font-semibold text-[#171717]" title={v.name}>
                            {v.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 min-w-0">
                            <span className="truncate font-mono text-[10px] text-[#737373]">{v.slug}</span>
                            <a
                              href={v.docsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="shrink-0 text-[10px] font-semibold text-[var(--vc-muted)] hover:underline"
                            >
                              API
                            </a>
                          </div>
                        </td>

                        <td className="px-3 py-2.5 align-middle">
                          <p className="truncate font-mono text-[11px] text-[#171717]" title={v.model}>
                            {v.model}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-[#737373]" title={v.endpoint}>
                            {v.endpoint}
                          </p>
                        </td>

                        <td className="px-3 py-2.5 align-middle">
                          <span className="block truncate text-[11px] text-[#525252]">
                            {isKm ? v.noteKm : v.noteEn}
                          </span>
                        </td>

                        <td className="px-3 py-2.5 align-middle">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              isOn
                                ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                                : "bg-[var(--vc-subcard)] text-rose-500"
                            }`}
                          >
                            {isOn ? (isKm ? "បើក" : "Enabled") : isKm ? "បានបិទ" : "Disabled"}
                          </span>
                        </td>

                        <td className="px-4 py-2.5 align-middle text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isOn}
                              aria-label={isOn ? `Disable ${v.name}` : `Enable ${v.name}`}
                              disabled={busyId === v.slug}
                              onClick={() => void handleToggleVideo(v.slug, v.name)}
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                                isOn ? "border border-emerald-500/60 bg-emerald-500" : "border border-[var(--vc-border)] bg-[var(--vc-subcard)]"
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full shadow transition-transform ${
                                  isOn ? "translate-x-[17px] bg-white" : "translate-x-[2px] bg-[var(--vc-muted)]"
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              title={isKm ? "លុប Video AI" : "Delete Video AI"}
                              disabled={busyId === v.slug}
                              onClick={() => setDeleteTarget({ kind: "video", id: v.slug, name: v.name })}
                              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-1.5 text-rose-500 transition-colors hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================== OTHER AI PROVIDERS (COMPACT LIST) ==================== */}
        {section === "other-ai" && (
          <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
            {otherProviders.length === 0 && !loading ? (
              <div className="p-8 text-center text-xs text-[#737373]">
                {isKm ? "មិនទាន់មាន AI Provider ផ្សេងទៀតទេ។" : "No other AI providers found."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] table-fixed text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-[#FAFAFA] text-[11px] font-semibold text-[#737373]">
                      <th className="w-[26%] px-4 py-2.5">{isKm ? "ឈ្មោះ Provider" : "Provider"}</th>
                      <th className="w-[28%] px-3 py-2.5">{isKm ? "Model / Endpoint" : "Model / Endpoint"}</th>
                      <th className="w-[13%] px-3 py-2.5">{isKm ? "API Key" : "API Key"}</th>
                      <th className="w-[12%] px-3 py-2.5">{isKm ? "ស្ថានភាព" : "Status"}</th>
                      <th className="w-[21%] px-4 py-2.5 text-right">{isKm ? "សកម្មភាព" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {otherProviders.map((prov) => (
                      <tr
                        key={prov.id}
                        className="border-b border-[#E5E7EB] last:border-b-0 transition-colors hover:bg-[#FAFAFA]"
                      >
                        <td className="px-4 py-2.5 align-middle">
                          <div className="truncate font-semibold text-[#171717]" title={prov.name}>
                            {prov.name}
                          </div>
                          <span className="block truncate font-mono text-[10px] text-[#737373]">
                            {prov.provider_kind}
                          </span>
                        </td>

                        <td className="px-3 py-2.5 align-middle">
                          <p className="truncate font-mono text-[11px] text-[#171717]" title={prov.default_model_id || ""}>
                            {prov.default_model_id || "—"}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-[#737373]" title={prov.api_base_url || ""}>
                            {prov.api_base_url || "Default Endpoint"}
                          </p>
                        </td>

                        <td className="px-3 py-2.5 align-middle">
                          <span
                            className={`inline-flex max-w-full truncate items-center rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              prov.has_api_key
                                ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                                : "bg-neutral-500/15 text-[#737373]"
                            }`}
                          >
                            {prov.has_api_key
                              ? `${isKm ? "មាន Key" : "Set"}${prov.key_hint ? ` · ${prov.key_hint}` : ""}`
                              : isKm
                              ? "មិនទាន់ដាក់"
                              : "Missing"}
                          </span>
                        </td>

                        <td className="px-3 py-2.5 align-middle">
                          <span className="block truncate font-mono text-[11px] text-[#737373]" title={prov.status}>
                            {prov.status}
                          </span>
                        </td>

                        <td className="px-4 py-2.5 align-middle text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setKeyTarget({ kind: "other", id: prov.id, name: prov.name });
                                setApiKeyInput("");
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-1 text-[11px] font-semibold text-[#171717] hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)]"
                            >
                              <KeyRound className="h-3 w-3" />
                              Key
                            </button>

                            <button
                              type="button"
                              disabled={busyId === prov.id}
                              onClick={() => void handleTestOther(prov)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-1 text-[11px] font-semibold text-[#171717] hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)] disabled:opacity-50"
                            >
                              <TestTube2 className="h-3 w-3" />
                              {isKm ? "តេស្ត" : "Test"}
                            </button>

                            <button
                              type="button"
                              role="switch"
                              aria-checked={prov.enabled}
                              aria-label={prov.enabled ? "Disable provider" : "Enable provider"}
                              disabled={busyId === prov.id}
                              onClick={() => void handleToggleOther(prov)}
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                                prov.enabled ? "border border-emerald-500/60 bg-emerald-500" : "border border-[var(--vc-border)] bg-[var(--vc-subcard)]"
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full shadow transition-transform ${
                                  prov.enabled ? "translate-x-[17px] bg-white" : "translate-x-[2px] bg-[var(--vc-muted)]"
                                }`}
                              />
                            </button>

                            <button
                              type="button"
                              title={isKm ? "លុប AI Provider" : "Delete AI Provider"}
                              disabled={busyId === prov.id}
                              onClick={() => setDeleteTarget({ kind: "other", id: prov.id, name: prov.name })}
                              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-1.5 text-rose-500 transition-colors hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ==================== DELETE CONFIRMATION MODAL ==================== */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#171717]">
                  {isKm ? "បញ្ជាក់ការលុប AI Provider" : "Confirm Delete AI Provider"}
                </h3>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-lg p-1 text-[#737373] hover:bg-[#F5F5F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[#525252]">
                {isKm
                  ? `តើបងពិតជាចង់លុប «${deleteTarget.name}» ចេញពីបញ្ជីមែនទេ?`
                  : `Are you sure you want to delete "${deleteTarget.name}" from the list?`}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#525252]"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--vc-text)] px-4 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleting ? (isKm ? "កំពុងលុប..." : "Deleting...") : isKm ? "លុប" : "Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== API KEY MODAL ==================== */}
        {keyTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <form
              onSubmit={handleSaveApiKey}
              className="w-full max-w-md space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#171717]">
                  {isKm ? `ដាក់ API Key · ${keyTarget.name}` : `Set API Key · ${keyTarget.name}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setKeyTarget(null)}
                  className="rounded-lg p-1 text-[#737373] hover:bg-[#F5F5F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-[#737373]">
                {isKm
                  ? "API Key នឹងត្រូវបាន Encrypt ដោយសុវត្ថិភាពនៅលើ Server (Fernet Vault) ហើយមិនដែលបង្ហាញវិញជា Plaintext ឡើយ។ (ត្រូវការសិទ្ធិ SUPER_ADMIN)"
                  : "API key is encrypted server-side and never returned in plaintext. Requires SUPER_ADMIN role."}
              </p>
              <input
                type="password"
                autoComplete="off"
                required
                minLength={8}
                placeholder="sk-... / api_..."
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 font-mono text-sm text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setKeyTarget(null)}
                  className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#525252]"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={savingKey}
                  className="rounded-xl bg-[var(--vc-text)] px-4 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90 disabled:opacity-50"
                >
                  {savingKey ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុក API Key" : "Save API Key"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ==================== ADD MUSIC AI MODAL ==================== */}
        {showAddMusic && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <form
              onSubmit={handleCreateMusic}
              className="w-full max-w-md space-y-3 rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#171717]">
                  {isKm ? "បន្ថែម Music AI Provider ថ្មី" : "Add Music AI Provider"}
                </h3>
                <button type="button" onClick={() => setShowAddMusic(false)} className="rounded-lg p-1 text-[#737373]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="slug (e.g. suno-api, mureka, minimax-music)"
                value={newMusicSlug}
                onChange={(e) => setNewMusicSlug(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
              />
              <input
                type="text"
                required
                placeholder={isKm ? "ឈ្មោះ Provider (ឧ. Suno API / Mureka)" : "Provider Name"}
                value={newMusicName}
                onChange={(e) => setNewMusicName(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
              />
              <AiSelectDropdown
                value={newMusicKind}
                placeholder="Engine Type"
                ariaLabel="Engine Type"
                onChange={setNewMusicKind}
                options={[
                  { value: "external_api", label: "External Music API" },
                  { value: "self_hosted", label: "Self-Hosted GPU Engine" },
                ]}
              />
              <input
                type="url"
                placeholder="API Base URL (https://api.example.com/v1)"
                value={newMusicUrl}
                onChange={(e) => setNewMusicUrl(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
              />
              <input
                type="text"
                placeholder="Default Model ID (optional)"
                value={newMusicModel}
                onChange={(e) => setNewMusicModel(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMusic(false)}
                  className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#525252]"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--vc-text)] px-4 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90"
                >
                  {isKm ? "បង្កើត" : "Create"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ==================== ADD OTHER AI MODAL ==================== */}
        {showAddOther && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <form
              onSubmit={handleCreateOther}
              className="w-full max-w-md space-y-3 rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#171717]">
                  {isKm ? "បន្ថែម AI Provider ថ្មី" : "Add AI Provider"}
                </h3>
                <button type="button" onClick={() => setShowAddOther(false)} className="rounded-lg p-1 text-[#737373]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="slug (e.g. gemini-pro, openai-gpt, flux-cover)"
                value={newOtherSlug}
                onChange={(e) => setNewOtherSlug(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
              />
              <input
                type="text"
                required
                placeholder={isKm ? "ឈ្មោះ Provider (ឧ. Google Gemini / OpenAI)" : "Provider Name"}
                value={newOtherName}
                onChange={(e) => setNewOtherName(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
              />
              <AiSelectDropdown
                value={newOtherKind}
                placeholder="Provider Type"
                ariaLabel="Provider Type"
                onChange={setNewOtherKind}
                options={[
                  { value: "google_gemini", label: "Google Gemini" },
                  { value: "openai", label: "OpenAI" },
                  { value: "anthropic", label: "Anthropic" },
                  { value: "deepseek", label: "DeepSeek" },
                  { value: "groq", label: "Groq" },
                  { value: "openrouter", label: "OpenRouter" },
                  { value: "local_llm", label: "Local LLM" },
                  { value: "custom", label: "Custom / Image API" },
                ]}
              />
              <input
                type="url"
                placeholder="API Base URL (optional)"
                value={newOtherUrl}
                onChange={(e) => setNewOtherUrl(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
              />
              <input
                type="text"
                placeholder="Default Model ID (e.g. gemini-2.5-flash)"
                value={newOtherModel}
                onChange={(e) => setNewOtherModel(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddOther(false)}
                  className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#525252]"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--vc-text)] px-4 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90"
                >
                  {isKm ? "បង្កើត" : "Create"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
