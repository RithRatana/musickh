"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  CheckCircle2,
  Disc3,
  FileText,
  Image as ImageIcon,
  Mic2,
  Sliders,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { PublicPageHeader } from "@/components/PublicPageHeader";
import { useI18n } from "@/i18n/I18nProvider";
import { useStudioHref } from "@/lib/use-site-urls";

type WorkflowMode = "music" | "voice" | "audio";

const CORE_STEPS = [
  {
    step: "01",
    icon: FileText,
    titleKm: "សរសេរគំនិត ឬទំនុកច្រៀង",
    titleEn: "Write a Prompt or Lyrics",
    descKm: "ប្រើ Lyrics Studio បង្កើតទំនុកច្រៀងខ្មែរ ឬអង់គ្លេសពេញមួយបទ ឬពណ៌នាស្ទីលភ្លេង អារម្មណ៍ និងល្បឿន BPM ដែលអ្នកចង់បាន។",
    descEn: "Use Lyrics Studio to write full Khmer or English songs with structure tags, or describe your target genre, instruments, mood, and BPM.",
  },
  {
    step: "02",
    icon: Sparkles,
    titleKm: "ផលិតតន្ត្រី ឬបម្លែងសំឡេង AI",
    titleEn: "Generate Music or Convert Vocals",
    descKm: "ម៉ាស៊ីន GPU របស់ MusicKH AI បង្កើតបទចម្រៀងដើមថ្មី ឬបម្លែងសំឡេងច្រៀងដោយប្រើគំរូសំឡេងដែលមានអាជ្ញាប័ណ្ណដោយស្វ័យប្រវត្តិ។",
    descEn: "Our dedicated GPU studio engine synthesizes original songs or converts singing vocals using authorized voice models automatically.",
  },
  {
    step: "03",
    icon: Sliders,
    titleKm: "បំបែក Stems និងកែលម្អគុណភាព",
    titleEn: "Separate Stems & Master Audio",
    descKm: "បំបែកសំឡេងច្រៀង (Vocals) និងភ្លេងសុទ្ធ (Instrumental) សម្អាតសំឡេងរំខាន និងធ្វើ Normalization កម្រិតស្ទូឌីយោ។",
    descEn: "Isolate clean Vocals and Instrumentals with Demucs, remove background noise, and apply broadcast loudness mastering.",
  },
  {
    step: "04",
    icon: Disc3,
    titleKm: "រចនាគម្របបទ និងទាញយក Master",
    titleEn: "Design Cover Art & Export",
    descKm: "បង្កើតគម្របបទទំហំការ៉េ (1080px–3000px) រក្សាទុកក្នុង My Songs ហើយទាញយកឯកសារ MP3 ឬ WAV សម្រាប់ចែករំលែក។",
    descEn: "Create square cover art (1080px–3000px), organize tracks in your library, and download studio-ready MP3 or WAV files.",
  },
];

const WORKFLOW_TABS: Array<{
  id: WorkflowMode;
  icon: React.ComponentType<{ className?: string }>;
  labelKm: string;
  labelEn: string;
  headlineKm: string;
  headlineEn: string;
  summaryKm: string;
  summaryEn: string;
  bulletsKm: string[];
  bulletsEn: string[];
  ctaHref: string;
  ctaKm: string;
  ctaEn: string;
}> = [
  {
    id: "music",
    icon: Sparkles,
    labelKm: "បង្កើតបទចម្រៀង AI",
    labelEn: "AI Music Creation",
    headlineKm: "ពីគំនិតខ្លីមួយ ទៅជាបទចម្រៀងពេញលេញ",
    headlineEn: "From a Short Idea to a Full Studio Track",
    summaryKm: "សមស្របសម្រាប់អ្នកបង្កើតមាតិកា សិល្បករ និងផលិតករតន្ត្រីដែលចង់បានបទភ្លេងដើមថ្មីទាំងស្រុង។",
    summaryEn: "Built for creators, songwriters, and producers who want original compositions in Khmer Pop, Romvong, Acoustic, or Hip-Hop.",
    bulletsKm: [
      "គាំទ្រទំនុកច្រៀងភាសាខ្មែរ និងអង់គ្លេសជាមួយ Tag [Verse] [Chorus] [Bridge]",
      "កំណត់ស្ទីលភ្លេង អារម្មណ៍ និងជម្រើសភ្លេងសុទ្ធ (Instrumental Mode)",
      "រក្សាទុកស្វ័យប្រវត្តិក្នុងបណ្ណាល័យ My Songs ដើម្បីស្តាប់ និងទាញយក",
    ],
    bulletsEn: [
      "Supports Khmer and English lyrics with [Verse], [Chorus], and [Bridge] tags",
      "Customize genre, mood, and optional Instrumental-only generation",
      "Automatically saved to your private Music Library for instant playback and export",
    ],
    ctaHref: "/ai-music",
    ctaKm: "សាកល្បង AI Music Generator",
    ctaEn: "Explore AI Music Generator",
  },
  {
    id: "voice",
    icon: Mic2,
    labelKm: "បម្លែងសំឡេងច្រៀង",
    labelEn: "Voice Conversion",
    headlineKm: "បំបែកសំឡេងច្រៀង ក្លូនសំឡេង និងផ្គុំភ្លេងវិញស្វ័យប្រវត្តិ",
    headlineEn: "Separate, Convert, and Remix Automatically",
    summaryKm: "គ្រាន់តែបញ្ចូលឯកសារសំឡេង ឬបទចម្រៀង រួចជ្រើសរើសគំរូសំឡេង ប្រព័ន្ធនឹងដំណើរការគ្រប់ជំហានដោយស្វ័យប្រវត្តិ។",
    summaryEn: "Upload any authorized vocal or song track, pick a voice model, and let the pipeline handle vocal isolation, conversion, and final mixdown.",
    bulletsKm: [
      "គាំទ្រឯកសារ MP3, WAV និង FLAC ជាមួយការកែសម្រួល Pitch (Semitones)",
      "ទាញយកបានទាំងបទ Master ពេញ, សំឡេងច្រៀងសុទ្ធ (Vocals) និងភ្លេងសុទ្ធ",
      "អាចបង្កើតភ្លេងថ្មីដើម 100% ភ្ជាប់ជាមួយសំឡេងដែលបានបម្លែង",
    ],
    bulletsEn: [
      "Supports MP3, WAV, and FLAC uploads with fine Pitch (semitone) control",
      "Download the full Master mix, isolated Vocals, or clean Instrumental track",
      "Optional 100% original studio backing arrangement aligned to your vocal",
    ],
    ctaHref: "/ai-song-cover",
    ctaKm: "សាកល្បង Voice Conversion",
    ctaEn: "Explore Voice Conversion",
  },
  {
    id: "audio",
    icon: AudioWaveform,
    labelKm: "ឧបករណ៍សំឡេង & Mastering",
    labelEn: "Audio Tools & Mastering",
    headlineKm: "បំបែក Stems, សម្អាតសំឡេង និងបម្លែងទ្រង់ទ្រាយក្នុងកន្លែងតែមួយ",
    headlineEn: "Stem Separation, Cleanup & Format Conversion in One Place",
    summaryKm: "កាត់បន្ថយពេលវេលាកាត់តដោយប្រើឧបករណ៍សំឡេងអាជីពដំណើរការផ្ទាល់លើ Web Studio។",
    summaryEn: "Finish tracks faster with browser-based Demucs stem isolation, FFmpeg vocal cleanup, and batch format conversion.",
    bulletsKm: [
      "Vocal Separator បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធច្បាស់ល្អ",
      "Audio Enhancer កាត់សំឡេងរំខាន និងកែសម្រួលកម្រិតសំឡេង EBU R128",
      "Audio Converter បម្លែង MP3, WAV, FLAC, OGG និង M4A បានលឿន",
    ],
    bulletsEn: [
      "Vocal Separator isolates crisp Vocals and Instrumentals automatically",
      "Audio Enhancer applies noise reduction, vocal EQ clarity, and loudness normalization",
      "Audio Converter exports across MP3, WAV, FLAC, OGG, and M4A formats",
    ],
    ctaHref: "/stem-splitter",
    ctaKm: "មើលឧបករណ៍សំឡេង",
    ctaEn: "Explore Audio Tools",
  },
];

export function HowItWorksView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const [activeTab, setActiveTab] = useState<WorkflowMode>("music");

  const localizeHref = (href: string) => {
    if (!isKm || !href.startsWith("/")) return href;
    if (href === "/kh" || href.startsWith("/kh/")) return href;
    return href === "/" ? "/kh" : `/kh${href}`;
  };

  const currentWorkflow = WORKFLOW_TABS.find((t) => t.id === activeTab) || WORKFLOW_TABS[0];
  const studioCtaHref = useStudioHref(currentWorkflow.ctaHref);

  return (
    <PublicPageShell>
      <PublicPageHeader
        eyebrow={isKm ? "របៀបប្រើប្រាស់ MusicKH AI" : "How MusicKH AI Works"}
        icon={<Wand2 className="h-3.5 w-3.5" />}
        title={isKm ? "បង្កើតតន្ត្រី AI ក្នុង ៤ ជំហានងាយៗ" : "Create Studio-Ready Music in 4 Simple Steps"}
        subtitle={
          isKm
            ? "ស្វែងយល់ពីដំណើរការផលិតតន្ត្រី ចាប់ពីការសរសេរទំនុកច្រៀង បង្កើតភ្លេង AI បម្លែងសំឡេង រហូតដល់ការទាញយក Master ប្រើប្រាស់ផ្ទាល់។"
            : "See how MusicKH AI turns your lyrics, audio uploads, and creative direction into mastered tracks in minutes."
        }
      >
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href={localizeHref("/register")}
            className="inline-flex h-10 items-center gap-2 rounded-lg btn-primary px-5 text-xs font-semibold"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isKm ? "ចាប់ផ្ដើមឥតគិតថ្លៃ" : "Start Creating Free"}</span>
          </Link>
          <Link
            href={localizeHref("/features")}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[#A855F7]/50 transition"
          >
            <span>{isKm ? "មើលមុខងារទាំងអស់" : "View Features"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </PublicPageHeader>

      {/* 4-Step Studio Pipeline */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {CORE_STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.step}
              className="studio-panel rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#A855F7]/45 transition"
            >
              <div className="flex items-center justify-between">
                <span className="h-10 w-10 rounded-lg bg-[#9333EA]/12 border border-[#A855F7]/25 text-[#C084FC] flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-[#A855F7] tabular-nums">
                  {isKm ? `ជំហាន ${item.step}` : `STEP ${item.step}`}
                </span>
              </div>
              <div className="space-y-1.5">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {isKm ? item.titleKm : item.titleEn}
                </h2>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {isKm ? item.descKm : item.descEn}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Interactive Workflow Deep-Dive */}
      <section className="studio-panel rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {isKm ? "ជ្រើសរើសដំណើរការការងាររបស់អ្នក" : "Choose Your Creative Workflow"}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {isKm
                ? "មើលរបៀបដែលឧបករណ៍នីមួយៗដំណើរការក្នុង MusicKH AI Studio។"
                : "Inspect how each studio workflow takes you from raw input to final export."}
            </p>
          </div>
          <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
            {WORKFLOW_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#9333EA] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{isKm ? tab.labelKm : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              {isKm ? currentWorkflow.headlineKm : currentWorkflow.headlineEn}
            </h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {isKm ? currentWorkflow.summaryKm : currentWorkflow.summaryEn}
            </p>
            <ul className="space-y-2.5">
              {(isKm ? currentWorkflow.bulletsKm : currentWorkflow.bulletsEn).map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                  <CheckCircle2 className="h-4 w-4 text-[#A855F7] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <Link
                href={studioCtaHref}
                className="inline-flex h-9.5 items-center gap-2 rounded-lg btn-primary px-4 text-xs font-semibold"
              >
                <span>{isKm ? currentWorkflow.ctaKm : currentWorkflow.ctaEn}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2">
              <Upload className="h-5 w-5 text-[#A855F7]" />
              <div className="text-xs font-bold text-[var(--text-primary)]">
                {isKm ? "បញ្ចូលងាយស្រួល" : "Flexible Inputs"}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                {isKm
                  ? "ទំនុកច្រៀងខ្មែរ/អង់គ្លេស, Prompt ឬឯកសារ MP3 / WAV / FLAC"
                  : "Khmer/English lyrics, text prompts, or MP3 / WAV / FLAC files."}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2">
              <ImageIcon className="h-5 w-5 text-[#EC4899]" />
              <div className="text-xs font-bold text-[var(--text-primary)]">
                {isKm ? "គម្របបទភ្លាមៗ" : "Cover Art Ready"}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                {isKm
                  ? "រចនាគម្របការ៉េ 1080px–3000px ភ្ជាប់ជាមួយបទក្នុង Library"
                  : "Generate or upload 1080px–3000px square artwork for every release."}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-[#A855F7]/25 bg-[#9333EA]/10 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  {isKm ? "ត្រៀមខ្លួនបង្កើតបទចម្រៀងដំបូងរបស់អ្នកហើយឬនៅ?" : "Ready to create your first track?"}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {isKm ? "ចុះឈ្មោះគណនី និងចូលប្រើ Studio ភ្លាមៗ។" : "Create your account and open MusicKH AI Studio in seconds."}
                </p>
              </div>
              <Link
                href={localizeHref("/register")}
                className="shrink-0 inline-flex h-8.5 items-center gap-1 rounded-lg bg-[#9333EA] hover:bg-[#7E22CE] px-3.5 text-xs font-semibold text-white transition"
              >
                <span>{isKm ? "ចាប់ផ្ដើម" : "Get Started"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}
