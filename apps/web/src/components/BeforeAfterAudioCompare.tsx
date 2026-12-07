"use client";

import React, { useEffect, useRef, useState } from "react";
import { Archive, Download, Pause, Play, Volume2 } from "lucide-react";
import { resolveFileUrl } from "@/lib/api";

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
  original_vocals?: AudioAssetRef | null;
  converted_vocals?: AudioAssetRef | null;
  original_instrumental?: AudioAssetRef | null;
  stems_zip?: AudioAssetRef | null;
}

type ChannelKey = "original_song" | "final_mix" | "original_vocals" | "converted_vocals";

export function BeforeAfterAudioCompare({
  audio,
  isKm = false,
}: {
  audio: ComparisonAudioBundle;
  isKm?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [activeChannel, setActiveChannel] = useState<ChannelKey>(
    audio.final_mix ? "final_mix" : "original_song"
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const channels: { key: ChannelKey; labelEn: string; labelKm: string; asset?: AudioAssetRef | null }[] = [
    { key: "original_song", labelEn: "A: Original Song", labelKm: "A: បទដើម", asset: audio.original_song },
    { key: "final_mix", labelEn: "B: Converted Song", labelKm: "B: បទដែលបានក្លូន", asset: audio.final_mix },
    { key: "original_vocals", labelEn: "Original Vocals", labelKm: "សំឡេងច្រៀងដើម", asset: audio.original_vocals },
    { key: "converted_vocals", labelEn: "Converted Vocals", labelKm: "សំឡេងច្រៀងថ្មី", asset: audio.converted_vocals },
  ];

  const activeAsset = channels.find((c) => c.key === activeChannel)?.asset || null;

  // Synchronized A/B switch: preserve playback timestamp when switching channels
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
    <div className="glossy-surface rounded-xl p-4 space-y-4">
      <audio
        ref={audioRef}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => setIsPlaying(false)}
      />

      {/* A/B Channel Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#171717]">
          <Volume2 className="h-4 w-4 text-[#00B8CC]" />
          <span>{isKm ? "ប្រៀបធៀបសំឡេង មុន / ក្រោយ (Synchronized A/B)" : "Before / After Synchronized A/B Compare"}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {channels.map((ch) => {
            const disabled = !ch.asset?.url;
            const selected = activeChannel === ch.key;
            return (
              <button
                key={ch.key}
                type="button"
                disabled={disabled}
                onClick={() => switchChannel(ch.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                  selected
                    ? "bg-[#EC168C] text-white border-[#EC168C]"
                    : "bg-white text-[#737373] border-[#E5E7EB] hover:text-[#171717] hover:bg-[#F5F5F5] disabled:opacity-40"
                }`}
              >
                {isKm ? ch.labelKm : ch.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Play Control + Waveform Scrubber */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={!activeAsset?.url}
          onClick={togglePlay}
          className="h-10 w-10 rounded-lg btn-primary flex items-center justify-center shrink-0 disabled:opacity-40"
          aria-label={isPlaying ? "Pause comparison" : "Play comparison"}
        >
          {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 ml-0.5 fill-current" />}
        </button>

        <span className="text-[11px] tabular-nums text-[#737373] w-9 text-right shrink-0">
          {fmt(currentTime)}
        </span>

        <div
          className="flex-1 flex items-end gap-[2px] h-10 cursor-pointer select-none"
          onClick={(e) => {
            if (!audioRef.current || !duration) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            audioRef.current.currentTime = ratio * duration;
          }}
        >
          {peaks.map((p, idx) => {
            const played = idx / peaks.length <= progressRatio;
            return (
              <div
                key={idx}
                style={{ height: `${Math.max(16, Math.min(100, p * 100))}%` }}
                className={`flex-1 rounded-xs transition-colors ${
                  played ? "bg-[#00B8CC]" : "bg-[#E5E7EB]"
                }`}
              />
            );
          })}
        </div>

        <span className="text-[11px] tabular-nums text-[#737373] w-9 shrink-0">
          {fmt(duration)}
        </span>
      </div>

      {/* Download Buttons for All Real Outputs */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5E7EB]">
        {audio.final_mix?.url && (
          <a
            href={resolveFileUrl(audio.final_mix.url)}
            download
            className="inline-flex h-8 items-center gap-1.5 rounded-lg btn-primary px-3 text-[11px] font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isKm ? "ទាញយកបទពេញ (Mix)" : "Final Mixed Song"}</span>
          </a>
        )}
        {audio.converted_vocals?.url && (
          <a
            href={resolveFileUrl(audio.converted_vocals.url)}
            download
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[11px] font-semibold text-[#171717] hover:bg-[#F5F5F5]"
          >
            <Download className="h-3.5 w-3.5 text-[#00B8CC]" />
            <span>{isKm ? "សំឡេងច្រៀងថ្មី" : "Converted Vocals"}</span>
          </a>
        )}
        {audio.original_instrumental?.url && (
          <a
            href={resolveFileUrl(audio.original_instrumental.url)}
            download
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[11px] font-semibold text-[#171717] hover:bg-[#F5F5F5]"
          >
            <Download className="h-3.5 w-3.5 text-[#737373]" />
            <span>{isKm ? "ភ្លេងសុទ្ធដើម" : "Original Instrumental"}</span>
          </a>
        )}
        {audio.stems_zip?.url && (
          <a
            href={resolveFileUrl(audio.stems_zip.url)}
            download
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EC168C]/30 bg-[#EC168C]/10 px-3 text-[11px] font-semibold text-[#EC168C] hover:bg-[#EC168C]/15"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>{isKm ? "ទាញយក Stems ZIP" : "Stems ZIP"}</span>
          </a>
        )}
      </div>
    </div>
  );
}
