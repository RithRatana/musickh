"use client";

import React from "react";
import { AudioWaveform, Cpu, Lock, Sparkles } from "lucide-react";
import styles from "./HomepageWhySection.module.css";

const CAPABILITIES = [
  {
    icon: Sparkles,
    titleKm: "សំយោគតន្ត្រីខ្មែរ និងអន្តរជាតិ",
    titleEn: "Khmer & Global Synthesis",
    descKm: "រចនាឡើងសម្រាប់ការបង្កើតតន្ត្រីខ្មែរ និងសម័យថ្មីដោយប្រើម៉ាស៊ីន AI ទំនើប។",
    descEn: "Engineered for both Khmer musical styles and modern international production.",
  },
  {
    icon: AudioWaveform,
    titleKm: "ការបំបែក និងកែច្នៃអូឌីយ៉ូពិតប្រាកដ",
    titleEn: "Real Audio DSP Pipelines",
    descKm: "គាំទ្រ Demucs Vocal Separation, Stem Split, Audio Enhancement និង Trimming។",
    descEn: "Includes Demucs vocal separation, stem splitting, enhancement, and format conversion.",
  },
  {
    icon: Lock,
    titleKm: "ការបំបែកប្រព័ន្ធ និងសុវត្ថិភាព",
    titleEn: "Isolated Studio Architecture",
    descKm: "Public, Studio និង Admin ដំណើរការដាច់ដោយឡែកជាមួយ Session និង RBAC រឹងមាំ។",
    descEn: "Public, Studio, and Admin workloads run isolated with strict authentication and RBAC.",
  },
  {
    icon: Cpu,
    titleKm: "ដំណើរការ Async GPU Worker",
    titleEn: "Async GPU Job Processing",
    descKm: "ការងារបង្កើតសំឡេងដំណើរការតាម Queue ដោយមិនរាំងស្ទះគេហទំព័រ។",
    descEn: "Long-running audio jobs execute asynchronously on dedicated GPU workers.",
  },
];

export function HomepageWhySection({ isKm }: { isKm: boolean }) {
  return (
    <section className={styles.section}>
      <div className={styles.header}>
        <p className={styles.eyebrow}>{isKm ? "ហេតុអ្វី MusicKH AI" : "Why MusicKH AI"}</p>
        <h2 className={styles.title}>{isKm ? "សមត្ថភាពវេទិកាដែលបានផ្ទៀងផ្ទាត់" : "Verified Platform Capabilities"}</h2>
      </div>
      <div className={styles.grid}>
        {CAPABILITIES.map((cap) => {
          const Icon = cap.icon;
          return (
            <div key={cap.titleEn} className={styles.card}>
              <Icon className="h-5 w-5 text-[#b026ff]" />
              <h3 className={styles.cardTitle}>{isKm ? cap.titleKm : cap.titleEn}</h3>
              <p className={styles.cardDesc}>{isKm ? cap.descKm : cap.descEn}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
