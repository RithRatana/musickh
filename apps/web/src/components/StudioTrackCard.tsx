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

  const peaksCount = variant === "album" ? 28 : 24;
  const miniPeaks = song.waveform_peaks?.length
    ? song.waveform_peaks
        .slice(0, peaksCount)
        .map((v: number) => Math.max(20, Math.min(100, Math.round(v * 100))))
    : getDeterministicPeaks(song.id || song.title, peaksCount);

  if (variant === "album") {
    return (
      <div
        className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3.5 group transition-colors duration-150 ${
          isCurrent
            ? "border-[#A855F7]/65 bg-[#151B3B]"
            : "border-[#252D5C]/80 bg-[#0F142C] hover:border-[#A855F7]/45 hover:bg-[#131936]"
        }`}
      >
        {/* Square Album Cover with Hover Play Overlay */}
        <div
          onClick={() => song.download_url && onPlay()}
          className={`relative aspect-square w-full rounded-xl bg-gradient-to-br ${coverGradient} p-3.5 flex flex-col justify-between overflow-hidden ${
            song.download_url ? "cursor-pointer" : ""
          }`}
        >
          <div
            className={`pointer-events-none absolute -right-7 -bottom-7 h-36 w-36 rounded-full border border-white/20 bg-black/35 vinyl-grooves flex items-center justify-center transition-transform duration-300 group-hover:scale-105 ${
              activePlay ? "vinyl-spin" : ""
            }`}
          >
            <span className="h-7 w-7 rounded-full bg-gradient-to-br from-[#A855F7] to-[#EC4899] border-2 border-white/90 flex items-center justify-center">
              <span className="h-2 w-2 rounded-full bg-white" />
            </span>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="rounded-lg bg-black/45 backdrop-blur-md border border-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white truncate">
              {song.genre || song.source_type || "Studio"}
            </span>
            <span className="rounded-lg bg-black/45 backdrop-blur-md border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-white/95 tabular-nums shrink-0">
              {durationLabel}
            </span>
          </div>

          <div
            className={`absolute inset-0 z-20 bg-black/35 backdrop-blur-[2px] flex items-center justify-center transition-opacity duration-150 ${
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
              className="h-12 w-12 rounded-full bg-gradient-to-br from-[#9333EA] to-[#EC4899] text-white flex items-center justify-center shadow-lg scale-95 group-hover:scale-100 transition-transform duration-150"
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
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/85">
              {bpmLabel}
            </span>
            {activePlay && (
              <span className="inline-flex items-end gap-[2px] h-4">
                <span className="w-1 h-full rounded-xs bg-white eq-bar" />
                <span className="w-1 h-full rounded-xs bg-[#F0ABFC] eq-bar" style={{ animationDelay: "160ms" }} />
                <span className="w-1 h-full rounded-xs bg-white eq-bar" style={{ animationDelay: "320ms" }} />
              </span>
            )}
          </div>
        </div>

        {/* Title + Mini Waveform + Actions */}
        <div className="space-y-3">
          <div className="min-w-0">
            <h3 className="font-semibold text-sm text-[#F5F3FF] truncate group-hover:text-[#D8B4FE] transition-colors">
              {song.title}
            </h3>
            <p className="text-[11px] text-[#9D97BC] truncate mt-0.5 tabular-nums">
              {song.genre || "Khmer Studio"} · {bpmLabel} · {durationLabel}
            </p>
          </div>

          <div
            onClick={() => song.download_url && onPlay()}
            className="rounded-lg bg-[#090D1F] border border-[#252D5C]/70 px-3 py-2 flex items-end gap-[2px] h-9 cursor-pointer"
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
                    ? `bg-gradient-to-t from-[#9333EA] to-[#EC4899] ${i % 4 === 0 ? "eq-bar" : ""}`
                    : "bg-[#2C3566] group-hover:bg-[#7C3AED]/70"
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
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                    song.is_favorite
                      ? "border-[#EC4899]/50 bg-[#EC4899]/15 text-[#F472B6]"
                      : "border-[#252D5C] bg-[#0B0F23] text-[#9D97BC] hover:text-[#F472B6] hover:border-[#EC4899]/40"
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" fill={song.is_favorite ? "currentColor" : "none"} />
                </button>
              )}
              {song.download_url && (
                <a
                  href={resolveFileUrl(song.download_url)}
                  download
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#252D5C] bg-[#0B0F23] text-[#9D97BC] hover:text-[#F5F3FF] hover:border-[#A855F7]/45 transition-colors"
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#252D5C] bg-[#0B0F23] text-[#FB7185] hover:bg-[#F43F5E]/15 hover:border-[#F43F5E]/45 transition-colors"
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
      className={`rounded-xl border p-3 sm:p-3.5 flex items-center gap-3.5 group transition-colors duration-150 ${
        isCurrent
          ? "border-[#A855F7]/65 bg-[#151B3B]"
          : "border-[#252D5C]/80 bg-[#0F142C] hover:border-[#A855F7]/45 hover:bg-[#131936]"
      }`}
    >
      <button
        type="button"
        disabled={!song.download_url}
        onClick={() => song.download_url && onPlay()}
        className={`relative h-14 w-14 sm:h-15 sm:w-15 rounded-xl bg-gradient-to-br ${coverGradient} p-1.5 flex items-center justify-center shrink-0 overflow-hidden shadow-sm`}
        aria-label={activePlay ? "Pause track" : "Play track"}
      >
        <div
          className={`h-full w-full rounded-full border border-white/25 bg-black/35 vinyl-grooves flex items-center justify-center ${
            activePlay ? "vinyl-spin" : ""
          }`}
        >
          <span className="h-3 w-3 rounded-full bg-gradient-to-br from-[#A855F7] to-[#EC4899] border-2 border-white" />
        </div>

        <span
          className={`absolute inset-0 bg-black/40 backdrop-blur-[1px] flex items-center justify-center transition-opacity duration-150 ${
            isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <span className="h-9 w-9 rounded-full bg-gradient-to-br from-[#9333EA] to-[#EC4899] text-white flex items-center justify-center shadow-md">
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
          <span className="font-semibold text-sm text-[#F5F3FF] truncate group-hover:text-[#D8B4FE] transition-colors">
            {song.title}
          </span>
          {activePlay && (
            <span className="inline-flex items-end gap-[2px] h-3.5 shrink-0" aria-hidden="true">
              <span className="w-[2.5px] h-full rounded-xs bg-[#A855F7] eq-bar" />
              <span className="w-[2.5px] h-full rounded-xs bg-[#EC4899] eq-bar" style={{ animationDelay: "160ms" }} />
              <span className="w-[2.5px] h-full rounded-xs bg-[#A855F7] eq-bar" style={{ animationDelay: "320ms" }} />
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          <span className="rounded-md bg-[#090D1F] border border-[#252D5C] px-2 py-0.5 text-[10px] font-medium text-[#B8B3D1] truncate max-w-[150px]">
            {song.genre || song.source_type || "Studio Master"}
          </span>
          <span className="rounded-md bg-[#090D1F] border border-[#252D5C] px-2 py-0.5 text-[10px] font-semibold text-[#D8B4FE] tabular-nums whitespace-nowrap">
            {bpmLabel} · {durationLabel}
          </span>
        </div>
      </div>

      <div
        onClick={() => song.download_url && onPlay()}
        className="hidden md:flex items-end gap-[2px] h-8 w-32 shrink-0 cursor-pointer px-1"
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
                ? `bg-gradient-to-t from-[#9333EA] to-[#EC4899] ${i % 4 === 0 ? "eq-bar" : ""}`
                : "bg-[#2C3566] group-hover:bg-[#7C3AED]/70"
            }`}
          />
        ))}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onToggleFavorite && (
          <button
            type="button"
            onClick={onToggleFavorite}
            className={`inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border transition-colors ${
              song.is_favorite
                ? "border-[#EC4899]/50 bg-[#EC4899]/15 text-[#F472B6]"
                : "border-[#252D5C] bg-[#0B0F23] text-[#9D97BC] hover:text-[#F472B6] hover:border-[#EC4899]/40"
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
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-[#252D5C] bg-[#0B0F23] text-[#9D97BC] hover:text-[#F5F3FF] hover:border-[#A855F7]/45 transition-colors"
            aria-label="Download"
          >
            <Download className="h-4 w-4" />
          </a>
        )}

        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-[#252D5C] bg-[#0B0F23] text-[#FB7185] hover:bg-[#F43F5E]/15 hover:border-[#F43F5E]/45 transition-colors"
            aria-label="Delete track"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
