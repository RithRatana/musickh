"use client";

import React, { useState } from "react";
import { AudioLines, Check, Copy, Music, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const CAMELOT_MAJOR = ["8B", "3B", "10B", "5B", "12B", "7B", "2B", "9B", "4B", "11B", "6B", "1B"];
const CAMELOT_MINOR = ["5A", "12A", "7A", "2A", "9A", "4A", "11A", "6A", "1A", "8A", "3A", "10A"];

function detectBpm(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const maxSamples = Math.min(data.length, sampleRate * 45);
  const step = Math.floor(sampleRate / 100); // 100 Hz envelope
  const env: number[] = [];

  for (let i = 0; i < maxSamples; i += step) {
    let sum = 0;
    const end = Math.min(i + step, maxSamples);
    for (let j = i; j < end; j++) {
      sum += Math.abs(data[j]);
    }
    env.push(sum / (end - i));
  }

  // Onset flux (positive differences)
  const flux = new Float32Array(env.length);
  for (let i = 1; i < env.length; i++) {
    flux[i] = Math.max(0, env[i] - env[i - 1]);
  }

  let bestLag = 50;
  let bestScore = -1;
  // 60 BPM = lag 100, 180 BPM = lag 33
  for (let lag = 33; lag <= 100; lag++) {
    let score = 0;
    for (let i = 0; i < flux.length - lag; i++) {
      score += flux[i] * flux[i + lag];
    }
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }

  let bpm = Math.round((100 * 60) / bestLag);
  if (bpm < 70) bpm *= 2;
  if (bpm > 175) bpm = Math.round(bpm / 2);
  return bpm;
}

function detectKey(buffer: AudioBuffer): { key: string; camelot: string; relative: string } {
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  const chroma = new Float64Array(12);
  // Goertzel-like energy across 3 octaves (C3..B5) on a 20s slice
  const start = Math.min(data.length, sr * 5);
  const len = Math.min(data.length - start, sr * 15);
  const downsample = 4;
  const effSr = sr / downsample;

  for (let note = 0; note < 12; note++) {
    let energy = 0;
    for (let oct = 3; oct <= 5; oct++) {
      const midi = (oct + 1) * 12 + note;
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      const omega = (2 * Math.PI * freq) / effSr;
      const coeff = 2 * Math.cos(omega);
      let s1 = 0;
      let s2 = 0;
      const block = Math.min(len, 4096 * downsample);
      for (let i = 0; i < block; i += downsample) {
        const s0 = data[start + i] + coeff * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      energy += s1 * s1 + s2 * s2 - coeff * s1 * s2;
    }
    chroma[note] = Math.sqrt(Math.max(0, energy));
  }

  const corr = (profile: number[], shift: number) => {
    let num = 0;
    let d1 = 0;
    let d2 = 0;
    for (let i = 0; i < 12; i++) {
      const a = chroma[(i + shift) % 12];
      const b = profile[i];
      num += a * b;
      d1 += a * a;
      d2 += b * b;
    }
    return num / (Math.sqrt(d1 * d2) || 1);
  };

  let bestScore = -Infinity;
  let bestIdx = 0;
  let bestMode: "Major" | "Minor" = "Major";

  for (let i = 0; i < 12; i++) {
    const maj = corr(MAJOR_PROFILE, i);
    if (maj > bestScore) {
      bestScore = maj;
      bestIdx = i;
      bestMode = "Major";
    }
    const min = corr(MINOR_PROFILE, i);
    if (min > bestScore) {
      bestScore = min;
      bestIdx = i;
      bestMode = "Minor";
    }
  }

  const relIdx = bestMode === "Major" ? (bestIdx + 9) % 12 : (bestIdx + 3) % 12;
  const relMode = bestMode === "Major" ? "Minor" : "Major";

  return {
    key: `${NOTE_NAMES[bestIdx]} ${bestMode}`,
    camelot: bestMode === "Major" ? CAMELOT_MAJOR[bestIdx] : CAMELOT_MINOR[bestIdx],
    relative: `${NOTE_NAMES[relIdx]} ${relMode}`,
  };
}

export default function BpmKeyPage() {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [bpm, setBpm] = useState<number | null>(null);
  const [keyInfo, setKeyInfo] = useState<{ key: string; camelot: string; relative: string } | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [copied, setCopied] = useState<string | null>(null);

  const analyzeFile = async (f: File) => {
    setFile(f);
    setAnalyzing(true);
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const arr = await f.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      setDuration(decoded.duration);
      setBpm(detectBpm(decoded));
      setKeyInfo(detectKey(decoded));
      await ctx.close();
    } catch {
      pushToast(isKm ? "មិនអាចវិភាគឯកសារនេះបានទេ" : "Could not analyze audio file.", "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const copyText = (val: string, label: string) => {
    void navigator.clipboard.writeText(val);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <AppShell>
      <div className="w-full space-y-4">
        <div className="pb-3 border-b border-white/[0.06] flex items-center justify-between gap-2">
          <div>
            <h1 className="text-sm font-semibold text-white flex items-center gap-2">
              <span className="h-6 w-6 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#C084FC] inline-flex items-center justify-center">
                <AudioLines className="h-3.5 w-3.5" />
              </span>
              <span>{isKm ? "ចង្វាក់ & តុង" : "BPM & Key Finder"}</span>
            </h1>
            <p className="text-[11px] text-slate-400 mt-1">
              {isKm ? "វិភាគផ្ទាល់លើឧបករណ៍ មិនបាច់ផ្ទុកឡើងម៉ាស៊ីនមេ" : "Instant local Web Audio detection — nothing uploaded, zero wait."}
            </p>
          </div>
          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            {isKm ? "វិភាគផ្ទាល់ដោយ AI" : "Instant Local AI"}
          </span>
        </div>

        <label className="flex items-center gap-3.5 rounded-lg border border-dashed border-white/[0.16] bg-white/[0.02] px-5 py-7 cursor-pointer hover:border-white/[0.28] hover:bg-white/[0.04] transition-colors">
          <div className="h-10 w-10 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#C084FC] flex items-center justify-center shrink-0">
            <Upload className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">
              {analyzing
                ? isKm ? "កំពុងវិភាគចង្វាក់ និងតុង..." : "Analyzing tempo & musical key..."
                : file
                ? file.name
                : isKm ? "ទម្លាក់ឬជ្រើសរើសបទចម្រៀង (MP3, WAV, FLAC, M4A)" : "Drop any song or beat (MP3, WAV, FLAC, M4A)"}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {duration ? `${Math.floor(duration / 60)}:${Math.floor(duration % 60).toString().padStart(2, "0")}` : "100% private · Runs on your device"}
            </div>
          </div>
          <input
            type="file"
            accept=".mp3,.wav,.flac,.ogg,.m4a,.aac"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void analyzeFile(f);
            }}
          />
        </label>

        {bpm !== null && keyInfo && (
          <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06] border-t border-white/[0.06] pt-4">
            {/* BPM Card */}
            <div className="py-2 sm:pr-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Tempo (BPM)</span>
                <button
                  type="button"
                  onClick={() => copyText(String(bpm), "bpm")}
                  className="inline-flex h-6 items-center gap-1 rounded border border-white/[0.08] bg-white/[0.02] px-2 text-[10px] text-slate-300 hover:text-white"
                >
                  {copied === "bpm" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copied === "bpm" ? "Copied" : "Copy"}
                </button>
              </div>
              <div className="text-3xl font-bold text-white tabular-nums">{bpm} <span className="text-sm font-medium text-[#C084FC]">BPM</span></div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5">
                  <span className="text-slate-400">Half-time: </span>
                  <span className="font-semibold text-slate-200 tabular-nums">{Math.round(bpm / 2)}</span>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5">
                  <span className="text-slate-400">Double-time: </span>
                  <span className="font-semibold text-slate-200 tabular-nums">{bpm * 2}</span>
                </div>
              </div>
            </div>

            {/* Key Card */}
            <div className="py-2 sm:pl-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Musical Key</span>
                <button
                  type="button"
                  onClick={() => copyText(keyInfo.key, "key")}
                  className="inline-flex h-6 items-center gap-1 rounded border border-white/[0.08] bg-white/[0.02] px-2 text-[10px] text-slate-300 hover:text-white"
                >
                  {copied === "key" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copied === "key" ? "Copied" : "Copy"}
                </button>
              </div>
              <div className="text-3xl font-bold text-white flex items-center gap-2.5">
                <Music className="h-6 w-6 text-[#C084FC]" />
                <span>{keyInfo.key}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5">
                  <span className="text-slate-400">Camelot: </span>
                  <span className="font-semibold text-[#C084FC]">{keyInfo.camelot}</span>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5">
                  <span className="text-slate-400">Relative: </span>
                  <span className="font-semibold text-slate-200">{keyInfo.relative}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
