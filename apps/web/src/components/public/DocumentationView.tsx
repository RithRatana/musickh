"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  BookOpen,
  CheckCircle2,
  FileAudio,
  HelpCircle,
  Mic2,
  Music2,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

interface DocSection {
  id: string;
  badgeKm: string;
  badgeEn: string;
  titleKm: string;
  titleEn: string;
  summaryKm: string;
  summaryEn: string;
  icon: typeof BookOpen;
  stepsKm: string[];
  stepsEn: string[];
  noteKm?: string;
  noteEn?: string;
  studioPath?: string;
}

const DOC_SECTIONS: DocSection[] = [
  {
    id: "quick-start",
    badgeKm: "០១ · ចាប់ផ្ដើម",
    badgeEn: "01 · Quick Start",
    titleKm: "របៀបចាប់ផ្ដើមប្រើប្រាស់ MusicKH AI Studio",
    titleEn: "Getting Started with MusicKH AI Studio",
    summaryKm:
      "ស្វែងយល់ពីភាពខុសគ្នារវាងវេបសាយសាធារណៈ និង Studio ដែលមានការការពារ រួមទាំងរបៀបគ្រប់គ្រងគណនី និងក្រេឌីត។",
    summaryEn:
      "Understand how the public website connects to the authenticated Studio workspace, account setup, and credit protection.",
    icon: Sparkles,
    stepsKm: [
      "បង្កើតគណនី ឬចូលគណនីនៅក្នុង MusicKH AI Studio ដើម្បីប្រើប្រាស់ឧបករណ៍ផលិតតន្ត្រី និងអូឌីយ៉ូ។",
      "ពិនិត្យសមតុល្យក្រេឌីត និងស្ថានភាពឧបករណ៍នៅលើផ្ទាំង Dashboard មុនចាប់ផ្ដើមការងារ។",
      "រាល់ការងារ AI ដំណើរការជា Asynchronous Queue — អ្នកអាចតាមដានវឌ្ឍនភាពក្នុងទំព័រ Queue ឬ History។",
      "ប្រសិនបើការងារណាមួយបរាជ័យ ឬត្រូវបានបោះបង់ ប្រព័ន្ធនឹងបង្វិលក្រេឌីតជូនវិញដោយស្វ័យប្រវត្តិ។",
    ],
    stepsEn: [
      "Sign up or log in to MusicKH AI Studio to unlock protected creation and audio processing tools.",
      "Check your credit balance and live tool availability from the Studio Dashboard before starting a job.",
      "All AI generation and audio processing jobs run asynchronously — monitor progress anytime in Queue or History.",
      "If any job fails or is cancelled, credits are automatically returned to your account balance.",
    ],
    noteKm: "រាល់ឯកសារអូឌីយ៉ូ និងបទចម្រៀងដែលអ្នកបង្កើត ត្រូវបានរក្សាទុកជាឯកជនក្នុង Music Library របស់អ្នក។",
    noteEn: "All uploaded audio and generated tracks stay private inside your personal Music Library by default.",
    studioPath: "/dashboard",
  },
  {
    id: "ai-music",
    badgeKm: "០២ · តន្ត្រី AI",
    badgeEn: "02 · AI Music",
    titleKm: "ការបង្កើតតន្ត្រី ភ្លេងសុទ្ធ និងទំនុកច្រៀង",
    titleEn: "AI Music, Instrumentals & Lyrics Workflows",
    summaryKm:
      "វិធីសរសេរ Prompt ឱ្យបានលទ្ធផលតន្ត្រីច្បាស់ល្អ ការប្រើ Lyrics Studio និងការបង្កើតភ្លេងសុទ្ធ។",
    summaryEn:
      "Best practices for writing genre/mood prompts, structuring Khmer & English lyrics, and generating clean instrumentals.",
    icon: Music2,
    stepsKm: [
      "កំណត់ប្រភេទតន្ត្រី (ឧ. Khmer Acoustic Pop, Lo-fi Chill, Traditional Fusion), ល្បឿន BPM និងអារម្មណ៍បទឱ្យច្បាស់។",
      "ប្រើស្លាករចនាសម្ព័ន្ធដូចជា [Verse], [Chorus], [Bridge], [Outro] ក្នុងទំនុកច្រៀង ដើម្បីឱ្យ AI រៀបចំបទបានល្អ។",
      "ជ្រើសរើស Instrumental Mode ប្រសិនបើអ្នកចង់បានតែភ្លេងសុទ្ធសម្រាប់ច្រៀង ឬដាក់ក្នុងវីដេអូ។",
      "រក្សាទុក និងរៀបចំបទចម្រៀងរបស់អ្នកទៅក្នុង Projects ឬ Playlists ដើម្បីងាយស្រួលគ្រប់គ្រង។",
    ],
    stepsEn: [
      "Specify clear genre, instrumentation, tempo (BPM), and mood (e.g., Khmer Acoustic Pop, Lo-fi Chill, Orchestral Ballad).",
      "Use structural section tags such as [Verse], [Chorus], [Bridge], and [Outro] in Lyrics Studio for cleaner phrasing.",
      "Enable Instrumental mode when you need backing tracks without lead vocals.",
      "Organize finished outputs into Studio Projects and Playlists for rapid iteration.",
    ],
    studioPath: "/create",
  },
  {
    id: "voice-studio",
    badgeKm: "០៣ · សំឡេង RVC",
    badgeEn: "03 · Voice Studio",
    titleKm: "ស្ទូឌីយោបម្លែងសំឡេង (Authorized RVC)",
    titleEn: "Authorized RVC Voice Conversion Guidelines",
    summaryKm:
      "ការរៀបចំឯកសារសំឡេងច្រៀងស្អាត ការកំណត់ Pitch (Semitones) និងគោលការណ៍ការយល់ព្រមពីម្ចាស់សំឡេង។",
    summaryEn:
      "How to prepare dry vocal inputs, tune pitch shift accurately, and follow MusicKH AI consent safeguards.",
    icon: Mic2,
    stepsKm: [
      "ប្រើឯកសារសំឡេងច្រៀងស្អាត (Dry Vocal) គ្មានភ្លេងលាយ — ប្រសិនបើមានភ្លេង សូមប្រើ Vocal Separation មុនសិន។",
      "ជ្រើសរើសម៉ូដែលសំឡេងដែលមានការអនុញ្ញាតពី Voice Library។",
      "កំណត់ Pitch Shift: 0 សម្រាប់ភេទដូចគ្នា, +12 ពីសំឡេងប្រុសទៅស្រី, ឬ -12 ពីសំឡេងស្រីទៅប្រុស។",
      "បន្ទាប់ពីដំណើរការចប់ អ្នកអាចស្តាប់ផ្ទាល់ និងទាញយកជាឯកសារ WAV ឬ MP3 គុណភាពខ្ពស់។",
    ],
    stepsEn: [
      "Upload a clean, dry vocal recording without backing music — run Vocal Separation first if your source is a full mix.",
      "Select an authorized voice model from the Studio Voice Library.",
      "Adjust Pitch Shift: 0 for same vocal range, +12 semitones (male → female), or -12 semitones (female → male).",
      "Preview the output in the built-in Studio player and export in WAV or MP3.",
    ],
    noteKm: "ហាមប្រើប្រាស់សំឡេងបុគ្គលណាម្នាក់ដោយគ្មានការអនុញ្ញាតជាលាយលក្ខណ៍អក្សរពីម្ចាស់សំឡេង។",
    noteEn: "Never convert or clone a voice without explicit authorization from the voice owner.",
    studioPath: "/voice-conversion",
  },
  {
    id: "audio-dsp",
    badgeKm: "០៤ · អូឌីយ៉ូ & Stems",
    badgeEn: "04 · Audio & Stems",
    titleKm: "ការបំបែកសំឡេង សម្អាត និងបម្លែងឯកសារ",
    titleEn: "Vocal Separation, Enhancement & Format Conversion",
    summaryKm:
      "ប្រើប្រាស់ម៉ាស៊ីន Demucs និង FFmpeg DSP ដើម្បីបំបែក Stems កាត់បន្ថយសំឡេងរំខាន និងកាត់តអូឌីយ៉ូ។",
    summaryEn:
      "Leverage Demucs stem separation and FFmpeg audio DSP for clean vocals, mastering prep, format conversion, and trimming.",
    icon: AudioWaveform,
    stepsKm: [
      "Vocal & Stem Separation: បំបែកបទចម្រៀងទៅជា Vocals, Drums, Bass និង Instruments ដាច់ដោយឡែកពីគ្នា។",
      "Audio Enhancer: កាត់បន្ថយសំឡេងរំខានផ្ទៃខាងក្រោយ (Noise) និងសម្រួលកម្រិតសំឡេងឱ្យស្មើគ្នា។",
      "Audio Converter & Trimmer: បម្លែងទម្រង់រវាង WAV, MP3, FLAC, OGG និងកាត់យកផ្នែកដែលត្រូវការ។",
    ],
    stepsEn: [
      "Vocal & Stem Separation: Split full tracks into isolated Vocals, Drums, Bass, and Other instruments.",
      "Audio Enhancer: Reduce background noise and balance loudness for cleaner vocal recordings.",
      "Audio Converter & Trimmer: Convert between WAV, MP3, FLAC, and OGG, or trim exact time ranges.",
    ],
    studioPath: "/separation",
  },
  {
    id: "security-rights",
    badgeKm: "០៥ · សុវត្ថិភាព & សិទ្ធិ",
    badgeEn: "05 · Safety & Rights",
    titleKm: "សុវត្ថិភាពទិន្នន័យ សិទ្ធិអ្នកនិពន្ធ និងការដោះស្រាយបញ្ហា",
    titleEn: "Privacy, Copyright & Troubleshooting",
    summaryKm:
      "គោលការណ៍ការពារទិន្នន័យ និងដំណោះស្រាយរហ័សនៅពេលឯកសារ Upload ឬ Job ជួបបញ្ហា។",
    summaryEn:
      "How your audio files are protected and quick fixes if an upload or processing job encounters an error.",
    icon: ShieldCheck,
    stepsKm: [
      "ពិនិត្យទំហំឯកសារកុំឱ្យលើស 50MB និងប្រើទម្រង់ WAV, MP3, FLAC ឬ M4A ដែលត្រឹមត្រូវ។",
      "បើការងាររង់ចាំយូរ សូមពិនិត្យទំព័រ Queue ឬចុច Cancel ដើម្បីទទួលក្រេឌីតត្រឡប់វិញភ្លាមៗ។",
      "សម្រាប់បញ្ហាបច្ចេកទេស ឬសំណើសិទ្ធិអ្នកនិពន្ធ សូមទាក់ទង support@rithratana.com ដោយភ្ជាប់ Job ID។",
    ],
    stepsEn: [
      "Ensure uploaded audio files are under 50MB and encoded in valid WAV, MP3, FLAC, or M4A format.",
      "If a job remains queued longer than expected, inspect the Studio Queue or cancel it for an automatic credit refund.",
      "For technical issues or copyright notices, contact support@rithratana.com with your Job ID.",
    ],
  },
];

export function DocumentationView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioHomeHref = useStudioHref("/");
  const [query, setQuery] = useState("");

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_SECTIONS;
    return DOC_SECTIONS.filter((sec) => {
      const hay = [
        sec.titleKm,
        sec.titleEn,
        sec.summaryKm,
        sec.summaryEn,
        ...sec.stepsKm,
        ...sec.stepsEn,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query]);

  return (
    <PublicPageShell>
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-10 sm:pt-10 sm:pb-12 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <BookOpen className="h-3.5 w-3.5 text-[#EC168C]" />
            <span>{isKm ? "ឯកសារណែនាំ MusicKH AI" : "MusicKH AI Documentation"}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm ? "មគ្គុទ្ទេសក៍ប្រើប្រាស់ប្រព័ន្ធពេញលេញ" : "Complete Platform Reference & Guides"}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm
              ? "ស្វែងយល់លម្អិតអំពីការបង្កើតតន្ត្រី AI, ការបម្លែងសំឡេង RVC, ការបំបែក Stems, ទម្រង់ឯកសារ និងសុវត្ថិភាពប្រព័ន្ធ។"
              : "Everything you need to know about AI music creation, authorized RVC voice conversion, stem separation, file specs, and account safety."}
          </p>

          {/* Search Input */}
          <div className="mx-auto max-w-lg pt-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isKm ? "ស្វែងរកក្នុងឯកសារ (ឧ. RVC, Demucs, WAV)..." : "Search docs (e.g., RVC, Demucs, Pitch, WAV)..."}
                className="w-full h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#EC168C] focus:outline-none transition"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Technical Specifications Strip */}
      <section className="cascade-drop grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: FileAudio,
            label: isKm ? "ទម្រង់អូឌីយ៉ូគាំទ្រ" : "Supported Formats",
            value: "WAV · MP3 · FLAC · M4A",
          },
          {
            icon: Terminal,
            label: isKm ? "ទំហំ Upload អតិបរមា" : "Max Upload Size",
            value: isKm ? "រហូតដល់ 50 MB / ឯកសារ" : "Up to 50 MB / file",
          },
          {
            icon: AudioWaveform,
            label: isKm ? "ម៉ាស៊ីនអូឌីយ៉ូ & សំឡេង" : "Core Audio Engines",
            value: "ACE-Step · RVC v2 · Demucs",
          },
          {
            icon: ShieldCheck,
            label: isKm ? "ការការពារក្រេឌីត" : "Credit Protection",
            value: isKm ? "បង្វិលវិញស្វ័យប្រវត្តិពេលបរាជ័យ" : "Auto-refund on failed jobs",
          },
        ].map((spec) => {
          const Icon = spec.icon;
          return (
            <div key={spec.label} className="studio-panel rounded-xl p-4 flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[#EC168C]">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--text-muted)]">{spec.label}</div>
                <div className="mt-0.5 text-xs font-semibold text-[var(--text-primary)]">{spec.value}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Main Two-Column Docs Layout */}
      <section className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Sticky Left Table of Contents */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
          <div className="studio-panel rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isKm ? "មាតិកាឯកសារ" : "On This Page"}
            </div>
            <nav className="space-y-1">
              {DOC_SECTIONS.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="block rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[#EC168C] transition"
                >
                  {isKm ? sec.badgeKm : sec.badgeEn}
                </a>
              ))}
            </nav>
          </div>

          <div className="studio-panel rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold text-[var(--text-primary)]">
              {isKm ? "ត្រូវការជំនួយបន្ថែម?" : "Need more help?"}
            </div>
            <div className="space-y-2 text-xs">
              <Link href="/tutorials" className="flex items-center justify-between text-[var(--text-secondary)] hover:text-[#EC168C] transition">
                <span>{isKm ? "មើលមេរៀនជាជំហានៗ" : "Step-by-Step Tutorials"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/faq" className="flex items-center justify-between text-[var(--text-secondary)] hover:text-[#EC168C] transition">
                <span>{isKm ? "សំណួរញឹកញាប់ (FAQ)" : "Frequently Asked Questions"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/help/contact" className="flex items-center justify-between text-[var(--text-secondary)] hover:text-[#EC168C] transition">
                <span>{isKm ? "ទាក់ទងក្រុមជំនួយ" : "Contact Support"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </aside>

        {/* Right Documentation Articles */}
        <div className="lg:col-span-9 space-y-6">
          {filteredSections.length === 0 ? (
            <div className="studio-panel rounded-xl p-10 text-center space-y-3">
              <HelpCircle className="h-8 w-8 text-[var(--text-muted)] mx-auto" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {isKm ? "រកមិនឃើញឯកសារដែលត្រូវនឹងពាក្យស្វែងរកទេ" : "No documentation matched your search"}
              </p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="btn-secondary inline-flex h-9 items-center rounded-lg px-4 text-xs font-semibold"
              >
                {isKm ? "បង្ហាញឯកសារទាំងអស់" : "Show all sections"}
              </button>
            </div>
          ) : (
            filteredSections.map((sec) => {
              const Icon = sec.icon;
              const steps = isKm ? sec.stepsKm : sec.stepsEn;
              const note = isKm ? sec.noteKm : sec.noteEn;
              return (
                <article
                  key={sec.id}
                  id={sec.id}
                  className="scroll-mt-28 studio-panel rounded-xl p-6 sm:p-8 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#EC168C]">
                        <Icon className="h-3.5 w-3.5" />
                        {isKm ? sec.badgeKm : sec.badgeEn}
                      </span>
                      <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                        {isKm ? sec.titleKm : sec.titleEn}
                      </h2>
                      <p className="text-sm leading-6 text-[var(--text-secondary)]">
                        {isKm ? sec.summaryKm : sec.summaryEn}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-3">
                    {steps.map((step, i) => (
                      <li key={step} className="flex items-start gap-3 text-sm leading-6 text-[var(--text-secondary)]">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EC168C]/12 text-[11px] font-bold text-[#EC168C] tabular-nums">
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>

                  {note && (
                    <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-3 flex items-start gap-2.5 text-xs leading-6 text-[var(--text-secondary)]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <span>{note}</span>
                    </div>
                  )}

                  {sec.studioPath && (
                    <div className="pt-1">
                      <Link
                        href={studioHomeHref}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EC168C] hover:underline"
                      >
                        {isKm ? "សាកល្បងដំណើរការនេះក្នុង Studio" : "Try this workflow in Studio"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>
    </PublicPageShell>
  );
}
