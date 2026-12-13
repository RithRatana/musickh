"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  Compass,
  Disc3,
  Flame,
  Lock,
  Mic2,
  Music2,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

export type DiscoverMode = "explore" | "trending" | "featured";

interface StyleCard {
  id: string;
  tag: "khmer" | "modern" | "instrumental" | "vocal";
  titleKm: string;
  titleEn: string;
  bpm: string;
  moodKm: string;
  moodEn: string;
  promptEn: string;
  studioPath: string;
}

const STYLE_CATALOG: StyleCard[] = [
  {
    id: "khmer-acoustic-pop",
    tag: "khmer",
    titleKm: "Khmer Acoustic Pop",
    titleEn: "Khmer Acoustic Pop",
    bpm: "92 BPM",
    moodKm: "ស្រទន់ · ហ្គីតា · ព្យាណូកក់ក្តៅ",
    moodEn: "Warm · Fingerpicked Guitar · Soft Piano",
    promptEn: "Khmer acoustic pop ballad, warm nylon guitar, soft electric piano, intimate vocal melody, 92 BPM",
    studioPath: "/create",
  },
  {
    id: "pinpeat-modern-fusion",
    tag: "khmer",
    titleKm: "Pinpeat Modern Fusion",
    titleEn: "Pinpeat Modern Fusion",
    bpm: "104 BPM",
    moodKm: "ឧបករណ៍បុរាណខ្មែរ + Electronic ទំនើប",
    moodEn: "Traditional Khmer Percussion · Modern Synth",
    promptEn: "Modern Cambodian pinpeat fusion with cinematic bass, crisp percussion, atmospheric pads, 104 BPM",
    studioPath: "/create",
  },
  {
    id: "phnom-penh-lofi",
    tag: "instrumental",
    titleKm: "Phnom Penh Lo-Fi Chill",
    titleEn: "Phnom Penh Lo-Fi Chill",
    bpm: "78 BPM",
    moodKm: "សម្រាក · សិក្សា · ភ្លៀងពេលល្ងាច",
    moodEn: "Chill · Study · Rainy Evening Groove",
    promptEn: "Relaxing lo-fi hip-hop instrumental, dusty vinyl crackle, mellow Rhodes chords, gentle rain ambience, 78 BPM",
    studioPath: "/create",
  },
  {
    id: "modern-khmer-ballad",
    tag: "vocal",
    titleKm: "Romantic Khmer Ballad",
    titleEn: "Romantic Khmer Ballad",
    bpm: "74 BPM",
    moodKm: "មនោសញ្ចេតនា · Strings · Piano",
    moodEn: "Emotional · Orchestral Strings · Grand Piano",
    promptEn: "Emotional romantic ballad, grand piano intro, lush string swell, expressive vocal phrasing, 74 BPM",
    studioPath: "/create",
  },
  {
    id: "indie-pop-synth",
    tag: "modern",
    titleKm: "Dreamy Indie Synth-Pop",
    titleEn: "Dreamy Indie Synth-Pop",
    bpm: "116 BPM",
    moodKm: "ស្រស់ស្រាយ · Retro Synth · Bassline",
    moodEn: "Upbeat · Retro Analog Synth · Groovy Bass",
    promptEn: "Dreamy indie synth-pop, shimmering arpeggios, punchy retro drums, nostalgic night drive vibe, 116 BPM",
    studioPath: "/create",
  },
  {
    id: "authorized-rvc-cover",
    tag: "vocal",
    titleKm: "Authorized RVC Vocal Showcase",
    titleEn: "Authorized RVC Vocal Showcase",
    bpm: "Custom",
    moodKm: "បម្លែងសំឡេង RVC + បំបែកភ្លេងសុទ្ធ",
    moodEn: "Dry Vocal Conversion · Demucs Backing Mix",
    promptEn: "Use Vocal Separation to isolate vocals, then apply an authorized RVC voice model with matched pitch shift.",
    studioPath: "/voice-conversion",
  },
];

function StudioActionLink({
  path,
  label,
  isKm,
}: {
  path: string;
  label: string;
  isKm: boolean;
}) {
  const publicPath = path === "/create" ? "/ai-music-generator" : path;
  const href = isKm ? `/kh${publicPath}` : publicPath;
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

export function DiscoverStyleBlueprintsSection({
  isKm: controlledIsKm,
}: {
  isKm?: boolean;
} = {}) {
  const { locale } = useI18n();
  const isKm = controlledIsKm ?? locale === "km";
  const [filter, setFilter] = useState<"all" | StyleCard["tag"]>("all");
  const visibleStyles =
    filter === "all" ? STYLE_CATALOG : STYLE_CATALOG.filter((item) => item.tag === filter);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {isKm ? "គំរូរចនាប័ទ្ម និង Prompt សម្រាប់សាកល្បង" : "Curated Style Blueprints & Prompt Starters"}
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {isKm
              ? "ជ្រើសរើសរចនាប័ទ្មខាងក្រោមដើម្បីយកទៅអនុវត្តក្នុង Studio"
              : "Pick any blueprint below to jump straight into Studio creation"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", isKm ? "ទាំងអស់" : "All"],
              ["khmer", isKm ? "រចនាប័ទ្មខ្មែរ" : "Khmer"],
              ["vocal", isKm ? "សំឡេងច្រៀង" : "Vocal"],
              ["instrumental", isKm ? "ភ្លេងសុទ្ធ" : "Instrumental"],
              ["modern", isKm ? "ទំនើប" : "Modern"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`h-8 rounded-lg px-3 text-[11px] font-semibold transition ${
                filter === key
                  ? "bg-[#B026FF]/15 text-[#B026FF] border border-[#B026FF]/35"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="cascade-drop grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {visibleStyles.map((card) => (
          <article key={card.id} className="studio-panel flex h-full flex-col rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[#B026FF]">
                {card.tag === "vocal" ? (
                  <Mic2 className="h-5 w-5" />
                ) : card.tag === "instrumental" ? (
                  <Disc3 className="h-5 w-5" />
                ) : card.tag === "khmer" ? (
                  <Music2 className="h-5 w-5" />
                ) : (
                  <AudioWaveform className="h-5 w-5" />
                )}
              </span>
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--text-muted)]">
                {card.bpm}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {isKm ? card.titleKm : card.titleEn}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {isKm ? card.moodKm : card.moodEn}
              </p>
            </div>

            <div className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[11px] leading-5 text-[var(--text-secondary)] font-mono">
              {card.promptEn}
            </div>

            <div className="pt-1 flex items-center justify-between border-t border-[var(--border-subtle)]">
              <StudioActionLink
                path={card.studioPath}
                label={isKm ? "សាកល្បងក្នុង Studio" : "Try in Studio"}
                isKm={isKm}
              />
              <Link href={isKm ? "/kh/tutorials" : "/tutorials"} className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition">
                {isKm ? "មើលមេរៀន →" : "Guide →"}
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function DiscoverHubView({ mode }: { mode: DiscoverMode }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioHomeHref = useStudioHref("/create");

  const meta = {
    explore: {
      badgeKm: "ស្វែងយល់ · រចនាប័ទ្មតន្ត្រី",
      badgeEn: "Discover · Style Explorer",
      titleKm: "ស្វែងរករចនាប័ទ្ម និងគំនិតតន្ត្រី AI",
      titleEn: "Explore AI Music Styles & Creative Blueprints",
      descKm:
        "ស្វែងយល់ពីរចនាប័ទ្មតន្ត្រីខ្មែរ និងអន្តរជាតិ រួមជាមួយគំរូ Prompt សម្រាប់យកទៅសាកល្បងបង្កើតក្នុង MusicKH AI Studio។",
      descEn:
        "Browse curated Khmer and international genre blueprints with ready-to-use prompt ideas for MusicKH AI Studio.",
      icon: Compass,
    },
    trending: {
      badgeKm: "ស្វែងយល់ · កំពុងពេញនិយម",
      badgeEn: "Discover · Trending Styles",
      titleKm: "និន្នាការតន្ត្រី និងរចនាប័ទ្មដែលពេញនិយម",
      titleEn: "Trending Music Workflows & Popular Styles",
      descKm:
        "តាមដានប្រភេទភ្លេង និងដំណើរការផលិតសំឡេងដែលអ្នកបង្កើតមាតិកានិយមប្រើប្រាស់ច្រើនជាងគេ។",
      descEn:
        "Discover the most popular music styles, stem workflows, and vocal arrangements among modern creators.",
      icon: Flame,
    },
    featured: {
      badgeKm: "ស្វែងយល់ · ស្នាដៃពិសេស",
      badgeEn: "Discover · Featured",
      titleKm: "ជម្រើសរចនាប័ទ្មពិសេសសម្រាប់សិល្បករ",
      titleEn: "Featured Creative Blueprints & Curated Showcases",
      descKm:
        "បណ្តុំគំនិតតន្ត្រី និងសំឡេងដែលជ្រើសរើសដោយក្រុមការងារ MusicKH AI ដើម្បីជួយជំរុញការច្នៃប្រឌិតរបស់អ្នក។",
      descEn:
        "Hand-picked musical directions and authorized vocal production guides curated by the MusicKH AI team.",
      icon: Star,
    },
  }[mode];

  const HeroIcon = meta.icon;

  const navTabs = [
    { id: "explore", href: "/explore", km: "ស្វែងរកទាំងអស់", en: "Explore", icon: Compass },
    { id: "trending", href: "/discover/trending", km: "កំពុងពេញនិយម", en: "Trending", icon: Flame },
    { id: "featured", href: "/discover/featured", km: "ស្នាដៃពិសេស", en: "Featured", icon: Star },
    { id: "community", href: "/community", km: "សហគមន៍", en: "Community", icon: Users },
  ];

  return (
    <PublicPageShell>
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-8 sm:pt-10 sm:pb-10 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <HeroIcon className="h-3.5 w-3.5 text-[#B026FF]" />
            <span>{isKm ? meta.badgeKm : meta.badgeEn}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm ? meta.titleKm : meta.titleEn}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm ? meta.descKm : meta.descEn}
          </p>

          {/* Sub-navigation across Discover & Community */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {navTabs.map((tab) => {
              const TabIcon = tab.icon;
              const active = tab.id === mode;
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#B026FF] text-white shadow-xs"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <TabIcon className="h-3.5 w-3.5" />
                  <span>{isKm ? tab.km : tab.en}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Honest Public Showcase Notice */}
      <section className="studio-panel rounded-xl p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B026FF]/25 bg-[#B026FF]/10 text-[#B026FF]">
            <Lock className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {isKm ? "ស្នាដៃអ្នកប្រើប្រាស់ត្រូវបានរក្សាទុកជាឯកជនជាលំនាំដើម" : "Creator Tracks Stay Private by Default"}
            </h2>
            <p className="text-xs leading-6 text-[var(--text-secondary)]">
              {isKm
                ? "ដើម្បីការពារសិទ្ធិអ្នកនិពន្ធ បទចម្រៀងដែលអ្នកបង្កើតត្រូវបានរក្សាក្នុង Music Library ផ្ទាល់ខ្លួន។ ការបង្ហោះស្តាប់ជាសាធារណៈនឹងបើកសម្រាប់តែស្នាដៃដែលមានការយល់ព្រមពេញលេញប៉ុណ្ណោះ។"
                : "To protect artist rights, generated tracks remain private in your Studio Library. Public community playback is enabled only for explicitly authorized releases."}
            </p>
          </div>
        </div>
        <Link
          href={studioHomeHref}
          className="btn-primary shrink-0 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{isKm ? "បង្កើតបទផ្ទាល់ខ្លួន" : "Create Your Track"}</span>
        </Link>
      </section>

      {/* Style Blueprints & Prompt Inspiration */}
      <DiscoverStyleBlueprintsSection isKm={isKm} />
    </PublicPageShell>
  );
}
