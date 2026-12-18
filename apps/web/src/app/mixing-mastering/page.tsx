"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  Download,
  Headphones,
  Mic2,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Square,
  Upload,
  Volume2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AdvancedStudioTimeline } from "@/components/AdvancedStudioTimeline";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { StudioSlider } from "@/components/StudioSlider";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { encodeAudioBufferToWav } from "@/lib/audio-wav-export";
import {
  connectMasterBus,
  connectMixerChannel,
  DEFAULT_BEAT_SETTINGS,
  DEFAULT_VOCAL_SETTINGS,
  REVERB_SPACES,
  type ChannelSettings,
  type MasterSettings,
  type ReverbSpace,
} from "@/lib/mixing-mastering-dsp";

const DEFAULT_VOCAL = DEFAULT_VOCAL_SETTINGS;
const DEFAULT_BEAT = DEFAULT_BEAT_SETTINGS;

const DEFAULT_MASTER: MasterSettings = {
  gain: 1.05,
  punch: 0.45,
  warmth: 0.2,
  limiterCeilingDb: -1.0,
  targetLufs: -14,
  vocalPocket: true,
};

type PresetKey = "ballad" | "club" | "acoustic" | "radio" | "podcast" | "flat";

const PRESETS: Record<
  PresetKey,
  {
    labelEn: string;
    labelKm: string;
    descEn: string;
    vocal: Partial<ChannelSettings>;
    beat: Partial<ChannelSettings>;
    master: Partial<MasterSettings>;
  }
> = {
  ballad: {
    labelEn: "Khmer Ballad",
    labelKm: "បទមនោសញ្ចេតនា",
    descEn: "Warm vocal hall, smooth highs",
    vocal: { volume: 1.05, pan: 0, lowDb: -1, midDb: 2.5, highDb: 3, highpassHz: 95, deEsser: 0.3, compAmount: 0.5, reverbWet: 0.26, reverbSpace: "hall", delayWet: 0.12, delayMs: 260 },
    beat: { volume: 0.9, pan: 0, lowDb: 1.5, midDb: -2, highDb: 0.5 },
    master: { gain: 1.05, punch: 0.4, warmth: 0.25, limiterCeilingDb: -1.0, targetLufs: -14, vocalPocket: true },
  },
  club: {
    labelEn: "Club / Romvong",
    labelKm: "ក្លឹប / រាំវង់",
    descEn: "Punchy sub, loud -11 LUFS",
    vocal: { volume: 1.08, pan: 0, lowDb: -2, midDb: 3.5, highDb: 4, highpassHz: 110, deEsser: 0.35, compAmount: 0.65, reverbWet: 0.14, reverbSpace: "plate", delayWet: 0.15, delayMs: 180 },
    beat: { volume: 1.05, pan: 0, lowDb: 4, midDb: -2.5, highDb: 2.5 },
    master: { gain: 1.15, punch: 0.75, warmth: 0.3, limiterCeilingDb: -0.5, targetLufs: -11, vocalPocket: true },
  },
  acoustic: {
    labelEn: "Warm Acoustic",
    labelKm: "អាគូស្ទីកកក់ក្ដៅ",
    descEn: "Natural room & analog warmth",
    vocal: { volume: 1.0, pan: 0, lowDb: 1, midDb: 1.5, highDb: 2, highpassHz: 80, deEsser: 0.2, compAmount: 0.35, reverbWet: 0.2, reverbSpace: "room", delayWet: 0.05 },
    beat: { volume: 0.92, pan: 0, lowDb: 1, midDb: -1, highDb: 1.5 },
    master: { gain: 1.0, punch: 0.3, warmth: 0.35, limiterCeilingDb: -1.0, targetLufs: -14, vocalPocket: true },
  },
  radio: {
    labelEn: "Radio Pop",
    labelKm: "បទ Pop ច្បាស់",
    descEn: "Crisp air & bright vocal presence",
    vocal: { volume: 1.06, pan: 0, lowDb: -1.5, midDb: 3, highDb: 4.5, highpassHz: 100, deEsser: 0.4, compAmount: 0.6, reverbWet: 0.16, reverbSpace: "plate", delayWet: 0.08 },
    beat: { volume: 0.95, pan: 0, lowDb: 2, midDb: -2, highDb: 2 },
    master: { gain: 1.1, punch: 0.6, warmth: 0.2, limiterCeilingDb: -1.0, targetLufs: -14, vocalPocket: true },
  },
  podcast: {
    labelEn: "Clean Voice",
    labelKm: "សំឡេងនិយាយស្អាត",
    descEn: "Tight booth clarity, -16 LUFS",
    vocal: { volume: 1.1, pan: 0, lowDb: 1, midDb: 2.5, highDb: 3, highpassHz: 120, deEsser: 0.45, compAmount: 0.65, reverbWet: 0, reverbSpace: "booth", delayWet: 0 },
    beat: { volume: 0.65, pan: 0, lowDb: -2, midDb: -4, highDb: -1 },
    master: { gain: 1.05, punch: 0.5, warmth: 0.1, limiterCeilingDb: -1.0, targetLufs: -16, vocalPocket: true },
  },
  flat: {
    labelEn: "Flat / Reset",
    labelKm: "លំនាំដើម",
    descEn: "Bypass all preset coloration",
    vocal: { volume: 1.0, pan: 0, lowDb: 0, midDb: 0, highDb: 0, highpassHz: 20, deEsser: 0, compAmount: 0, reverbWet: 0, reverbSpace: "room", delayWet: 0 },
    beat: { volume: 1.0, pan: 0, lowDb: 0, midDb: 0, highDb: 0, highpassHz: 20, deEsser: 0, compAmount: 0, reverbWet: 0, reverbSpace: "room", delayWet: 0 },
    master: { gain: 1.0, punch: 0, warmth: 0, limiterCeilingDb: -1.0, targetLufs: -14, vocalPocket: false },
  },
};

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

function fmtPan(pan: number): string {
  if (Math.abs(pan) < 0.03) return "C";
  const pct = Math.round(Math.abs(pan) * 50);
  return pan < 0 ? `L${pct}` : `R${pct}`;
}

type AdvancedRenderer = () => Promise<{ blob: Blob; baseName: string }>;

export default function MixingMasteringPage() {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");
  const searchString = searchParams.toString();
  const isKm = locale === "km";

  const [vocalFile, setVocalFile] = useState<File | null>(null);
  const [beatFile, setBeatFile] = useState<File | null>(null);
  const [vocalBuffer, setVocalBuffer] = useState<AudioBuffer | null>(null);
  const [beatBuffer, setBeatBuffer] = useState<AudioBuffer | null>(null);
  const [decoding, setDecoding] = useState(false);

  const [vocalCfg, setVocalCfg] = useState<ChannelSettings>(DEFAULT_VOCAL);
  const [beatCfg, setBeatCfg] = useState<ChannelSettings>(DEFAULT_BEAT);
  const [masterCfg, setMasterCfg] = useState<MasterSettings>(DEFAULT_MASTER);
  const [activePreset, setActivePreset] = useState<PresetKey>("ballad");
  const [bypass, setBypass] = useState(false);
  const [studioMode, setStudioMode] = useState<"simple" | "advanced">("simple");
  const [advancedHasAudio, setAdvancedHasAudio] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [meterL, setMeterL] = useState(0);
  const [meterR, setMeterR] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(() => Array.from({ length: 20 }, () => 0.08));
  const [exporting, setExporting] = useState(false);
  const [savingLib, setSavingLib] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const startWallRef = useRef(0);
  const startOffsetRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const advancedRendererRef = useRef<AdvancedRenderer | null>(null);
  const advancedTransportToggleRef = useRef<(() => void) | null>(null);
  const simpleTransportToggleRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const isStudio = modeParam === "studio" || modeParam === "advanced";
    const resolvedMode = isStudio ? "advanced" : "simple";
    const canonicalModeParam = isStudio ? "studio" : "simple";
    setStudioMode(resolvedMode);
    if (modeParam !== canonicalModeParam) {
      const params = new URLSearchParams(searchString);
      params.set("mode", canonicalModeParam);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  }, [modeParam, pathname, router, searchString]);

  const changeStudioMode = (mode: "simple" | "advanced") => {
    if (studioMode === "simple" && isPlaying && ctxRef.current) {
      const position = Math.min(
        totalDuration,
        ctxRef.current.currentTime - startWallRef.current + startOffsetRef.current
      );
      startOffsetRef.current = position;
      setCurrentTime(position);
      stopPlayback(false);
    }
    setStudioMode(mode);
    const params = new URLSearchParams(searchString);
    params.set("mode", mode === "advanced" ? "studio" : "simple");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const totalDuration = Math.max(vocalBuffer?.duration || 0, beatBuffer?.duration || 0);

  const presetOptions = useMemo<StudioSelectOption[]>(
    () =>
      (Object.keys(PRESETS) as PresetKey[]).map((key) => ({
        value: key,
        label: isKm ? PRESETS[key].labelKm : PRESETS[key].labelEn,
      })),
    [isKm]
  );

  const lufsOptions = useMemo<StudioSelectOption[]>(
    () => [
      { value: "-14", label: "-14 LUFS · Spotify / YT" },
      { value: "-11", label: "-11 LUFS · Club / Loud" },
      { value: "-9", label: "-9 LUFS · Max Loud" },
      { value: "-16", label: "-16 LUFS · Podcast" },
    ],
    []
  );

  const reverbSpaceOptions = useMemo<StudioSelectOption[]>(
    () =>
      (Object.keys(REVERB_SPACES) as ReverbSpace[]).map((key) => ({
        value: key,
        label: isKm ? REVERB_SPACES[key].labelKm : REVERB_SPACES[key].labelEn,
      })),
    [isKm]
  );

  const ensureCtx = useCallback(() => {
    if (!ctxRef.current) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new AC();
    }
    if (ctxRef.current.state === "suspended") {
      void ctxRef.current.resume();
    }
    return ctxRef.current;
  }, []);

  const stopPlayback = useCallback((resetOffset = false) => {
    sourcesRef.current.forEach((s) => {
      try {
        s.stop();
        s.disconnect();
      } catch {
        // ignore
      }
    });
    sourcesRef.current = [];
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsPlaying(false);
    setMeterL(0);
    setMeterR(0);
    setWaveform(Array.from({ length: 20 }, () => 0.08));
    if (resetOffset) {
      startOffsetRef.current = 0;
      setCurrentTime(0);
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback(true);
      if (ctxRef.current) {
        void ctxRef.current.close();
      }
    };
  }, [stopPlayback]);

  const loadAudioFile = async (file: File, target: "vocal" | "beat") => {
    stopPlayback(true);
    setDecoding(true);
    try {
      const ctx = ensureCtx();
      const arr = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      if (target === "vocal") {
        setVocalFile(file);
        setVocalBuffer(decoded);
      } else {
        setBeatFile(file);
        setBeatBuffer(decoded);
      }
      pushToast(isKm ? `បានផ្ទុក ${file.name}` : `Loaded ${file.name}`, "success");
    } catch {
      pushToast(isKm ? "មិនអាចអានឯកសារសំឡេងនេះបានទេ" : "Unable to decode audio file.", "error");
    } finally {
      setDecoding(false);
    }
  };

  const buildGraph = useCallback(
    (
      ctx: BaseAudioContext,
      vBuf: AudioBuffer | null,
      bBuf: AudioBuffer | null,
      offsetSec: number,
      destination: AudioNode,
      analyser?: AnalyserNode
    ) => {
      const masterGain = connectMasterBus(ctx, masterCfg, destination, bypass, analyser);
      const anySolo = (vBuf && vocalCfg.solo) || (bBuf && beatCfg.solo);
      const created: AudioBufferSourceNode[] = [];
      if (vBuf) {
        created.push(
          connectMixerChannel(ctx, vBuf, vocalCfg, {
            destination: masterGain,
            isVocal: true,
            hasVocal: Boolean(vBuf),
            vocalPocket: masterCfg.vocalPocket,
            bypass,
            anySolo: Boolean(anySolo),
            start: { offset: Math.min(offsetSec, Math.max(0, vBuf.duration - 0.05)) },
          })
        );
      }
      if (bBuf) {
        created.push(
          connectMixerChannel(ctx, bBuf, beatCfg, {
            destination: masterGain,
            hasVocal: Boolean(vBuf),
            vocalPocket: masterCfg.vocalPocket,
            bypass,
            anySolo: Boolean(anySolo),
            start: { offset: Math.min(offsetSec, Math.max(0, bBuf.duration - 0.05)) },
          })
        );
      }
      return created;
    },
    [beatCfg, bypass, masterCfg, vocalCfg]
  );

  const startPlayback = useCallback(
    (offsetSec = startOffsetRef.current) => {
      if (!vocalBuffer && !beatBuffer) return;
      stopPlayback(false);
      const ctx = ensureCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;

      const clamped = Math.max(0, Math.min(offsetSec, Math.max(0, totalDuration - 0.05)));
      startOffsetRef.current = clamped;
      startWallRef.current = ctx.currentTime;

      const nodes = buildGraph(ctx, vocalBuffer, beatBuffer, clamped, ctx.destination, analyser);
      sourcesRef.current = nodes;
      setIsPlaying(true);

      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!ctxRef.current) return;
        const elapsed = ctxRef.current.currentTime - startWallRef.current + startOffsetRef.current;
        if (elapsed >= totalDuration) {
          stopPlayback(true);
          return;
        }
        setCurrentTime(elapsed);
        analyser.getByteTimeDomainData(dataArr);
        let peakA = 0;
        let peakB = 0;
        for (let i = 0; i < dataArr.length; i++) {
          const v = Math.abs(dataArr[i] - 128) / 128;
          if (i % 2 === 0) {
            if (v > peakA) peakA = v;
          } else if (v > peakB) {
            peakB = v;
          }
        }
        setMeterL(Math.min(100, Math.round(peakA * 140)));
        setMeterR(Math.min(100, Math.round(peakB * 140)));
        const points = Array.from({ length: 20 }, (_, index) => {
          const start = Math.floor((index / 20) * dataArr.length);
          const end = Math.max(start + 1, Math.floor(((index + 1) / 20) * dataArr.length));
          let peak = 0;
          for (let sample = start; sample < end; sample += 1) {
            peak = Math.max(peak, Math.abs(dataArr[sample] - 128) / 128);
          }
          return Math.max(0.08, peak);
        });
        setWaveform(points);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [beatBuffer, buildGraph, ensureCtx, stopPlayback, totalDuration, vocalBuffer]
  );

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      if (ctxRef.current) {
        startOffsetRef.current = Math.min(totalDuration, ctxRef.current.currentTime - startWallRef.current + startOffsetRef.current);
      }
      stopPlayback(false);
    } else {
      startPlayback(startOffsetRef.current);
    }
  }, [isPlaying, startPlayback, stopPlayback, totalDuration]);
  useEffect(() => {
    simpleTransportToggleRef.current = togglePlay;
  }, [togglePlay]);

  useEffect(() => {
    const handleSpacebar = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement && (
        target.isContentEditable ||
        target.closest("button, a, input, textarea, select, [role='button'], [role='slider']")
      )) {
        return;
      }
      event.preventDefault();
      if (studioMode === "advanced") advancedTransportToggleRef.current?.();
      else simpleTransportToggleRef.current();
    };
    window.addEventListener("keydown", handleSpacebar);
    return () => window.removeEventListener("keydown", handleSpacebar);
  }, [studioMode]);

  const applyPreset = (key: PresetKey) => {
    const p = PRESETS[key];
    setActivePreset(key);
    setVocalCfg((prev) => ({ ...prev, ...p.vocal }));
    setBeatCfg((prev) => ({ ...prev, ...p.beat }));
    setMasterCfg((prev) => ({ ...prev, ...p.master }));
  };

  const renderMasterWav = async (): Promise<Blob> => {
    const sampleRate = vocalBuffer?.sampleRate || beatBuffer?.sampleRate || 44100;
    const length = Math.max(1, Math.ceil(totalDuration * sampleRate));
    const offCtx = new OfflineAudioContext(2, length, sampleRate);
    buildGraph(offCtx, vocalBuffer, beatBuffer, 0, offCtx.destination);
    const rendered = await offCtx.startRendering();
    return encodeAudioBufferToWav(rendered);
  };

  const renderCurrentWav = async (): Promise<{ blob: Blob; baseName: string }> => {
    if (studioMode === "advanced") {
      if (!advancedRendererRef.current) {
        throw new Error("Advanced project is not ready to render.");
      }
      return advancedRendererRef.current();
    }
    const blob = await renderMasterWav();
    const baseName = (vocalFile?.name || beatFile?.name || "musickh-master").replace(/\.[^.]+$/, "");
    return { blob, baseName };
  };

  const handleExportWav = async () => {
    if (!activeHasAudio) return;
    setExporting(true);
    try {
      const { blob: wavBlob, baseName } = await renderCurrentWav();
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${baseName}-master-${masterCfg.targetLufs}LUFS.wav`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast(isKm ? "បានទាញយក Master WAV រួចរាល់" : "Master WAV exported.", "success");
    } catch {
      pushToast(isKm ? "បរាជ័យក្នុងការ Export WAV" : "WAV export failed.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleSaveToLibrary = async () => {
    if (!activeHasAudio) return;
    setSavingLib(true);
    try {
      const { blob: wavBlob, baseName } = await renderCurrentWav();
      const fd = new FormData();
      fd.append("file", wavBlob, `${baseName}-master.wav`);
      fd.append("title", `${baseName} (Mastered)`);
      fd.append("source_type", "mix_master");
      await apiFetch("/library/files/upload", { method: "POST", body: fd });
      pushToast(isKm ? "បានរក្សាទុកចូល My Songs" : "Saved to My Songs.", "success");
    } catch {
      pushToast(isKm ? "មិនអាចរក្សាទុកចូល Library បានទេ" : "Could not save to library.", "error");
    } finally {
      setSavingLib(false);
    }
  };

  const handleAdvancedRendererChange = useCallback((renderer: AdvancedRenderer | null) => {
    advancedRendererRef.current = renderer;
  }, []);
  const handleAdvancedHasAudioChange = useCallback((available: boolean) => {
    setAdvancedHasAudio(available);
  }, []);
  const handleAdvancedTransportToggleChange = useCallback((toggle: (() => void) | null) => {
    advancedTransportToggleRef.current = toggle;
  }, []);
  const handleAdvancedPlayheadChange = useCallback((time: number) => {
    startOffsetRef.current = time;
    setCurrentTime(time);
  }, []);
  const handleAdvancedError = useCallback((message: string) => {
    pushToast(message, "error");
  }, [pushToast]);

  const hasAudio = Boolean(vocalBuffer || beatBuffer);
  const activeHasAudio = hasAudio || (studioMode === "advanced" && advancedHasAudio);

  return (
    <AppShell>
      <div className="w-full space-y-3">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] pb-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-sm font-semibold text-white">
              <span className="h-6 w-6 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#C084FC] inline-flex items-center justify-center shrink-0">
                <Sliders className="h-3.5 w-3.5" />
              </span>
              <span>{isKm ? "ស្ទូឌីយោលាយ និងសម្រួលសំឡេង" : "Mixing & Mastering Studio"}</span>
            </h1>
            <p className="mt-1 text-[11px] text-slate-400">
              {isKm ? "កុងសូល Dual-bus និងកន្លែងធ្វើការ DAW បែប FL Studio" : "Dual-bus console & FL Studio-style DAW workspace"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex h-9 shrink-0 items-center rounded-lg border border-white/[0.08] bg-black/20 p-0.5">
              <button
                type="button"
                onClick={() => changeStudioMode("simple")}
                aria-pressed={studioMode === "simple"}
                className={`inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-md px-3 text-[11px] leading-none transition-colors ${studioMode === "simple" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}
              >
                {isKm ? "ងាយស្រួល" : "Simple"}
              </button>
              <button
                type="button"
                onClick={() => changeStudioMode("advanced")}
                aria-pressed={studioMode === "advanced"}
                className={`inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-md px-3 text-[11px] leading-none transition-colors ${studioMode === "advanced" ? "bg-violet-500/25 text-violet-200" : "text-slate-400 hover:text-white"}`}
              >
                {isKm ? "ស្ទូឌីយោ" : "Studio"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setBypass((v) => !v)}
              disabled={!activeHasAudio}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-[11px] font-medium leading-none transition-colors disabled:opacity-40 ${
                bypass
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                  : "border-white/[0.08] bg-white/[0.02] text-slate-300 hover:text-white"
              }`}
              title="Compare Mastered (B) and Bypass (A)"
            >
              <Headphones className="h-3.5 w-3.5 shrink-0" />
              <span>{bypass ? (isKm ? "ដើម (A)" : "Bypass (A)") : isKm ? "សម្រួលរួច (B)" : "Mastered (B)"}</span>
            </button>

            <button
              type="button"
              onClick={handleExportWav}
              disabled={!activeHasAudio || exporting}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 text-[11px] font-medium leading-none text-white transition-colors hover:bg-white/[0.08] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 shrink-0 text-[#C084FC]" />
              <span>{exporting ? (isKm ? "កំពុងបង្កើត..." : "Rendering...") : isKm ? "នាំចេញ WAV" : "Export WAV"}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveToLibrary}
              disabled={!activeHasAudio || savingLib}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 text-[11px] font-medium leading-none text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5 shrink-0" />
              <span>{savingLib ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុក" : "Save"}</span>
            </button>
          </div>
        </div>

        {studioMode === "simple" && (
        <>
        {/* Cardless Transport + Peak Meter + Preset Dropdown */}
        <div className="pb-2.5 border-b border-white/[0.06] flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={togglePlay}
              disabled={!hasAudio || decoding}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-40"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? "Pause Mix" : "Play Mix"}
            </button>
            <button
              type="button"
              onClick={() => stopPlayback(true)}
              disabled={!hasAudio}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-slate-300 transition hover:text-white disabled:opacity-40"
              aria-label="Stop playback"
            >
              <Square className="h-3.5 w-3.5" />
            </button>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-400">
              {fmtTime(currentTime)} / {fmtTime(totalDuration)}
            </span>
            <div className="flex-1 min-w-[120px]">
              <StudioSlider
                value={currentTime}
                min={0}
                max={Math.max(1, totalDuration)}
                step={0.1}
                disabled={!hasAudio}
                accent="purple"
                ariaLabel="Timeline Scrubber"
                onChange={(next) => {
                  startOffsetRef.current = next;
                  setCurrentTime(next);
                  if (isPlaying) startPlayback(next);
                }}
              />
            </div>

            {/* Dual L/R Peak Meter */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <div aria-label="Live waveform" className="flex h-7 w-16 items-center gap-0.5">
                {waveform.map((amplitude, index) => (
                  <span
                    key={`wave-${index}`}
                    className="w-0.5 rounded-full bg-violet-400/80"
                    style={{ height: `${Math.max(3, Math.round(amplitude * 24))}px` }}
                  />
                ))}
              </div>
              <Activity className="h-3.5 w-3.5 text-[#C084FC]" />
              <div className="space-y-1">
                <div className="w-20 h-1 rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      meterL > 88 ? "bg-rose-500" : meterL > 65 ? "bg-amber-400" : "bg-emerald-400"
                    }`}
                    style={{ width: `${meterL}%` }}
                  />
                </div>
                <div className="w-20 h-1 rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      meterR > 88 ? "bg-rose-500" : meterR > 65 ? "bg-amber-400" : "bg-emerald-400"
                    }`}
                    style={{ width: `${meterR}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              {isKm ? "Preset:" : "Mix Preset:"}
            </span>
            <StudioSelect
              value={activePreset}
              onChange={(v) => applyPreset(v as PresetKey)}
              options={presetOptions}
              icon={<Sparkles className="h-3.5 w-3.5" />}
              triggerClassName="h-9 text-[11px]"
              minMenuWidth={0}
            />
          </div>
        </div>

        {/* 3-Column Cardless Open Studio Console */}
        <div className="grid lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
          {/* CH 1: VOCAL / LEAD */}
          <div className="py-3 lg:py-0 lg:pr-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Mic2 className="h-3.5 w-3.5 text-[#C084FC] shrink-0" />
                <span className="text-xs font-semibold text-white truncate">
                  {isKm ? "CH 1 · សំឡេងច្រៀង (Vocal)" : "CH 1 · Vocal / Lead"}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setVocalCfg((c) => ({ ...c, muted: !c.muted }))}
                  className={`h-6 w-6 rounded text-[10px] font-bold border transition-colors ${
                    vocalCfg.muted ? "bg-rose-500/20 border-rose-500/40 text-rose-300" : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white"
                  }`}
                >
                  M
                </button>
                <button
                  type="button"
                  onClick={() => setVocalCfg((c) => ({ ...c, solo: !c.solo }))}
                  className={`h-6 w-6 rounded text-[10px] font-bold border transition-colors ${
                    vocalCfg.solo ? "bg-amber-500/20 border-amber-500/40 text-amber-300" : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white"
                  }`}
                >
                  S
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-lg border border-dashed border-white/[0.14] bg-white/[0.02] px-3 py-2.5 cursor-pointer hover:border-white/[0.26] hover:bg-white/[0.04] transition-colors">
              <Upload className="h-3.5 w-3.5 text-[#C084FC] shrink-0" />
              <span className="text-[11px] text-slate-300 truncate">
                {vocalFile ? vocalFile.name : isKm ? "ទម្លាក់ ឬជ្រើសរើស Vocal stem" : "Drop Vocal / Lead stem"}
              </span>
              <input
                type="file"
                accept=".wav,.mp3,.flac,.ogg,.m4a,.aac"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void loadAudioFile(f, "vocal");
                }}
              />
            </label>

            <div className="space-y-3 text-[11px]">
              <div className="grid grid-cols-[1fr_108px] gap-3">
                <div>
                  <div className="flex justify-between text-slate-300 mb-0.5">
                    <span>{isKm ? "កម្រិតសំឡេង" : "Volume"}</span>
                    <span className="text-[#C084FC] font-medium tabular-nums">{Math.round(vocalCfg.volume * 100)}%</span>
                  </div>
                  <StudioSlider
                    value={vocalCfg.volume}
                    min={0}
                    max={1.5}
                    step={0.01}
                    defaultValue={DEFAULT_VOCAL.volume}
                    accent="purple"
                    onChange={(v) => setVocalCfg((c) => ({ ...c, volume: v }))}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-300 mb-0.5">
                    <span>{isKm ? "ឆ្វេង-ស្ដាំ" : "Pan"}</span>
                    <span className="text-[#C084FC] font-medium tabular-nums">{fmtPan(vocalCfg.pan)}</span>
                  </div>
                  <StudioSlider
                    value={vocalCfg.pan}
                    min={-1}
                    max={1}
                    step={0.02}
                    defaultValue={0}
                    accent="purple"
                    onChange={(v) => setVocalCfg((c) => ({ ...c, pan: v }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-1 border-t border-white/[0.05]">
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                    <span>Low 100</span>
                    <span className="text-slate-200 tabular-nums">{vocalCfg.lowDb > 0 ? `+${vocalCfg.lowDb}` : vocalCfg.lowDb}dB</span>
                  </div>
                  <StudioSlider
                    value={vocalCfg.lowDb}
                    min={-12}
                    max={12}
                    step={0.5}
                    defaultValue={DEFAULT_VOCAL.lowDb}
                    accent="purple"
                    onChange={(v) => setVocalCfg((c) => ({ ...c, lowDb: v }))}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                    <span>Mid 2.5k</span>
                    <span className="text-slate-200 tabular-nums">{vocalCfg.midDb > 0 ? `+${vocalCfg.midDb}` : vocalCfg.midDb}dB</span>
                  </div>
                  <StudioSlider
                    value={vocalCfg.midDb}
                    min={-12}
                    max={12}
                    step={0.5}
                    defaultValue={DEFAULT_VOCAL.midDb}
                    accent="purple"
                    onChange={(v) => setVocalCfg((c) => ({ ...c, midDb: v }))}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                    <span>High 8k</span>
                    <span className="text-slate-200 tabular-nums">{vocalCfg.highDb > 0 ? `+${vocalCfg.highDb}` : vocalCfg.highDb}dB</span>
                  </div>
                  <StudioSlider
                    value={vocalCfg.highDb}
                    min={-12}
                    max={12}
                    step={0.5}
                    defaultValue={DEFAULT_VOCAL.highDb}
                    accent="purple"
                    onChange={(v) => setVocalCfg((c) => ({ ...c, highDb: v }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-slate-400 mb-0.5">
                    <span>{isKm ? "កាត់សំឡេងរញ៉េរញ៉ៃ" : "De-Mud HPF"}</span>
                    <span className="text-slate-200 tabular-nums">{vocalCfg.highpassHz}Hz</span>
                  </div>
                  <StudioSlider
                    value={vocalCfg.highpassHz}
                    min={20}
                    max={200}
                    step={5}
                    defaultValue={DEFAULT_VOCAL.highpassHz}
                    accent="purple"
                    onChange={(v) => setVocalCfg((c) => ({ ...c, highpassHz: v }))}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-400 mb-0.5">
                    <span>{isKm ? "កាត់សំឡេង S (6.5k)" : "De-Esser (6.5k)"}</span>
                    <span className="text-slate-200 tabular-nums">{Math.round(vocalCfg.deEsser * 100)}%</span>
                  </div>
                  <StudioSlider
                    value={vocalCfg.deEsser}
                    min={0}
                    max={1}
                    step={0.05}
                    defaultValue={DEFAULT_VOCAL.deEsser}
                    accent="purple"
                    onChange={(v) => setVocalCfg((c) => ({ ...c, deEsser: v }))}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-0.5">
                  <span>{isKm ? "បង្ហាប់សំឡេងច្រៀង" : "Vocal Compressor"}</span>
                  <span className="text-slate-200 tabular-nums">{Math.round(vocalCfg.compAmount * 100)}%</span>
                </div>
                <StudioSlider
                  value={vocalCfg.compAmount}
                  min={0}
                  max={1}
                  step={0.05}
                  defaultValue={DEFAULT_VOCAL.compAmount}
                  accent="purple"
                  onChange={(v) => setVocalCfg((c) => ({ ...c, compAmount: v }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 items-end pt-1 border-t border-white/[0.05]">
                <div>
                  <div className="flex justify-between text-slate-400 mb-0.5">
                    <span>{isKm ? "សំឡេងអេកូ (Reverb)" : "Studio Reverb"}</span>
                    <span className="text-slate-200 tabular-nums">{Math.round(vocalCfg.reverbWet * 100)}%</span>
                  </div>
                  <StudioSlider
                    value={vocalCfg.reverbWet}
                    min={0}
                    max={0.7}
                    step={0.02}
                    defaultValue={DEFAULT_VOCAL.reverbWet}
                    accent="purple"
                    onChange={(v) => setVocalCfg((c) => ({ ...c, reverbWet: v }))}
                  />
                </div>
                <StudioSelect
                  value={vocalCfg.reverbSpace}
                  onChange={(v) => setVocalCfg((c) => ({ ...c, reverbSpace: v as ReverbSpace }))}
                  options={reverbSpaceOptions}
                  triggerClassName="h-7 text-[11px]"
                  minMenuWidth={0}
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-0.5">
                  <span>Echo / Delay ({vocalCfg.delayMs}ms)</span>
                  <span className="text-slate-200 tabular-nums">{Math.round(vocalCfg.delayWet * 100)}%</span>
                </div>
                <StudioSlider
                  value={vocalCfg.delayWet}
                  min={0}
                  max={0.45}
                  step={0.02}
                  defaultValue={DEFAULT_VOCAL.delayWet}
                  accent="purple"
                  onChange={(v) => setVocalCfg((c) => ({ ...c, delayWet: v }))}
                />
              </div>
            </div>
          </div>

          {/* CH 2: BEAT / INSTRUMENTAL */}
          <div className="py-3 lg:py-0 lg:px-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Music2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span className="text-xs font-semibold text-white truncate">
                  {isKm ? "CH 2 · ភ្លេង (Beat / Full)" : "CH 2 · Beat / Full Track"}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setBeatCfg((c) => ({ ...c, muted: !c.muted }))}
                  className={`h-6 w-6 rounded text-[10px] font-bold border transition-colors ${
                    beatCfg.muted ? "bg-rose-500/20 border-rose-500/40 text-rose-300" : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white"
                  }`}
                >
                  M
                </button>
                <button
                  type="button"
                  onClick={() => setBeatCfg((c) => ({ ...c, solo: !c.solo }))}
                  className={`h-6 w-6 rounded text-[10px] font-bold border transition-colors ${
                    beatCfg.solo ? "bg-amber-500/20 border-amber-500/40 text-amber-300" : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white"
                  }`}
                >
                  S
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-lg border border-dashed border-white/[0.14] bg-white/[0.02] px-3 py-2.5 cursor-pointer hover:border-white/[0.26] hover:bg-white/[0.04] transition-colors">
              <Upload className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="text-[11px] text-slate-300 truncate">
                {beatFile ? beatFile.name : isKm ? "ទម្លាក់ Beat ឬបទចម្រៀងពេញ" : "Drop Beat / Instrumental (or full song)"}
              </span>
              <input
                type="file"
                accept=".wav,.mp3,.flac,.ogg,.m4a,.aac"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void loadAudioFile(f, "beat");
                }}
              />
            </label>

            <div className="space-y-3 text-[11px]">
              <div className="grid grid-cols-[1fr_108px] gap-3">
                <div>
                  <div className="flex justify-between text-slate-300 mb-0.5">
                    <span>{isKm ? "កម្រិតសំឡេង" : "Volume"}</span>
                    <span className="text-emerald-400 font-medium tabular-nums">{Math.round(beatCfg.volume * 100)}%</span>
                  </div>
                  <StudioSlider
                    value={beatCfg.volume}
                    min={0}
                    max={1.5}
                    step={0.01}
                    defaultValue={DEFAULT_BEAT.volume}
                    accent="emerald"
                    onChange={(v) => setBeatCfg((c) => ({ ...c, volume: v }))}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-300 mb-0.5">
                    <span>{isKm ? "ឆ្វេង-ស្ដាំ" : "Pan"}</span>
                    <span className="text-emerald-400 font-medium tabular-nums">{fmtPan(beatCfg.pan)}</span>
                  </div>
                  <StudioSlider
                    value={beatCfg.pan}
                    min={-1}
                    max={1}
                    step={0.02}
                    defaultValue={0}
                    accent="emerald"
                    onChange={(v) => setBeatCfg((c) => ({ ...c, pan: v }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-1 border-t border-white/[0.05]">
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                    <span>Bass 100</span>
                    <span className="text-slate-200 tabular-nums">{beatCfg.lowDb > 0 ? `+${beatCfg.lowDb}` : beatCfg.lowDb}dB</span>
                  </div>
                  <StudioSlider
                    value={beatCfg.lowDb}
                    min={-12}
                    max={12}
                    step={0.5}
                    defaultValue={DEFAULT_BEAT.lowDb}
                    accent="emerald"
                    onChange={(v) => setBeatCfg((c) => ({ ...c, lowDb: v }))}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                    <span>Mid 2.5k</span>
                    <span className="text-slate-200 tabular-nums">{beatCfg.midDb > 0 ? `+${beatCfg.midDb}` : beatCfg.midDb}dB</span>
                  </div>
                  <StudioSlider
                    value={beatCfg.midDb}
                    min={-12}
                    max={12}
                    step={0.5}
                    defaultValue={DEFAULT_BEAT.midDb}
                    accent="emerald"
                    onChange={(v) => setBeatCfg((c) => ({ ...c, midDb: v }))}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                    <span>Air 8k</span>
                    <span className="text-slate-200 tabular-nums">{beatCfg.highDb > 0 ? `+${beatCfg.highDb}` : beatCfg.highDb}dB</span>
                  </div>
                  <StudioSlider
                    value={beatCfg.highDb}
                    min={-12}
                    max={12}
                    step={0.5}
                    defaultValue={DEFAULT_BEAT.highDb}
                    accent="emerald"
                    onChange={(v) => setBeatCfg((c) => ({ ...c, highDb: v }))}
                  />
                </div>
              </div>

              <label className="flex items-center justify-between gap-2 py-2 border-y border-white/[0.05] cursor-pointer">
                <div>
                  <div className="font-medium text-slate-200">
                    {isKm ? "បើកប្រហោង Vocal (-2.5dB @ 2.5kHz)" : "Auto Vocal Pocket (-2.5dB @ 2.5kHz)"}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {isKm ? "កាត់ Mid លើ Beat ដើម្បីឱ្យសំឡេងច្រៀងច្បាស់" : "Carves space in the beat so vocals sit cleanly on top"}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={masterCfg.vocalPocket}
                  onChange={(e) => setMasterCfg((m) => ({ ...m, vocalPocket: e.target.checked }))}
                  className="h-4 w-4 accent-[#10B981] rounded cursor-pointer"
                />
              </label>

              <div>
                <div className="flex justify-between text-slate-400 mb-0.5">
                  <span>{isKm ? "បង្ហាប់ភ្លេង" : "Beat Glue Compressor"}</span>
                  <span className="text-slate-200 tabular-nums">{Math.round(beatCfg.compAmount * 100)}%</span>
                </div>
                <StudioSlider
                  value={beatCfg.compAmount}
                  min={0}
                  max={1}
                  step={0.05}
                  defaultValue={DEFAULT_BEAT.compAmount}
                  accent="emerald"
                  onChange={(v) => setBeatCfg((c) => ({ ...c, compAmount: v }))}
                />
              </div>
            </div>
          </div>

          {/* MASTER BUS */}
          <div className="py-3 lg:py-0 lg:pl-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-xs font-semibold text-white">
                  {isKm ? "Master Bus · លំនឹង & Limiter" : "Master Bus · Loudness & Limiter"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMasterCfg(DEFAULT_MASTER)}
                className="inline-flex h-6 items-center gap-1 rounded border border-white/[0.08] bg-white/[0.02] px-2 text-[10px] text-slate-300 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            <div className="space-y-3 text-[11px]">
              <StudioSelect
                label={isKm ? "កម្រិតស្តង់ដារ Streaming" : "Target Streaming Loudness"}
                value={String(masterCfg.targetLufs)}
                onChange={(v) => setMasterCfg((m) => ({ ...m, targetLufs: Number(v) as -14 | -11 | -9 | -16 }))}
                options={lufsOptions}
                icon={<Volume2 className="h-3.5 w-3.5" />}
                minMenuWidth={0}
              />

              <div>
                <div className="flex justify-between text-slate-300 mb-0.5">
                  <span>{isKm ? "កម្លាំងសំឡេងចេញ" : "Master Output Gain"}</span>
                  <span className="text-amber-300 font-medium tabular-nums">{Math.round(masterCfg.gain * 100)}%</span>
                </div>
                <StudioSlider
                  value={masterCfg.gain}
                  min={0.5}
                  max={1.5}
                  step={0.01}
                  defaultValue={DEFAULT_MASTER.gain}
                  accent="amber"
                  onChange={(v) => setMasterCfg((m) => ({ ...m, gain: v }))}
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-0.5">
                  <span>{isKm ? "កម្លាំងបុក" : "Master Bus Punch / Glue"}</span>
                  <span className="text-slate-200 tabular-nums">{Math.round(masterCfg.punch * 100)}%</span>
                </div>
                <StudioSlider
                  value={masterCfg.punch}
                  min={0}
                  max={1}
                  step={0.05}
                  defaultValue={DEFAULT_MASTER.punch}
                  accent="amber"
                  onChange={(v) => setMasterCfg((m) => ({ ...m, punch: v }))}
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-0.5">
                  <span>{isKm ? "ភាពកក់ក្ដៅ" : "Analog Tape Warmth"}</span>
                  <span className="text-slate-200 tabular-nums">{Math.round(masterCfg.warmth * 100)}%</span>
                </div>
                <StudioSlider
                  value={masterCfg.warmth}
                  min={0}
                  max={1}
                  step={0.05}
                  defaultValue={DEFAULT_MASTER.warmth}
                  accent="amber"
                  onChange={(v) => setMasterCfg((m) => ({ ...m, warmth: v }))}
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-0.5">
                  <span>{isKm ? "កម្រិតកំណត់ Limiter" : "True Peak Limiter Ceiling"}</span>
                  <span className="text-amber-300 tabular-nums">{masterCfg.limiterCeilingDb.toFixed(1)} dBTP</span>
                </div>
                <StudioSlider
                  value={masterCfg.limiterCeilingDb}
                  min={-3.0}
                  max={-0.1}
                  step={0.1}
                  defaultValue={DEFAULT_MASTER.limiterCeilingDb}
                  accent="amber"
                  onChange={(v) => setMasterCfg((m) => ({ ...m, limiterCeilingDb: v }))}
                />
              </div>

              <div className="pt-2 border-t border-white/[0.05] flex items-center justify-between text-[10px] text-slate-400">
                <span>Zero-latency Browser DSP · Double-click slider to reset · 44.1 / 48 kHz WAV</span>
              </div>
            </div>
          </div>
        </div>
        </>
        )}
        {studioMode === "advanced" && (
          <AdvancedStudioTimeline
            master={masterCfg}
            setMaster={setMasterCfg}
            vocal={vocalCfg}
            setVocal={setVocalCfg}
            beat={beatCfg}
            setBeat={setBeatCfg}
            bypass={bypass}
            simpleVocalFile={vocalFile}
            simpleBeatFile={beatFile}
            simpleVocalBuffer={vocalBuffer}
            simpleBeatBuffer={beatBuffer}
            initialPlayheadSec={currentTime}
            onLoadSimpleFile={loadAudioFile}
            onRendererChange={handleAdvancedRendererChange}
            onHasAudioChange={handleAdvancedHasAudioChange}
            onTransportToggleChange={handleAdvancedTransportToggleChange}
            onPlayheadChange={handleAdvancedPlayheadChange}
            onError={handleAdvancedError}
          />
        )}
      </div>
    </AppShell>
  );
}
