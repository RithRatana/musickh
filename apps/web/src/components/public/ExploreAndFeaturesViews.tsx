"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  CheckCircle2,
  Clock,
  Compass,
  Disc3,
  FileText,
  Image as ImageIcon,
  Layers,
  Mic2,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { PublicPageHeader } from "@/components/PublicPageHeader";
import { DiscoverStyleBlueprintsSection } from "@/components/public/DiscoverHubView";
import { useI18n } from "@/i18n/I18nProvider";
import { useStudioHref } from "@/lib/use-site-urls";

const EXPLORE_TRACKS = [
  {
    id: "romvong",
    category: "traditional",
    titleKm: "រាំវង់សម័យថ្មី",
    titleEn: "Modern Khmer Romvong",
    bpm: 105,
    time: "00:15",
    instrumentsKm: "រនាតឯក • ស្គរ • បាសកក់ក្ដៅ",
    instrumentsEn: "Roneat Ek • Skor Drums • Warm Sub Bass",
    gradient: "from-[#171717] via-[#262626] to-[#404040]",
    src: "/audio/explore/romvong.mp3",
  },
  {
    id: "wedding",
    category: "traditional",
    titleKm: "ពិធីមង្គលការខ្មែរ",
    titleEn: "Khmer Wedding Celebration",
    bpm: 112,
    time: "00:15",
    instrumentsKm: "រនាតឯក • ហ្គីតាផ្លុំ • ស្គរ",
    instrumentsEn: "Roneat Ek • Strummed Strings • Hand Drums",
    gradient: "from-[#262626] via-[#171717] to-[#3f3f46]",
    src: "/audio/explore/wedding.mp3",
  },
  {
    id: "kantrum",
    category: "electronic",
    titleKm: "កន្ទ្រឹមអេឡិចត្រូនិក",
    titleEn: "Electro Kantrum Fusion",
    bpm: 124,
    time: "00:15",
    instrumentsKm: "សំឡេងស៊ីនអាណាឡូក • បាស",
    instrumentsEn: "Analog Club Synth • Pulsing Bass",
    gradient: "from-[#18181b] via-[#27272a] to-[#3f3f46]",
    src: "/audio/explore/kantrum.mp3",
  },
  {
    id: "songkran",
    category: "electronic",
    titleKm: "ចូលឆ្នាំរាំសប្បាយ",
    titleEn: "Khmer New Year Dance",
    bpm: 128,
    time: "00:15",
    instrumentsKm: "ស៊ីនភ្លឺ • ជួងរោទិ៍ • បាស",
    instrumentsEn: "Bright Synth • Bell Sparkles • Four-on-Floor",
    gradient: "from-[#171717] via-[#1f2937] to-[#374151]",
    src: "/audio/explore/songkran.mp3",
  },
  {
    id: "nightdrive",
    category: "electronic",
    titleKm: "ទេសចរណ៍យប់ភ្នំពេញ",
    titleEn: "Phnom Penh Night Drive",
    bpm: 110,
    time: "00:15",
    instrumentsKm: "ស៊ីនយប់ • បាសវែង",
    instrumentsEn: "Neon Synth Lead • Deep Pad",
    gradient: "from-[#171717] via-[#262626] to-[#404040]",
    src: "/audio/explore/nightdrive.mp3",
  },
  {
    id: "pop",
    category: "pop",
    titleKm: "ប៉ុបខ្មែរមនោសញ្ចេតនា",
    titleEn: "Khmer Emotional Pop",
    bpm: 92,
    time: "00:15",
    instrumentsKm: "ព្យាណូ • ខ្សែក្រណាត់ទន់",
    instrumentsEn: "Piano Lead • Velvet Pad",
    gradient: "from-[#262626] via-[#171717] to-[#3f3f46]",
    src: "/audio/explore/pop.mp3",
  },
  {
    id: "sunset",
    category: "pop",
    titleKm: "ស្នេហ៍ពេលថ្ងៃលិច",
    titleEn: "Sunset Romance Pop",
    bpm: 100,
    time: "00:15",
    instrumentsKm: "ហ្គីតា • ព្យាណូអាប៉េហ្សិ",
    instrumentsEn: "Plucked Lead • Piano Arpeggios",
    gradient: "from-[#18181b] via-[#27272a] to-[#3f3f46]",
    src: "/audio/explore/sunset.mp3",
  },
  {
    id: "mekong",
    category: "acoustic",
    titleKm: "អាគូស្ទីកមាត់ទន្លេ",
    titleEn: "Mekong Acoustic Lo-Fi",
    bpm: 85,
    time: "00:15",
    instrumentsKm: "ហ្គីតាអាគូស្ទីក • កាសែត Lo-Fi",
    instrumentsEn: "Fingerstyle Guitar • Tape Warmth",
    gradient: "from-[#171717] via-[#1f2937] to-[#374151]",
    src: "/audio/explore/mekong.mp3",
  },
  {
    id: "rainy",
    category: "acoustic",
    titleKm: "ព្យាណូថ្ងៃភ្លៀង",
    titleEn: "Rainy Day Piano",
    bpm: 70,
    time: "00:15",
    instrumentsKm: "ព្យាណូ • សំឡេងភ្លៀង",
    instrumentsEn: "Solo Piano • Soft Rain",
    gradient: "from-[#171717] via-[#262626] to-[#404040]",
    src: "/audio/explore/rainy.mp3",
  },
  {
    id: "lofi",
    category: "acoustic",
    titleKm: "បេតបឹងឈូក Lo-Fi",
    titleEn: "Lotus Pond Lo-Fi Beat",
    bpm: 78,
    time: "00:15",
    instrumentsKm: "ព្យាណូ • បេត Lo-Fi",
    instrumentsEn: "Warm Keys • Dusty Lo-Fi Drums",
    gradient: "from-[#262626] via-[#171717] to-[#3f3f46]",
    src: "/audio/explore/lofi.mp3",
  },
  {
    id: "sunrise",
    category: "ambient",
    titleKm: "ព្រឹកព្រលឹមអង្គរ",
    titleEn: "Angkor Sunrise Ambient",
    bpm: 72,
    time: "00:15",
    instrumentsKm: "ផាត • ជួងអង្គរ",
    instrumentsEn: "Evolving Pad • Crystal Bells",
    gradient: "from-[#18181b] via-[#27272a] to-[#3f3f46]",
    src: "/audio/explore/sunrise.mp3",
  },
  {
    id: "tonle",
    category: "ambient",
    titleKm: "ទន្លេសាបស្ងប់ស្ងាត់",
    titleEn: "Tonle Sap Calm",
    bpm: 64,
    time: "00:15",
    instrumentsKm: "ផាត • សំឡេងទឹក",
    instrumentsEn: "Soft Pad • Gentle Plucks • Water Texture",
    gradient: "from-[#171717] via-[#1f2937] to-[#374151]",
    src: "/audio/explore/tonle.mp3",
  },
];

function StudioRouteLink({
  path,
  className,
  children,
}: {
  path: string;
  className: string;
  children: React.ReactNode;
}) {
  const href = useStudioHref(path);
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function ExploreView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const createStyleHref = useStudioHref("/ai-music");
  const [genreFilter, setGenreFilter] = useState<string>("all");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
  }, []);

  const startPreview = useCallback(
    (track: (typeof EXPLORE_TRACKS)[number]) => {
      if (playingId === track.id) {
        stopPreview();
        return;
      }
      if (typeof window === "undefined") return;
      if (!audioRef.current) audioRef.current = new Audio();
      const audio = audioRef.current;
      audio.pause();
      audio.src = track.src;
      audio.currentTime = 0;
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => setPlayingId(null);
      setPlayingId(track.id);
      audio.play().catch(() => setPlayingId(null));
    },
    [playingId, stopPreview]
  );

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
      }
    };
  }, []);

  const visibleTracks =
    genreFilter === "all"
      ? EXPLORE_TRACKS
      : EXPLORE_TRACKS.filter((t) => t.category === genreFilter);

  return (
    <PublicPageShell>
      <PublicPageHeader
        eyebrow={isKm ? "ស្វែងរកស្ទីលតន្ត្រី MusicKH AI" : "MusicKH AI Explore"}
        icon={<Compass className="h-3.5 w-3.5" />}
        title={isKm ? "ស្វែងរកស្ទីលតន្ត្រី AI និងចង្វាក់ខ្មែរ" : "Discover AI Music & Khmer Styles"}
        subtitle={
          isKm
            ? "ស្តាប់គំរូចង្វាក់ខ្មែរ និងស្ទីលតន្ត្រីសម័យថ្មីដែលរៀបចំដោយក្រុមស្ទូឌីយោ រួចជ្រើសរើសស្ទីលណាមួយដើម្បីចាប់ផ្ដើមផលិតបទចម្រៀងផ្ទាល់ខ្លួន។"
            : "Audition curated Khmer rhythms and modern studio genres directly in your browser, then launch any style preset inside MusicKH AI Studio."
        }
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          {[
            { id: "all", km: "ទាំងអស់", en: "All Styles" },
            { id: "traditional", km: "រាំវង់", en: "Romvong" },
            { id: "electronic", km: "កន្ទ្រឹម & EDM", en: "Kantrum" },
            { id: "pop", km: "ប៉ុប", en: "Pop" },
            { id: "acoustic", km: "អាគូស្ទីក", en: "Acoustic" },
            { id: "ambient", km: "ស្ងប់ស្ងាត់", en: "Ambient" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setGenreFilter(tab.id)}
              className={`inline-flex h-9 items-center rounded-[9px] px-3.5 text-xs font-semibold transition ${
                genreFilter === tab.id
                  ? "bg-[#9333EA] text-white shadow-xs"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:border-[#9333EA]/45 hover:text-[var(--text-primary)]"
              }`}
            >
              {isKm ? tab.km : tab.en}
            </button>
          ))}
        </div>
      </PublicPageHeader>

      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {visibleTracks.map((st) => {
          const isPlaying = playingId === st.id;
          return (
            <div
              key={st.id}
              className={`card-hover studio-panel rounded-xl p-3.5 flex flex-col gap-3.5 group ${
                isPlaying ? "border-[#B026FF]/50 ring-1 ring-[#B026FF]/20" : "hover:border-[#B026FF]/40"
              }`}
            >
              <div
                onClick={() => startPreview(st)}
                className={`relative aspect-square w-full rounded-xl bg-gradient-to-br ${st.gradient} p-4 flex flex-col justify-between overflow-hidden cursor-pointer`}
              >
                <div
                  className={`pointer-events-none absolute -right-7 -bottom-7 h-36 w-36 rounded-full border border-white/20 bg-black/45 vinyl-grooves flex items-center justify-center ${
                    isPlaying ? "vinyl-spin" : ""
                  }`}
                >
                  <span className="h-8 w-8 rounded-full bg-[#B026FF] border-2 border-white" />
                </div>

                <div className="relative z-10 flex items-center justify-between">
                  <span className="rounded-lg bg-black/50 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[11px] font-bold text-[#B026FF] tabular-nums">
                    {st.bpm} BPM
                  </span>
                  <Music2 className="h-4 w-4 text-white/80" />
                </div>

                <div
                  className={`absolute inset-0 z-20 bg-black/35 backdrop-blur-[2px] flex items-center justify-center transition-opacity ${
                    isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      startPreview(st);
                    }}
                    className="h-12 w-12 rounded-xl btn-logo flex items-center justify-center shadow-xl"
                    aria-label={isPlaying ? "Pause preview" : "Play preview"}
                  >
                    {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 ml-0.5 fill-current" />}
                  </button>
                </div>

                <span className="relative z-10 self-end rounded-md bg-black/50 border border-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/90 tabular-nums">
                  {st.time}
                </span>
              </div>

              <div className="space-y-1">
                <div className="font-bold text-sm truncate">{isKm ? st.titleKm : st.titleEn}</div>
                <div className="text-xs text-[var(--text-muted)] truncate">
                  {isKm ? st.instrumentsKm : st.instrumentsEn}
                </div>
                <Link href={createStyleHref} className="inline-flex items-center gap-1 text-xs font-semibold text-[#B026FF] pt-1 hover:underline">
                  <span>{isKm ? "បង្កើតតាមស្ទីលនេះ" : "Create with Style"}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          );
        })}
      </section>

      {/* Merged Discover Style Blueprints & Prompt Starters */}
      <DiscoverStyleBlueprintsSection isKm={isKm} />

      {/* Transparent Community Creations Status */}
      <section
        id="community"
        className="scroll-mt-28 studio-panel rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 border-dashed"
      >
        <div className="flex items-start gap-4">
          <span className="h-11 w-11 rounded-xl bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-base">
                {isKm ? "ស្នាដៃសហគមន៍សាធារណៈ (Community Creations Feed)" : "Public Community Creations Feed"}
              </h2>
              <span className="rounded-md bg-[#B026FF]/10 border border-[#B026FF]/25 px-2 py-0.5 text-[10px] font-bold text-[#B026FF]">
                {isKm ? "មកដល់ឆាប់ៗ" : "Coming Soon"}
              </span>
            </div>
            <p className="text-sm text-[var(--text-muted)] mt-1 max-w-2xl leading-relaxed">
              {isKm
                ? "បច្ចុប្បន្នរាល់បទចម្រៀងដែលអ្នកបង្កើតត្រូវបានរក្សាទុកជាឯកជនក្នុង Music Library របស់អ្នក។ មុខងារចែករំលែកសាធារណៈសម្រាប់សហគមន៍នឹងបើកដំណើរការឆាប់ៗនេះ។"
                : "Currently, all generated songs remain private inside your authenticated Music Library. An opt-in public community showcase feed is planned for a future release."}
            </p>
          </div>
        </div>
        <Link href="/register" className="inline-flex h-10 items-center gap-1.5 rounded-lg btn-logo px-4 text-xs font-bold whitespace-nowrap shrink-0">
          {isKm ? "ចាប់ផ្ដើមបង្កើត" : "Start Creating"}
        </Link>
      </section>
    </PublicPageShell>
  );
}

export function FeaturesView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const [activeCategory, setActiveCategory] = useState<
    "all" | "music" | "voice" | "audio" | "workspace"
  >("all");

  const categories = [
    { id: "all" as const, labelKm: "ទាំងអស់ (១០)", labelEn: "All (10)" },
    { id: "music" as const, labelKm: "បង្កើតតន្ត្រី AI", labelEn: "AI Music" },
    { id: "voice" as const, labelKm: "សំឡេង & RVC", labelEn: "Voice & RVC" },
    { id: "audio" as const, labelKm: "Audio DSP & កាត់ត", labelEn: "Audio DSP & Editing" },
    { id: "workspace" as const, labelKm: "ស្ទូឌីយោ & បណ្ណាល័យ", labelEn: "Workspace & Library" },
  ];

  const features = [
    {
      id: "music-generation",
      category: "music" as const,
      icon: Sparkles,
      status: "live",
      titleKm: "បង្កើតតន្ត្រី AI",
      titleEn: "AI Music Generator",
      descKm: "សរសេរទំនុកច្រៀងខ្មែរ ឬអង់គ្លេស ឬពណ៌នាស្ទីលភ្លេងដើម្បីបង្កើតបទចម្រៀងដើមថ្មី។",
      descEn: "Write Khmer or English lyrics or describe instrumentation to synthesize an original track.",
      href: "/ai-music",
    },
    {
      id: "song-voice-converter",
      category: "voice" as const,
      icon: Mic2,
      status: "live",
      titleKm: "បម្លែងសំឡេងបទចម្រៀង",
      titleEn: "Song Voice Converter",
      descKm: "បំបែកសំឡេងច្រៀង ក្លូនដោយគំរូមានអាជ្ញាប័ណ្ណ ហើយផ្គុំភ្លេងសុទ្ធដើមវិញដោយស្វ័យប្រវត្តិ។",
      descEn: "Separate vocals with Demucs, convert singing vocals using authorized models, and remix back onto the original instrumental.",
      href: "/ai-song-cover",
    },
    {
      id: "voice-studio",
      category: "voice" as const,
      icon: Users,
      status: "live",
      titleKm: "ស្ទូឌីយោសំឡេង",
      titleEn: "Voice Studio",
      descKm: "គ្រប់គ្រង និងជ្រើសរើសគំរូសំឡេងដែលមានអាជ្ញាប័ណ្ណសម្រាប់ក្លូនសំឡេងច្រៀងពេញមួយបទ។",
      descEn: "Browse authorized voice models, launch full-song singing voice conversion, and review model licensing.",
      href: "/ai-song-cover",
    },
    {
      id: "vocal-separator",
      category: "audio" as const,
      icon: AudioWaveform,
      status: "live",
      titleKm: "បំបែកសំឡេងច្រៀង",
      titleEn: "Vocal Separator",
      descKm: "បំបែកបទចម្រៀងទៅជាសំឡេងច្រៀងសុទ្ធ (Vocals) និងភ្លេងសុទ្ធ (Instrumental) ដោយស្វ័យប្រវត្តិ។",
      descEn: "Separate any song into clean Vocals and Instrumental stems automatically.",
      href: "/stem-splitter",
    },
    {
      id: "audio-enhancer",
      category: "audio" as const,
      icon: Wand2,
      status: "live",
      titleKm: "កែលម្អគុណភាពសំឡេង",
      titleEn: "Audio Enhancer",
      descKm: "កាត់បន្ថយសំឡេងរំខាន (Denoising) សម្អាតសំឡេងច្រៀង (Highpass + Presence EQ) និងកែសម្រួលកម្រិតសំឡេង EBU R128 Normalization ដោយ FFmpeg ផ្ទាល់។",
      descEn: "Apply real FFmpeg noise reduction (afftdn), vocal clarity cleaning (highpass + presence EQ), and EBU R128 loudness normalization.",
      href: "/dashboard/audio-enhancement",
    },
    {
      id: "audio-editor",
      category: "audio" as const,
      icon: Scissors,
      status: "live",
      titleKm: "កាត់តសំឡេង",
      titleEn: "Audio Editor",
      descKm: "កាត់ Trim/Cut, តភ្ជាប់ Merge, លាយ Mix សំឡេងច្រៀង និងភ្លេងសុទ្ធ, កែសម្រួលកម្រិតសំឡេង, Fade In/Out និង Audio Effects ដោយ FFmpeg ផ្ទាល់។",
      descEn: "Trim & cut, merge audio, mix vocals and instrumentals, adjust volume, apply fade in/out, and add audio effects via FFmpeg.",
      href: "/dashboard/music-editor",
    },
    {
      id: "lyrics-studio",
      category: "music" as const,
      icon: FileText,
      status: "live",
      titleKm: "ស្ទូឌីយោទំនុកច្រៀង",
      titleEn: "Lyrics Studio",
      descKm: "សរសេរ រៀបចំរចនាសម្ព័ន្ធ [Verse] [Chorus] កំណត់ពេលវេលា LRC និងនាំចេញទំនុកច្រៀងសម្រាប់ AI Music Studio។",
      descEn: "Edit Khmer and English lyrics, format song structure tags, align LRC timestamps, and export for AI Music Studio.",
      href: "/ai-lyrics",
    },
    {
      id: "cover-art-studio",
      category: "workspace" as const,
      icon: ImageIcon,
      status: "live",
      titleKm: "ស្ទូឌីយោគម្របបទ",
      titleEn: "Cover Art Studio",
      descKm: "បញ្ចូលរូបគម្រប កាត់ទំហំការ៉េស្វ័យប្រវត្តិ (512px / 1024px / 1400px) និងកែសម្រួលចំណងជើងបទចម្រៀងក្នុង Library។",
      descEn: "Upload artwork, square-crop & resize (512px / 1024px / 1400px), and attach covers + metadata to tracks in your library.",
      href: "/library",
    },
    {
      id: "batch-studio",
      category: "workspace" as const,
      icon: Layers,
      status: "live",
      titleKm: "បង្កើតជាបាច់",
      titleEn: "Batch Studio",
      descKm: "បញ្ជូនសំណើបង្កើតបទចម្រៀង AI ច្រើនបទព្រមគ្នាទៅកាន់ GPU Queue។",
      descEn: "Submit multiple AI music generation prompts together to the GPU Queue.",
      href: "/ai-music",
    },
    {
      id: "music-library",
      category: "workspace" as const,
      icon: Disc3,
      status: "live",
      titleKm: "បណ្ណាល័យតន្ត្រីរបស់ខ្ញុំ",
      titleEn: "My Music Library",
      descKm: "ចាក់ស្តាប់ គ្រប់គ្រង រក្សាទុកបទចូលចិត្ត និងទាញយកបទចម្រៀងទាំងអស់របស់អ្នក។",
      descEn: "Audition, organize, favorite, and export your studio-rendered tracks and stems.",
      href: "/library",
    },
  ];

  const filteredFeatures =
    activeCategory === "all"
      ? features
      : features.filter((f) => f.category === activeCategory);

  const workflowSteps = [
    {
      step: "01",
      titleKm: "រៀបចំទំនុកច្រៀង",
      titleEn: "Write & Structure Lyrics",
      descKm: "រៀប [Verse] [Chorus] ជាភាសាខ្មែរ ឬអង់គ្លេស និងនាំចេញជា LRC។",
      descEn: "Draft Khmer or English lyrics with structure tags and LRC timing.",
      href: "/ai-lyrics",
    },
    {
      step: "02",
      titleKm: "បង្កើតបទភ្លេង AI",
      titleEn: "Generate Original Music",
      descKm: "បង្កើតបទចម្រៀងដើម ឬបញ្ជូនជាបាច់ទៅកាន់ GPU Queue។",
      descEn: "Synthesize original songs or queue multiple prompts in Batch Studio.",
      href: "/ai-music",
    },
    {
      step: "03",
      titleKm: "បំបែក & ក្លូនសំឡេង",
      titleEn: "Separate & Convert Voice",
      descKm: "បំបែក Vocals/Instrumental ដោយ Demucs និងក្លូនសំឡេងមានអាជ្ញាប័ណ្ណ។",
      descEn: "Isolate stems with Demucs and apply authorized singing voice models.",
      href: "/ai-song-cover",
    },
    {
      step: "04",
      titleKm: "កែលម្អ & កាត់ត DSP",
      titleEn: "Enhance & Master Audio",
      descKm: "សម្អាត Noise, Presence EQ, Mixing និង EBU R128 Normalization។",
      descEn: "Clean noise, apply Presence EQ, mix tracks, and normalize loudness.",
      href: "/dashboard/audio-enhancement",
    },
    {
      step: "05",
      titleKm: "គម្របបទ & រក្សាទុក",
      titleEn: "Cover Art & Library Export",
      descKm: "ភ្ជាប់រូបគម្រប 512px–1400px និងទាញយកពីបណ្ណាល័យផ្ទាល់ខ្លួន។",
      descEn: "Attach square cover art and manage or export tracks from your library.",
      href: "/library",
    },
  ];

  const techHighlights = [
    {
      icon: Music2,
      titleKm: "គាំទ្រភាសាខ្មែរ និងអង់គ្លេស",
      titleEn: "Khmer & English Ready",
      descKm: "រចនាឡើងសម្រាប់ការនិពន្ធទំនុកច្រៀង និងរចនាបទតន្ត្រីខ្មែរ រួមជាមួយស្ទីលអន្តរជាតិ។",
      descEn: "Built for Khmer and English lyrics alongside traditional and modern instrumentation.",
    },
    {
      icon: Wand2,
      titleKm: "Audio DSP ដោយ FFmpeg ផ្ទាល់",
      titleEn: "Real FFmpeg Audio DSP",
      descKm: "Denoising (afftdn), Highpass + Presence EQ, Fade In/Out និង EBU R128 Loudness Normalization។",
      descEn: "Denoising (afftdn), Highpass + Presence EQ, Fade In/Out, and EBU R128 loudness normalization.",
    },
    {
      icon: Layers,
      titleKm: "Async GPU Job Queue",
      titleEn: "Async GPU Job Queue",
      descKm: "ដំណើរការកិច្ចការធំៗដោយឡែកនៅផ្ទៃខាងក្រោយ មិនរំខាន UI និងតាមដានស្ថានភាពបានភ្លាមៗ។",
      descEn: "Heavy AI inference runs asynchronously in isolated worker queues with live job tracking.",
    },
    {
      icon: ShieldCheck,
      titleKm: "សុវត្ថិភាព និងអាជ្ញាប័ណ្ណសំឡេង",
      titleEn: "Consent-First Voice Licensing",
      descKm: "ប្រើប្រាស់តែគំរូសំឡេងដែលមានការអនុញ្ញាតត្រឹមត្រូវ និងរក្សាឯកជនភាពទិន្នន័យក្នុង Library។",
      descEn: "Only authorized voice models are available in Voice Studio, keeping tracks private by default.",
    },
  ];

  return (
    <PublicPageShell breadcrumbs={[{ labelKm: "មុខងារ", labelEn: "Features" }]}>
      <PublicPageHeader
        eyebrow={isKm ? "សមត្ថភាពស្ទូឌីយោ MusicKH AI" : "MusicKH AI Capabilities"}
        icon={<ShieldCheck className="h-3.5 w-3.5" />}
        title={isKm ? "ឧបករណ៍ផលិតតន្ត្រី និងសំឡេង AI គ្រប់ជ្រុងជ្រោយ" : "Every Studio Tool in One Platform"}
        subtitle={
          isKm
            ? "ពីការនិពន្ធទំនុកច្រៀង បង្កើតបទភ្លេងដើម ក្លូនសំឡេងដោយមានការអនុញ្ញាត រហូតដល់ការបំបែក Stems និង Mastering កម្រិតអាជីព។"
            : "From Khmer lyrics and original song synthesis to authorized singing voice conversion, Demucs stem isolation, and studio audio mastering."
        }
      />

      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={isKm ? "តម្រងប្រភេទមុខងារ" : "Feature categories"}>
        {categories.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveCategory(cat.id)}
              className={`rounded-lg border px-4 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? "border-[#B026FF] bg-[#B026FF]/15 text-[#B026FF]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[#B026FF]/40 hover:text-[var(--text-primary)]"
              }`}
            >
              {isKm ? cat.labelKm : cat.labelEn}
            </button>
          );
        })}
      </div>

      <section className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredFeatures.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.id}
              id={f.id}
              className="scroll-mt-28 card-hover studio-panel rounded-xl p-6 flex flex-col justify-between gap-5 hover:border-[#B026FF]/40"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="h-10 w-10 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#B026FF]/12 border border-[#B026FF]/35 px-2 py-0.5 text-[10px] font-bold text-[#B026FF]">
                    <CheckCircle2 className="h-3 w-3" />
                    {isKm ? "មានដំណើរការ" : "Live"}
                  </span>
                </div>
                <h2 className="font-bold text-base">{isKm ? f.titleKm : f.titleEn}</h2>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {isKm ? f.descKm : f.descEn}
                </p>
              </div>
              <StudioRouteLink path={f.href} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF] hover:underline">
                <span>{isKm ? "ស្វែងយល់បន្ថែម" : "Explore Feature"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </StudioRouteLink>
            </div>
          );
        })}
      </section>

      <section className="space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B026FF]">
            {isKm ? "លំដាប់ការងារពីដើមដល់ចប់" : "End-to-End Studio Workflow"}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold">
            {isKm ? "ពីគំនិតទំនុកច្រៀង រហូតដល់បទចម្រៀងពេញលេញ" : "From Lyrics to Finished Master Track"}
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {workflowSteps.map((item) => (
            <StudioRouteLink
              key={item.step}
              path={item.href}
              className="studio-panel card-hover rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#B026FF]/40"
            >
              <div className="space-y-2">
                <span className="inline-flex h-7 items-center rounded-md bg-[#B026FF]/12 border border-[#B026FF]/30 px-2 text-xs font-bold text-[#B026FF]">
                  {item.step}
                </span>
                <h3 className="font-bold text-sm">{isKm ? item.titleKm : item.titleEn}</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {isKm ? item.descKm : item.descEn}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B026FF]">
                {isKm ? "បើកឧបករណ៍" : "Open Tool"}
                <ArrowRight className="h-3 w-3" />
              </span>
            </StudioRouteLink>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B026FF]">
            {isKm ? "ស្ថាបត្យកម្ម និងគុណភាព" : "Architecture & Reliability"}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold">
            {isKm ? "សមត្ថភាពបច្ចេកទេស និងសុវត្ថិភាពសំឡេង" : "Technical Specs & Consent-First Licensing"}
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {techHighlights.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.titleEn} className="studio-panel rounded-xl p-5 flex items-start gap-4">
                <span className="h-10 w-10 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="space-y-1">
                  <h3 className="font-bold text-sm">{isKm ? item.titleKm : item.titleEn}</h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {isKm ? item.descKm : item.descEn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="studio-panel rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <RefreshCw className="h-5 w-5 text-[#B026FF] shrink-0" />
          <p className="text-sm text-[var(--text-secondary)]">
            {isKm
              ? "ចុះឈ្មោះថ្ងៃនេះដើម្បីទទួលបាន ១០០ ក្រេឌីតសាកល្បងមុខងារទាំងអស់ក្នុងស្ទូឌីយោ។"
              : "Create an account today and receive 100 studio credits to test music generation, voice cloning, and stem separation."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/ai-studio"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-bold text-[var(--text-primary)] hover:border-[#B026FF]/40 whitespace-nowrap"
          >
            {isKm ? "មើលស្ទូឌីយោ AI" : "Explore AI Studio"}
          </Link>
          <Link href="/register" className="inline-flex h-10 items-center gap-1.5 rounded-lg btn-logo px-5 text-xs font-bold whitespace-nowrap">
            {isKm ? "ចាប់ផ្ដើមឥឡូវ" : "Get Started"}
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
}
