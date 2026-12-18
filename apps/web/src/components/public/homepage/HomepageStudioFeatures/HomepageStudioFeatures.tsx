"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, AudioWaveform, Disc3, Mic2, Sliders, Sparkles, Wand2 } from "lucide-react";
import { useStudioHref } from "@/lib/use-site-urls";
import styles from "./HomepageStudioFeatures.module.css";

interface StudioFeature {
  id: string;
  titleKm: string;
  titleEn: string;
  descKm: string;
  descEn: string;
  href: string;
  studioPath: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STUDIO_FEATURES: StudioFeature[] = [
  {
    id: "song-generator",
    titleKm: "បង្កើតបទចម្រៀង",
    titleEn: "Song Generator",
    descKm: "បង្កើតបទចម្រៀងពេញលេញជាមួយសំឡេងច្រៀង និងភ្លេងដោយម៉ាស៊ីន AI។",
    descEn: "Synthesize full-length songs with vocals and instrumentation from text prompts.",
    href: "/ai-music-generator",
    studioPath: "/ai-music",
    icon: Sparkles,
  },
  {
    id: "voice-conversion",
    titleKm: "បម្លែងសំឡេង",
    titleEn: "Voice Conversion",
    descKm: "បម្លែងសំឡេងច្រៀងដោយប្រើគំរូសំឡេងដែលមានការអនុញ្ញាត និងការការពារ។",
    descEn: "Transform singing vocals with authorized studio and Khmer voice models.",
    href: "/voice-conversion",
    studioPath: "/ai-song-cover",
    icon: Mic2,
  },
  {
    id: "vocal-separation",
    titleKm: "បំបែកសំឡេងច្រៀង",
    titleEn: "Vocal Separation",
    descKm: "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធយ៉ាងច្បាស់ដោយម៉ាស៊ីន Demucs។",
    descEn: "Isolate clean vocals and instrumental stems using Demucs audio separation.",
    href: "/vocal-separation",
    studioPath: "/stem-splitter",
    icon: AudioWaveform,
  },
  {
    id: "instrumental-generator",
    titleKm: "បង្កើតភ្លេង",
    titleEn: "Instrumental Generator",
    descKm: "បង្កើតភ្លេងសុទ្ធគុណភាពស្ទូឌីយោសម្រាប់ចម្រៀង និងមាតិកាសំឡេង។",
    descEn: "Generate backing tracks and instrumentals without lead vocals.",
    href: "/instrumental-generator",
    studioPath: "/ai-music",
    icon: Disc3,
  },
  {
    id: "remix-extend",
    titleKm: "Remix និងបន្តបទចម្រៀង",
    titleEn: "Remix & Extend",
    descKm: "កែច្នៃ និងពង្រីកបទចម្រៀងរបស់អ្នកនៅក្នុង Music Studio។",
    descEn: "Create fresh arrangements and extend musical ideas inside Studio.",
    href: "/music-remix",
    studioPath: "/ai-music",
    icon: Wand2,
  },
  {
    id: "ai-mixing-mastering",
    titleKm: "លាយ និង Mastering សំឡេង AI",
    titleEn: "AI Mixing & Mastering",
    descKm: "កាត់សំឡេងរំខាន សម្អាតសំឡេង និងកែសម្រួលកម្រិតសំឡេងស្តង់ដារ។",
    descEn: "Clean audio, reduce noise, and master loudness levels for release.",
    href: "/audio-enhancer",
    studioPath: "/dashboard/audio-enhancement",
    icon: Sliders,
  },
];

function FeatureCard({ item, isKm }: { item: StudioFeature; isKm: boolean }) {
  const Icon = item.icon;
  const studioHref = useStudioHref(item.studioPath);
  return (
    <article className={styles.card}>
      <div>
        <span className={styles.iconBox}>
          <Icon className="h-5 w-5" />
        </span>
        <h3 className={styles.cardTitle}>{isKm ? item.titleKm : item.titleEn}</h3>
        <p className={styles.cardDesc}>{isKm ? item.descKm : item.descEn}</p>
      </div>
      <div className={styles.cardFooter}>
        <Link href={item.href} className={styles.learnLink}>
          {isKm ? "ស្វែងយល់បន្ថែម" : "Learn More"}
        </Link>
        <Link href={studioHref} className={styles.studioLink}>
          <span>{isKm ? "បើកក្នុង Studio" : "Open in Studio"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

export function HomepageStudioFeatures({ isKm }: { isKm: boolean }) {
  return (
    <section id="ai-studio-features" className={styles.section}>
      <div className={styles.header}>
        <p className={styles.eyebrow}>{isKm ? "AI Studio" : "AI Studio Features"}</p>
        <h2 className={styles.title}>
          {isKm ? "ឧបករណ៍បង្កើតតន្ត្រី AI ទាំង ៦ របស់ MusicKH" : "Six Core AI Music & Audio Tools"}
        </h2>
        <p className={styles.desc}>
          {isKm
            ? "ឧបករណ៍សាធារណៈទាំងអស់ភ្ជាប់ផ្ទាល់ទៅកាន់ស្ទូឌីយោផលិតកម្មដែលមានការការពារ។"
            : "Every public tool connects directly to its dedicated workflow inside MusicKH AI Studio."}
        </p>
      </div>
      <div className={styles.grid}>
        {STUDIO_FEATURES.map((item) => (
          <FeatureCard key={item.id} item={item} isKm={isKm} />
        ))}
      </div>
    </section>
  );
}
