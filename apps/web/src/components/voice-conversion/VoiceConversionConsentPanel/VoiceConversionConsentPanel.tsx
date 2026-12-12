"use client";

import React from "react";
import { Check, ShieldCheck } from "lucide-react";
import styles from "./VoiceConversionConsentPanel.module.css";

interface VoiceConversionConsentPanelProps {
  isKm: boolean;
  voiceAuthConfirmed: boolean;
  onVoiceAuthChange: (checked: boolean) => void;
  recordingRightsConfirmed: boolean;
  onRecordingRightsChange: (checked: boolean) => void;
  compositionRightsConfirmed: boolean;
  onCompositionRightsChange: (checked: boolean) => void;
  lyricsRightsConfirmed: boolean;
  onLyricsRightsChange: (checked: boolean) => void;
}

export function VoiceConversionConsentPanel({
  isKm,
  voiceAuthConfirmed,
  onVoiceAuthChange,
  recordingRightsConfirmed,
  onRecordingRightsChange,
  compositionRightsConfirmed,
  onCompositionRightsChange,
  lyricsRightsConfirmed,
  onLyricsRightsChange,
}: VoiceConversionConsentPanelProps) {
  const confirmedCount = [
    voiceAuthConfirmed,
    recordingRightsConfirmed,
    compositionRightsConfirmed,
    lyricsRightsConfirmed,
  ].filter(Boolean).length;
  const allConfirmed = confirmedCount === 4;

  const items = [
    {
      key: "voice",
      checked: voiceAuthConfirmed,
      onChange: onVoiceAuthChange,
      title: isKm ? "សិទ្ធិប្រើសំឡេង B" : "Voice B Authorization",
      text: isKm
        ? "ខ្ញុំមានសិទ្ធិ និងការអនុញ្ញាតត្រឹមត្រូវក្នុងការប្រើសំឡេង B នេះ។"
        : "I hold explicit authorization to use Voice B.",
    },
    {
      key: "recording",
      checked: recordingRightsConfirmed,
      onChange: onRecordingRightsChange,
      title: isKm ? "សិទ្ធិសំឡេងថត (Recording)" : "Sound Recording",
      text: isKm
        ? "ខ្ញុំមានសិទ្ធិលើសំឡេងថត (Recording) នៃបទចម្រៀង A។"
        : "I hold rights or permission for the sound recording of Song A.",
    },
    {
      key: "composition",
      checked: compositionRightsConfirmed,
      onChange: onCompositionRightsChange,
      title: isKm ? "សិទ្ធិបទនិពន្ធ (Composition)" : "Musical Composition",
      text: isKm
        ? "ខ្ញុំមានសិទ្ធិលើទំនុកភ្លេង/បទនិពន្ធ (Composition) នៃបទចម្រៀង A។"
        : "I hold rights or permission for the musical composition of Song A.",
    },
    {
      key: "lyrics",
      checked: lyricsRightsConfirmed,
      onChange: onLyricsRightsChange,
      title: isKm ? "សិទ្ធិទំនុកច្រៀង (Lyrics)" : "Lyrics Rights",
      text: isKm
        ? "ខ្ញុំមានសិទ្ធិលើទំនុកច្រៀង (Lyrics) នៃបទចម្រៀង A។"
        : "I hold rights or permission for the lyrics of Song A.",
    },
  ];

  return (
    <div className={`${styles.panel} ${allConfirmed ? styles.panelDone : ""}`}>
      <div className={styles.header}>
        <div className={styles.title}>
          <span className={`${styles.iconBadge} ${allConfirmed ? styles.iconBadgeDone : ""}`}>
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span>{isKm ? "ការបញ្ជាក់សិទ្ធិ និងការយល់ព្រម" : "Copyright & Voice Authorization"}</span>
        </div>
        <span className={`${styles.requiredTag} ${allConfirmed ? styles.requiredTagDone : ""}`}>
          {allConfirmed && <Check className="h-3 w-3" aria-hidden="true" />}
          <span>{isKm ? `${confirmedCount}/4 ចាំបាច់` : `${confirmedCount}/4 Required`}</span>
        </span>
      </div>

      <div className={styles.grid}>
        {items.map((item) => (
          <label key={item.key} className={`${styles.item} ${item.checked ? styles.itemChecked : ""}`}>
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(e) => item.onChange(e.target.checked)}
              className={styles.srCheckbox}
            />
            <span className={`${styles.checkBox} ${item.checked ? styles.checkBoxChecked : ""}`} aria-hidden="true">
              {item.checked && <Check className="h-3 w-3 stroke-[2.5]" />}
            </span>
            <span className={styles.itemBody}>
              <span className={styles.itemTitle}>{item.title}</span>
              <span className={styles.itemText}>{item.text}</span>
            </span>
          </label>
        ))}
      </div>

      <p className={styles.disclaimer}>
        {isKm
          ? "ការត្រួតពិនិត្យសិទ្ធិស្វ័យប្រវត្តិជួយកាត់បន្ថយហានិភ័យប៉ុណ្ណោះ ហើយមិនធានាថាលទ្ធផលមិនជាប់ Copyright 100% ឬរួចផុតពី Content ID ទេ។"
          : "Automated rights screening is best-effort only and does not certify 100% copyright-free output or guarantee immunity from Content ID claims."}
      </p>
    </div>
  );
}
