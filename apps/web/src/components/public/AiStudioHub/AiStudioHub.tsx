"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  Disc3,
  Mic2,
  Sliders,
  Sparkles,
  Wand2,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { PublicPageHeader } from "@/components/PublicPageHeader";
import { useI18n } from "@/i18n/I18nProvider";
import { useStudioHref } from "@/lib/use-site-urls";
import styles from "./AiStudioHub.module.css";

interface StudioTool {
  id: string;
  titleKm: string;
  titleEn: string;
  descKm: string;
  descEn: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STUDIO_TOOLS: StudioTool[] = [
  {
    id: "song-generator",
    titleKm: "បង្កើតបទចម្រៀង",
    titleEn: "Song Generator",
    descKm: "បង្កើតបទចម្រៀងពេញលេញជាមួយសំឡេងច្រៀង និងភ្លេងពីទំនុកច្រៀង ឬការពណ៌នាស្ទីល។",
    descEn: "Compose full-length original songs with vocals and arrangement from text prompts or Khmer lyrics.",
    href: "/ai-music-generator",
    icon: Sparkles,
  },
  {
    id: "voice-conversion",
    titleKm: "បម្លែងសំឡេង",
    titleEn: "Voice Conversion",
    descKm: "បម្លែងសំឡេងច្រៀងដោយប្រើគំរូសំឡេងដែលមានការអនុញ្ញាត រក្សាអារម្មណ៍ និងទឹកដមដើម។",
    descEn: "Transform singing vocals using authorized Khmer and studio voice models while preserving phrasing.",
    href: "/voice-conversion",
    icon: Mic2,
  },
  {
    id: "vocal-separation",
    titleKm: "បំបែកសំឡេងច្រៀង",
    titleEn: "Vocal Separation",
    descKm: "បំបែកសំឡេងច្រៀងសុទ្ធ និងភ្លេងសុទ្ធយ៉ាងច្បាស់លាស់សម្រាប់ Cover ឬ Remix។",
    descEn: "Isolate clean lead vocals, drums, bass, and instrumental stems with studio-grade Demucs models.",
    href: "/vocal-separation",
    icon: AudioWaveform,
  },
  {
    id: "instrumental-generator",
    titleKm: "បង្កើតភ្លេងសុទ្ធ",
    titleEn: "Instrumental Generator",
    descKm: "បង្កើតភ្លេងសុទ្ធសម្រាប់ច្រៀង ការផ្សព្វផ្សាយ ឬមាតិកាវីដេអូដោយគ្មានសំឡេងច្រៀង។",
    descEn: "Generate original backing tracks and cinematic instrumentals without lead vocals.",
    href: "/instrumental-generator",
    icon: Disc3,
  },
  {
    id: "remix-extend",
    titleKm: "Remix និងបន្តបទចម្រៀង",
    titleEn: "Remix & Extend",
    descKm: "កែច្នៃចង្វាក់ឡើងវិញ ឬបន្តផ្នែកបន្ថែមនៃបទចម្រៀងឱ្យពេញលេញតាមរចនាសម្ព័ន្ធបទ។",
    descEn: "Re-arrange instrumentation or extend existing tracks seamlessly inside Music Studio.",
    href: "/music-remix",
    icon: Wand2,
  },
  {
    id: "ai-mixing-mastering",
    titleKm: "លាយ និង Mastering សំឡេង AI",
    titleEn: "AI Mixing & Mastering",
    descKm: "កាត់បន្ថយសំឡេងរំខាន សម្អាតសំឡេងច្រៀង និងសម្រួលកម្រិតសំឡេងស្តង់ដាត្រៀមចេញផ្សាយ។",
    descEn: "Remove background noise, clarify vocals, and normalize loudness to release-ready standards.",
    href: "/audio-enhancer",
    icon: Sliders,
  },
];

export function AiStudioHub() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioCreateHref = useStudioHref("/create");
  const localizeHref = (href: string) =>
    isKm && href.startsWith("/") && !href.startsWith("/kh") ? `/kh${href}` : href;

  return (
    <PublicPageShell>
      <PublicPageHeader
        eyebrow={isKm ? "ស្ទូឌីយោតន្ត្រី MusicKH AI" : "MusicKH AI Studio"}
        icon={<Sparkles className="h-3.5 w-3.5" />}
        title={
          isKm
            ? "ស្ទូឌីយោផលិតតន្ត្រី និងសំឡេង AI ពេញលេញ"
            : "All-in-One AI Music & Voice Studio"
        }
        subtitle={
          isKm
            ? "រួមបញ្ចូលឧបករណ៍បង្កើតបទចម្រៀង បម្លែងសំឡេង បំបែកភ្លេង និង Mastering នៅក្នុងកន្លែងតែមួយ សម្រាប់សិល្បករខ្មែរ និងអន្តរជាតិ។"
            : "Compose songs, convert vocals with authorized models, isolate stems, and master audio inside one cohesive creative workspace."
        }
      >
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href={studioCreateHref}
            className="btn-primary inline-flex h-10 items-center gap-2 rounded-[9px] px-5 text-sm font-semibold"
          >
            <span>{isKm ? "បើក AI Studio" : "Open AI Studio"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href={localizeHref("/explore")}
            className="btn-secondary inline-flex h-10 items-center gap-2 rounded-[9px] px-5 text-sm font-semibold"
          >
            <span>{isKm ? "ស្វែងរកស្ទីលតន្ត្រី" : "Explore Styles"}</span>
          </Link>
        </div>
      </PublicPageHeader>

      <section className={styles.toolGrid}>
        {STUDIO_TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link key={tool.id} href={localizeHref(tool.href)} className={styles.toolCard}>
              <div>
                <span className={styles.iconBox}>
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className={styles.cardTitle}>{isKm ? tool.titleKm : tool.titleEn}</h2>
                <p className={styles.cardDesc}>{isKm ? tool.descKm : tool.descEn}</p>
              </div>
              <span className={styles.cardLink}>
                <span>{isKm ? "បើកឧបករណ៍" : "Open Tool"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          );
        })}
      </section>
    </PublicPageShell>
  );
}
