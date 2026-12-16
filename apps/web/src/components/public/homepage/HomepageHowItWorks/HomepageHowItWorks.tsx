"use client";

import React from "react";
import styles from "./HomepageHowItWorks.module.css";

const STEPS = [
  {
    number: "01",
    titleKm: "ស្វែងយល់ពីឧបករណ៍ និងរចនាប័ទ្ម",
    titleEn: "Explore Tools & Styles",
    descKm: "មើលគំរូរចនាប័ទ្មខ្មែរ និងឧបករណ៍ AI ទាំង ៦ នៅលើគេហទំព័រសាធារណៈ។",
    descEn: "Browse Khmer & modern style blueprints and review the six AI Studio tools.",
  },
  {
    number: "02",
    titleKm: "ចុះឈ្មោះ និងបើក MusicKH Studio",
    titleEn: "Sign In & Open Studio",
    descKm: "បង្កើតគណនីនៅលើ app.musickh.com ហើយចូលទៅកាន់ studio.musickh.com បន្ទាប់ពីអនុម័ត។",
    descEn: "Create an account on app.musickh.com and access studio.musickh.com once approved.",
  },
  {
    number: "03",
    titleKm: "បង្កើត បម្លែង និងទាញយកសំឡេង",
    titleEn: "Generate, Process & Export",
    descKm: "បង្កើតបទចម្រៀង បំបែកសំឡេង Demucs ឬបម្លែងសំឡេង RVC រួចរក្សាទុកក្នុងគម្រោងរបស់អ្នក។",
    descEn: "Run AI music generation, Demucs separation, or voice conversion and save to your library.",
  },
];

export function HomepageHowItWorks({ isKm }: { isKm: boolean }) {
  return (
    <section id="how-it-works" className={`${styles.section} scroll-mt-20`}>
      <div className={styles.header}>
        <p className={styles.eyebrow}>{isKm ? "របៀបដំណើរការ" : "How It Works"}</p>
        <h2 className={styles.title}>{isKm ? "ដំណើរការផលិតតន្ត្រី ៣ ជំហាន" : "Three Clear Steps to Create"}</h2>
      </div>
      <div className={styles.grid}>
        {STEPS.map((step) => (
          <div key={step.number} className={styles.stepCard}>
            <span className={styles.stepNumber}>{step.number}</span>
            <h3 className={styles.stepTitle}>{isKm ? step.titleKm : step.titleEn}</h3>
            <p className={styles.stepDesc}>{isKm ? step.descKm : step.descEn}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
