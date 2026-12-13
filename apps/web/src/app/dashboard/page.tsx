"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  AudioWaveform,
  Bell,
  Coins,
  CreditCard,
  Disc3,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  Mic2,
  Play,
  Search,
  Shuffle,
  Sparkles,
  Wand2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { StudioTrackCard } from "@/components/StudioTrackCard";
import { usePlayer } from "@/components/AudioPlayer";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { fetchStudioRuntimeConfig } from "@/lib/studio-runtime-config";
import styles from "./StudioHome.module.css";

interface StylePreset {
  id: string;
  genre: string;
  km: string;
  en: string;
  prompt: string;
}

const FLOW_STYLE_PRESETS: StylePreset[] = [
  { id: "romvong", genre: "Khmer Romvong", km: "រាំវង់ Modern", en: "Modern Romvong", prompt: "Upbeat Modern Khmer Romvong dance groove with traditional skor percussion and warm synth" },
  { id: "khmer-pop", genre: "Khmer Pop", km: "Pop ខ្មែរ", en: "Khmer Pop", prompt: "Emotional modern Khmer Pop ballad, crystalline piano, lush strings, expressive vocals" },
  { id: "pinpeat", genre: "Pinpeat Fusion", km: "ពិណពាទ្យ Fusion", en: "Pinpeat Fusion", prompt: "Cinematic Khmer Pinpeat roneat ek xylophone fused with deep atmospheric electronic bass" },
  { id: "acoustic", genre: "Acoustic Ballad", km: "Acoustic Ballad", en: "Acoustic Ballad", prompt: "Intimate fingerpicked acoustic guitar ballad, warm evening vocal atmosphere, 86 BPM" },
  { id: "lofi", genre: "Lo-Fi Chill", km: "Lo-Fi Chill", en: "Lo-Fi Chill", prompt: "Relaxing Phnom Penh midnight Lo-Fi beat with Rhodes electric piano and soft vinyl warmth" },
  { id: "hiphop", genre: "Khmer Hip-Hop", km: "Hip-Hop ខ្មែរ", en: "Khmer Hip-Hop", prompt: "Hard-hitting Khmer Hip-Hop trap production, deep 808 bass, crisp hi-hats, 130 BPM" },
  { id: "edm", genre: "EDM Club", km: "EDM Club", en: "EDM Club", prompt: "High-energy festival EDM anthem, euphoric synth lead, punchy sub-bass drop, 128 BPM" },
  { id: "kantrum", genre: "Kantrum", km: "កន្ទ្រឹម Remix", en: "Kantrum Remix", prompt: "Energetic Khmer Kantrum rhythm with tro sau fiddle lead and modern club percussion, 124 BPM" },
];

export default function DashboardPage() {
  const router = useRouter();
  const { currentTrack, isPlaying, playTrack, setQueue } = usePlayer();
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [quickPrompt, setQuickPrompt] = useState("");
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);

  const [songs, setSongs] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [profile, setProfile] = useState<any | null>(null);
  const [plans, setPlans] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [toolAvailability, setToolAvailability] = useState<Record<string, string>>({
    ai_music_generator: "enabled",
    ai_lyrics_generator: "enabled",
    ai_voice_studio: "enabled",
    ai_cover_generator: "enabled",
    ai_audio_tools: "enabled",
    audio_enhancer: "enabled",
  });

  const toggleStyleChip = (preset: StylePreset) => {
    setSelectedStyles((prev) => {
      const exists = prev.includes(preset.id);
      const next = exists ? prev.filter((id) => id !== preset.id) : [...prev.slice(-2), preset.id];
      const chosen = FLOW_STYLE_PRESETS.filter((p) => next.includes(p.id));
      if (chosen.length === 1) {
        setQuickPrompt(chosen[0].prompt);
      } else if (chosen.length > 1) {
        const fusionNames = chosen.map((c) => c.genre).join(" + ");
        setQuickPrompt(`${fusionNames} fusion track — ${chosen.map((c) => c.prompt).join("; ")}`);
      }
      return next;
    });
  };

  const handleSurpriseMe = () => {
    const pick = FLOW_STYLE_PRESETS[Math.floor(Math.random() * FLOW_STYLE_PRESETS.length)];
    setSelectedStyles([pick.id]);
    setQuickPrompt(pick.prompt);
  };

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (quickPrompt.trim()) params.set("prompt", quickPrompt.trim());
    if (selectedStyles.length > 0) {
      const primary = FLOW_STYLE_PRESETS.find((p) => p.id === selectedStyles[0]);
      if (primary) params.set("style", primary.genre);
    }
    const qs = params.toString();
    router.push(qs ? `/ai-music-generator?${qs}` : "/ai-music-generator");
  };

  const loadStudio = async () => {
    try {
      const [sRes, jRes, projectRes, notificationRes, profileRes, plansRes] = await Promise.all([
        apiFetch<{ items: any[] }>("/library/songs"),
        apiFetch<{ items: any[] }>("/jobs/history?limit=8"),
        apiFetch<any>("/projects"),
        apiFetch<{ items: any[] }>("/users/notifications"),
        apiFetch<any>("/users/profile"),
        apiFetch<any>("/studio/plans"),
      ]);
      const runtime = await fetchStudioRuntimeConfig();
      if (runtime?.config?.tools) {
        const tools = runtime.config.tools;
        const availability = (key: string) => {
          const item = tools[key];
          if (!item) return "enabled";
          if (item.maintenance) return "maintenance";
          if (item.availability === "disabled" || item.enabled === false) return "disabled";
          return "enabled";
        };
        setToolAvailability({
          ai_music_generator: availability("ai_music_generator"),
          ai_lyrics_generator: availability("lyrics_generator"),
          ai_voice_studio: availability("voice_conversion"),
          ai_cover_generator: availability("music_cover_generator"),
          ai_audio_tools: availability("vocal_separation"),
          audio_enhancer: availability("audio_enhancer"),
        });
      }
      setSongs(sRes.items || []);
      setJobs(jRes.items || []);
      setProjects(Array.isArray(projectRes) ? projectRes : projectRes?.items || []);
      setNotifications(notificationRes.items || []);
      setProfile(profileRes);
      setPlans(plansRes);
    } catch {
      // handled by AppShell
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudio();
    const timer = setInterval(loadStudio, 6000);
    return () => clearInterval(timer);
  }, []);

  const toggleFav = async (song: any) => {
    try {
      await apiFetch(`/library/songs/${song.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_favorite: !song.is_favorite }),
      });
      loadStudio();
    } catch {
      // ignore
    }
  };

  const handlePlayAll = () => {
    const playable = filteredSongs
      .filter((s) => Boolean(s.download_url))
      .map((s) => ({
        id: s.id,
        title: s.title,
        subtitle: s.genre || s.source_type || "MusicKH AI",
        url: s.download_url,
        peaks: s.waveform_peaks,
      }));
    if (playable.length > 0) {
      setQueue(playable, 0);
    }
  };

  const activeJobs = jobs.filter((j) => j.status === "queued" || j.status === "processing");
  const filteredSongs = songs.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (s.title || "").toLowerCase().includes(q) ||
      (s.genre || "").toLowerCase().includes(q) ||
      (s.source_type || "").toLowerCase().includes(q)
    );
  });

  const studioTools = [
    {
      key: "ai_music_generator",
      href: "/ai-music-generator",
      label: t("studioNav.approved.items.aiMusicGenerator"),
      description: t("studioNav.approved.descriptions.aiMusicGenerator"),
      Icon: Sparkles,
      accent: "bg-gradient-to-br from-[#9333EA] to-[#EC4899] text-white",
      primary: true,
    },
    {
      key: "ai_voice_studio",
      href: "/voice-conversion",
      label: t("studioNav.approved.items.aiVoiceStudio"),
      description: t("studioNav.approved.descriptions.aiVoiceStudio"),
      Icon: Mic2,
      accent: "bg-[#9333EA]/20 border border-[#A855F7]/35 text-[#D8B4FE]",
      primary: false,
    },
    {
      key: "ai_lyrics_generator",
      href: "/lyrics-studio",
      label: t("studioNav.approved.items.aiLyricsGenerator"),
      description: t("studioNav.approved.descriptions.aiLyricsGenerator"),
      Icon: FileText,
      accent: "bg-[#06B6D4]/15 border border-[#06B6D4]/30 text-[#67E8F9]",
      primary: false,
    },
    {
      key: "ai_cover_generator",
      href: "/cover-art-studio",
      label: t("studioNav.approved.items.aiCoverGenerator"),
      description: t("studioNav.approved.descriptions.aiCoverGenerator"),
      Icon: ImageIcon,
      accent: "bg-[#EC4899]/15 border border-[#EC4899]/30 text-[#F472B6]",
      primary: false,
    },
    {
      key: "ai_audio_tools",
      href: "/separation",
      label: t("studioNav.approved.items.aiAudioTools"),
      description: t("studioNav.approved.descriptions.aiAudioTools"),
      Icon: AudioWaveform,
      accent: "bg-[#10B981]/15 border border-[#10B981]/30 text-[#6EE7B7]",
      primary: false,
    },
    {
      key: "audio_enhancer",
      href: "/dashboard/audio-enhancement",
      label: t("studioNav.approved.items.audioEnhancer"),
      description: t("studioNav.approved.descriptions.audioEnhancer"),
      Icon: Wand2,
      accent: "bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#FCD34D]",
      primary: false,
    },
  ];

  const unreadNotifs = notifications.filter((n) => !n.is_read).length;

  return (
    <AppShell>
      <div className="w-full flex flex-col gap-5">
        {/* Suno + Google MusicFX / Flow Hero Composer */}
        <section className={styles.heroCanvas}>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#A855F7]/35 bg-[#9333EA]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D8B4FE]">
                <Sparkles className="h-3 w-3" />
                <span>{isKm ? "ស្ទូឌីយោផលិតតន្ត្រី MusicKH AI" : "MusicKH AI Creative Studio"}</span>
              </div>
              <h1 className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F3FF]">
                {isKm
                  ? `សូមស្វាគមន៍ ${profile?.display_name || "សិល្បករ"}`
                  : `Create something unforgettable${profile?.display_name ? `, ${profile.display_name}` : ""}`}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#B8B3D1]">
                {isKm
                  ? "លាយបញ្ចូលរចនាប័ទ្មតន្ត្រីខ្មែរ និងសកល បង្កើតបទចម្រៀង បំប្លែងសំឡេង និងបំបែក Stem ក្នុងកន្លែងតែមួយ។"
                  : "Blend Khmer and modern genres, synthesize studio tracks, convert vocals, and separate stems in one workspace."}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSurpriseMe}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#252D5C] bg-[#0B0F23]/90 px-3 text-xs font-medium text-[#D8B4FE] hover:border-[#A855F7]/50 hover:text-white transition"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>{isKm ? "សាកគំនិតចៃដន្យ" : "Surprise Me"}</span>
              </button>
              <Link
                href="/voice-conversion"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#252D5C] bg-[#0B0F23]/90 px-3 text-xs font-medium text-[#F5F3FF] hover:border-[#A855F7]/50 transition"
              >
                <Mic2 className="h-3.5 w-3.5 text-[#D8B4FE]" />
                <span>{isKm ? "បំប្លែងសំឡេង" : "Voice Studio"}</span>
              </Link>
            </div>
          </div>

          {/* Interactive Flow Prompt Bar */}
          <form onSubmit={handleQuickCreate} className="mt-5 space-y-3">
            <div className={styles.promptBar}>
              <Sparkles className="h-4 w-4 text-[#C084FC] shrink-0" />
              <input
                data-bare-input="true"
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder={
                  isKm
                    ? "ពណ៌នាគំនិតបទចម្រៀងរបស់អ្នក... (ឧ. បទ Pop ខ្មែររ៉ូមែនទិក មានព្យាណូ និងសំឡេងស្រីស្រទន់)"
                    : "Describe the song you want to create... (e.g. Emotional Khmer Pop ballad with warm piano & strings)"
                }
                className={styles.promptInput}
              />
              <button
                type="submit"
                className="btn-primary inline-flex h-9.5 shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 sm:px-5 text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isKm ? "បង្កើតភ្លាម" : "Create Now"}</span>
              </button>
            </div>

            {/* Google MusicFX / Flow Style Mixer Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#9D97BC] mr-1">
                {isKm ? "លាយរចនាប័ទ្ម (ជ្រើសបានច្រើន)៖" : "Mix styles:"}
              </span>
              {FLOW_STYLE_PRESETS.map((preset) => {
                const active = selectedStyles.includes(preset.id);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => toggleStyleChip(preset)}
                    className={`${styles.styleChip} ${active ? styles.styleChipActive : ""}`}
                  >
                    <span>{isKm ? preset.km : preset.en}</span>
                  </button>
                );
              })}
            </div>
          </form>

          {/* Compact Live Workspace Stats */}
          <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <Link href="/credits" className={`${styles.statTile} ${styles.statTileInteractive} block`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#9D97BC]">{t("common.credits")}</span>
                <Coins className="h-3.5 w-3.5 text-[#F472B6]" />
              </div>
              <div className="mt-1.5 text-lg font-bold text-[#F5F3FF] tabular-nums">
                {profile?.credits?.balance ?? "—"}
              </div>
            </Link>
            <Link href="/projects" className={`${styles.statTile} ${styles.statTileInteractive} block`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#9D97BC]">{isKm ? "គម្រោង" : "Projects"}</span>
                <FolderKanban className="h-3.5 w-3.5 text-[#67E8F9]" />
              </div>
              <div className="mt-1.5 text-lg font-bold text-[#F5F3FF] tabular-nums">{projects.length}</div>
            </Link>
            <Link href="/subscription" className={`${styles.statTile} ${styles.statTileInteractive} block`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#9D97BC]">{isKm ? "គម្រោងបច្ចុប្បន្ន" : "Current Plan"}</span>
                <CreditCard className="h-3.5 w-3.5 text-[#D8B4FE]" />
              </div>
              <div className="mt-1.5 text-sm font-bold text-[#F5F3FF] truncate">
                {plans?.active_subscription?.plan_name || (isKm ? "ឥតគិតថ្លៃ" : "Free")}
              </div>
            </Link>
            <Link href="/profile" className={`${styles.statTile} ${styles.statTileInteractive} block`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#9D97BC]">{isKm ? "ការជូនដំណឹងថ្មី" : "Notifications"}</span>
                <Bell className="h-3.5 w-3.5 text-[#C084FC]" />
              </div>
              <div className="mt-1.5 text-lg font-bold text-[#F5F3FF] tabular-nums">{unreadNotifs}</div>
            </Link>
          </div>
        </section>

        {/* All 5 Live Studio Workspaces */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9D97BC]">
              {isKm ? "ឧបករណ៍ស្ទូឌីយោទាំងអស់" : "Studio Workspaces"}
            </h2>
            <span className="text-[11px] text-[#6EE7B7] font-medium">
              {isKm ? "● ប្រើប្រាស់បានទាំងអស់" : "● All Tools Ready"}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {studioTools.map(({ key, href, label, description, Icon, accent, primary }) => {
              const status = toolAvailability[key] || "enabled";
              const blocked = status === "disabled" || status === "maintenance";
              const cardContent = (
                <div className={`${styles.toolCard} ${primary ? styles.toolCardPrimary : ""} ${blocked ? "opacity-60" : ""} group`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${accent}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#F5F3FF] truncate group-hover:text-[#D8B4FE] transition-colors">
                        {label}
                      </div>
                      <div className="text-[11px] text-[#9D97BC] truncate mt-0.5">{description}</div>
                    </div>
                  </div>
                  {blocked ? (
                    <span className="rounded-md border border-[#252D5C] bg-[#0B0F23] px-2 py-0.5 text-[10px] font-semibold text-[#9D97BC] shrink-0">
                      {status === "maintenance" ? (isKm ? "ថែទាំ" : "Maintenance") : isKm ? "បិទ" : "Disabled"}
                    </span>
                  ) : (
                    <ArrowUpRight className="h-4 w-4 text-[#C084FC] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
                  )}
                </div>
              );

              return blocked ? (
                <div key={href} aria-disabled="true" className="cursor-not-allowed">
                  {cardContent}
                </div>
              ) : (
                <Link key={href} href={href}>
                  {cardContent}
                </Link>
              );
            })}
          </div>
        </section>

        {/* Recent Projects */}
        <section className={`${styles.panel} p-4`}>
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-[#67E8F9]" />
              <h2 className="text-sm font-bold text-[#F5F3FF]">{isKm ? "គម្រោងថ្មីៗ" : "Recent Projects"}</h2>
            </div>
            <Link href="/projects" className="text-xs font-semibold text-[#D8B4FE] hover:underline">
              {t("dashboard.viewAll")} →
            </Link>
          </div>
          {loading ? (
            <div className="grid sm:grid-cols-3 gap-2.5">
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-14 rounded-xl bg-[#141A38] animate-pulse" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#252D5C] bg-[#090D1F]/60 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#9D97BC]">{isKm ? "មិនទាន់មានគម្រោងទេ — ចាប់ផ្ដើមបង្កើតគម្រោងដំបូងរបស់អ្នក។" : "No projects yet — start your first music or voice project."}</span>
              <div className="flex items-center gap-3">
                <Link
                  href="/ai-music-generator"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#D8B4FE] hover:underline shrink-0"
                >
                  <span>{isKm ? "បង្កើតតន្ត្រី" : "AI Music Studio"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/voice-conversion"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#67E8F9] hover:underline shrink-0"
                >
                  <span>{isKm ? "បំប្លែងសំឡេង" : "Voice Studio"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-3 gap-2.5">
              {projects.slice(0, 3).map((project) => (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="rounded-xl border border-[#252D5C] bg-[#0B0F23] px-3.5 py-3 hover:border-[#A855F7]/50 transition min-w-0"
                >
                  <div className="text-xs font-bold text-[#F5F3FF] truncate">{project.name}</div>
                  <div className="mt-1 text-[11px] text-[#9D97BC]">
                    {project.song_count || 0} {isKm ? "បទ" : "songs"}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Suno-style Track Feed & Live Queue */}
        <section className={`${styles.panel} flex flex-col overflow-hidden`}>
          <div className="min-h-13 px-4 py-2.5 border-b border-[#252D5C]/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Disc3 className="h-4 w-4 text-[#C084FC] shrink-0" />
              <h2 className="font-bold text-sm text-[#F5F3FF] truncate">{t("dashboard.myTracks")}</h2>
              <span className="rounded-md bg-[#090D1F] border border-[#252D5C] px-2 py-0.5 text-[11px] font-semibold text-[#B8B3D1] tabular-nums shrink-0">
                {songs.length}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {filteredSongs.some((s) => Boolean(s.download_url)) && (
                <button
                  type="button"
                  onClick={handlePlayAll}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#A855F7]/40 bg-[#9333EA]/15 px-3 text-xs font-semibold text-[#D8B4FE] hover:bg-[#9333EA]/25 transition"
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>{isKm ? "ចាក់ទាំងអស់" : "Play All"}</span>
                </button>
              )}
              <div className="relative hidden sm:block w-52">
                <Search className="h-3.5 w-3.5 text-[#7E78A3] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("dashboard.searchPlaceholder")}
                  className="w-full h-8 rounded-lg border border-[#252D5C] bg-[#090D1F] pl-8 pr-3 text-xs text-[#F5F3FF] placeholder:text-[#7E78A3] focus:border-[#A855F7]/50 focus:outline-none"
                />
              </div>
              <Link
                href="/library"
                className="text-xs font-semibold text-[#D8B4FE] hover:underline whitespace-nowrap"
              >
                {t("dashboard.viewAll")} →
              </Link>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            {activeJobs.length > 0 && (
              <div className="rounded-xl border border-[#A855F7]/35 bg-[#9333EA]/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D8B4FE]">
                    <span className="h-2 w-2 rounded-full bg-[#EC4899] animate-ping" />
                    <span>{t("dashboard.activeQueue")}</span>
                  </div>
                  <span className="text-xs text-[#B8B3D1] tabular-nums">{activeJobs.length} active</span>
                </div>
                {activeJobs.map((j) => (
                  <div
                    key={j.id}
                    className="rounded-lg border border-[#252D5C] bg-[#0B0F23] px-3 py-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                      <span className="font-medium text-[#F5F3FF] truncate">{j.title}</span>
                      <StatusBadge status={j.status} progress={j.progress} />
                    </div>
                    {typeof j.progress === "number" && (
                      <div className="h-1.5 w-full rounded-full bg-[#1C2349] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#9333EA] to-[#EC4899] transition-all duration-300"
                          style={{ width: `${Math.max(8, j.progress)}%` }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="rounded-xl border border-[#252D5C] bg-[#0B0F23] h-20 animate-pulse" />
                ))}
              </div>
            ) : filteredSongs.length === 0 ? (
              <div className="min-h-[220px] flex flex-col items-center justify-center text-center px-6 py-8">
                <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#9333EA]/20 to-[#EC4899]/20 border border-[#A855F7]/30 flex items-center justify-center mb-4">
                  <Disc3 className="h-7 w-7 text-[#D8B4FE]" />
                </div>
                <p className="text-base font-bold text-[#F5F3FF]">
                  {searchQuery
                    ? isKm
                      ? "រកមិនឃើញបទចម្រៀងដែលត្រូវគ្នាទេ"
                      : "No matching tracks found"
                    : isKm
                    ? "មិនទាន់មានបទចម្រៀងនៅឡើយទេ"
                    : "Your studio feed is ready"}
                </p>
                <p className="text-xs text-[#9D97BC] max-w-sm mt-1.5 leading-relaxed">
                  {isKm
                    ? "បង្កើតបទចម្រៀងដំបូងរបស់អ្នកដោយ AI ឬបំប្លែងសំឡេង ដើម្បីស្តាប់ និងគ្រប់គ្រងនៅទីនេះ។"
                    : "Create your first AI track or convert vocals to listen, organize, and master them right here."}
                </p>
                {!searchQuery && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <Link
                      href="/ai-music-generator"
                      className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{isKm ? "បង្កើតតន្ត្រី AI" : "Open AI Music Studio"}</span>
                    </Link>
                    <Link
                      href="/voice-conversion"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#252D5C] bg-[#0B0F23] px-4 text-xs font-semibold text-[#F5F3FF] hover:border-[#A855F7]/50 transition"
                    >
                      <Mic2 className="h-3.5 w-3.5 text-[#D8B4FE]" />
                      <span>{isKm ? "បំប្លែងសំឡេង" : "Open Voice Studio"}</span>
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              filteredSongs.map((s) => (
                <StudioTrackCard
                  key={s.id}
                  song={s}
                  variant="row"
                  isCurrent={currentTrack?.id === s.id}
                  isPlaying={isPlaying}
                  onPlay={() =>
                    s.download_url &&
                    playTrack({
                      id: s.id,
                      title: s.title,
                      subtitle: s.genre || s.source_type,
                      url: s.download_url,
                      peaks: s.waveform_peaks,
                    })
                  }
                  onToggleFavorite={() => toggleFav(s)}
                />
              ))
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
