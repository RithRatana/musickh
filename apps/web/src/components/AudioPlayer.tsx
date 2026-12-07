"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Download, ListMusic, Pause, Play, Repeat, RotateCcw, RotateCw, Shuffle, Volume2, VolumeX, X } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { resolveFileUrl } from "@/lib/api";

export interface TrackItem {
  id: string;
  title: string;
  subtitle?: string;
  url: string;
  peaks?: number[];
  artworkUrl?: string;
}

interface PlayerContextValue {
  currentTrack: TrackItem | null;
  isPlaying: boolean;
  playTrack: (track: TrackItem) => void;
  setQueue: (tracks: TrackItem[], startIndex?: number) => void;
  playPrevious: () => void;
  playNext: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  queue: TrackItem[];
  shuffle: boolean;
  repeat: boolean;
  togglePlay: () => void;
  closePlayer: () => void;
  volume: number;
  muted: boolean;
  setVolume: (value: number) => void;
  toggleMute: () => void;
}

const COVER_GRADIENTS = [
  "from-[#171717] via-[#262626] to-[#404040]",
  "from-[#262626] via-[#171717] to-[#3f3f46]",
  "from-[#18181b] via-[#27272a] to-[#3f3f46]",
  "from-[#171717] via-[#1f2937] to-[#374151]",
];

export function getArtworkGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return COVER_GRADIENTS[hash % COVER_GRADIENTS.length];
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTrack, setCurrentTrack] = useState<TrackItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [queue, setQueueState] = useState<TrackItem[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);

  const loadAndPlay = (track: TrackItem) => {
    if (!audioRef.current) return;
    audioRef.current.src = resolveFileUrl(track.url);
    audioRef.current.volume = muted ? 0 : volume;
    setPlaybackError(false);
    audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {
      setIsPlaying(false);
      setPlaybackError(true);
    });
  };

  const playTrack = (track: TrackItem) => {
    if (currentTrack?.id === track.id && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
      return;
    }

    setCurrentTrack(track);
    setQueueState((items) => items.length ? items : [track]);
    setQueueIndex((index) => index < 0 ? 0 : index);
    setCurrentTime(0);
    window.setTimeout(() => loadAndPlay(track), 30);
  };

  const setQueue = (tracks: TrackItem[], startIndex = 0) => {
    if (!tracks.length) return;
    const safeIndex = Math.max(0, Math.min(startIndex, tracks.length - 1));
    setQueueState(tracks);
    setQueueIndex(safeIndex);
    setCurrentTrack(tracks[safeIndex]);
    setCurrentTime(0);
    window.setTimeout(() => loadAndPlay(tracks[safeIndex]), 30);
  };

  const playNext = () => {
    if (!queue.length) return;
    const nextIndex = shuffle
      ? Math.floor(Math.random() * queue.length)
      : queueIndex + 1;
    if (nextIndex >= queue.length && !repeat) {
      setIsPlaying(false);
      return;
    }
    const index = nextIndex >= queue.length ? 0 : nextIndex;
    setQueueIndex(index);
    setCurrentTrack(queue[index]);
    setCurrentTime(0);
    window.setTimeout(() => loadAndPlay(queue[index]), 30);
  };

  const playPrevious = () => {
    if (!queue.length) return;
    if (currentTime > 3) {
      if (audioRef.current) audioRef.current.currentTime = 0;
      return;
    }
    const index = queueIndex <= 0 ? queue.length - 1 : queueIndex - 1;
    setQueueIndex(index);
    setCurrentTrack(queue[index]);
    setCurrentTime(0);
    window.setTimeout(() => loadAndPlay(queue[index]), 30);
  };

  const toggleShuffle = () => setShuffle((value) => !value);
  const toggleRepeat = () => setRepeat((value) => !value);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (audioRef.current) {
      audioRef.current.volume = next ? 0 : volume;
    }
  };

  const updateVolume = (value: number) => {
    const next = Math.max(0, Math.min(1, value));
    setVolume(next);
    setMuted(next === 0);
    if (audioRef.current) audioRef.current.volume = next;
  };

  const closePlayer = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setCurrentTrack(null);
    setPlaybackError(false);
  };

  useEffect(() => {
    if (!currentTrack) return;
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => repeat || queueIndex < queue.length - 1 ? playNext() : setIsPlaying(false);
    const onError = () => { setIsPlaying(false); setPlaybackError(true); };
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
    // playNext is intentionally defined from the current queue state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack, queue, queueIndex, repeat, shuffle]);

  const fmt = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const peaks = currentTrack?.peaks?.length
    ? currentTrack.peaks
    : Array.from({ length: 60 }, (_, i) => 0.22 + ((i * 13 + 5) % 14) * 0.055);

  const progressRatio = duration > 0 ? currentTime / duration : 0;
  const coverGrad = currentTrack
    ? getArtworkGradient(`${currentTrack.id}-${currentTrack.title}`)
    : COVER_GRADIENTS[0];

  return (
    <PlayerContext.Provider
      value={{ currentTrack, isPlaying, playTrack, setQueue, playPrevious, playNext, toggleShuffle, toggleRepeat, queue, shuffle, repeat, togglePlay, closePlayer, volume, muted, setVolume: updateVolume, toggleMute }}
    >
      {children}
      <audio
        ref={audioRef}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
      />
      {currentTrack && (
        <div className="page-enter fixed bottom-0 inset-x-0 z-40 border-t border-[#2B2B36] bg-[#0C0C10]/95 backdrop-blur-md shadow-[0_-12px_32px_-12px_rgba(236,22,140,0.22),0_-2px_10px_rgba(0,0,0,0.45)] py-2.5 text-[#FAFAFA]">
          <div className="site-container flex items-center gap-2.5 sm:gap-5">
            {/* Square Artwork + Active Title + Animated Equalizer Bars */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 sm:flex-none sm:w-56 md:w-64">
              <button
                type="button"
                onClick={togglePlay}
                className={`relative h-11 w-11 sm:h-12 sm:w-12 rounded-xl bg-gradient-to-br ${coverGrad} border border-[#2B2B36] p-1.5 flex items-center justify-center shrink-0 shadow-sm overflow-hidden`}
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                <div
                  className={`h-full w-full rounded-full border border-white/20 bg-black/45 vinyl-grooves flex items-center justify-center ${
                    isPlaying ? "vinyl-spin" : ""
                  }`}
                >
                  <span className="h-3 w-3 rounded-full bg-[#EC168C] border-2 border-[#FAFAFA]" />
                </div>
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-xs sm:text-sm font-semibold truncate text-[#FAFAFA]">
                    {currentTrack.title}
                  </p>
                  {isPlaying && (
                    <span
                      className="inline-flex items-end gap-[2px] h-3.5 shrink-0"
                      aria-label="Equalizer active"
                    >
                      <span
                        className="w-[2.5px] h-full rounded-xs bg-[#00B8CC] eq-bar"
                        style={{ animationDelay: "0ms" }}
                      />
                      <span
                        className="w-[2.5px] h-full rounded-xs bg-[#F472B6] eq-bar"
                        style={{ animationDelay: "160ms" }}
                      />
                      <span
                        className="w-[2.5px] h-full rounded-xs bg-[#EC168C] eq-bar"
                        style={{ animationDelay: "300ms" }}
                      />
                      <span
                        className="w-[2.5px] h-full rounded-xs bg-[#00B8CC] eq-bar"
                        style={{ animationDelay: "440ms" }}
                      />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#A1A1AA] truncate mt-0.5">
                  {currentTrack.subtitle || t("player.studioMaster")}
                </p>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={playPrevious}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#20202A] transition-colors"
                aria-label={t("player.previous")}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#EC168C] to-[#D90B78] hover:from-[#F43F9E] hover:to-[#EC168C] text-[#FAFAFA] shadow-md shadow-[#EC168C]/30 flex items-center justify-center transition-all shrink-0"
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 ml-0.5 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={playNext}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#20202A] transition-colors"
                aria-label={t("player.next")}
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Interactive Waveform Scrubber */}
              <div className="hidden sm:flex flex-1 items-center gap-3 min-w-0">
              <span className="hidden sm:inline text-[11px] font-medium tabular-nums text-[#A1A1AA] w-8 text-right shrink-0">
                {fmt(hoverRatio !== null && duration > 0 ? hoverRatio * duration : currentTime)}
              </span>
              <div
                className="relative flex-1 flex items-center gap-[2px] h-9 cursor-pointer group py-1 select-none"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  setHoverRatio(ratio);
                }}
                onMouseLeave={() => setHoverRatio(null)}
                onClick={(e) => {
                  if (!audioRef.current || !duration) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  audioRef.current.currentTime = ratio * duration;
                }}
              >
                {peaks.map((p, idx) => {
                  const barPos = idx / peaks.length;
                  const played = barPos <= progressRatio;
                  const hovered = hoverRatio !== null && barPos <= hoverRatio;
                  return (
                    <div
                      key={idx}
                      style={{ height: `${Math.max(18, Math.min(100, p * 100))}%` }}
                      className={`flex-1 rounded-xs transition-all duration-150 ${
                        played
                          ? "bg-gradient-to-t from-[#EC168C] to-[#F472B6]"
                          : hovered
                          ? "bg-[#00B8CC]/65"
                          : "bg-[#2B2B36] group-hover:bg-[#3F3F52]"
                      }`}
                    />
                  );
                })}
              </div>

              <div className="hidden md:flex items-center gap-1">
                <button type="button" onClick={toggleShuffle} aria-label={t("player.shuffle")} className={`h-8 w-8 rounded-lg flex items-center justify-center ${shuffle ? "text-[#F472B6] bg-[#EC168C]/10" : "text-[#A1A1AA] hover:text-[#FAFAFA]"}`}><Shuffle className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={toggleRepeat} aria-label={t("player.repeat")} className={`h-8 w-8 rounded-lg flex items-center justify-center ${repeat ? "text-[#F472B6] bg-[#EC168C]/10" : "text-[#A1A1AA] hover:text-[#FAFAFA]"}`}><Repeat className="h-3.5 w-3.5" /></button>
                <span className="text-[10px] text-[#71717A] tabular-nums" title="Queue size"><ListMusic className="inline h-3.5 w-3.5 mr-1" />{queue.length}</span>
              </div>
              <span className="hidden sm:inline text-[11px] font-medium tabular-nums text-[#A1A1AA] w-8 shrink-0">
                {fmt(duration)}
              </span>
            </div>

            {/* Volume & Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="hidden lg:flex items-center gap-2 px-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="text-[#A1A1AA] hover:text-[#FAFAFA] transition"
                  aria-label={muted ? "Unmute" : "Mute"}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    updateVolume(v);
                  }}
                  className="w-20 accent-[#EC168C]"
                  aria-label="Volume"
                />
              </div>

              {playbackError && <span role="status" className="hidden sm:inline text-[10px] text-rose-400">{t("player.audioUnavailable")}</span>}
              <a
                href={resolveFileUrl(currentTrack.url)}
                download
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#2B2B36] bg-[#18181F] text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#20202A] hover:border-[#EC168C]/40 transition-colors"
                aria-label={t("player.downloadTrack")}
                title={t("common.download")}
              >
                <Download className="h-4 w-4" />
              </a>

              <button
                type="button"
                onClick={closePlayer}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#20202A] transition-colors"
                aria-label={t("player.closePlayer")}
                title={t("player.closePlayer")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}
