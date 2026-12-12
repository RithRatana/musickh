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
  Search,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { StudioTrackCard } from "@/components/StudioTrackCard";
import { usePlayer } from "@/components/AudioPlayer";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { fetchStudioRuntimeConfig } from "@/lib/studio-runtime-config";

export default function DashboardPage() {
  const router = useRouter();
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { locale, t } = useI18n();
  const isKm = locale === "km";
  const [quickPrompt, setQuickPrompt] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);

  const KHMER_STYLE_PRESETS = [
    { id: "romvong", km: "រាំវង់ Modern", en: "Modern Romvong", prompt: "Upbeat Modern Khmer Romvong dance beat with traditional percussion and warm synth" },
    { id: "khmer-pop", km: "Pop ខ្មែរ", en: "Khmer Pop", prompt: "Emotional modern Khmer Pop ballad, clean piano, lush strings, smooth vocals" },
    { id: "acoustic", km: "Acoustic Ballad", en: "Acoustic Ballad", prompt: "Intimate acoustic guitar ballad, soft warm vocal atmosphere, 85 BPM" },
    { id: "lofi", km: "Lo-Fi Chill", en: "Lo-Fi Chill", prompt: "Relaxing Lo-Fi hip-hop instrumental with gentle rain texture and Rhodes electric piano" },
    { id: "hiphop", km: "Hip-Hop ខ្មែរ", en: "Khmer Hip-Hop", prompt: "Hard-hitting Khmer Hip-Hop trap beat, deep 808 bass, crisp hi-hats, 130 BPM" },
    { id: "edm", km: "EDM Club", en: "EDM Club", prompt: "High-energy festival EDM track, euphoric synth lead, punchy drop, 128 BPM" },
  ];

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (quickPrompt.trim()) params.set("prompt", quickPrompt.trim());
    if (selectedStyle) params.set("style", selectedStyle);
    const qs = params.toString();
    router.push(qs ? `/create?${qs}` : "/create");
  };

  const [songs, setSongs] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [profile, setProfile] = useState<any | null>(null);
  const [plans, setPlans] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [toolAvailability, setToolAvailability] = useState<Record<string, string>>({
    ai_music_generator: "coming_soon",
    ai_lyrics_generator: "coming_soon",
    ai_voice_studio: "enabled",
    ai_cover_generator: "coming_soon",
    ai_audio_tools: "coming_soon",
  });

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
        const availability = (key: string) => tools[key]?.availability || (tools[key]?.enabled ? "enabled" : "disabled");
        setToolAvailability({
          ai_music_generator: availability("ai_music_generator"),
          ai_lyrics_generator: availability("lyrics_generator"),
          ai_voice_studio: availability("voice_conversion"),
          ai_cover_generator: availability("music_cover_generator"),
          ai_audio_tools: availability("vocal_separation"),
        });
      }
      setSongs(sRes.items);
      setJobs(jRes.items);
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
    const timer = setInterval(loadStudio, 5000);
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

  return (
    <AppShell>
      <div className="w-full flex flex-col gap-4">
        <section className="shrink-0 rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B026FF]">{isKm ? "ស្ទូឌីយោ MusicKH AI" : "MusicKH AI Studio"}</p>
              <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#171717]">
                {isKm ? `សូមស្វាគមន៍ ${profile?.display_name || "មិត្តភក្តិ"}` : `Welcome back${profile?.display_name ? `, ${profile.display_name}` : ""}`}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#737373]">{isKm ? "បន្តការងារផលិតតន្ត្រីរបស់អ្នកពីកន្លែងដែលអ្នកបានឈប់។" : "Continue your music production from where you left off."}</p>
            </div>
          </div>

          {/* Suno-style Quick Create Prompt Bar + Khmer Style Presets */}
          <form onSubmit={handleQuickCreate} className="mt-4 space-y-2.5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Sparkles className="h-4 w-4 text-[#B026FF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={quickPrompt}
                  onChange={(e) => setQuickPrompt(e.target.value)}
                  placeholder={
                    isKm
                      ? "ពណ៌នាគំនិតបទចម្រៀងរបស់អ្នក... (ឧ. បទ Pop ខ្មែររ៉ូមែនទិក ល្បឿនមធ្យម មានព្យាណូ)"
                      : "Describe your song idea... (e.g. Emotional Khmer Pop ballad with warm piano)"
                  }
                  className="w-full h-10 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] pl-10 pr-3.5 text-xs sm:text-sm text-[#171717] placeholder:text-[#737373] focus:border-[#B026FF]/60 focus:outline-none transition"
                />
              </div>
              <button
                type="submit"
                className="btn-primary inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isKm ? "បង្កើតភ្លាម" : "Create Now"}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#737373] mr-1">
                {isKm ? "រចនាប័ទ្មរហ័ស៖" : "Quick styles:"}
              </span>
              {KHMER_STYLE_PRESETS.map((preset) => {
                const active = selectedStyle === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedStyle(preset.id);
                      setQuickPrompt(preset.prompt);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? "border-[#B026FF]/60 bg-[#B026FF]/15 text-[#B026FF]"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#525252] hover:border-[#B026FF]/40 hover:text-[#171717]"
                    }`}
                  >
                    {isKm ? preset.km : preset.en}
                  </button>
                );
              })}
            </div>
          </form>
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3 select-none cursor-default">
              <Coins className="h-4 w-4 text-[#B026FF]" /><div className="mt-2 text-lg font-bold text-[#171717] tabular-nums">{profile?.credits?.balance ?? "—"}</div><div className="text-[11px] text-[#737373]">{t("common.credits")}</div>
            </div>
            <Link href="/projects" className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3 hover:border-[#B026FF]/35 transition">
              <FolderKanban className="h-4 w-4 text-[#00A0B3]" /><div className="mt-2 text-lg font-bold text-[#171717]">{projects.length}</div><div className="text-[11px] text-[#737373]">{isKm ? "គម្រោង" : "Projects"}</div>
            </Link>
            <Link href="/subscription" className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3 hover:border-[#B026FF]/35 transition">
              <CreditCard className="h-4 w-4 text-[#B026FF]" /><div className="mt-2 text-sm font-bold text-[#171717] truncate">{plans?.active_subscription?.plan_name || (isKm ? "ឥតគិតថ្លៃ" : "Free")}</div><div className="text-[11px] text-[#737373]">{isKm ? "គម្រោងបច្ចុប្បន្ន" : "Current plan"}</div>
            </Link>
            <Link href="/profile" className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3 hover:border-[#B026FF]/35 transition">
              <Bell className="h-4 w-4 text-[#B026FF]" /><div className="mt-2 text-lg font-bold text-[#171717]">{notifications.filter((n) => !n.is_read).length}</div><div className="text-[11px] text-[#737373]">{isKm ? "ការជូនដំណឹងថ្មី" : "Unread notifications"}</div>
            </Link>
          </div>
        </section>

        <div className="flex flex-col lg:flex-row gap-4">
        {/* Overview content only: AI tool links, recent projects, songs, and real job activity. */}
        <div className="w-full flex-1 flex flex-col gap-4">
          {/* Quick access only: active tools sorted first, 3-col grid prevents Khmer truncation. */}
          <div className="cascade-drop shrink-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { key: "ai_music_generator", href: "/create", label: t("studioNav.approved.items.aiMusicGenerator"), description: t("studioNav.approved.descriptions.aiMusicGenerator"), Icon: Sparkles },
              { key: "ai_lyrics_generator", href: "/dashboard/lyrics-studio", label: t("studioNav.approved.items.aiLyricsGenerator"), description: t("studioNav.approved.descriptions.aiLyricsGenerator"), Icon: FileText },
              { key: "ai_voice_studio", href: "/dashboard/voice-studio", label: t("studioNav.approved.items.aiVoiceStudio"), description: t("studioNav.approved.descriptions.aiVoiceStudio"), Icon: Mic2 },
              { key: "ai_cover_generator", href: "/dashboard/cover-art-studio", label: t("studioNav.approved.items.aiCoverGenerator"), description: t("studioNav.approved.descriptions.aiCoverGenerator"), Icon: ImageIcon },
              { key: "ai_audio_tools", href: "/separation", label: t("studioNav.approved.items.aiAudioTools"), description: t("studioNav.approved.descriptions.aiAudioTools"), Icon: AudioWaveform },
            ]
              .sort((a, b) => Number(toolAvailability[b.key] === "enabled") - Number(toolAvailability[a.key] === "enabled"))
              .map(({ key, href, label, description, Icon }) => {
                const isAvailable = toolAvailability[key] === "enabled";
                const card = (
                  <div
                    className={`card-hover rounded-xl border p-3.5 shadow-xs flex items-center justify-between gap-3 group transition ${
                      isAvailable
                        ? "border-[#B026FF]/45 bg-[#B026FF]/12 hover:border-[#B026FF]"
                        : "border-[#E5E7EB] bg-white opacity-75"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${
                          isAvailable
                            ? "bg-[#B026FF] border-[#B026FF] text-white"
                            : "bg-[#B026FF]/12 border-[#B026FF]/20 text-[#B026FF]"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#171717] truncate">{label}</div>
                        <div className="text-[11px] text-[#737373] truncate">{description}</div>
                      </div>
                    </div>
                    {isAvailable ? (
                      <ArrowUpRight className="h-4 w-4 text-[#B026FF] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
                    ) : (
                      <span className="rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-0.5 text-[10px] font-semibold text-[#737373] shrink-0">
                        {isKm ? "ឆាប់ៗនេះ" : "Coming Soon"}
                      </span>
                    )}
                  </div>
                );
                return isAvailable ? <Link key={href} href={href}>{card}</Link> : <div key={href} aria-disabled="true" className="cursor-not-allowed">{card}</div>;
              })}
          </div>

          <section className="shrink-0 rounded-xl border border-[#E5E7EB] bg-white shadow-xs p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2"><FolderKanban className="h-4 w-4 text-[#00A0B3]" /><h2 className="text-sm font-bold text-[#171717]">{isKm ? "គម្រោងថ្មីៗ" : "Recent Projects"}</h2></div>
              <Link href="/projects" className="text-xs font-semibold text-[#B026FF] hover:underline">{t("dashboard.viewAll")} →</Link>
            </div>
            {loading ? (
              <div className="grid sm:grid-cols-3 gap-2.5">{[1, 2, 3].map((item) => <div key={item} className="h-14 rounded-xl bg-[#F5F5F5] animate-pulse" />)}</div>
            ) : projects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-xs text-[#737373]">{isKm ? "មិនទាន់មានគម្រោងទេ" : "No projects yet."}</span>
                <Link
                  href="/dashboard/voice-studio"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#B026FF] hover:underline shrink-0"
                >
                  <span>{isKm ? "ចាប់ផ្ដើមបំប្លែងសំឡេង" : "Start Voice Studio"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="grid sm:grid-cols-3 gap-2.5">
                {projects.slice(0, 3).map((project) => (
                  <Link key={project.id} href={`/projects/${project.id}`} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2.5 hover:border-[#B026FF]/35 transition min-w-0">
                    <div className="text-xs font-bold text-[#171717] truncate">{project.name}</div>
                    <div className="mt-1 text-[11px] text-[#737373]">{project.song_count || 0} {isKm ? "បទ" : "songs"}</div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Scrollable Track Feed Container */}
          <div className="flex-1 min-h-0 rounded-xl border border-[#E5E7EB] bg-white shadow-xs flex flex-col overflow-hidden">
            <div className="h-12 shrink-0 px-4 border-b border-[#E5E7EB] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Disc3 className="h-4 w-4 text-[#B026FF] shrink-0" />
                <h2 className="font-bold text-sm text-[#171717] truncate">{t("dashboard.myTracks")}</h2>
                <span className="rounded-md bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 text-[11px] font-semibold text-[#737373] tabular-nums shrink-0">
                  {songs.length}
                </span>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="relative hidden sm:block w-52">
                  <Search className="h-3.5 w-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("dashboard.searchPlaceholder")}
                    className="w-full h-8 rounded-lg studio-input pl-8 pr-3 text-xs"
                  />
                </div>
                <Link
                  href="/library"
                  className="text-xs font-semibold text-[#B026FF] hover:text-[#8A12D6] whitespace-nowrap transition"
                >
                  {t("dashboard.viewAll")} →
                </Link>
              </div>
            </div>

            <div className="cascade-drop flex-1 min-h-0 p-4 sm:p-5 overflow-y-auto studio-scroll space-y-3">
              {activeJobs.length > 0 && (
                <div className="rounded-xl border border-[#B026FF]/25 bg-[#B026FF]/[0.05] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B026FF]">
                      <span className="h-2 w-2 rounded-full bg-[#B026FF] animate-ping" />
                      <span>{t("dashboard.activeQueue")}</span>
                    </div>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {activeJobs.length} active
                    </span>
                  </div>
                  {activeJobs.map((j) => (
                    <div
                      key={j.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <span className="font-medium truncate">{j.title}</span>
                        <StatusBadge status={j.status} progress={j.progress} />
                      </div>
                      {typeof j.progress === "number" && (
                        <div className="h-1 w-full rounded-full bg-slate-700/40 overflow-hidden">
                          <div
                            className="h-full bg-[#B026FF] transition-all duration-300"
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
                    <div
                      key={n}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 h-20 animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredSongs.length === 0 ? (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6 py-8">
                  <div className="h-14 w-14 rounded-xl bg-[#B026FF]/12 border border-[#B026FF]/20 flex items-center justify-center mb-4 shadow-xs">
                    <Disc3 className="h-7 w-7 text-[#B026FF]" />
                  </div>
                  <p className="text-base font-bold text-[#171717]">
                    {searchQuery
                      ? isKm
                        ? "រកមិនឃើញបទចម្រៀងដែលត្រូវគ្នាទេ"
                        : "No matching tracks found"
                      : isKm
                      ? "មិនទាន់មានបទចម្រៀងនៅឡើយទេ"
                      : "Your studio feed is empty"}
                  </p>
                  <p className="text-xs text-[#737373] max-w-sm mt-1.5 leading-relaxed">
                    {isKm
                      ? "បទចម្រៀងដែលបានបង្កើតនឹងបង្ហាញនៅទីនេះ។"
                      : "Songs generated with the Studio tools will appear here."}
                  </p>
                  {!searchQuery && (
                    <Link
                      href="/dashboard/voice-studio"
                      className="btn-primary mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold"
                    >
                      <span>{isKm ? "ចាប់ផ្ដើមបំប្លែងសំឡេង" : "Open Voice Studio"}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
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
          </div>
        </div>
        </div>
      </div>
    </AppShell>
  );
}
