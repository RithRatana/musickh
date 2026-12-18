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
  },
  {
    title: "AI Song Cover",
    description: "Convert vocals with authorized AI voices.",
    href: "/ai-song-cover",
    toolKeys: ["voice_conversion"],
    Icon: Mic2,
  },
  {
    title: "AI Lyrics",
    description: "Write and refine Khmer or English lyrics.",
    href: "/ai-lyrics",
    toolKeys: ["lyrics_generator"],
    Icon: FileText,
  },
  {
    title: "AI Video",
    description: "Turn your music into stunning AI visuals.",
    href: "/ai-video",
    toolKeys: ["ai_video"],
    Icon: Clapperboard,
  },
  {
    title: "Stem Splitter",
    description: "Separate vocals, drums, bass, and stems.",
    href: "/stem-splitter",
    toolKeys: ["stem_separation", "vocal_separation"],
    Icon: AudioWaveform,
  },
  {
    title: "Mix & Master",
    description: "Dual-bus & FL-style browser mastering.",
    href: "/mix-master",
    Icon: Wand2,
  },
  {
    title: "BPM & Key",
    description: "Detect tempo, scale, and musical key.",
    href: "/bpm-key",
    Icon: Gauge,
  },
  {
    title: "Pitch & Speed",
    description: "Shift pitch and tempo with zero fuss.",
    href: "/pitch-speed",
    Icon: Music2,
  },
  {
    title: "Audio Converter",
    description: "Convert MP3, WAV, FLAC, and M4A fast.",
    href: "/audio-converter",
    Icon: FileAudio,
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
        <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center gap-5 sm:gap-6">
          <header className="text-center">
            <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {isKm ? "វេទិកាតន្ត្រី AI គ្រប់មុខងារ" : "All-in-One AI Music Platform"}
            </h1>
          </header>

          <div
            role="tablist"
            aria-label={isKm ? "ជ្រើសរើសឧបករណ៍បង្កើត" : "Choose a creation tool"}
            className="grid w-full max-w-[28rem] grid-cols-2 gap-1 rounded-lg border border-white/[0.06] bg-white/[0.02] p-1 sm:inline-flex sm:w-auto sm:max-w-none"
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
                  className={`inline-flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-md border border-transparent px-2.5 text-xs font-medium transition-colors sm:px-3 ${
                    active
                      ? "border-white/[0.12] bg-white/10 text-white"
                      : "text-zinc-400 hover:bg-white/[0.05] hover:text-white"
                  } ${blocked ? "cursor-not-allowed opacity-50" : ""}`}
                >
                  {blocked ? <Lock className="h-3.5 w-3.5 shrink-0" /> : <Icon className="h-3.5 w-3.5 shrink-0" />}
                  <span className="min-w-0 truncate">{isKm ? mode.labelKm : mode.label}</span>
                  {statusText && (
                    <span className="max-w-[4.25rem] truncate whitespace-nowrap rounded border border-white/[0.08] px-1.5 py-0.5 text-[10px] font-normal text-zinc-500">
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
            className="w-full max-w-2xl overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] transition-colors hover:border-white/[0.14] focus-within:border-white/[0.25]"
          >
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
              className="block min-h-36 w-full resize-none border-0 bg-transparent p-5 text-sm leading-6 text-white outline-none placeholder:text-zinc-500 focus:ring-0"
            />
            <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-3">
              <button
                type="button"
                onClick={handleInspiration}
                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs text-zinc-400 transition-colors hover:bg-white/[0.05] hover:text-white"
              >
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isKm ? "គំនិតបំផុស AI" : "AI Inspiration"}</span>
              </button>
              <button
                type="submit"
                disabled={activeModeAvailability !== "enabled"}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white px-4 text-xs font-medium text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-45"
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
                    <div className={`${styles.featureCard} group ${blocked ? "opacity-55" : ""}`}>
                      <div className="flex min-w-0 items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-zinc-300 transition-colors group-hover:text-white" aria-hidden="true" />
                        <div className="truncate text-sm font-medium text-white">
                          {card.title}
                        </div>
                      </div>
                      <p className="mt-2 truncate text-xs text-zinc-500 transition-colors group-hover:text-zinc-400">
                        {card.description}
                      </p>
                      {statusText && (
                        <span className="mt-2 inline-flex w-fit items-center gap-1 rounded border border-white/[0.08] px-1.5 py-0.5 text-[10px] text-zinc-500">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          {statusText}
                        </span>
                      )}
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
                className="my-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-black/80 text-zinc-300 backdrop-blur-sm transition-colors hover:border-white/[0.25] hover:text-white"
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
