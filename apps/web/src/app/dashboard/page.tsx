"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  AudioWaveform,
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

interface AudioToolCard {
  title: string;
  titleKm: string;
  description: string;
  descriptionKm: string;
  href: string;
  toolKeys?: string[];
  Icon: typeof AudioWaveform;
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

const AUDIO_TOOLS: AudioToolCard[] = [
  {
    title: "Stem Splitter",
    titleKm: "ឧបករណ៍បំបែកសម្លេង",
    description: "Separate vocals & stems",
    descriptionKm: "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធ",
    href: "/stem-splitter",
    toolKeys: ["stem_separation", "vocal_separation"],
    Icon: AudioWaveform,
  },
  {
    title: "Mix & Master",
    titleKm: "លាយ និង សម្រួលសំឡេង",
    description: "Browser mixing & LUFS",
    descriptionKm: "លាយសំឡេងច្រៀង និងភ្លេង",
    href: "/mix-master",
    Icon: Wand2,
  },
  {
    title: "BPM & Key",
    titleKm: "ចង្វាក់ & តុងភ្លេង",
    description: "Detect tempo & key",
    descriptionKm: "វិភាគចង្វាក់ និងតុងភ្លេង",
    href: "/bpm-key",
    Icon: Gauge,
  },
  {
    title: "Pitch & Speed",
    titleKm: "កម្ពស់សំឡេង និង ល្បឿន",
    description: "Shift pitch & tempo",
    descriptionKm: "ប្តូរសំឡេងខ្ពស់ទាប និងល្បឿនបទ",
    href: "/pitch-speed",
    Icon: Music2,
  },
  {
    title: "Audio Converter",
    titleKm: "បម្លែងឯកសារសំឡេង",
    description: "Convert MP3, WAV, FLAC",
    descriptionKm: "បម្លែងទ្រង់ទ្រាយឯកសារសំឡេង",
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

  return (
    <AppShell>
      <div className={`${styles.dashboardCanvas} w-full px-1 sm:px-2`}>
        <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center gap-5 sm:gap-6">
          <header className="flex min-h-[2.75rem] items-center justify-center text-center">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-white md:text-4xl">
              {isKm ? "វេទិកាតន្ត្រី AI គ្រប់មុខងារ" : "All-in-One AI Music Platform"}
            </h1>
          </header>

          <div
            role="tablist"
            aria-label={isKm ? "ជ្រើសរើសឧបករណ៍បង្កើត" : "Choose a creation tool"}
            className="grid w-full max-w-[32rem] grid-cols-2 gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-1 backdrop-blur-sm sm:inline-flex sm:w-auto sm:max-w-none sm:items-center sm:rounded-full"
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
                  className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-medium leading-none transition-all sm:px-3.5 ${
                    active
                      ? "bg-violet-500/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                      : "text-zinc-400 hover:bg-white/[0.05] hover:text-white"
                  } ${blocked ? "cursor-not-allowed opacity-55" : ""}`}
                >
                  {blocked ? <Lock className="h-3.5 w-3.5 shrink-0" /> : <Icon className="h-3.5 w-3.5 shrink-0" />}
                  <span className="whitespace-nowrap">{isKm ? mode.labelKm : mode.label}</span>
                  {statusText && (
                    <span className="whitespace-nowrap shrink-0 rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-normal text-zinc-400">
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
            className="w-full max-w-2xl overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.025] backdrop-blur-md transition-colors hover:border-white/[0.15] focus-within:border-violet-500/45"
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
              className={`${styles.composerTextarea} block min-h-36 w-full resize-none border-0 bg-transparent p-5 text-sm leading-6 text-white outline-none placeholder:text-zinc-500 shadow-none ring-0`}
            />
            <div className="flex min-h-[3.25rem] items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-2.5">
              <button
                type="button"
                onClick={handleInspiration}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs leading-none text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <Wand2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isKm ? "គំនិតបំផុស AI" : "AI Inspiration"}</span>
              </button>
              <button
                type="submit"
                disabled={activeModeAvailability !== "enabled"}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-violet-600 px-4 text-xs font-medium leading-none text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:bg-violet-600/40 disabled:text-white/60"
              >
                <span>{isKm ? "បង្កើត" : "Create"}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </form>

          <section aria-label={isKm ? "ឧបករណ៍សំឡេង" : "Audio Tools"} className="w-full pt-2">
            <h2 className="mb-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {isKm ? "ឧបករណ៍សំឡេង" : "AUDIO TOOLS"}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {AUDIO_TOOLS.map((tool) => {
                const Icon = tool.Icon;
                const status = tool.toolKeys
                  ? toolAvailability[tool.toolKeys[0]] ?? "enabled"
                  : "enabled";
                const blocked = status !== "enabled";
                const statusText = availabilityLabel(status, isKm);
                const cardClassName = `${styles.toolCard} group flex h-full min-h-[108px] flex-col justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-500/35 hover:bg-white/[0.04] ${
                  blocked ? "opacity-55" : ""
                }`;

                const inner = (
                  <>
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.03] text-zinc-300 transition-colors group-hover:border-violet-500/30 group-hover:bg-violet-500/10 group-hover:text-violet-300">
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <div className="text-sm font-medium text-white">
                          {isKm ? tool.titleKm : tool.title}
                        </div>
                      </div>
                      <p className="mt-2.5 text-xs leading-5 text-zinc-400 transition-colors group-hover:text-zinc-300">
                        {isKm ? tool.descriptionKm : tool.description}
                      </p>
                    </div>
                    {statusText && (
                      <span className="mt-2 inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-zinc-400">
                        <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        {statusText}
                      </span>
                    )}
                  </>
                );

                return blocked ? (
                  <div key={tool.href} aria-disabled="true" className={`${cardClassName} cursor-not-allowed`}>
                    {inner}
                  </div>
                ) : (
                  <Link key={tool.href} href={tool.href} className={cardClassName}>
                    {inner}
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
