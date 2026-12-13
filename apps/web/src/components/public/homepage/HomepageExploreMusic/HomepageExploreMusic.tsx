"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Disc3, Music2, Sparkles } from "lucide-react";
import styles from "./HomepageExploreMusic.module.css";

interface ExploreStyleCard {
  id: string;
  titleKm: string;
  titleEn: string;
  descKm: string;
  descEn: string;
  bpm: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const EXPLORE_STYLES: ExploreStyleCard[] = [
  {
    id: "khmer-romvong",
    titleKm: "រាំវង់ និងភ្លេងបុរាណសម័យ",
    titleEn: "Khmer Romvong & Heritage Fusion",
    descKm: "រួមបញ្ចូលរនាតឯក ស្គរខ្មែរ និងសំឡេងបាសសម័យថ្មីសម្រាប់បទចម្រៀងប្រពៃណី។",
    descEn: "Blend traditional Roneat Ek and Khmer percussion with warm modern studio arrangements.",
    bpm: "105 BPM",
    href: "/ai-music-generator",
    icon: Music2,
  },
  {
    id: "electro-kantrum",
    titleKm: "កន្ទ្រឹមអេឡិចត្រូនិក",
    titleEn: "Electro Kantrum & Dance",
    descKm: "ចង្វាក់កន្ទ្រឹមរស់រវើករួមជាមួយសំឡេងស៊ីនអេឡិចត្រូនិកទំនើប។",
    descEn: "High-energy Kantrum rhythm fused with crisp analog synth and club basslines.",
    bpm: "124 BPM",
    href: "/ai-music-generator",
    icon: Sparkles,
  },
  {
    id: "khmer-pop",
    titleKm: "ប៉ុប និងអាគូស្ទិកខ្មែរ",
    titleEn: "Khmer Acoustic & Emotional Pop",
    descKm: "សាច់ភ្លេងព្យាណូ និងហ្គីតាអាគូស្ទិកស្រទន់សម្រាប់បទចម្រៀងមនោសញ្ចេតនា។",
    descEn: "Intimate acoustic guitar and piano progressions crafted for modern Khmer ballads.",
    bpm: "92 BPM",
    href: "/ai-music-generator",
    icon: Disc3,
  },
];

export function HomepageExploreMusic({ isKm }: { isKm: boolean }) {
  return (
    <section className={styles.section}>
      <div className={styles.header}>
        <p className={styles.eyebrow}>{isKm ? "ស្វែងរកតន្ត្រី" : "Explore Music"}</p>
        <h2 className={styles.title}>
          {isKm ? "រចនាប័ទ្មតន្ត្រីខ្មែរ និងសម័យថ្មី" : "Khmer & Modern Music Styles"}
        </h2>
        <p className={styles.desc}>
          {isKm
            ? "ស្វែងរកប្រភេទតន្ត្រី ចង្វាក់ និងគំរូរចនាប័ទ្មដែលគាំទ្រនៅក្នុង MusicKH AI។"
            : "Browse curated musical genres, tempo blueprints, and arrangement directions supported in MusicKH AI."}
        </p>
      </div>

      <div className={styles.grid}>
        {EXPLORE_STYLES.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.id} className={styles.card}>
              <div>
                <div className={styles.cardTop}>
                  <span className={styles.iconBox}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className={styles.bpmBadge}>{item.bpm}</span>
                </div>
                <h3 className={styles.cardTitle}>{isKm ? item.titleKm : item.titleEn}</h3>
                <p className={styles.cardDesc}>{isKm ? item.descKm : item.descEn}</p>
              </div>
              <div className={styles.cardFooter}>
                <Link href={item.href} className={styles.exploreLink}>
                  <span>{isKm ? "បង្កើតក្នុង Studio" : "Create in Studio"}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
