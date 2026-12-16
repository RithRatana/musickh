"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Sparkles, Square, Upload, Volume2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { StudioSlider } from "@/components/StudioSlider";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { createImpulseResponse, encodeAudioBufferToWav } from "@/lib/audio-wav-export";

type PitchPresetKey = "custom" | "slowed" | "nightcore" | "male_to_female" | "female_to_male";

export default function PitchSpeedPage() {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [file, setFile] = useState<File | null>(null);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [semitones, setSemitones] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [reverbWet, setReverbWet] = useState(0);
  const [preset, setPreset] = useState<PitchPresetKey>("custom");
  const [isPlaying, setIsPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);

  const presetOptions = useMemo<StudioSelectOption[]>(
    () => [
      { value: "custom", label: isKm ? "កំណត់ដោយខ្លួនឯង (Custom)" : "Custom Settings" },
      { value: "slowed", label: "Slowed + Reverb (-2 st · 0.85x)" },
      { value: "nightcore", label: "Nightcore (+3 st · 1.20x)" },
      { value: "male_to_female", label: isKm ? "បុរស → ស្រី (+4 st)" : "Male → Female (+4 st)" },
      { value: "female_to_male", label: isKm ? "ស្រី → បុរស (-4 st)" : "Female → Male (-4 st)" },
    ],
    [isKm]
  );

  const applyPreset = (key: PitchPresetKey) => {
    setPreset(key);
    if (key === "slowed") {
      setSemitones(-2);
      setSpeed(0.85);
      setReverbWet(0.42);
    } else if (key === "nightcore") {
      setSemitones(3);
      setSpeed(1.2);
      setReverbWet(0.08);
    } else if (key === "male_to_female") {
      setSemitones(4);
      setSpeed(1.0);
      setReverbWet(0);
    } else if (key === "female_to_male") {
      setSemitones(-4);
      setSpeed(1.0);
      setReverbWet(0);
    }
  };

  const stopPlay = useCallback(() => {
    try {
      srcRef.current?.stop();
      srcRef.current?.disconnect();
    } catch {
      // ignore
    }
    srcRef.current = null;
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopPlay();
      if (ctxRef.current) void ctxRef.current.close();
    };
  }, [stopPlay]);

  const handleLoad = async (f: File) => {
    stopPlay();
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!ctxRef.current) ctxRef.current = new AC();
      const arr = await f.arrayBuffer();
      const decoded = await ctxRef.current.decodeAudioData(arr);
      setFile(f);
      setBuffer(decoded);
      pushToast(isKm ? `បានផ្ទុក ${f.name}` : `Loaded ${f.name}`, "success");
    } catch {
      pushToast(isKm ? "មិនអាចអានឯកសារសំឡេងនេះបានទេ" : "Could not decode audio file.", "error");
    }
  };

  const effectiveRate = () => {
    const pitchRatio = Math.pow(2, semitones / 12);
    return Math.max(0.4, Math.min(2.2, speed * pitchRatio));
  };

  const togglePlay = () => {
    if (!buffer) return;
    if (isPlaying) {
      stopPlay();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctxRef.current) ctxRef.current = new AC();
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") void ctx.resume();

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = effectiveRate();

    const dry = ctx.createGain();
    dry.gain.value = 1;
    src.connect(dry);
    dry.connect(ctx.destination);

    if (reverbWet > 0.01) {
      const conv = ctx.createConvolver();
      conv.buffer = createImpulseResponse(ctx, 2.2, 2.2);
      const wet = ctx.createGain();
      wet.gain.value = reverbWet;
      src.connect(conv);
      conv.connect(wet);
      wet.connect(ctx.destination);
    }

    src.onended = () => setIsPlaying(false);
    src.start(0);
    srcRef.current = src;
    setIsPlaying(true);
  };

  const handleExportWav = async () => {
    if (!buffer) return;
    setExporting(true);
    try {
      const rate = effectiveRate();
      const outLen = Math.max(1, Math.ceil((buffer.length / rate) + (reverbWet > 0.01 ? buffer.sampleRate * 2 : 0)));
      const offCtx = new OfflineAudioContext(2, outLen, buffer.sampleRate);
      const src = offCtx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      src.connect(offCtx.destination);
      if (reverbWet > 0.01) {
        const conv = offCtx.createConvolver();
        conv.buffer = createImpulseResponse(offCtx, 2.2, 2.2);
        const wet = offCtx.createGain();
        wet.gain.value = reverbWet;
        src.connect(conv);
        conv.connect(wet);
        wet.connect(offCtx.destination);
      }
      src.start(0);
      const rendered = await offCtx.startRendering();
      const wav = encodeAudioBufferToWav(rendered);
      const url = URL.createObjectURL(wav);
      const a = document.createElement("a");
      a.href = url;
      const base = (file?.name || "track").replace(/\.[^.]+$/, "");
      a.download = `${base}-${semitones >= 0 ? `+${semitones}` : semitones}st-${speed.toFixed(2)}x.wav`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast(isKm ? "បានទាញយក WAV រួចរាល់" : "WAV exported.", "success");
    } catch {
      pushToast(isKm ? "បរាជ័យក្នុងការ Export" : "Export failed.", "error");
    } finally {
      setExporting(false);
    }
  };

  const resetAll = () => {
    setSemitones(0);
    setSpeed(1.0);
    setReverbWet(0);
    setPreset("custom");
  };

  return (
    <AppShell>
      <div className="w-full space-y-5">
        {/* Cardless Studio Header */}
        <div className="pb-3 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold text-white flex items-center gap-2">
              <span className="h-6 w-6 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#C084FC] inline-flex items-center justify-center">
                <Volume2 className="h-3.5 w-3.5" />
              </span>
              <span>{isKm ? "ប្តូរ Key និងល្បឿនបទចម្រៀង" : "Pitch & Speed Changer"}</span>
            </h1>
            <p className="text-[11px] text-slate-400 mt-1">
              {isKm ? "ប្តូរសំឡេងខ្ពស់ទាប (±12 semitones), ល្បឿន និង Slowed + Reverb ភ្លាមៗ" : "Shift key (±12 semitones), adjust tempo, or create Slowed + Reverb / Nightcore"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StudioSelect
              value={preset}
              onChange={(v) => applyPreset(v as PitchPresetKey)}
              options={presetOptions}
              icon={<Sparkles className="h-3.5 w-3.5" />}
              triggerClassName="h-8 text-[11px]"
              minMenuWidth={0}
            />
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 text-[11px] text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Transparent Dropzone */}
        <label className="flex items-center gap-3.5 rounded-lg border border-dashed border-white/[0.16] bg-white/[0.02] px-5 py-6 cursor-pointer hover:border-white/[0.28] hover:bg-white/[0.04] transition-colors">
          <div className="h-10 w-10 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#C084FC] flex items-center justify-center shrink-0">
            <Upload className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">
              {file ? file.name : isKm ? "ជ្រើសរើសបទចម្រៀង (MP3, WAV, FLAC, M4A)" : "Upload audio file (MP3, WAV, FLAC, M4A)"}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isKm ? "ស្ដាប់សាកល្បងភ្លាមៗក្នុង Browser" : "Instant live preview & WAV export"}
            </div>
          </div>
          <input
            type="file"
            accept=".mp3,.wav,.flac,.ogg,.m4a,.aac"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleLoad(f);
            }}
          />
        </label>

        {/* Cardless Open Controls */}
        <div className="border-t border-white/[0.06] pt-4 space-y-5">
          <div className="grid sm:grid-cols-3 gap-6 text-xs">
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>{isKm ? "កម្រិតសំឡេង (Pitch)" : "Pitch (Key)"}</span>
                <span className="font-semibold text-[#C084FC] tabular-nums">{semitones > 0 ? `+${semitones}` : semitones} st</span>
              </div>
              <StudioSlider
                value={semitones}
                min={-12}
                max={12}
                step={1}
                defaultValue={0}
                accent="purple"
                onChange={(v) => {
                  setPreset("custom");
                  setSemitones(v);
                }}
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>{isKm ? "ល្បឿន (Speed)" : "Speed (Tempo)"}</span>
                <span className="font-semibold text-[#C084FC] tabular-nums">{speed.toFixed(2)}x</span>
              </div>
              <StudioSlider
                value={speed}
                min={0.6}
                max={1.4}
                step={0.05}
                defaultValue={1.0}
                accent="purple"
                onChange={(v) => {
                  setPreset("custom");
                  setSpeed(v);
                }}
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>{isKm ? "សំឡេងអេកូ (Reverb)" : "Reverb"}</span>
                <span className="font-semibold text-[#C084FC] tabular-nums">{Math.round(reverbWet * 100)}%</span>
              </div>
              <StudioSlider
                value={reverbWet}
                min={0}
                max={0.7}
                step={0.05}
                defaultValue={0}
                accent="purple"
                onChange={(v) => {
                  setPreset("custom");
                  setReverbWet(v);
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={togglePlay}
              disabled={!buffer}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[#9333EA] hover:bg-[#A855F7] px-4 text-xs font-semibold text-white disabled:opacity-40 transition-colors"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? (isKm ? "ផ្អាក" : "Pause") : (isKm ? "ស្ដាប់សាកល្បង" : "Preview")}</span>
            </button>

            {isPlaying && (
              <button
                type="button"
                onClick={stopPlay}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 text-xs text-slate-300 hover:text-white"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </button>
            )}

            <button
              type="button"
              onClick={handleExportWav}
              disabled={!buffer || exporting}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] px-3.5 text-xs font-medium text-white disabled:opacity-40 transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#C084FC]" />
              <span>{exporting ? (isKm ? "កំពុងនាំចេញ..." : "Exporting...") : (isKm ? "ទាញយក WAV" : "Export WAV")}</span>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
