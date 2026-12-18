"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  AudioWaveform,
  ChevronRight,
  Clapperboard,
  FileAudio,
  FileText,
  Gauge,
  Lock,
  Mic2,
  Music2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useI18n } from "@/i18n/I18nProvider";
import { fetchStudioRuntimeConfig, type StudioRuntimeConfig } from "@/lib/studio-runtime-config";
import styles from "./StudioHome.module.css";

type ModeId = "ai_music" | "ai_song_cover" | "ai_lyrics" | "ai_video";
type ToolAvailability = "enabled" | "disabled" | "maintenance" | "coming_soon";

interface Inspiration {
  prompt: string;
  style?: string;
}

interface CreationMode {
  id: ModeId;
  href: string;
  label: string;
  labelKm: string;
  placeholder: string;
  placeholderKm: string;
  toolKeys: string[];
  inspirations: Inspiration[];
  Icon: typeof Music2;
}

const CREATION_MODES: CreationMode[] = [
  {
    id: "ai_music",
    href: "/ai-music",
    label: "AI Music",
    labelKm: "តន្ត្រី AI",
    placeholder: "Describe the style, mood, theme, instruments or lyric idea...",
    placeholderKm: "ពណ៌នារចនាប័ទ្ម អារម្មណ៍ ប្រធានបទ ឧបករណ៍តន្ត្រី ឬគំនិតទំនុកច្រៀង...",
    toolKeys: ["ai_music_generator"],
    inspirations: [
      { style: "Khmer Romvong", prompt: "Upbeat Modern Khmer Romvong dance groove with traditional skor percussion and warm synth" },
      { style: "Khmer Pop", prompt: "Emotional modern Khmer Pop ballad, crystalline piano, lush strings, expressive vocals" },
      { style: "Pinpeat Fusion", prompt: "Cinematic Khmer Pinpeat roneat ek xylophone fused with deep atmospheric electronic bass" },
      { style: "Acoustic Ballad", prompt: "Intimate fingerpicked acoustic guitar ballad, warm evening vocal atmosphere, 86 BPM" },
      { style: "Lo-Fi Chill", prompt: "Relaxing Phnom Penh midnight Lo-Fi beat with Rhodes electric piano and soft vinyl warmth" },
      { style: "Khmer Hip-Hop", prompt: "Hard-hitting Khmer Hip-Hop trap production, deep 808 bass, crisp hi-hats, 130 BPM" },
      { style: "EDM Club", prompt: "High-energy festival EDM anthem, euphoric synth lead, punchy sub-bass drop, 128 BPM" },
      { style: "Kantrum Remix", prompt: "Energetic Khmer Kantrum rhythm with tro sau fiddle lead and modern club percussion, 124 BPM" },
    ],
    Icon: Music2,
  },
  {
    id: "ai_song_cover",
    href: "/ai-song-cover",
    label: "AI Song Cover",
    labelKm: "ចម្រៀង Cover",
    placeholder: "Enter song idea or click Send to open AI Song Cover studio...",
    placeholderKm: "បញ្ចូលគំនិតបទចម្រៀង ឬចុចបង្កើតដើម្បីបើកស្ទូឌីយោចម្រៀង Cover...",
    toolKeys: ["voice_conversion"],
    inspirations: [
      { prompt: "A heartfelt Khmer pop cover with gentle vocals, warm piano, and a cinematic string lift" },
      { prompt: "A modern acoustic cover with intimate vocals, fingerpicked guitar, and a soft, reflective mood" },
      { prompt: "A bright Khmer dance-pop cover with expressive vocals, crisp percussion, and a joyful chorus" },
      { prompt: "A soulful late-night cover with smooth vocals, Rhodes keys, subtle bass, and a spacious atmosphere" },
    ],
    Icon: Mic2,
  },
  {
    id: "ai_lyrics",
    href: "/ai-lyrics",
    label: "AI Lyrics",
    labelKm: "ទំនុកច្រៀង AI",
    placeholder: "Describe your song story, mood, or Khmer/English lyrics idea...",
    placeholderKm: "ពណ៌នារឿងរ៉ាវ អារម្មណ៍ ឬគំនិតទំនុកច្រៀងខ្មែរ/អង់គ្លេស...",
    toolKeys: ["lyrics_generator"],
    inspirations: [
      { prompt: "Write a tender Khmer love song about meeting again beneath the rainy-season sky" },
      { prompt: "Write bilingual Khmer-English lyrics about finding courage after a difficult goodbye" },
      { prompt: "Create uplifting lyrics celebrating home, family, and the rhythm of Phnom Penh" },
      { prompt: "Write a reflective acoustic ballad about a promise carried across many years" },
    ],
    Icon: FileText,
  },
  {
    id: "ai_video",
    href: "/ai-video",
    label: "AI Video",
    labelKm: "វីដេអូ AI",
    placeholder: "Describe the music video scene, mood, and visual style...",
    placeholderKm: "ពណ៌នាឈុតឆាកវីដេអូ អារម្មណ៍ និងរចនាប័ទ្មរូបភាព...",
    toolKeys: ["ai_video"],
    inspirations: [
      { prompt: "Cinematic Phnom Penh skyline at night, neon reflections on wet streets, slow aerial glide" },
      { prompt: "Golden sunrise mist drifting over Angkor Wat silhouettes, warm volumetric rays, sweeping camera" },
      { prompt: "A dreamy music-video scene of ocean waves reflecting a purple and orange sunset" },
      { prompt: "An atmospheric concert stage with violet spotlights, floating haze, and a slow camera orbit" },
    ],
    Icon: Clapperboard,
  },
];

const FEATURE_CARDS = [
  {
    title: "AI Music",
    description: "Generate original songs from prompt or lyrics.",
    href: "/ai-music",
    toolKeys: ["ai_music_generator"],
    Icon: Music2,
    tint: "from-cyan-500/[0.14] to-blue-500/[0.04] border-cyan-300/15",
    iconTint: "text-cyan-100",
  },
  {
    title: "AI Song Cover",
    description: "Convert vocals with authorized AI voices.",
    href: "/ai-song-cover",
    toolKeys: ["voice_conversion"],
    Icon: Mic2,
    tint: "from-violet-500/[0.16] to-purple-500/[0.04] border-violet-300/15",
    iconTint: "text-violet-100",
  },
  {
    title: "AI Lyrics",
    description: "Write and refine Khmer or English lyrics.",
    href: "/ai-lyrics",
    toolKeys: ["lyrics_generator"],
    Icon: FileText,
    tint: "from-indigo-500/[0.16] to-violet-500/[0.04] border-indigo-300/15",
    iconTint: "text-indigo-100",
  },
  {
    title: "AI Video",
    description: "Turn your music into stunning AI visuals.",
    href: "/ai-video",
    toolKeys: ["ai_video"],
    Icon: Clapperboard,
    tint: "from-amber-500/[0.14] to-yellow-500/[0.04] border-amber-300/15",
    iconTint: "text-amber-100",
  },
  {
    title: "Stem Splitter",
    description: "Separate vocals, drums, bass, and stems.",
    href: "/stem-splitter",
    toolKeys: ["stem_separation", "vocal_separation"],
    Icon: AudioWaveform,
    tint: "from-emerald-500/[0.14] to-teal-500/[0.04] border-emerald-300/15",
    iconTint: "text-emerald-100",
  },
  {
    title: "Mix & Master",
    description: "Dual-bus & FL-style browser mastering.",
    href: "/mix-master",
    Icon: Wand2,
    tint: "from-pink-500/[0.14] to-purple-500/[0.04] border-pink-300/15",
    iconTint: "text-pink-100",
  },
  {
    title: "BPM & Key",
    description: "Detect tempo, scale, and musical key.",
    href: "/bpm-key",
    Icon: Gauge,
    tint: "from-sky-500/[0.14] to-cyan-500/[0.04] border-sky-300/15",
    iconTint: "text-sky-100",
  },
  {
    title: "Pitch & Speed",
    description: "Shift pitch and tempo with zero fuss.",
    href: "/pitch-speed",
    Icon: Music2,
    tint: "from-orange-500/[0.14] to-amber-500/[0.04] border-orange-300/15",
    iconTint: "text-orange-100",
  },
  {
    title: "Audio Converter",
    description: "Convert MP3, WAV, FLAC, and M4A fast.",
    href: "/audio-converter",
    Icon: FileAudio,
    tint: "from-slate-400/[0.14] to-blue-500/[0.04] border-slate-300/15",
    iconTint: "text-slate-100",
  },
];

function getToolAvailability(
  config: StudioRuntimeConfig | undefined,
  keys: string[],
): ToolAvailability {
  if (!config) return "enabled";
  if (config.maintenance_mode) return "maintenance";
  if (keys.some((key) => config.feature_flags[key] === false)) return "disabled";

  const toolKey = keys.find((key) => config.tools[key]);
  const policy = toolKey ? config.tools[toolKey] : undefined;
  if (!policy) return "enabled";
  if (policy.maintenance) return "maintenance";
  if (policy.availability === "coming_soon") return "coming_soon";
  if (policy.availability === "disabled" || !policy.enabled) return "disabled";
  return "enabled";
}

function availabilityLabel(status: ToolAvailability, isKm: boolean): string | null {
  if (status === "enabled") return null;
  if (status === "maintenance") return isKm ? "ថែទាំ" : "Maintenance";
  if (status === "coming_soon") return isKm ? "ឆាប់ៗនេះ" : "Coming Soon";
  return isKm ? "បានបិទ" : "Disabled";
}

export default function DashboardPage() {
  const router = useRouter();
  const { locale } = useI18n();
  const isKm = locale === "km";
  const featureScrollerRef = useRef<HTMLDivElement>(null);
  const [activeModeId, setActiveModeId] = useState<ModeId>("ai_music");
  const [quickPrompt, setQuickPrompt] = useState("");
  const [inspirationStyle, setInspirationStyle] = useState<string | undefined>();
  const [toolAvailability, setToolAvailability] = useState<Record<string, ToolAvailability>>({});

  useEffect(() => {
    let active = true;
    void fetchStudioRuntimeConfig().then((runtime) => {
      if (!active || !runtime) return;
      const getAvailability = (keys: string[]) => getToolAvailability(runtime.config, keys);
      setToolAvailability({
        ai_music_generator: getAvailability(["ai_music_generator"]),
        voice_conversion: getAvailability(["voice_conversion"]),
        lyrics_generator: getAvailability(["lyrics_generator"]),
        ai_video: getAvailability(["ai_video"]),
        stem_separation: getAvailability(["stem_separation", "vocal_separation"]),
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const activeMode = CREATION_MODES.find((mode) => mode.id === activeModeId) ?? CREATION_MODES[0];
  const activeModeAvailability = getToolAvailabilityForMode(activeMode, toolAvailability);

  function getToolAvailabilityForMode(
    mode: CreationMode,
    availability: Record<string, ToolAvailability>,
  ): ToolAvailability {
    return availability[mode.toolKeys[0]] ?? "enabled";
  }

  const handleInspiration = () => {
    const suggestions = activeMode.inspirations;
    const suggestion = suggestions[Math.floor(Math.random() * suggestions.length)];
    setQuickPrompt(suggestion.prompt);
    setInspirationStyle(suggestion.style);
  };

  const handleQuickCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (activeModeAvailability !== "enabled") return;

    const params = new URLSearchParams();
    const prompt = quickPrompt.trim();
    if (prompt) params.set("prompt", prompt);
    if (activeMode.id === "ai_music" && inspirationStyle) {
      params.set("style", inspirationStyle);
    }

    const query = params.toString();
    router.push(query ? `${activeMode.href}?${query}` : activeMode.href);
  };

  const scrollFeatureCards = () => {
    const scroller = featureScrollerRef.current;
    if (scroller) {
      scroller.scrollBy({ left: Math.max(scroller.clientWidth * 0.8, 320), behavior: "smooth" });
    }
  };

  return (
    <AppShell>
      <div className={`${styles.dashboardCanvas} w-full px-1 sm:px-2`}>
        <div className={styles.ambientGlow} aria-hidden="true" />
        <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center gap-5 sm:gap-6">
          <header className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F3FF] sm:text-3xl">
              {isKm ? "វេទិកាតន្ត្រី AI គ្រប់មុខងារ" : "All-in-One AI Music Platform"}
            </h1>
          </header>

          <div
            role="tablist"
            aria-label={isKm ? "ជ្រើសរើសឧបករណ៍បង្កើត" : "Choose a creation tool"}
            className="grid w-full max-w-2xl grid-cols-2 rounded-2xl border border-white/[0.08] bg-[#0c0c15]/90 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.22)] sm:inline-flex sm:w-auto sm:rounded-full"
          >
            {CREATION_MODES.map((mode) => {
              const status = getToolAvailabilityForMode(mode, toolAvailability);
              const blocked = status !== "enabled";
              const active = mode.id === activeModeId;
              const statusText = availabilityLabel(status, isKm);
              const Icon = mode.Icon;

              return (
                <button
                  key={mode.id}
                  type="button"
                  id={`create-mode-${mode.id}`}
                  role="tab"
                  aria-controls="creation-composer"
                  aria-selected={active}
                  aria-disabled={blocked}
                  disabled={blocked}
                  onClick={() => setActiveModeId(mode.id)}
                  className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-[11px] font-semibold transition sm:rounded-full sm:px-4 sm:text-xs ${
                    active
                      ? "bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-[0_4px_18px_rgba(168,85,247,0.22)]"
                      : "text-[#B8B3D1] hover:bg-white/[0.06] hover:text-white"
                  } ${blocked ? "cursor-not-allowed opacity-50" : ""}`}
                >
                  {blocked ? <Lock className="h-3.5 w-3.5 shrink-0" /> : <Icon className="h-3.5 w-3.5 shrink-0" />}
                  <span>{isKm ? mode.labelKm : mode.label}</span>
                  {statusText && (
                    <span className="hidden rounded-full border border-white/10 bg-black/20 px-1.5 py-0.5 text-[9px] font-medium sm:inline">
                      {statusText}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <form
            id="creation-composer"
            role="tabpanel"
            aria-labelledby={`create-mode-${activeMode.id}`}
            onSubmit={handleQuickCreate}
            className="w-full max-w-3xl rounded-2xl border border-violet-300/15 bg-[#11111b]/90 p-3 shadow-[0_18px_48px_rgba(0,0,0,0.28)] backdrop-blur-md transition focus-within:border-violet-300/40 focus-within:shadow-[0_0_34px_rgba(147,51,234,0.12)] sm:p-4"
          >
            <div className="flex items-start gap-3">
              <Sparkles className="mt-2 h-4 w-4 shrink-0 text-violet-300" />
              <textarea
                data-bare-input="true"
                rows={4}
                value={quickPrompt}
                onChange={(event) => {
                  setQuickPrompt(event.target.value);
                  setInspirationStyle(undefined);
                }}
                placeholder={isKm ? activeMode.placeholderKm : activeMode.placeholder}
                aria-label={isKm ? activeMode.placeholderKm : activeMode.placeholder}
                className="min-h-28 w-full resize-y bg-transparent py-1 text-sm leading-6 text-[#F5F3FF] outline-none placeholder:text-[#817b9f] sm:min-h-32"
              />
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
              <button
                type="button"
                onClick={handleInspiration}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-violet-300/20 bg-violet-400/[0.08] px-3 text-xs font-medium text-violet-100 transition hover:border-violet-300/40 hover:bg-violet-400/[0.14]"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{isKm ? "គំនិតបំផុស AI" : "AI Inspiration"}</span>
              </button>
              <button
                type="submit"
                disabled={activeModeAvailability !== "enabled"}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100"
              >
                <span>{isKm ? "បង្កើត" : "Create"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>

          <section aria-label={isKm ? "ឧបករណ៍ Studio" : "Studio tools"} className="w-full pt-1">
            <div className="flex min-w-0 items-stretch gap-2 sm:gap-3">
              <div ref={featureScrollerRef} className={`${styles.featureScroller} min-w-0 flex-1`}>
                {FEATURE_CARDS.map((card) => {
                  const Icon = card.Icon;
                  const status = card.toolKeys
                    ? toolAvailability[card.toolKeys[0]] ?? "enabled"
                    : "enabled";
                  const blocked = status !== "enabled";
                  const statusText = availabilityLabel(status, isKm);
                  const content = (
                    <div className={`${styles.featureCard} group bg-gradient-to-br ${card.tint} ${blocked ? "opacity-55" : ""}`}>
                      <div className="relative z-10 max-w-[90%]">
                        <div className="text-xs font-bold text-[#F5F3FF] transition-colors group-hover:text-white sm:text-sm">
                          {card.title}
                        </div>
                        <p className="mt-1.5 text-[11px] leading-4 text-[#B8B3D1]">
                          {card.description}
                        </p>
                        {statusText && (
                          <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/20 px-2 py-0.5 text-[9px] font-medium text-[#c7c1dc]">
                            <Lock className="h-2.5 w-2.5" />
                            {statusText}
                          </span>
                        )}
                      </div>
                      <Icon className={`absolute bottom-3 right-3 h-12 w-12 ${card.iconTint} opacity-[0.14] transition group-hover:scale-105 group-hover:opacity-25`} />
                    </div>
                  );

                  return blocked ? (
                    <div key={card.href} aria-disabled="true" className={`${styles.featureCardItem} cursor-not-allowed`}>
                      {content}
                    </div>
                  ) : (
                    <Link key={card.href} href={card.href} className={`${styles.featureCardItem} block`}>
                      {content}
                    </Link>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={scrollFeatureCards}
                aria-label={isKm ? "បង្ហាញឧបករណ៍បន្ទាប់" : "Scroll to more Studio tools"}
                className="my-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#15131f]/90 text-[#d7d0ea] shadow-lg transition hover:border-violet-300/35 hover:bg-violet-500/15 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
