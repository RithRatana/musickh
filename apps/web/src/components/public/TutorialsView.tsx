"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  BookOpen,
  Clock,
  FileAudio,
  FileText,
  GraduationCap,
  Lightbulb,
  Mic2,
  Music2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

type TutorialCategory = "all" | "music" | "voice" | "audio";

interface TutorialGuide {
  id: string;
  category: Exclude<TutorialCategory, "all">;
  levelKm: string;
  levelEn: string;
  durationKm: string;
  durationEn: string;
  titleKm: string;
  titleEn: string;
  descKm: string;
  descEn: string;
  stepsKm: string[];
  stepsEn: string[];
  tipKm: string;
  tipEn: string;
  studioPath: string;
  icon: typeof Music2;
}

const TUTORIALS: TutorialGuide[] = [
  {
    id: "first-ai-song",
    category: "music",
    levelKm: "កម្រិតដំបូង",
    levelEn: "Beginner",
    durationKm: "៣ នាទី",
    durationEn: "3 min",
    titleKm: "បង្កើតបទចម្រៀងដំបូងរបស់អ្នកដោយ AI",
    titleEn: "Create Your First AI Song in Studio",
    descKm: "រៀនសរសេរ Prompt រចនាប័ទ្ម ជ្រើសរើសឧបករណ៍ភ្លេង និងបង្កើតបទចម្រៀងពេញលេញក្នុង MusicKH AI Studio។",
    descEn: "Learn how to write sonic style prompts, choose instrumentation, and generate a complete track.",
    stepsKm: [
      "បើក MusicKH AI Studio ហើយចូលទៅកាន់ទំព័រ Create (បង្កើតតន្ត្រី)។",
      "បញ្ចូលការពណ៌នាបទ (ឧ. Khmer acoustic ballad, gentle guitar, warm piano, 92 BPM)។",
      "បន្ថែមទំនុកច្រៀង ឬជ្រើសរើស Instrumental ប្រសិនបើចង់បានភ្លេងសុទ្ធ។",
      "ចុច Generate រង់ចាំ Queue បញ្ចប់ រួចស្តាប់ និងរក្សាទុកក្នុង Library។",
    ],
    stepsEn: [
      "Open MusicKH AI Studio and navigate to the Create workspace.",
      "Describe the style, mood, instruments, and tempo (e.g., Khmer acoustic ballad, gentle guitar, 92 BPM).",
      "Add structured lyrics or toggle Instrumental mode for vocal-free backing tracks.",
      "Click Generate, monitor the live Queue, then preview and save to your Library.",
    ],
    tipKm: "ការបញ្ជាក់ឧបករណ៍ភ្លេង ២–៣ មុខ និងអារម្មណ៍បទឱ្យច្បាស់ ជួយឱ្យលទ្ធផលពិរោះជាងការសរសេរវែងពេក។",
    tipEn: "Specifying 2–3 core instruments plus mood produces cleaner arrangements than overly long prompts.",
    studioPath: "/create",
    icon: Music2,
  },
  {
    id: "rvc-voice-conversion",
    category: "voice",
    levelKm: "កម្រិតមធ្យម",
    levelEn: "Intermediate",
    durationKm: "៤ នាទី",
    durationEn: "4 min",
    titleKm: "បម្លែងសំឡេងច្រៀងដោយ RVC ឱ្យច្បាស់ដូចស្ទូឌីយោ",
    titleEn: "Clean RVC Voice Conversion Workflow",
    descKm: "ជំហានបម្លែងសំឡេងច្រៀងជាមួយម៉ូដែលសំឡេងដែលមានការអនុញ្ញាត និងការកំណត់ Pitch ឱ្យត្រូវកម្រិត។",
    descEn: "Step-by-step guide to preparing dry vocals, setting semitone pitch, and running authorized RVC conversion.",
    stepsKm: [
      "ត្រៀមឯកសារសំឡេងច្រៀងស្អាត (Dry Vocal) — បើមានភ្លេងលាយ សូមបំបែកសំឡេងចេញមុនសិន។",
      "ចូលទៅកាន់ Voice Conversion ក្នុង Studio ហើយជ្រើសរើសម៉ូដែលសំឡេងដែលមានការអនុញ្ញាត។",
      "កំណត់ Pitch Shift (0 សម្រាប់ភេទដូចគ្នា, +12 ប្រុស→ស្រី, -12 ស្រី→ប្រុស)។",
      "ចុច Convert ហើយទាញយកឯកសារ WAV ដើម្បីយកទៅលាយជាមួយភ្លេងសុទ្ធ។",
    ],
    stepsEn: [
      "Prepare a clean dry vocal file — run Vocal Separation first if your recording includes background music.",
      "Open Voice Conversion in Studio and pick an authorized voice model.",
      "Set Pitch Shift (0 for same range, +12 male→female, -12 female→male).",
      "Run Convert and export the WAV vocal stem to mix back with your instrumental.",
    ],
    tipKm: "សំឡេងដើមដែលគ្មាន Echo/Reverb ខ្លាំង នឹងផ្ដល់លទ្ធផល RVC ច្បាស់ និងធម្មជាតិបំផុត។",
    tipEn: "Dry vocals with minimal room echo or reverb always yield the most natural RVC timbre.",
    studioPath: "/voice-conversion",
    icon: Mic2,
  },
  {
    id: "vocal-stem-separation",
    category: "audio",
    levelKm: "កម្រិតដំបូង",
    levelEn: "Beginner",
    durationKm: "២ នាទី",
    durationEn: "2 min",
    titleKm: "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធ (Vocal & Stem Separation)",
    titleEn: "Separate Vocals & Multi-Stems with Demucs",
    descKm: "បំបែកបទចម្រៀងពេញមួយបទទៅជាសំឡេងច្រៀង និងភ្លេងសុទ្ធ ឬ ៤ ផ្នែកដាច់ដោយឡែកសម្រាប់ Remix ឬ Karaoke។",
    descEn: "Split any audio track into isolated vocals and backing instrumentals for covers, remixing, or karaoke.",
    stepsKm: [
      "ចូលទៅកាន់ទំព័រ Separation ក្នុង Studio ហើយ Upload ឯកសារ WAV, MP3 ឬ FLAC (ក្រោម 50MB)។",
      "ជ្រើសរើស 2-Stem (Vocals + Instrumental) ឬ 4-Stem (Vocals, Drums, Bass, Other)។",
      "ចុច Start Separation ហើយរង់ចាំម៉ាស៊ីន Demucs ដំណើរការចប់។",
      "ស្តាប់ផ្ទៀងផ្ទាត់ Stem នីមួយៗ ហើយទាញយកឯកសារដែលអ្នកត្រូវការ។",
    ],
    stepsEn: [
      "Open Separation in Studio and upload a WAV, MP3, or FLAC file (under 50MB).",
      "Choose 2-Stem (Vocals + Instrumental) or 4-Stem (Vocals, Drums, Bass, Other).",
      "Start Separation and wait for the Demucs worker to finish processing.",
      "Solo-preview each isolated stem and download the tracks you need.",
    ],
    tipKm: "ការ Upload ឯកសារ WAV ឬ FLAC គុណភាពដើម ជួយឱ្យការបំបែកសំឡេងច្រៀងស្អាតជាង MP3 bitrate ទាប។",
    tipEn: "Uploading lossless WAV or FLAC sources produces noticeably cleaner vocal isolation than low-bitrate MP3s.",
    studioPath: "/separation",
    icon: AudioWaveform,
  },
  {
    id: "lyrics-structuring",
    category: "music",
    levelKm: "កម្រិតដំបូង",
    levelEn: "Beginner",
    durationKm: "៣ នាទី",
    durationEn: "3 min",
    titleKm: "សរសេរ និងរៀបចំរចនាសម្ព័ន្ធទំនុកច្រៀងខ្មែរ",
    titleEn: "Structure Khmer & Bilingual Lyrics Effectively",
    descKm: "បច្ចេកទេសរៀបចំ Verse, Chorus និង Bridge ក្នុង Lyrics Studio ឱ្យចង្វាក់ពាក្យស៊ីគ្នាជាមួយបទភ្លេង។",
    descEn: "Organize Verse, Chorus, and Bridge sections in Lyrics Studio for natural musical pacing.",
    stepsKm: [
      "បើក Lyrics Studio ហើយជ្រើសរើសប្រធានបទ អារម្មណ៍ និងភាសា (ខ្មែរ ឬ English)។",
      "បែងចែកកថាខណ្ឌជា [Verse 1], [Chorus], [Verse 2], [Bridge] និង [Outro]។",
      "រក្សាប្រវែងឃ្លានីមួយៗឱ្យស្មើចង្វាក់គ្នា (៦–១០ ព្យាង្គក្នុងមួយជួរ) ដើម្បីឱ្យសូរច្រៀងរលូន។",
      "ផ្ញើទំនុកច្រៀងដោយផ្ទាល់ទៅកាន់ទំព័រ Create ដើម្បីផលិតបទចម្រៀង។",
    ],
    stepsEn: [
      "Open Lyrics Studio and define your theme, mood, and language (Khmer or English).",
      "Label clear sections using [Verse 1], [Chorus], [Verse 2], [Bridge], and [Outro].",
      "Keep line syllable counts balanced so vocal phrasing flows naturally.",
      "Send your finished lyrics straight into the Create workspace.",
    ],
    tipKm: "ប្រើ Chorus ខ្លីៗ ៤ ជួរដែលងាយចាំ ដើម្បីឱ្យបទចម្រៀងមានចំណុចទាក់ទាញច្បាស់។",
    tipEn: "A concise 4-line Chorus with a clear melodic hook makes AI arrangements much more memorable.",
    studioPath: "/dashboard/lyrics-studio",
    icon: FileText,
  },
  {
    id: "audio-enhancement",
    category: "audio",
    levelKm: "កម្រិតដំបូង",
    levelEn: "Beginner",
    durationKm: "២ នាទី",
    durationEn: "2 min",
    titleKm: "សម្អាតសំឡេងរំខាន និងបង្កើនគុណភាពអូឌីយ៉ូ",
    titleEn: "Clean Background Noise & Enhance Vocals",
    descKm: "កែលម្អឯកសារសំឡេងដែលថតតាមទូរសព្ទ ឬមីក្រូហ្វូនធម្មតា ឱ្យច្បាស់ និងមានតុល្យភាពកម្រិតសំឡេង។",
    descEn: "Polish phone or home-mic recordings by reducing room noise and normalizing vocal clarity.",
    stepsKm: [
      "បើក Audio Enhancement ក្នុង Studio ហើយ Upload ឯកសារសំឡេងដើម។",
      "ជ្រើសរើសកម្រិតសម្អាតសំឡេងរំខាន (Noise Reduction) និង Normalization។",
      "ដំណើរការ ហើយប្រៀបធៀបសំឡេងមុន និងក្រោយ (Before / After)។",
      "ទាញយកឯកសារដែលបានកែលម្អ ឬបញ្ជូនបន្តទៅ Voice Conversion។",
    ],
    stepsEn: [
      "Open Audio Enhancement in Studio and upload your raw recording.",
      "Select noise reduction and loudness normalization presets.",
      "Run enhancement and compare before/after clarity in the Studio player.",
      "Download the enhanced audio or pass it into Voice Conversion.",
    ],
    tipKm: "សម្អាតសំឡេងរំខានមុនពេលប្រើ RVC ជួយកាត់បន្ថយសំឡេងរំខានចម្លែកនៅក្នុងលទ្ធផលចុងក្រោយ។",
    tipEn: "Enhancing noisy recordings before RVC prevents artifacts from carrying over into the converted voice.",
    studioPath: "/dashboard/audio-enhancement",
    icon: Wand2,
  },
  {
    id: "convert-and-trim",
    category: "audio",
    levelKm: "កម្រិតដំបូង",
    levelEn: "Beginner",
    durationKm: "២ នាទី",
    durationEn: "2 min",
    titleKm: "បម្លែងទម្រង់ឯកសារ និងកាត់តអូឌីយ៉ូសម្រាប់ចែករំលែក",
    titleEn: "Convert Formats & Trim Tracks for Release",
    descKm: "បម្លែង WAV ទៅ MP3/FLAC និងកាត់យកឈុត 30–60 វិនាទីសម្រាប់បង្ហោះលើ TikTok, YouTube ឬ Facebook។",
    descEn: "Convert masters between WAV, MP3, and FLAC, and trim 30–60s hooks for social platforms.",
    stepsKm: [
      "ចូលទៅកាន់ Audio Converter ឬ Music Editor ក្នុង Studio។",
      "Upload ឯកសារអូឌីយ៉ូ ហើយជ្រើសរើសចំណុចចាប់ផ្ដើម និងបញ្ចប់ដែលត្រូវកាត់។",
      "ជ្រើសរើសទម្រង់ Output (MP3 320kbps សម្រាប់បង្ហោះ ឬ WAV សម្រាប់កាត់តបន្ត)។",
      "ចុច Export ដើម្បីទាញយកឯកសារភ្លាមៗ។",
    ],
    stepsEn: [
      "Open Audio Converter or Music Editor in Studio.",
      "Upload your track and select exact start/end trim timestamps.",
      "Choose output format (320kbps MP3 for social sharing, or WAV for DAW mixing).",
      "Export and download your ready-to-share clip immediately.",
    ],
    tipKm: "រក្សាទុកឯកសារ Master ជា WAV ជានិច្ច ហើយបម្លែងជា MP3 តែពេលត្រូវបង្ហោះចែករំលែក។",
    tipEn: "Always archive your master export in WAV, and convert to MP3 only for final distribution.",
    studioPath: "/convert-audio",
    icon: FileAudio,
  },
];

function TutorialStudioLink({ studioPath, label }: { studioPath: string; label: string }) {
  const href = useStudioHref(studioPath);
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B026FF] hover:underline"
    >
      <span>{label}</span>
      <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}

export function TutorialsView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioHomeHref = useStudioHref("/");
  const [category, setCategory] = useState<TutorialCategory>("all");

  const filtered = useMemo(() => {
    if (category === "all") return TUTORIALS;
    return TUTORIALS.filter((item) => item.category === category);
  }, [category]);

  const tabs: Array<{ id: TutorialCategory; km: string; en: string }> = [
    { id: "all", km: "ទាំងអស់ (៦)", en: "All Guides (6)" },
    { id: "music", km: "តន្ត្រី AI", en: "AI Music" },
    { id: "voice", km: "សំឡេង RVC", en: "Voice RVC" },
    { id: "audio", km: "អូឌីយ៉ូ & Stems", en: "Audio DSP" },
  ];

  return (
    <PublicPageShell>
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-8 sm:pt-10 sm:pb-12 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <GraduationCap className="h-3.5 w-3.5 text-[#B026FF]" />
            <span>{isKm ? "មេរៀន និងការណែនាំជាជំហានៗ" : "Step-by-Step Tutorials"}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm
              ? "រៀនផលិតតន្ត្រី និងកែច្នៃសំឡេងដោយ MusicKH AI"
              : "Master AI Music, Voice & Audio Workflows"}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm
              ? "មេរៀនខ្លីៗងាយយល់ ធ្វើតាមបានភ្លាមៗ សម្រាប់អ្នកចាប់ផ្ដើមដំបូង រហូតដល់អ្នកផលិតតន្ត្រីអាជីព។"
              : "Practical, step-by-step Studio walkthroughs covering song creation, authorized RVC voice conversion, and Demucs stem separation."}
          </p>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`h-9 rounded-lg px-4 text-xs font-semibold transition ${
                  category === tab.id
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

      {/* Tutorial Cards Grid */}
      <section className="cascade-drop grid gap-6 md:grid-cols-2">
        {filtered.map((guide) => {
          const Icon = guide.icon;
          const steps = isKm ? guide.stepsKm : guide.stepsEn;
          return (
            <article key={guide.id} className="studio-panel flex h-full flex-col rounded-xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[#B026FF]">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-medium text-[var(--text-secondary)]">
                    {isKm ? guide.levelKm : guide.levelEn}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                    <Clock className="h-3 w-3" />
                    {isKm ? guide.durationKm : guide.durationEn}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {isKm ? guide.titleKm : guide.titleEn}
                </h2>
                <p className="text-xs leading-6 text-[var(--text-secondary)]">
                  {isKm ? guide.descKm : guide.descEn}
                </p>
              </div>

              <ol className="flex-1 space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                {steps.map((step, idx) => (
                  <li key={step} className="flex items-start gap-2.5 text-xs leading-6 text-[var(--text-secondary)]">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#B026FF]/12 text-[10px] font-bold text-[#B026FF] tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="rounded-xl border border-[#B026FF]/25 bg-[#B026FF]/[0.06] px-3.5 py-2.5 flex items-start gap-2 text-[11px] leading-5 text-[var(--text-secondary)]">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B026FF]" />
                <span>
                  <strong className="text-[var(--text-primary)]">{isKm ? "គន្លឹះ: " : "Pro tip: "}</strong>
                  {isKm ? guide.tipKm : guide.tipEn}
                </span>
              </div>

              <div className="pt-1 flex items-center justify-between border-t border-[var(--border-subtle)]">
                <TutorialStudioLink
                  studioPath={guide.studioPath}
                  label={isKm ? "សាកល្បងក្នុង Studio" : "Try in Studio"}
                />
                <Link
                  href="/documentation"
                  className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
                >
                  {isKm ? "អានឯកសារ →" : "Read Docs →"}
                </Link>
              </div>
            </article>
          );
        })}
      </section>

      {/* Bottom CTA */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-12 text-center sm:px-12 space-y-4">
        <h2 className="fluid-cta-title font-bold text-[var(--text-primary)]">
          {isKm ? "ត្រៀមសាកល្បងដោយផ្ទាល់ហើយឬនៅ?" : "Ready to put these guides into practice?"}
        </h2>
        <p className="mx-auto max-w-xl text-sm leading-7 text-[var(--text-secondary)]">
          {isKm
            ? "បើក MusicKH AI Studio ដើម្បីអនុវត្តផ្ទាល់ ឬអានឯកសារបច្ចេកទេសបន្ថែម។"
            : "Launch MusicKH AI Studio to start creating, or explore the full technical documentation."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href={studioHomeHref}
            className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-6 text-xs font-semibold"
          >
            <Sparkles className="h-4 w-4" />
            {isKm ? "បើក MusicKH AI Studio" : "Open MusicKH AI Studio"}
          </Link>
          <Link
            href="/documentation"
            className="btn-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <BookOpen className="h-4 w-4" />
            {isKm ? "មើលឯកសារណែនាំ" : "View Documentation"}
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
}
