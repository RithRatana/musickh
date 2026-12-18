"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Disc3,
  Layers,
  Music2,
  Sliders,
  Sparkles,
  Zap,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useI18n } from "@/i18n/I18nProvider";
import { useStudioHref } from "@/lib/use-site-urls";

const SAMPLE_PROMPTS = [
  {
    id: "romvong",
    labelKm: "រាំវង់សម័យថ្មី",
    labelEn: "Modern Khmer Romvong",
    bpm: 105,
    promptKm: "រាំវង់សម័យថ្មី, រនាតឯកច្បាស់, បាសកក់ក្ដៅ, ចង្វាក់ 105 BPM",
    promptEn: "Modern Khmer Romvong, crisp Roneat Ek, warm studio sub-bass, 105 BPM",
  },
  {
    id: "kantrum",
    labelKm: "កន្ទ្រឹមអេឡិចត្រូនិក",
    labelEn: "Electro Kantrum Fusion",
    bpm: 124,
    promptKm: "កន្ទ្រឹមអេឡិចត្រូនិក, ទ្រសោ, សំឡេងស៊ីនក្លឹប, 124 BPM",
    promptEn: "Electro Kantrum Fusion, Tro Sau lead, analog club synth, punchy drums, 124 BPM",
  },
  {
    id: "ballad",
    labelKm: "ប៉ុបខ្មែរមនោសញ្ចេតនា",
    labelEn: "Khmer Emotional Pop",
    bpm: 92,
    promptKm: "ប៉ុបខ្មែរមនោសញ្ចេតនា, ព្យាណូធំ, ខ្សែវីយូឡុងទន់ភ្លន់, 92 BPM",
    promptEn: "Khmer Emotional Pop ballad, grand piano, lush velvet strings, warm vocals, 92 BPM",
  },
];

export function AiMusicHubView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioMusicHref = useStudioHref("/ai-music");
  const [selectedPromptIdx, setSelectedPromptIdx] = useState(0);
  const currentPrompt = SAMPLE_PROMPTS[selectedPromptIdx];

  return (
    <PublicPageShell breadcrumbs={[{ labelKm: "តន្ត្រី AI", labelEn: "AI Music" }]}>
      {/* Hero */}
      <section className="grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/25 bg-[#B026FF]/10 px-3 py-1 text-xs font-semibold text-[#B026FF]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isKm ? "ម៉ាស៊ីនផលិតតន្ត្រី ACE-Step" : "ACE-Step AI Synthesis Engine"}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            {isKm ? "បង្កើតបទចម្រៀងខ្មែរ និងភ្លេងស្ទូឌីយោដោយ AI" : "AI Music Creation Built for Khmer & Modern Studios"}
          </h1>
          <p className="text-base text-[var(--text-muted)] leading-relaxed max-w-2xl">
            {isKm
              ? "ប្រែក្លាយទំនុកច្រៀងខ្មែរ ឬការពណ៌នាស្ទីលភ្លេងទៅជាបទចម្រៀងពេញលេញកម្រិត 48kHz ដោយគាំទ្រទាំងការបង្កើតមួយបទ និងការបង្កើតជាក្រុម (Batch Generation)។"
              : "Transform Khmer lyrics or sonic style prompts into studio-ready 48kHz arrangements with dedicated single-track composition and parallel batch generation."}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href={studioMusicHref}
              className="inline-flex h-11 items-center gap-2 rounded-lg btn-logo px-6 text-sm font-bold transition"
            >
              <span>{isKm ? "បើកស្ទូឌីយោបង្កើតបទ" : "Launch Music Creator"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/ai-music/batch"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 text-sm font-semibold hover:border-[#B026FF]/40 transition"
            >
              <Layers className="h-4 w-4 text-[#B026FF]" />
              <span>{isKm ? "ស្វែងយល់ពី Batch Generation" : "Explore Batch Generation"}</span>
            </Link>
          </div>
        </div>

        {/* Interactive Prompt Preview Card */}
        <div className="lg:col-span-5 studio-panel rounded-xl p-5 sm:p-6 space-y-4 border-[#B026FF]/20">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#B026FF]">
              {isKm ? "សាកល្បងគំរូ Prompt" : "Interactive Prompt Preview"}
            </span>
            <span className="rounded-md bg-[#B026FF]/12 border border-[#B026FF]/35 px-2 py-0.5 text-[10px] font-bold text-[#B026FF]">
              {isKm ? "ដំណើរការផ្ទាល់" : "Live in Studio"}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_PROMPTS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedPromptIdx(idx)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  idx === selectedPromptIdx
                    ? "bg-[#B026FF] text-white border-[#B026FF]"
                    : "bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                {isKm ? item.labelKm : item.labelEn}
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {isKm ? currentPrompt.promptKm : currentPrompt.promptEn}
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="tabular-nums font-semibold text-[#B026FF]">{currentPrompt.bpm} BPM • 10–20 Credits</span>
            <Link href={studioMusicHref} className="font-semibold text-[#B026FF] hover:underline">
              {isKm ? "ប្រើក្នុងស្ទូឌីយោ →" : "Use in Studio →"}
            </Link>
          </div>
        </div>
      </section>

      {/* Sub-pages Grid */}
      <section className="grid md:grid-cols-2 gap-6">
        <Link
          href="/ai-music/create"
          className="card-hover studio-panel rounded-xl p-6 space-y-4 hover:border-[#B026FF]/40 group"
        >
          <div className="flex items-center justify-between">
            <span className="h-11 w-11 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
              <Disc3 className="h-5 w-5" />
            </span>
            <span className="rounded-md bg-[#B026FF]/12 border border-[#B026FF]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#B026FF]">
              {isKm ? "មានដំណើរការ" : "Available Now"}
            </span>
          </div>
          <div>
            <h2 className="text-xl font-bold group-hover:text-[#B026FF] transition-colors">
              {isKm ? "បង្កើតតន្ត្រី (Create Music)" : "Create Music"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              {isKm
                ? "គ្រប់គ្រងទំនុកច្រៀង [Intro] [Verse] [Chorus], BPM, រយៈពេល 15s–180s និងរបៀប Instrumental Only ក្នុងផ្ទាំងស្ទូឌីយោឯករាជ្យ។"
                : "Compose tracks with Khmer lyrics tags, custom BPM, 15s–180s duration controls, and pure instrumental mode in a dual-pane studio rack."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF]">
            {isKm ? "មើលលម្អិត" : "Explore Create Music"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link
          href="/ai-music/batch"
          className="card-hover studio-panel rounded-xl p-6 space-y-4 hover:border-[#B026FF]/40 group"
        >
          <div className="flex items-center justify-between">
            <span className="h-11 w-11 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
              <Layers className="h-5 w-5" />
            </span>
            <span className="rounded-md bg-[#B026FF]/12 border border-[#B026FF]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#B026FF]">
              {isKm ? "មានដំណើរការ" : "Available Now"}
            </span>
          </div>
          <div>
            <h2 className="text-xl font-bold group-hover:text-[#B026FF] transition-colors">
              {isKm ? "បង្កើតច្រើនបទ (Batch Generation)" : "Batch Generation"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              {isKm
                ? "ដាក់បញ្ជីការងារបង្កើតតន្ត្រី ក្លូនសំឡេង និងបំបែកសំឡេងរហូតដល់ ២០ បទក្នុងមួយ Batch តាមរយៈ RQ Worker Queue។"
                : "Submit up to 20 music, voice conversion, or separation jobs in a single studio batch with real-time queue tracking and automatic refunds on failure."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF]">
            {isKm ? "មើលលម្អិត" : "Explore Batch Generation"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </section>
    </PublicPageShell>
  );
}

export function AiMusicCreateView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioMusicHref = useStudioHref("/ai-music");

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "តន្ត្រី AI", labelEn: "AI Music", href: "/ai-music" },
        { labelKm: "បង្កើតតន្ត្រី", labelEn: "Create Music" },
      ]}
    >
      <section className="space-y-5 max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/35 bg-[#B026FF]/12 px-3 py-1 text-xs font-semibold text-[#B026FF]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{isKm ? "ដំណើរការផ្ទាល់ក្នុងស្ទូឌីយោ" : "Live in Studio (/ai-music)"}</span>
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {isKm ? "បង្កើតតន្ត្រី AI ជាមួយទំនុកច្រៀងខ្មែរ" : "Create AI Music with Khmer Lyrics & Custom Controls"}
        </h1>
        <p className="text-base text-[var(--text-muted)] leading-relaxed">
          {isKm
            ? "ជ្រើសរើសរវាង Simple Mode សម្រាប់ការបង្កើតរហ័ស ឬ Custom Mode ដើម្បីកំណត់ទំនុកច្រៀង ចង្វាក់ BPM និងរយៈពេលបទចម្រៀងដោយផ្ទាល់។"
            : "Choose Simple Mode for rapid ideation or Custom Mode to structure [Intro], [Verse], and [Chorus] lyrics, BPM, duration, and project folders."}
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href={studioMusicHref} className="inline-flex h-11 items-center gap-2 rounded-lg btn-logo px-6 text-sm font-bold">
            <span>{isKm ? "ចូលទៅបង្កើតបទឥឡូវ" : "Open Create Studio"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/register"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 text-sm font-semibold hover:border-[#B026FF]/40"
          >
            {isKm ? "បង្កើតគណនី (១០០ ក្រេឌីត)" : "Get Started (100 Free Credits)"}
          </Link>
        </div>
      </section>

      <section className="grid md:grid-cols-3 gap-5">
        {[
          {
            icon: Music2,
            titleKm: "ទំនុកច្រៀងរចនាសម្ព័ន្ធ",
            titleEn: "Structured Lyrics Tags",
            descKm: "គាំទ្រ [Intro], [Verse 1], [Chorus], [Bridge], [Outro] ជាភាសាខ្មែរ និងអង់គ្លេស។",
            descEn: "Insert [Intro], [Verse 1], [Chorus], [Bridge], and [Outro] markers in Khmer or English.",
          },
          {
            icon: Sliders,
            titleKm: "ការកំណត់ BPM និងរយៈពេល",
            titleEn: "BPM & Duration Control",
            descKm: "កំណត់ល្បឿនភ្លេងពី 40–220 BPM និងរយៈពេលពី 10 ដល់ 300 វិនាទី។",
            descEn: "Dial in tempo from 40–220 BPM and track duration from 10s up to 300s.",
          },
          {
            icon: Zap,
            titleKm: "Instrumental Only",
            titleEn: "Pure Instrumental Mode",
            descKm: "បិទសំឡេងច្រៀងដោយចុចប៊ូតុងមួយ ដើម្បីផលិតភ្លេងសុទ្ធសម្រាប់ខារ៉ាអូខេ ឬច្រៀងផ្ទាល់។",
            descEn: "Toggle vocals off with one click to synthesize pure backing tracks and instrumentals.",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.titleEn} className="studio-panel rounded-xl p-6 space-y-3">
              <span className="h-10 w-10 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="font-bold text-base">{isKm ? card.titleKm : card.titleEn}</h2>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                {isKm ? card.descKm : card.descEn}
              </p>
            </div>
          );
        })}
      </section>
    </PublicPageShell>
  );
}

export function AiMusicBatchView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "តន្ត្រី AI", labelEn: "AI Music", href: "/ai-music" },
        { labelKm: "បង្កើតច្រើនបទ", labelEn: "Batch Generation" },
      ]}
    >
      <section className="space-y-5 max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/35 bg-[#B026FF]/12 px-3 py-1 text-xs font-semibold text-[#B026FF]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{isKm ? "ដំណើរការផ្ទាល់ក្នុងស្ទូឌីយោ" : "Live in Studio (/batch)"}</span>
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {isKm ? "បង្កើតបទចម្រៀងច្រើនបទព្រមគ្នា (Batch Generation)" : "Parallel Batch Generation for Music Studios"}
        </h1>
        <p className="text-base text-[var(--text-muted)] leading-relaxed">
          {isKm
            ? "ផលិតកំណែផ្សេងៗគ្នានៃបទចម្រៀង ឬដំណើរការផលិតអាល់ប៊ុមរហូតដល់ ២០ ការងារក្នុងមួយលើក ដោយមានប្រព័ន្ធតាមដានជួរដំណើរការ និងសងក្រេឌីតវិញដោយស្វ័យប្រវត្តិបើមានបញ្ហា។"
            : "Submit up to 20 studio jobs per batch across music synthesis, voice conversion, and stem separation—backed by Redis/RQ worker queues with automatic credit refunds on failure."}
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/batch" className="inline-flex h-11 items-center gap-2 rounded-lg btn-logo px-6 text-sm font-bold">
            <span>{isKm ? "បើក Batch Studio" : "Open Batch Studio"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/ai-music/create"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 text-sm font-semibold hover:border-[#B026FF]/40"
          >
            {isKm ? "បង្កើតមួយបទ" : "Single Track Creator"}
          </Link>
        </div>
      </section>

      <section className="grid md:grid-cols-3 gap-5">
        {[
          {
            stat: "20",
            titleKm: "ការងារក្នុងមួយ Batch",
            titleEn: "Jobs per Batch",
            descKm: "បញ្ជូនបញ្ជីបទចម្រៀងជាក្រុមដោយភ្ជាប់ទៅគម្រោងតន្ត្រីតែមួយ។",
            descEn: "Group up to 20 tracks under one batch ID and project folder.",
          },
          {
            stat: "100%",
            titleKm: "សងក្រេឌីតស្វ័យប្រវត្តិ",
            titleEn: "Auto Credit Refund",
            descKm: "បើការងារណាមួយបរាជ័យ ឬត្រូវបានបោះបង់ ក្រេឌីតត្រូវបានសងវិញភ្លាមៗ។",
            descEn: "Cancelled or failed jobs automatically refund credits to your balance.",
          },
          {
            stat: "RQ",
            titleKm: "ជួរដំណើរការពេលជាក់ស្ដែង",
            titleEn: "Real-Time Queue",
            descKm: "តាមដានភាគរយដំណើរការ (0%–100%) នៃរាល់បទចម្រៀងក្នុង History។",
            descEn: "Monitor live progress (0%–100%) across all queued and active jobs.",
          },
        ].map((item) => (
          <div key={item.titleEn} className="studio-panel rounded-xl p-6 space-y-2">
            <div className="text-2xl font-extrabold text-[#B026FF] tabular-nums">{item.stat}</div>
            <h2 className="font-bold text-base">{isKm ? item.titleKm : item.titleEn}</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {isKm ? item.descKm : item.descEn}
            </p>
          </div>
        ))}
      </section>
    </PublicPageShell>
  );
}
