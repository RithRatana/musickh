"use client";

import React, { useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import styles from "./AudioWaveformPlayer.module.css";

interface AudioWaveformPlayerProps {
  src: string;
  peaks?: number[];
  accent?: "magenta" | "cyan";
  ariaLabel?: string;
  compact?: boolean;
}

function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function AudioWaveformPlayer({
  src,
  peaks,
  accent = "magenta",
  ariaLabel = "Audio waveform preview",
  compact = false,
}: AudioWaveformPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const normalizedPeaks = useMemo(() => {
    if (!peaks || peaks.length === 0) return null;
    const targetCount = compact ? 36 : 48;
    if (peaks.length <= targetCount) return peaks;
    const step = peaks.length / targetCount;
    return Array.from({ length: targetCount }, (_, i) => {
      const idx = Math.min(peaks.length - 1, Math.floor(i * step));
      return peaks[idx];
    });
  }, [peaks, compact]);

  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  };

  const handleSeekClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrentTime(audio.currentTime);
  };

  const isCyan = accent === "cyan";

  return (
    <div className={`${styles.player} ${isCyan ? styles.playerCyan : ""}`}>
      <div className={styles.row}>
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={isPlaying ? `Pause ${ariaLabel}` : `Play ${ariaLabel}`}
          className={`${styles.playBtn} ${isCyan ? styles.playBtnCyan : ""}`}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          )}
        </button>

        {normalizedPeaks ? (
          <div
            role="slider"
            tabIndex={0}
            aria-label={ariaLabel}
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
            onClick={handleSeekClick}
            onKeyDown={(e) => {
              const audio = audioRef.current;
              if (!audio || !duration) return;
              if (e.key === "ArrowRight") {
                e.preventDefault();
                audio.currentTime = Math.min(duration, audio.currentTime + 5);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                audio.currentTime = Math.max(0, audio.currentTime - 5);
              } else if (e.key === " ") {
                e.preventDefault();
                togglePlayback();
              }
            }}
            className={styles.waveformTrack}
          >
            {normalizedPeaks.map((peak, index) => {
              const barRatio = (index + 0.5) / normalizedPeaks.length;
              const played = barRatio <= progressRatio;
              const heightPct = Math.max(16, Math.min(100, Math.round(peak * 100)));
              return (
                <span
                  key={index}
                  style={{ height: `${heightPct}%` }}
                  className={`${styles.bar} ${
                    played ? (isCyan ? styles.barPlayedCyan : styles.barPlayed) : ""
                  } ${isPlaying && played ? styles.barActive : ""}`}
                />
              );
            })}
          </div>
        ) : (
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(currentTime, duration || 0)}
            disabled={!duration}
            aria-label={ariaLabel}
            aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
            onChange={(e) => {
              const nextTime = Number(e.target.value);
              if (audioRef.current) audioRef.current.currentTime = nextTime;
              setCurrentTime(nextTime);
            }}
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#EC168C] disabled:cursor-default"
          />
        )}
      </div>

      <div className={styles.timeRow}>
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(duration)}</span>
      </div>

      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        className={styles.audioEl}
      />
    </div>
  );
}
