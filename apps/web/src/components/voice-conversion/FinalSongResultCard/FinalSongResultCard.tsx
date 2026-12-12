"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Music2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import type { ComparisonAudioBundle } from "@/components/BeforeAfterAudioCompare";
import { StatusBadge } from "@/components/StatusBadge";
import { resolveFileUrl } from "@/lib/api";
import {
  VoiceConversionProgressCard,
  type PipelineStageDef,
} from "@/components/voice-conversion/VoiceConversionProgressCard";
import styles from "./FinalSongResultCard.module.css";

export interface FinalSongResultJob {
  id: string;
  source_filename: string;
  voice_model_name: string;
  status: string;
  stage: string;
  progress: number;
  credits_cost: number;
  copyright_status?: string;
  error_message?: string | null;
  created_at: string;
  audio: ComparisonAudioBundle;
}

interface FinalSongResultCardProps {
  job: FinalSongResultJob | null;
  stages: PipelineStageDef[];
  isKm: boolean;
  creditsLabel: string;
  onCancel: (jobId: string) => void;
  onRetry: (jobId: string) => void;
  onDelete: (jobId: string) => void;
  onDownloadRightsCert: (jobId: string) => void;
}

function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(safe / 60)}:${(safe % 60).toString().padStart(2, "0")}`;
}

export function FinalSongResultCard({
  job,
  stages,
  isKm,
  creditsLabel,
  onCancel,
  onRetry,
  onDelete,
  onDownloadRightsCert,
}: FinalSongResultCardProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);

  const finalAsset = job?.audio.final_mix?.url
    ? job.audio.final_mix
    : job?.audio.converted_vocals?.url
      ? job.audio.converted_vocals
      : null;
  const convertedFallback = Boolean(job && !job.audio.final_mix?.url && job.audio.converted_vocals?.url);
  const resolvedSrc = finalAsset?.url ? resolveFileUrl(finalAsset.url) : "";

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [job?.id, resolvedSrc]);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  if (!job) {
    return (
      <div className={`${styles.card} ${styles.cardEmpty}`} aria-label={isKm ? "លទ្ធផលបទចុងក្រោយ" : "Final Song Result"}>
        <div className={styles.iconBox}>
          <Music2 className="h-4 w-4" aria-hidden="true" />
        </div>
        <h3 className={styles.emptyTitle}>{isKm ? "បទចុងក្រោយ (Final Song)" : "Final Song"}</h3>
        <p className={styles.emptyText}>
          {isKm
            ? "បញ្ចូលបទ A និងសំឡេង B រួចចុចបម្លែង ដើម្បីស្ដាប់ និងទាញយកបទចុងក្រោយនៅទីនេះ។"
            : "Upload your source audio and target voice, confirm rights, and generate to play and download your Final Song here."}
        </p>
      </div>
    );
  }

  const isFailed = job.status === "failed" || job.status === "cancelled";
  const isInProgress = job.status === "queued" || job.status === "processing";
  const isCompleted = job.status === "completed";
  const displayProgress = Math.max(0, Math.min(100, job.progress));

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  };

  const finalAssetSizeBytes = (finalAsset as { size_bytes?: number } | null)?.size_bytes;
  const sizeMb =
    typeof finalAssetSizeBytes === "number" && finalAssetSizeBytes > 0
      ? `${(finalAssetSizeBytes / (1024 * 1024)).toFixed(2)} MB`
      : null;

  return (
    <section
      className={`${styles.card} ${isFailed ? styles.cardError : ""}`}
      aria-label={isKm ? "លទ្ធផលបទចុងក្រោយ" : "Final Song Result"}
    >
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <span className={`${styles.iconBox} ${isFailed ? styles.iconBoxError : ""}`}>
            {isInProgress ? (
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : isFailed ? (
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Music2 className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div className={styles.titleMeta}>
            <div className={styles.eyebrowRow}>
              <h3 className={styles.title}>{isKm ? "បទចុងក្រោយ (Final Song)" : "Final Song"}</h3>
              {isCompleted && convertedFallback && (
                <span className={styles.fallbackTag}>
                  {isKm ? "សំឡេងបម្លែង" : "Converted vocal"}
                </span>
              )}
            </div>
            <p className={styles.filename} title={finalAsset?.filename || job.source_filename}>
              {finalAsset?.filename || job.source_filename}
              {sizeMb ? ` · ${sizeMb}` : ""}
            </p>
          </div>
        </div>

        <div className={styles.badges}>
          <StatusBadge status={job.status} progress={displayProgress} />
          {job.copyright_status && (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium border ${
                job.copyright_status === "verified_attestation"
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                  : job.copyright_status === "blocked"
                    ? "bg-rose-500/10 text-rose-400 border-rose-500/25"
                    : "bg-amber-500/10 text-amber-400 border-amber-500/25"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {job.copyright_status === "verified_attestation"
                ? isKm ? "បានបញ្ជាក់សិទ្ធិ" : "Attested"
                : job.copyright_status === "blocked"
                  ? isKm ? "ត្រូវបានរារាំងសិទ្ធិ" : "Rights Blocked"
                  : isKm ? "រង់ចាំពិនិត្យសិទ្ធិ" : "Pending Review"}
            </span>
          )}
        </div>
      </div>

      {/* Processing Status */}
      {isInProgress && (
        <VoiceConversionProgressCard
          status={job.status}
          stage={job.stage}
          progress={displayProgress}
          stages={stages}
          isKm={isKm}
        />
      )}

      {/* Error State */}
      {isFailed && (
        <div role="alert" className={styles.errorBox}>
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {job.error_message ||
              (job.status === "cancelled"
                ? isKm
                  ? "ការបម្លែងត្រូវបានបោះបង់ ហើយក្រេឌីតត្រូវបានសងវិញ។"
                  : "Conversion was cancelled and credits were refunded."
                : isKm
                  ? "ការបម្លែងសំឡេងបរាជ័យ។ សូមសាកល្បងម្ដងទៀត។"
                  : "Voice conversion failed. You can retry this job below.")}
          </span>
        </div>
      )}

      {/* Final Song Audio Player */}
      {isCompleted && finalAsset?.url && (
        <div className={styles.playerShell}>
          <div className={styles.playerMainRow}>
            <button
              type="button"
              onClick={togglePlayback}
              aria-label={isPlaying ? (isKm ? "ផ្អាកបទចុងក្រោយ" : "Pause Final Song") : (isKm ? "ចាក់បទចុងក្រោយ" : "Play Final Song")}
              className={styles.playButton}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              )}
            </button>

            <div className={styles.timelineColumn}>
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(currentTime, duration || 0)}
                disabled={!duration}
                aria-label={isKm ? "ស្វែងរកក្នុងបទចុងក្រោយ" : "Seek Final Song"}
                aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
                onChange={(e) => {
                  const nextTime = Number(e.target.value);
                  if (audioRef.current) audioRef.current.currentTime = nextTime;
                  setCurrentTime(nextTime);
                }}
                className={styles.rangeInput}
              />
              <div className={styles.timeRow}>
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
          </div>

          <div className={styles.controlsRow}>
            <div className={styles.volumeGroup}>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? (isKm ? "បើកសំឡេង" : "Unmute") : (isKm ? "បិទសំឡេង" : "Mute")}
                className={styles.muteButton}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                aria-label={isKm ? "កម្រិតសំឡេង" : "Volume"}
                onChange={(e) => {
                  const nextVol = Number(e.target.value);
                  setVolume(nextVol);
                  if (nextVol > 0 && muted) setMuted(false);
                }}
                className={styles.volumeSlider}
              />
            </div>

            <a
              href={resolvedSrc}
              download={finalAsset.filename || "final-song.mp3"}
              className={styles.downloadButton}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isKm ? "ទាញយកបទចុងក្រោយ" : "Download Final Song"}</span>
            </a>
          </div>

          <audio
            ref={audioRef}
            src={resolvedSrc}
            preload="metadata"
            onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
            onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            className={styles.audioEl}
          />
        </div>
      )}

      <div className={styles.footer}>
        <span>
          {job.voice_model_name} · {job.credits_cost} {creditsLabel} ·{" "}
          {new Date(job.created_at).toLocaleString(isKm ? "km-KH" : "en-US")}
        </span>
        <div className={styles.actionRow}>
          {isInProgress && (
            <button
              type="button"
              onClick={() => onCancel(job.id)}
              className={`${styles.secondaryBtn} ${styles.dangerBtn}`}
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isKm ? "បោះបង់" : "Cancel"}</span>
            </button>
          )}
          {isFailed && (
            <button
              type="button"
              onClick={() => onRetry(job.id)}
              className={styles.secondaryBtn}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isKm ? "សាកល្បងម្ដងទៀត" : "Retry"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onDownloadRightsCert(job.id)}
            className={styles.secondaryBtn}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isKm ? "វិញ្ញាបនបត្រសិទ្ធិ" : "Rights Cert"}</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(job.id)}
            className={`${styles.secondaryBtn} ${styles.dangerBtn}`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isKm ? "លុប" : "Delete"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
