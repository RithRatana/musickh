"use client";

import React, { useEffect, useRef, useState } from "react";
import { Archive, Download, Pause, Play, Volume2 } from "lucide-react";
import { resolveFileUrl } from "@/lib/api";
import styles from "./BeforeAfterAudioCompare.module.css";

export interface AudioAssetRef {
  id?: string;
  filename: string;
  url: string;
  duration_seconds?: number | null;
  waveform_peaks?: number[] | null;
}

export interface ComparisonAudioBundle {
  original_song?: AudioAssetRef | null;
  final_mix?: AudioAssetRef | null;
  final_mix_wav?: AudioAssetRef | null;
  original_vocals?: AudioAssetRef | null;
  converted_vocals?: AudioAssetRef | null;
  original_instrumental?: AudioAssetRef | null;
  generated_instrumental?: AudioAssetRef | null;
  stems_zip?: AudioAssetRef | null;
}

type ChannelKey =
  | "original_song"
  | "final_mix"
  | "original_vocals"
  | "converted_vocals"
  | "generated_instrumental";

export function BeforeAfterAudioCompare({
  audio,
  isKm = false,
}: {
  audio: ComparisonAudioBundle;
  isKm?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [activeChannel, setActiveChannel] = useState<ChannelKey>(
    audio.final_mix ? "final_mix" : "original_song",
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const channels: { key: ChannelKey; labelEn: string; labelKm: string; asset?: AudioAssetRef | null }[] = [
    { key: "original_song", labelEn: "A: Original", labelKm: "A: បទដើម", asset: audio.original_song },
    { key: "final_mix", labelEn: "B: Final Master", labelKm: "B: បទថ្មី (Master)", asset: audio.final_mix },
    { key: "original_vocals", labelEn: "Orig Vocals", labelKm: "សំឡេងដើម", asset: audio.original_vocals },
    { key: "converted_vocals", labelEn: "Conv Vocals", labelKm: "សំឡេងថ្មី", asset: audio.converted_vocals },
    { key: "generated_instrumental", labelEn: "New Inst", labelKm: "ភ្លេងថ្មី", asset: audio.generated_instrumental },
  ];

  const activeAsset = channels.find((c) => c.key === activeChannel)?.asset || null;

  const switchChannel = (nextKey: ChannelKey) => {
    const nextAsset = channels.find((c) => c.key === nextKey)?.asset;
    if (!nextAsset?.url) return;
    const wasPlaying = isPlaying;
    const savedTime = audioRef.current?.currentTime || 0;
    setActiveChannel(nextKey);

    setTimeout(() => {
      const el = audioRef.current;
      if (!el) return;
      el.src = resolveFileUrl(nextAsset.url);
      const restore = () => {
        if (savedTime > 0 && Number.isFinite(el.duration) && savedTime < el.duration) {
          el.currentTime = savedTime;
        }
        if (wasPlaying) {
          el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        }
        el.removeEventListener("loadedmetadata", restore);
      };
      el.addEventListener("loadedmetadata", restore);
      el.load();
    }, 10);
  };

  useEffect(() => {
    if (audioRef.current && activeAsset?.url && !audioRef.current.src) {
      audioRef.current.src = resolveFileUrl(activeAsset.url);
    }
  }, [activeAsset]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !activeAsset?.url) return;
    if (!el.src) el.src = resolveFileUrl(activeAsset.url);
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  };

  const fmt = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const peaks = activeAsset?.waveform_peaks?.length
    ? activeAsset.waveform_peaks
    : Array.from({ length: 48 }, (_, i) => 0.25 + ((i * 11 + 3) % 10) * 0.07);
  const progressRatio = duration > 0 ? currentTime / duration : 0;

  return (
    <div className={styles.container}>
      <audio
        ref={audioRef}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => setIsPlaying(false)}
      />

      <div className={styles.headerRow}>
        <div className={styles.titleGroup}>
          <Volume2 className="h-4 w-4 text-[#FF2BD6]" />
          <span>{isKm ? "ប្រៀបធៀបសំឡេង មុន / ក្រោយ (Synchronized A/B)" : "Before / After Synchronized A/B Compare"}</span>
        </div>
        <div className={styles.channelGroup}>
          {channels.map((ch) => {
            const disabled = !ch.asset?.url;
            const selected = activeChannel === ch.key;
            return (
              <button
                key={ch.key}
                type="button"
                disabled={disabled}
                onClick={() => switchChannel(ch.key)}
                className={`${styles.channelBtn} ${selected ? styles.channelBtnActive : ""}`}
              >
                {isKm ? ch.labelKm : ch.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.playerRow}>
        <button
          type="button"
          disabled={!activeAsset?.url}
          onClick={togglePlay}
          className={styles.playBtn}
          aria-label={isPlaying ? "Pause comparison" : "Play comparison"}
        >
          {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 ml-0.5 fill-current" />}
        </button>

        <span className={`${styles.timeLabel} text-right`}>{fmt(currentTime)}</span>

        <div
          role="slider"
          tabIndex={0}
          aria-label={isKm ? "ទីតាំងសំឡេង" : "Audio seek bar"}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          className={styles.waveformTrack}
          onClick={(e) => {
            if (!audioRef.current || !duration) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            audioRef.current.currentTime = ratio * duration;
          }}
          onKeyDown={(e) => {
            if (!audioRef.current || !duration) return;
            if (e.key === "ArrowRight") {
              e.preventDefault();
              audioRef.current.currentTime = Math.min(duration, audioRef.current.currentTime + 5);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 5);
            } else if (e.key === " ") {
              e.preventDefault();
              togglePlay();
            }
          }}
        >
          {peaks.map((p, idx) => {
            const played = idx / peaks.length <= progressRatio;
            return (
              <div
                key={idx}
                style={{ height: `${Math.max(16, Math.min(100, p * 100))}%` }}
                className={`${styles.waveformBar} ${played ? styles.waveformBarPlayed : ""}`}
              />
            );
          })}
        </div>

        <span className={styles.timeLabel}>{fmt(duration)}</span>
      </div>

      <div className={styles.downloadRow}>
        {audio.final_mix?.url && (
          <a href={resolveFileUrl(audio.final_mix.url)} download className={`${styles.dlBtn} ${styles.dlBtnPrimary}`}>
            <Download className="h-3.5 w-3.5" />
            <span>{isKm ? "ទាញយក MP3" : "Final MP3"}</span>
          </a>
        )}
        {audio.final_mix_wav?.url && (
          <a href={resolveFileUrl(audio.final_mix_wav.url)} download className={styles.dlBtn}>
            <Download className="h-3.5 w-3.5 text-[#FF2BD6]" />
            <span>{isKm ? "ទាញយក WAV" : "Lossless WAV"}</span>
          </a>
        )}
        {audio.converted_vocals?.url && (
          <a href={resolveFileUrl(audio.converted_vocals.url)} download className={styles.dlBtn}>
            <Download className="h-3.5 w-3.5 text-[#B026FF]" />
            <span>{isKm ? "សំឡេងច្រៀងថ្មី" : "Converted Vocals"}</span>
          </a>
        )}
        {audio.stems_zip?.url && (
          <a href={resolveFileUrl(audio.stems_zip.url)} download className={styles.dlBtn}>
            <Archive className="h-3.5 w-3.5 text-[#B026FF]" />
            <span>{isKm ? "ទាញយក Stems ZIP" : "Stems ZIP"}</span>
          </a>
        )}
      </div>
    </div>
  );
}
