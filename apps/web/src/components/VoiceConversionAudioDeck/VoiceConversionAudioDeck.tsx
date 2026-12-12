"use client";

import React from "react";
import { Archive, CheckCircle2, Download, ShieldAlert, Volume2 } from "lucide-react";
import { ComparisonAudioBundle } from "@/components/BeforeAfterAudioCompare";
import { resolveFileUrl } from "@/lib/api";
import styles from "./VoiceConversionAudioDeck.module.css";

export interface ExtendedAudioBundle extends ComparisonAudioBundle {
  generated_instrumental?: { id?: string; filename: string; url: string } | null;
  final_mix_wav?: { id?: string; filename: string; url: string } | null;
}

interface VoiceConversionAudioDeckProps {
  isKm: boolean;
  audio: ExtendedAudioBundle;
  recreationMode?: string;
  copyrightGovernance?: {
    copyright_review_status?: string;
    commercial_export_allowed?: boolean;
  } | null;
  masteringReport?: {
    engine_used?: string;
    output_lufs?: number;
    true_peak_db?: number;
  } | null;
}

export function VoiceConversionAudioDeck({
  isKm,
  audio,
  recreationMode,
  copyrightGovernance,
  masteringReport,
}: VoiceConversionAudioDeckProps) {
  const reviewStatus = copyrightGovernance?.copyright_review_status || "approved_for_private";
  const commercialAllowed = Boolean(copyrightGovernance?.commercial_export_allowed);

  return (
    <div className={styles.deck}>
      {/* Copyright & Mastering Status */}
      <div className={styles.statusRow}>
        <span className={`${styles.pill} ${reviewStatus === "review_required" ? styles.pillWarn : ""}`}>
          {reviewStatus === "review_required" ? (
            <ShieldAlert className="h-3.5 w-3.5 text-[#FF2BD6]" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#B026FF]" />
          )}
          <span>
            {reviewStatus === "review_required"
              ? isKm
                ? "ត្រូវការពិនិត្យសិទ្ធិ (Commercial Blocked)"
                : "Review Required (Commercial Blocked)"
              : commercialAllowed
              ? isKm
                ? "អនុញ្ញាតពាណិជ្ជកម្ម"
                : "Commercial Licensed"
              : isKm
              ? "ប្រើប្រាស់ផ្ទាល់ខ្លួន / មានសិទ្ធិ"
              : "Private / Authorized Use"}
          </span>
        </span>

        {masteringReport && (
          <span className={styles.pill}>
            <Volume2 className="h-3.5 w-3.5 text-[#FF2BD6]" />
            <span>
              {masteringReport.output_lufs ?? -14} LUFS · {masteringReport.true_peak_db ?? -1} dBTP
            </span>
          </span>
        )}
      </div>

      {recreationMode && (
        <div className="text-[11px] text-[#cbd5e1]">
          {isKm ? "របៀប៖ " : "Mode: "}
          <strong className="text-white">{recreationMode.replaceAll("_", " ")}</strong>
        </div>
      )}

      {/* Stem Previews: Vocal & Instrumental */}
      <div className={styles.stemGrid}>
        {audio.converted_vocals?.url && (
          <div className={styles.stemCard}>
            <div className={styles.stemTitle}>{isKm ? "សំឡេងច្រៀងដែលបានបម្លែង" : "Converted Vocal Preview"}</div>
            <audio controls src={resolveFileUrl(audio.converted_vocals.url)} className={styles.audioEl} />
          </div>
        )}
        {audio.generated_instrumental?.url && (
          <div className={styles.stemCard}>
            <div className={styles.stemTitle}>{isKm ? "ភ្លេងថ្មីដែលបានបង្កើត" : "New Generated Instrumental"}</div>
            <audio controls src={resolveFileUrl(audio.generated_instrumental.url)} className={styles.audioEl} />
          </div>
        )}
        {audio.original_vocals?.url && (
          <div className={styles.stemCard}>
            <div className={styles.stemTitle}>{isKm ? "សំឡេងច្រៀងដើម" : "Original Vocal Stem"}</div>
            <audio controls src={resolveFileUrl(audio.original_vocals.url)} className={styles.audioEl} />
          </div>
        )}
        {audio.original_instrumental?.url && (
          <div className={styles.stemCard}>
            <div className={styles.stemTitle}>{isKm ? "ភ្លេងដើម (Reference)" : "Original Instrumental Stem"}</div>
            <audio controls src={resolveFileUrl(audio.original_instrumental.url)} className={styles.audioEl} />
          </div>
        )}
      </div>

      {/* Downloads: MP3, WAV, Stems ZIP */}
      <div className={styles.downloadBar}>
        {audio.final_mix?.url && (
          <a href={resolveFileUrl(audio.final_mix.url)} download className={styles.dlBtn}>
            <Download className="h-3.5 w-3.5" />
            <span>{isKm ? "ទាញយក MP3" : "Download MP3"}</span>
          </a>
        )}
        {audio.final_mix_wav?.url && (
          <a href={resolveFileUrl(audio.final_mix_wav.url)} download className={styles.dlBtn}>
            <Download className="h-3.5 w-3.5" />
            <span>{isKm ? "ទាញយក WAV" : "Download WAV"}</span>
          </a>
        )}
        {audio.stems_zip?.url && (
          <a href={resolveFileUrl(audio.stems_zip.url)} download className={styles.dlBtn}>
            <Archive className="h-3.5 w-3.5" />
            <span>{isKm ? "ទាញយក Stems ZIP" : "Stems ZIP"}</span>
          </a>
        )}
      </div>
    </div>
  );
}
