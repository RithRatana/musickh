"use client";

import React from "react";
import { Download, Heart, Music2, Pause, Play, Trash2 } from "lucide-react";
import { getArtworkGradient } from "@/components/AudioPlayer";
import { resolveFileUrl } from "@/lib/api";

export interface StudioSong {
  id: string;
  title: string;
  genre?: string;
  source_type?: string;
  bpm?: number;
  duration_seconds?: number;
  download_url?: string;
  waveform_peaks?: number[];
  is_favorite?: boolean;
}

interface StudioTrackCardProps {
  song: StudioSong;
  variant?: "row" | "album";
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  onToggleFavorite?: () => void;
  onDelete?: () => void;
}

function getDeterministicPeaks(seed: string, count: number): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Array.from({ length: count }, (_, idx) => {
    const v = Math.abs(Math.sin((h >>> 0) * 0.001 + idx * 0.65));
    return Math.round(24 + v * 72);
  });
}

function inferBpmBadge(song: StudioSong): string {
  if (song.bpm && Number.isFinite(song.bpm)) return `${Math.round(song.bpm)} BPM`;
  const g = (song.genre || "").toLowerCase();
  if (g.includes("kantrum") || g.includes("កន្ទ្រឹម")) return "124 BPM";
  if (g.includes("romvong") || g.includes("រាំវង់")) return "105 BPM";
  if (g.includes("acoustic") || g.includes("ballad") || g.includes("អាគូស្ទីក")) return "88 BPM";
  return "110 BPM";
}

function formatDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec)) return "—";
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function StudioTrackCard({
  song,
  variant = "row",
  isCurrent,
  isPlaying,
  onPlay,
  onToggleFavorite,
  onDelete,
}: StudioTrackCardProps) {
  const activePlay = isCurrent && isPlaying;
  const coverGradient = getArtworkGradient(`${song.id}-${song.genre || song.title}`);
  const bpmLabel = inferBpmBadge(song);
  const durationLabel = formatDuration(song.duration_seconds);

  const peaksCount = variant === "album" ? 24 : 20;
  const miniPeaks = song.waveform_peaks?.length
    ? song.waveform_peaks
        .slice(0, peaksCount)
        .map((v: number) => Math.max(20, Math.min(100, Math.round(v * 100))))
    : getDeterministicPeaks(song.id || song.title, peaksCount);

  if (variant === "album") {
    return (
      <div
        className={`card-hover studio-panel rounded-xl p-3.5 flex flex-col justify-between gap-3.5 group ${
          isCurrent
            ? "border-[#B026FF]/50 ring-1 ring-[#B026FF]/20 bg-[#B026FF]/[0.02]"
            : "hover:border-[#D4D4D8]"
        }`}
      >
        {/* Square Album Cover with Hover Play Overlay */}
        <div
          onClick={() => song.download_url && onPlay()}
          className={`relative aspect-square w-full rounded-xl bg-gradient-to-br ${coverGradient} p-4 flex flex-col justify-between overflow-hidden ${
            song.download_url ? "cursor-pointer" : ""
          }`}
        >
          <div
            className={`pointer-events-none absolute -right-7 -bottom-7 h-36 w-36 rounded-full border border-white/15 bg-black/45 vinyl-grooves flex items-center justify-center transition-transform duration-300 group-hover:scale-105 ${
              activePlay ? "vinyl-spin" : ""
            }`}
          >
            <span className="h-7 w-7 rounded-full bg-[#B026FF] border-2 border-white/90 flex items-center justify-center">
              <span className="h-2 w-2 rounded-full bg-white" />
            </span>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="rounded-lg bg-black/55 backdrop-blur-md border border-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white truncate">
              {song.genre || song.source_type || "Studio"}
            </span>
            <span className="rounded-lg bg-black/55 backdrop-blur-md border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-white/90 tabular-nums shrink-0">
              {bpmLabel} • {durationLabel}
            </span>
          </div>

          <div
            className={`absolute inset-0 z-20 bg-black/35 backdrop-blur-[2px] flex items-center justify-center transition-opacity duration-200 ${
              isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            }`}
          >
            <button
              type="button"
              disabled={!song.download_url}
              onClick={(e) => {
                e.stopPropagation();
                if (song.download_url) onPlay();
              }}
              className="h-12 w-12 rounded-xl btn-primary flex items-center justify-center shadow-lg scale-95 group-hover:scale-100 transition-all duration-200 ease-out"
              aria-label={activePlay ? "Pause track" : "Play track"}
            >
              {!song.download_url ? (
                <Music2 className="h-5 w-5" />
              ) : activePlay ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 ml-0.5 fill-current" />
              )}
            </button>
          </div>

          <div className="relative z-10 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/80">
              {song.source_type || "AI Master"}
            </span>
            {activePlay && (
              <span className="inline-flex items-end gap-[2px] h-4">
                <span className="w-1 h-full rounded-xs bg-[#B026FF] eq-bar" />
                <span
                  className="w-1 h-full rounded-xs bg-white eq-bar"
                  style={{ animationDelay: "160ms" }}
                />
                <span
                  className="w-1 h-full rounded-xs bg-[#B026FF] eq-bar"
                  style={{ animationDelay: "320ms" }}
                />
              </span>
            )}
          </div>
        </div>

        {/* Title + Mini Waveform + Actions */}
        <div className="space-y-3">
          <div className="min-w-0">
            <h3 className="font-semibold text-sm sm:text-base text-[#171717] truncate group-hover:text-[#B026FF] transition-colors">
              {song.title}
            </h3>
            <p className="text-[11px] text-[#737373] truncate mt-0.5 tabular-nums">
              {song.genre || "Khmer Studio"} • {bpmLabel} • {durationLabel}
            </p>
          </div>

          <div
            onClick={() => song.download_url && onPlay()}
            className="rounded-lg bg-[#FAFAFA] border border-[#E5E7EB] px-3 py-2 flex items-end gap-[2px] h-9 cursor-pointer"
          >
            {miniPeaks.map((h, i) => (
              <span
                key={i}
                style={{
                  height: `${h}%`,
                  animationDelay: `${(i % 5) * 120}ms`,
                }}
                className={`flex-1 rounded-xs transition-colors ${
                  activePlay
                    ? `bg-[#B026FF] ${i % 4 === 0 ? "eq-bar" : ""}`
                    : "bg-[#D4D4D8] group-hover:bg-[#A1A1AA]"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={onToggleFavorite}
                  aria-label="Toggle favorite"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-all duration-200 ease-out ${
                    song.is_favorite
                      ? "border-[#B026FF]/35 bg-[#B026FF]/10 text-[#B026FF]"
                      : "border-[#E5E7EB] bg-white text-[#737373] hover:text-[#B026FF] hover:border-[#B026FF]/30"
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" fill={song.is_favorite ? "currentColor" : "none"} />
                </button>
              )}
              {song.download_url && (
                <a
                  href={resolveFileUrl(song.download_url)}
                  download
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#737373] hover:text-[#171717] hover:bg-[#F5F5F5] transition-all duration-200 ease-out"
                  aria-label="Download"
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#FF2BD6] hover:bg-[#FF2BD6]/14 hover:border-[#FF2BD6]/35 transition-all duration-200 ease-out"
                aria-label="Delete track"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`card-hover studio-panel rounded-xl p-3 sm:p-3.5 flex items-center gap-3.5 group ${
        isCurrent
          ? "border-[#B026FF]/50 bg-[#B026FF]/[0.02] ring-1 ring-[#B026FF]/20"
          : "hover:border-[#D4D4D8]"
      }`}
    >
      <button
        type="button"
        disabled={!song.download_url}
        onClick={() => song.download_url && onPlay()}
        className={`relative h-14 w-14 sm:h-16 sm:w-16 rounded-xl bg-gradient-to-br ${coverGradient} p-1.5 flex items-center justify-center shrink-0 overflow-hidden shadow-xs`}
        aria-label={activePlay ? "Pause track" : "Play track"}
      >
        <div
          className={`h-full w-full rounded-full border border-white/20 bg-black/45 vinyl-grooves flex items-center justify-center ${
            activePlay ? "vinyl-spin" : ""
          }`}
        >
          <span className="h-3 w-3 rounded-full bg-[#B026FF] border-2 border-white" />
        </div>

        <span
          className={`absolute inset-0 bg-black/45 backdrop-blur-[1px] flex items-center justify-center transition-opacity duration-200 ${
            isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <span className="h-9 w-9 rounded-lg btn-primary flex items-center justify-center shadow-md scale-90 group-hover:scale-100 transition-transform duration-200">
            {!song.download_url ? (
              <Music2 className="h-4 w-4" />
            ) : activePlay ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 ml-0.5 fill-current" />
            )}
          </span>
        </span>
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-sm text-[#171717] truncate group-hover:text-[#B026FF] transition-colors">
            {song.title}
          </span>
          {activePlay && (
            <span className="inline-flex items-end gap-[2px] h-3.5 shrink-0" aria-hidden="true">
              <span className="w-[2.5px] h-full rounded-xs bg-[#B026FF] eq-bar" />
              <span
                className="w-[2.5px] h-full rounded-xs bg-[#B026FF] eq-bar"
                style={{ animationDelay: "160ms" }}
              />
              <span
                className="w-[2.5px] h-full rounded-xs bg-[#B026FF] eq-bar"
                style={{ animationDelay: "320ms" }}
              />
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          <span className="rounded-md bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-medium text-[#737373] truncate max-w-[140px]">
            {song.genre || song.source_type || "Studio Master"}
          </span>
          <span className="rounded-md bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-semibold text-[#171717] tabular-nums whitespace-nowrap">
            {bpmLabel} • {durationLabel}
          </span>
        </div>
      </div>

      <div
        onClick={() => song.download_url && onPlay()}
        className="hidden md:flex items-end gap-[2px] h-8 w-28 shrink-0 cursor-pointer px-1"
      >
        {miniPeaks.map((h, i) => (
          <span
            key={i}
            style={{
              height: `${h}%`,
              animationDelay: `${(i % 5) * 120}ms`,
            }}
            className={`flex-1 rounded-xs transition-colors ${
              activePlay
                ? `bg-[#B026FF] ${i % 4 === 0 ? "eq-bar" : ""}`
                : "bg-[#E5E7EB] group-hover:bg-[#D4D4D8]"
            }`}
          />
        ))}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onToggleFavorite && (
          <button
            type="button"
            onClick={onToggleFavorite}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-all duration-200 ease-out ${
              song.is_favorite
                ? "border-[#B026FF]/35 bg-[#B026FF]/10 text-[#B026FF]"
                : "border-[#E5E7EB] bg-white text-[#737373] hover:text-[#B026FF] hover:border-[#B026FF]/30"
            }`}
            aria-label="Favorite"
          >
            <Heart className="h-4 w-4" fill={song.is_favorite ? "currentColor" : "none"} />
          </button>
        )}

        {song.download_url && (
          <a
            href={resolveFileUrl(song.download_url)}
            download
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#737373] hover:text-[#171717] hover:bg-[#F5F5F5] transition-all duration-200 ease-out"
            aria-label="Download"
          >
            <Download className="h-4 w-4" />
          </a>
        )}

        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#FF2BD6] hover:bg-[#FF2BD6]/14 hover:border-[#FF2BD6]/35 transition-all duration-200 ease-out"
            aria-label="Delete track"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
