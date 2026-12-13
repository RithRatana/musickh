"use client";

import React from "react";
import Link from "next/link";
import { Music2, Sparkles } from "lucide-react";
import styles from "./HomepageHero.module.css";

const WAVE_HEIGHTS = [24, 42, 68, 38, 82, 96, 55, 76, 48, 90, 62, 36, 72, 52, 88, 44, 66, 30, 78, 56];

export interface HomepageHeroProps {
  isKm: boolean;
  title: string;
  subtitle: string;
  studioHref: string;
}

export function HomepageHero({ isKm, title, subtitle, studioHref }: HomepageHeroProps) {
  return (
    <section className={styles.hero}>
      <div className={styles.grid}>
        <div>
          <span className={styles.eyebrow}>
            <Sparkles className="h-3.5 w-3.5" />
            {isKm ? "MusicKH AI · វេទិកាតន្ត្រី AI" : "MusicKH AI · Enterprise Music Platform"}
          </span>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
          <div className={styles.ctaRow}>
            <Link href={studioHref} className={styles.primaryCta}>
              <Sparkles className="h-4 w-4" />
              <span>{isKm ? "ចាប់ផ្ដើមបង្កើត" : "Start Creating"}</span>
            </Link>
            <Link href="/ai-studio" className={styles.secondaryCta}>
              <Music2 className="h-4 w-4" />
              <span>{isKm ? "មើលស្ទូឌីយោ AI" : "Explore Studio"}</span>
            </Link>
          </div>
        </div>

        <div className={styles.visualCard} aria-label={isKm ? "ទិដ្ឋភាពស្ទូឌីយោតន្ត្រី AI" : "AI Studio waveform preview"}>
          <div className={styles.visualTop}>
            <span>MusicKH AI Studio</span>
            <span>Khmer &amp; Global Audio</span>
          </div>
          <div className={styles.waveform} aria-hidden="true">
            {WAVE_HEIGHTS.map((height, idx) => (
              <span
                key={idx}
                className={styles.waveBar}
                style={{ height: `${height}%`, opacity: 0.48 + (idx % 4) * 0.13 }}
              />
            ))}
          </div>
          <div className={styles.pillGrid}>
            <span className={styles.pill}>{isKm ? "បង្កើតបទចម្រៀង" : "Song Gen"}</span>
            <span className={styles.pill}>{isKm ? "បម្លែងសំឡេង" : "Voice RVC"}</span>
            <span className={styles.pill}>{isKm ? "បំបែកសំឡេង" : "Demucs"}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
