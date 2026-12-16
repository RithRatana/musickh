"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Archive, Check, ChevronDown, Download, Music2, Pause, Play, SlidersHorizontal } from "lucide-react";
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
  | "final_mix"
  | "original_song"
  | "converted_vocals"
  | "generated_instrumental";

interface DownloadItem {
  key: string;
  label: string;
  badge: string;
  url: string;
  isArchive?: boolean;
}

export function BeforeAfterAudioCompare({
  audio,
  title,
  subtitle,
  masterLufs,
  isKm = false,
  actions,
}: {
  audio: ComparisonAudioBundle;
  title?: string;
  subtitle?: string;
  masterLufs?: number | null;
  isKm?: boolean;
  actions?: React.ReactNode;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const channelMenuRef = useRef<HTMLDivElement | null>(null);
  const dlMenuRef = useRef<HTMLDivElement | null>(null);
  const [activeChannel, setActiveChannel] = useState<ChannelKey>(
    audio.final_mix ? "final_mix" : "original_song",
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [channelOpen, setChannelOpen] = useState(false);
  const [dlOpen, setDlOpen] = useState(false);

  const channels = useMemo<
    { key: ChannelKey; labelEn: string; labelKm: string; asset?: AudioAssetRef | null }[]
  >(
    () => [
      { key: "final_mix", labelEn: "Master", labelKm: "បទថ្មី", asset: audio.final_mix },
      { key: "original_song", labelEn: "Original", labelKm: "បទដើម", asset: audio.original_song },
      { key: "converted_vocals", labelEn: "Vocals", labelKm: "សំឡេងថ្មី", asset: audio.converted_vocals },
      {
        key: "generated_instrumental",
        labelEn: "New Music",
        labelKm: "ភ្លេងថ្មី",
        asset: audio.generated_instrumental || audio.original_instrumental,
      },
    ],
    [audio],
  );

  const downloadItems = useMemo<DownloadItem[]>(() => {
    const items: DownloadItem[] = [];
    if (audio.final_mix?.url) {
      items.push({
        key: "final_mix",
        label: isKm ? "បទពេញ (Master)" : "Master Track",
        badge: "MP3",
        url: audio.final_mix.url,
      });
    }
    if (audio.final_mix_wav?.url) {
      items.push({
        key: "final_mix_wav",
        label: isKm ? "បទពេញគុណភាពខ្ពស់" : "Studio Master",
        badge: "WAV",
        url: audio.final_mix_wav.url,
      });
    }
    if (audio.converted_vocals?.url) {
      items.push({
        key: "converted_vocals",
        label: isKm ? "សំឡេងថ្មី (Vocals)" : "Converted Vocals",
        badge: "VOCAL",
        url: audio.converted_vocals.url,
      });
    }
    const inst = audio.generated_instrumental || audio.original_instrumental;
    if (inst?.url) {
      items.push({
        key: "instrumental",
        label: isKm ? "ភ្លេងថ្មី" : "New Instrumental",
        badge: "INST",
        url: inst.url,
      });
    }
    if (audio.original_song?.url) {
      items.push({
        key: "original_song",
        label: isKm ? "បទដើម" : "Original Song",
        badge: "ORIG",
        url: audio.original_song.url,
      });
    }
    if (audio.stems_zip?.url) {
      items.push({
        key: "stems_zip",
        label: isKm ? "Stems ទាំងអស់" : "All Stems",
        badge: "ZIP",
        url: audio.stems_zip.url,
        isArchive: true,
      });
    }
    return items;
  }, [audio, isKm]);

  useEffect(() => {
    if (!dlOpen && !channelOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (dlMenuRef.current && !dlMenuRef.current.contains(e.target as Node)) {
        setDlOpen(false);
      }
      if (channelMenuRef.current && !channelMenuRef.current.contains(e.target as Node)) {
        setChannelOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDlOpen(false);
        setChannelOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dlOpen, channelOpen]);

  const activeChannelObj = channels.find((c) => c.key === activeChannel) || channels[0];
  const activeAsset = activeChannelObj?.asset || null;

  const switchChannel = (nextKey: ChannelKey) => {
    const nextAsset = channels.find((c) => c.key === nextKey)?.asset;
    if (!nextAsset?.url) return;
    const wasPlaying = isPlaying;
    const savedTime = audioRef.current?.currentTime || 0;
    setActiveChannel(nextKey);
    setChannelOpen(false);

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
    <div className={styles.card}>
      <audio
        ref={audioRef}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => setIsPlaying(false)}
      />

      {/* Row 1: Play + Track Meta + Compact Source & Download Dropdowns */}
      <div className={styles.topRow}>
        <button
          type="button"
          disabled={!activeAsset?.url}
          onClick={togglePlay}
          className={`${styles.playBtn} ${isPlaying ? styles.playBtnActive : ""}`}
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Play className="h-3.5 w-3.5 ml-0.5 fill-current" />
          )}
        </button>

        <div className={styles.meta}>
          {title && <div className={styles.trackTitle}>{title}</div>}
          <div className={styles.trackSub}>
            <span>{subtitle}</span>
            {typeof masterLufs === "number" && (
              <span className={styles.lufsText}> · {masterLufs.toFixed(1)} LUFS</span>
            )}
          </div>
        </div>

        <div className={styles.controls}>
          {/* Compact Channel Selector Dropdown */}
          <div className={styles.menuWrap} ref={channelMenuRef}>
            <button
              type="button"
              onClick={() => {
                setDlOpen(false);
                setChannelOpen((v) => !v);
              }}
              aria-haspopup="menu"
              aria-expanded={channelOpen}
              className={styles.selectTrigger}
            >
              <SlidersHorizontal className="h-3 w-3 text-[#C084FC]" />
              <span>{isKm ? activeChannelObj.labelKm : activeChannelObj.labelEn}</span>
              <ChevronDown className={`h-3 w-3 text-[#8E88AE] transition-transform ${channelOpen ? "rotate-180" : ""}`} />
            </button>

            {channelOpen && (
              <div role="menu" className={styles.dropdownMenu}>
                {channels.map((ch) => {
                  const disabled = !ch.asset?.url;
                  const selected = activeChannel === ch.key;
                  return (
                    <button
                      key={ch.key}
                      type="button"
                      role="menuitem"
                      disabled={disabled}
                      onClick={() => switchChannel(ch.key)}
                      className={`${styles.menuItem} ${selected ? styles.menuItemActive : ""}`}
                    >
                      <span>{isKm ? ch.labelKm : ch.labelEn}</span>
                      {selected && <Check className="h-3 w-3 text-[#D8B4FE]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Compact Download Selector Dropdown */}
          {downloadItems.length > 0 && (
            <div className={styles.menuWrap} ref={dlMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setChannelOpen(false);
                  setDlOpen((v) => !v);
                }}
                aria-haspopup="menu"
                aria-expanded={dlOpen}
                className={`${styles.dlTrigger} ${dlOpen ? styles.dlTriggerOpen : ""}`}
              >
                <Download className="h-3 w-3" />
                <span>{isKm ? "ទាញយក" : "Download"}</span>
                <ChevronDown className={`h-3 w-3 transition-transform ${dlOpen ? "rotate-180" : ""}`} />
              </button>

              {dlOpen && (
                <div role="menu" className={`${styles.dropdownMenu} ${styles.dlMenuWide}`}>
                  {downloadItems.map((item) => (
                    <a
                      key={item.key}
                      role="menuitem"
                      href={resolveFileUrl(item.url)}
                      download
                      onClick={() => setDlOpen(false)}
                      className={styles.menuItem}
                    >
                      <span className={styles.menuLabel}>
                        {item.isArchive ? (
                          <Archive className="h-3 w-3 text-[#D8B4FE] shrink-0" />
                        ) : (
                          <Music2 className="h-3 w-3 text-[#D8B4FE] shrink-0" />
                        )}
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className={styles.dlBadge}>{item.badge}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {actions && <div className={styles.extraActions}>{actions}</div>}
        </div>
      </div>

      {/* Row 2: Slim Interactive Waveform Seek Bar */}
      <div className={styles.waveRow}>
        <span className={styles.timeLabel}>{fmt(currentTime)}</span>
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
                style={{ height: `${Math.max(18, Math.min(100, p * 100))}%` }}
                className={`${styles.waveformBar} ${played ? styles.waveformBarPlayed : ""}`}
              />
            );
          })}
        </div>
        <span className={styles.timeLabelRight}>{fmt(duration)}</span>
      </div>
    </div>
  );
}
