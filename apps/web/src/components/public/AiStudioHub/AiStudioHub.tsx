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
    descKm: "បង្កើតបទចម្រៀងពេញលេញជាមួយសំឡេងច្រៀង និងភ្លេងដោយម៉ាស៊ីន AI។",
    descEn: "Create full-length songs with vocals and instrumentation from text prompts.",
    href: "/ai-music-generator",
    icon: Sparkles,
  },
  {
    id: "voice-conversion",
    titleKm: "បម្លែងសំឡេង",
    titleEn: "Voice Conversion",
    descKm: "បម្លែងសំឡេងច្រៀងដោយប្រើគំរូសំឡេងដែលមានការអនុញ្ញាត។",
    descEn: "Transform singing vocals using authorized Khmer and studio voice models.",
    href: "/voice-conversion",
    icon: Mic2,
  },
  {
    id: "vocal-separation",
    titleKm: "បំបែកសំឡេងច្រៀង",
    titleEn: "Vocal Separation",
    descKm: "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធយ៉ាងច្បាស់ដោយ Demucs។",
    descEn: "Isolate clean lead vocals and instrumental backing tracks with Demucs.",
    href: "/vocal-separation",
    icon: AudioWaveform,
  },
  {
    id: "instrumental-generator",
    titleKm: "បង្កើតភ្លេង",
    titleEn: "Instrumental Generator",
    descKm: "បង្កើតភ្លេងសុទ្ធសម្រាប់ចម្រៀង និងមាតិកាសំឡេង។",
    descEn: "Generate studio-grade backing tracks without lead vocals.",
    href: "/instrumental-generator",
    icon: Disc3,
  },
  {
    id: "remix-extend",
    titleKm: "Remix និងបន្តបទចម្រៀង",
    titleEn: "Remix & Extend",
    descKm: "កែច្នៃ និងពង្រីកបទចម្រៀងក្នុង Music Studio។",
    descEn: "Remix arrangements and extend existing songs inside Music Studio.",
    href: "/music-remix",
    icon: Wand2,
  },
  {
    id: "ai-mixing-mastering",
    titleKm: "លាយ និង Mastering សំឡេង AI",
    titleEn: "AI Mixing & Mastering",
    descKm: "សម្អាតសំឡេងរំខាន និងកែសម្រួលកម្រិតសំឡេងស្តង់ដារ។",
    descEn: "Clean noise, balance vocals, and normalize loudness for release.",
    href: "/audio-enhancer",
    icon: Sliders,
  },
];

export function AiStudioHub() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioCreateHref = useStudioHref("/create");

  return (
    <PublicPageShell>
      <section className={styles.section}>
        <div className="site-container">
          <div className={styles.hero}>
            <span className={styles.eyebrow}>
              <Sparkles className="h-3.5 w-3.5" />
              {isKm ? "ស្ទូឌីយោបង្កើតតន្ត្រី AI" : "MusicKH AI Studio"}
            </span>
            <h1 className={styles.title}>
              {isKm
                ? "ឧបករណ៍បង្កើត និងផលិតតន្ត្រី AI ពេញលេញ"
                : "All-in-One AI Music Creation Studio"}
            </h1>
            <p className={styles.subtitle}>
              {isKm
                ? "ជ្រើសរើសឧបករណ៍បង្កើតបទចម្រៀង បម្លែងសំឡេង បំបែកភ្លេង និង Mastering សម្រាប់ផលិតកម្មខ្មែរ និងអន្តរជាតិ។"
                : "Choose from Song Generator, Voice Conversion, Vocal Separation, Instrumental Generator, Remix & Extend, and AI Mixing & Mastering."}
            </p>
            <div className={styles.ctaRow}>
              <Link href={studioCreateHref} className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold">
                <span>{isKm ? "បើក AI Studio" : "Open AI Studio"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/explore" className="btn-secondary inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold">
                <span>{isKm ? "ស្វែងរកស្នាដៃ" : "Explore Creations"}</span>
              </Link>
            </div>
          </div>

          <div className={styles.toolGrid}>
            {STUDIO_TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link key={tool.id} href={tool.href} className={styles.toolCard}>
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
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}
