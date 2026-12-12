"use client";

import React from "react";
import styles from "./VoiceConversionHeader.module.css";

interface VoiceConversionHeaderProps {
  isKm: boolean;
  statusNode: React.ReactNode;
}

export function VoiceConversionHeader({ isKm, statusNode }: VoiceConversionHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.copy}>
        <h1 className={styles.title}>
          {isKm ? "ការបំប្លែងសំឡេង (Voice Conversion)" : "Voice Conversion"}
        </h1>
        <p className={styles.description}>
          {isKm
            ? "បញ្ចូលបទចម្រៀងដើម និងសំឡេងយោង ដើម្បីបម្លែងសំឡេងច្រៀងដោយរក្សាភ្លេងដើមនៅដដែល។"
            : "Convert vocals in an original song using an authorized reference voice or model while preserving the instrumental."}
        </p>
      </div>
      <div className={styles.statusSlot}>{statusNode}</div>
    </header>
  );
}
