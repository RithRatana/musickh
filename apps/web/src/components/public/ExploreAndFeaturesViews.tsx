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
import { DiscoverStyleBlueprintsSection } from "@/components/public/DiscoverHubView";
import { useI18n } from "@/i18n/I18nProvider";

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

export function ExploreView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const createStyleHref = isKm ? "/kh/ai-music-generator" : "/ai-music-generator";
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
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-10 sm:pt-10 sm:pb-14 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Compass className="h-3.5 w-3.5 text-[#B026FF]" />
            <span>{isKm ? "ស្វែងរកតន្ត្រី MusicKH AI" : "MusicKH AI Explore"}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm ? "ស្វែងរកស្ទីលតន្ត្រី AI និងចង្វាក់ខ្មែរ" : "Discover AI Music & Khmer Styles"}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm
              ? "សាកស្តាប់គំរូចង្វាក់ synth ផ្ទាល់ ឬបើកស្ទីលណាមួយក្នុងស្ទូឌីយោដើម្បីផលិតបទចម្រៀងផ្ទាល់ខ្លួន។"
              : "Preview curated Khmer & studio synth styles directly in your browser, or open any preset inside the studio."}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {[
              { id: "all", km: "ទាំងអស់", en: "All" },
              { id: "traditional", km: "រាំវង់", en: "Romvong" },
              { id: "electronic", km: "កន្ទ្រឹម", en: "Kantrum" },
              { id: "pop", km: "ប៉ុប", en: "Pop" },
              { id: "acoustic", km: "អាគូស្ទីក", en: "Acoustic" },
              { id: "ambient", km: "ស្ងប់ស្ងាត់", en: "Ambient" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGenreFilter(tab.id)}
                className={`inline-flex h-9 items-center rounded-lg px-3.5 text-xs font-semibold transition ${
                  genreFilter === tab.id
                    ? "bg-[#B026FF] text-white shadow-xs"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {isKm ? tab.km : tab.en}
              </button>
            ))}
          </div>
        </div>
      </section>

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

  const features = [
    {
      id: "music-generation",
      icon: Sparkles,
      status: "live",
      titleKm: "បង្កើតតន្ត្រី AI",
      titleEn: "AI Music Generator",
      descKm: "សរសេរទំនុកច្រៀងខ្មែរ ឬអង់គ្លេស ឬពណ៌នាស្ទីលភ្លេងដើម្បីបង្កើតបទចម្រៀងដើមថ្មី។",
      descEn: "Write Khmer or English lyrics or describe instrumentation to synthesize an original track.",
      href: "/create",
    },
    {
      id: "song-voice-converter",
      icon: Mic2,
      status: "live",
      titleKm: "បម្លែងសំឡេងបទចម្រៀង",
      titleEn: "Song Voice Converter",
      descKm: "បំបែកសំឡេងច្រៀង ក្លូនដោយគំរូមានអាជ្ញាប័ណ្ណ ហើយផ្គុំភ្លេងសុទ្ធដើមវិញដោយស្វ័យប្រវត្តិ។",
      descEn: "Separate vocals with Demucs, convert singing vocals using authorized models, and remix back onto the original instrumental.",
      href: "/dashboard/voice-conversion",
    },
    {
      id: "voice-studio",
      icon: Users,
      status: "live",
      titleKm: "ស្ទូឌីយោសំឡេង",
      titleEn: "Voice Studio",
      descKm: "គ្រប់គ្រង និងជ្រើសរើសគំរូសំឡេងដែលមានអាជ្ញាប័ណ្ណសម្រាប់ក្លូនសំឡេងច្រៀងពេញមួយបទ។",
      descEn: "Browse authorized voice models, launch full-song singing voice conversion, and review model licensing.",
      href: "/dashboard/voice-studio",
    },
    {
      id: "vocal-separator",
      icon: AudioWaveform,
      status: "live",
      titleKm: "បំបែកសំឡេងច្រៀង",
      titleEn: "Vocal Separator",
      descKm: "បំបែកបទចម្រៀងទៅជាសំឡេងច្រៀងសុទ្ធ (Vocals) និងភ្លេងសុទ្ធ (Instrumental) ដោយស្វ័យប្រវត្តិ។",
      descEn: "Separate any song into clean Vocals and Instrumental stems automatically.",
      href: "/separation",
    },
    {
      id: "audio-enhancer",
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
      icon: FileText,
      status: "live",
      titleKm: "ស្ទូឌីយោទំនុកច្រៀង",
      titleEn: "Lyrics Studio",
      descKm: "សរសេរ រៀបចំរចនាសម្ព័ន្ធ [Verse] [Chorus] កំណត់ពេលវេលា LRC និងនាំចេញទំនុកច្រៀងសម្រាប់ AI Music Studio។",
      descEn: "Edit Khmer and English lyrics, format song structure tags, align LRC timestamps, and export for AI Music Studio.",
      href: "/dashboard/lyrics-studio",
    },
    {
      id: "cover-art-studio",
      icon: ImageIcon,
      status: "live",
      titleKm: "ស្ទូឌីយោគម្របបទ",
      titleEn: "Cover Art Studio",
      descKm: "បញ្ចូលរូបគម្រប កាត់ទំហំការ៉េស្វ័យប្រវត្តិ (512px / 1024px / 1400px) និងកែសម្រួលចំណងជើងបទចម្រៀងក្នុង Library។",
      descEn: "Upload artwork, square-crop & resize (512px / 1024px / 1400px), and attach covers + metadata to tracks in your library.",
      href: "/dashboard/cover-art-studio",
    },
    {
      id: "batch-studio",
      icon: Layers,
      status: "live",
      titleKm: "បង្កើតជាបាច់",
      titleEn: "Batch Studio",
      descKm: "បញ្ជូនសំណើបង្កើតបទចម្រៀង AI ច្រើនបទព្រមគ្នាទៅកាន់ GPU Queue។",
      descEn: "Submit multiple AI music generation prompts together to the GPU Queue.",
      href: "/batch",
    },
    {
      id: "music-library",
      icon: Disc3,
      status: "live",
      titleKm: "បណ្ណាល័យតន្ត្រីរបស់ខ្ញុំ",
      titleEn: "My Music Library",
      descKm: "ចាក់ស្តាប់ គ្រប់គ្រង រក្សាទុកបទចូលចិត្ត និងទាញយកបទចម្រៀងទាំងអស់របស់អ្នក។",
      descEn: "Audition, organize, favorite, and export your studio-rendered tracks and stems.",
      href: "/library",
    },
  ];

  return (
    <PublicPageShell breadcrumbs={[{ labelKm: "មុខងារ", labelEn: "Features" }]}>
      <section className="space-y-4 max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/25 bg-[#B026FF]/10 px-3 py-1 text-xs font-semibold text-[#B026FF]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{isKm ? "សមត្ថភាពពេញលេញរបស់ MusicKH AI" : "Full-Stack AI Audio Platform"}</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
          {isKm ? "មុខងារស្ទូឌីយោទាំងអស់" : "Platform Features"}
        </h1>
        <p className="text-base text-[var(--text-muted)] leading-relaxed">
          {isKm
            ? "រាល់មុខងារខាងក្រោមត្រូវបានភ្ជាប់ផ្ទាល់ជាមួយប្រព័ន្ធ Backend API និង Workers របស់ MusicKH AI។"
            : "Every capability below is powered directly by the MusicKH AI FastAPI backend, Redis/RQ workers, and private object storage."}
        </p>
      </section>

      <section className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {features.map((f) => {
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
              <Link href={f.href} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF] hover:underline">
                <span>{isKm ? "ស្វែងយល់បន្ថែម" : "Explore Feature"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          );
        })}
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
        <Link href="/register" className="inline-flex h-10 items-center gap-1.5 rounded-lg btn-logo px-5 text-xs font-bold whitespace-nowrap shrink-0">
          {isKm ? "ចាប់ផ្ដើមឥឡូវ" : "Get Started"}
        </Link>
      </section>
    </PublicPageShell>
  );
}
