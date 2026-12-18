"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  Square,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { StudioSlider } from "@/components/StudioSlider";
import { useI18n } from "@/i18n/I18nProvider";
import {
  connectMasterBus,
  connectMixerChannel,
  DEFAULT_BEAT_SETTINGS,
  DEFAULT_CHANNEL_SETTINGS,
  DEFAULT_VOCAL_SETTINGS,
  REVERB_SPACES,
  type ChannelSettings,
  type MasterSettings,
  type ReverbSpace,
} from "@/lib/mixing-mastering-dsp";
import { encodeAudioBufferToWav } from "@/lib/audio-wav-export";
import { EqCurvePreview } from "./EqCurvePreview";
import { LedPeakMeter, type LedPeakMeterHandle } from "./LedPeakMeter";
import { WaveformCanvas } from "./WaveformCanvas";

type SimpleChannel = "vocal" | "beat";

interface StudioClip {
  id: string;
  fileRef: string;
  name: string;
  startSec: number;
  durationSec: number;
  trimStartSec: number;
  trimEndSec: number;
}

interface StudioTrack {
  id: string;
  name: string;
  color: string;
  sourceChannel?: SimpleChannel;
  config: ChannelSettings;
  clips: StudioClip[];
}

interface StoredProject {
  version: number;
  tracks: unknown[];
  snapEnabled?: boolean;
  zoom?: number;
  playheadSec?: number;
  bpm?: number;
  loopEnabled?: boolean;
  loopStartSec?: number;
  loopEndSec?: number;
}

interface DawSnapshot {
  tracks: StudioTrack[];
  master: MasterSettings;
  vocal: ChannelSettings;
  beat: ChannelSettings;
}

type AdvancedRenderer = () => Promise<{ blob: Blob; baseName: string }>;
type TrackUpdate = (current: ChannelSettings) => ChannelSettings;
export type AdvancedMasterSettings = MasterSettings;

const STORAGE_KEY = "musickh:mixing-mastering:advanced-project";
const FILE_DB = "musickh-studio-files";
const TRACK_HEIGHT = 76;
const MAX_HISTORY = 40;
const DEFAULT_MASTER: MasterSettings = {
  gain: 1.05,
  punch: 0.45,
  warmth: 0.2,
  limiterCeilingDb: -1,
  targetLufs: -14,
  vocalPocket: true,
};
const TRACK_COLORS = ["#a78bfa", "#34d399", "#fbbf24", "#22d3ee", "#fb7185", "#60a5fa"];
const LUFS_OPTIONS: StudioSelectOption[] = [
  { value: "-14", label: "-14 LUFS · Spotify / YT" },
  { value: "-11", label: "-11 LUFS · Club / Loud" },
  { value: "-9", label: "-9 LUFS · Max Loud" },
  { value: "-16", label: "-16 LUFS · Podcast" },
];

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function openFileDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(FILE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("files")) request.result.createObjectStore("files");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function putFile(fileRef: string, file: Blob): Promise<void> {
  const db = await openFileDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("files", "readwrite");
    tx.objectStore("files").put(file, fileRef);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function getFile(fileRef: string): Promise<Blob | undefined> {
  const db = await openFileDb();
  const file = await new Promise<Blob | undefined>((resolve, reject) => {
    const tx = db.transaction("files", "readonly");
    const request = tx.objectStore("files").get(fileRef);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return file;
}

function formatLcdTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const minutes = Math.floor(safe / 60).toString().padStart(2, "0");
  const remainder = (safe % 60).toFixed(2).padStart(5, "0");
  return `${minutes}:${remainder}`;
}

function formatPan(pan: number): string {
  if (Math.abs(pan) < 0.03) return "C";
  return `${pan < 0 ? "L" : "R"}${Math.round(Math.abs(pan) * 50)}`;
}

function formatDb(value: number): string {
  if (value <= 0.001) return "-∞ dB";
  return `${(20 * Math.log10(value)).toFixed(1)} dB`;
}

function cloneSnapshot(snapshot: DawSnapshot): DawSnapshot {
  return {
    tracks: snapshot.tracks.map((track) => ({
      ...track,
      config: { ...track.config },
      clips: track.clips.map((clip) => ({ ...clip })),
    })),
    master: { ...snapshot.master },
    vocal: { ...snapshot.vocal },
    beat: { ...snapshot.beat },
  };
}

function createSimpleTrack(
  sourceChannel: SimpleChannel,
  file: File | null,
  buffer: AudioBuffer | null
): StudioTrack {
  const fileRef = `simple-${sourceChannel}`;
  const name = sourceChannel === "vocal" ? "Vocal / Lead" : "Beat / Full Track";
  return {
    id: fileRef,
    name: file?.name.replace(/\.[^.]+$/, "") || name,
    color: sourceChannel === "vocal" ? TRACK_COLORS[0] : TRACK_COLORS[1],
    sourceChannel,
    config: { ...DEFAULT_CHANNEL_SETTINGS },
    clips:
      file && buffer
        ? [
            {
              id: `${fileRef}-clip`,
              fileRef,
              name: file.name,
              startSec: 0,
              durationSec: buffer.duration,
              trimStartSec: 0,
              trimEndSec: buffer.duration,
            },
          ]
        : [],
  };
}

function migrateTrack(value: unknown, insertNumber: number): StudioTrack | null {
  if (!value || typeof value !== "object") return null;
  const old = value as Record<string, unknown>;
  if (old.sourceChannel === "vocal" || old.sourceChannel === "beat") {
    const channel = old.sourceChannel;
    return {
      ...createSimpleTrack(channel, null, null),
      name: typeof old.name === "string" ? old.name : channel === "vocal" ? "Vocal / Lead" : "Beat / Full Track",
    };
  }
  const oldConfig = (old.config && typeof old.config === "object" ? old.config : {}) as Partial<ChannelSettings>;
  const oldEffects = (old.effects && typeof old.effects === "object" ? old.effects : {}) as Partial<ChannelSettings>;
  const oldClips = Array.isArray(old.clips) ? old.clips : [];
  const legacySimpleOnly =
    oldClips.length > 0 &&
    oldClips.every(
      (clip) =>
        Boolean(clip) &&
        typeof clip === "object" &&
        ((clip as Record<string, unknown>).fileRef === "simple-vocal" ||
          (clip as Record<string, unknown>).fileRef === "simple-beat")
    );
  if (legacySimpleOnly) return null;
  const clips = oldClips
    .filter((clip): clip is Record<string, unknown> => Boolean(clip) && typeof clip === "object")
    .filter((clip) => clip.fileRef !== "simple-vocal" && clip.fileRef !== "simple-beat")
    .map((clip) => {
      const duration = Number(clip.durationSec) || 0;
      return {
        id: typeof clip.id === "string" ? clip.id : uid("clip"),
        fileRef: typeof clip.fileRef === "string" ? clip.fileRef : "",
        name: typeof clip.name === "string" ? clip.name : "Audio clip",
        startSec: Math.max(0, Number(clip.startSec) || 0),
        durationSec: duration,
        trimStartSec: Math.max(0, Number(clip.trimStartSec) || 0),
        trimEndSec: Math.min(duration, Number(clip.trimEndSec) || duration),
      };
    })
    .filter((clip) => clip.fileRef);
  const legacyVolume = Number(old.volume);
  const legacyPan = Number(old.pan);
  const muted = Boolean(old.muted);
  const solo = Boolean(old.solo);
  const configVolume =
    typeof oldConfig.volume === "number" && Number.isFinite(oldConfig.volume)
      ? oldConfig.volume
      : Number.isFinite(legacyVolume)
        ? legacyVolume
        : 1;
  const configPan =
    typeof oldConfig.pan === "number" && Number.isFinite(oldConfig.pan)
      ? oldConfig.pan
      : Number.isFinite(legacyPan)
        ? legacyPan
        : 0;

  const rawName = typeof old.name === "string" ? old.name.trim() : "";
  const normalizedName =
    !rawName || /^Track \d+$/i.test(rawName) || /^Insert \d+$/i.test(rawName)
      ? `Insert ${insertNumber}`
      : rawName;

  return {
    id: typeof old.id === "string" && !old.id.startsWith("simple-") ? old.id : uid("track"),
    name: normalizedName,
    color: typeof old.color === "string" ? old.color : TRACK_COLORS[(insertNumber - 1) % TRACK_COLORS.length],
    config: {
      ...DEFAULT_CHANNEL_SETTINGS,
      ...oldEffects,
      ...oldConfig,
      volume: configVolume,
      pan: configPan,
      muted: oldConfig.muted ?? muted,
      solo: oldConfig.solo ?? solo,
    },
    clips,
  };
}

export function AdvancedStudioTimeline({
  master,
  setMaster,
  vocal,
  setVocal,
  beat,
  setBeat,
  bypass,
  simpleVocalFile,
  simpleBeatFile,
  simpleVocalBuffer,
  simpleBeatBuffer,
  initialPlayheadSec,
  onLoadSimpleFile,
  onRendererChange,
  onHasAudioChange,
  onTransportToggleChange,
  onPlayheadChange,
  onError,
}: {
  master: MasterSettings;
  setMaster: React.Dispatch<React.SetStateAction<MasterSettings>>;
  vocal: ChannelSettings;
  setVocal: React.Dispatch<React.SetStateAction<ChannelSettings>>;
  beat: ChannelSettings;
  setBeat: React.Dispatch<React.SetStateAction<ChannelSettings>>;
  bypass: boolean;
  simpleVocalFile: File | null;
  simpleBeatFile: File | null;
  simpleVocalBuffer: AudioBuffer | null;
  simpleBeatBuffer: AudioBuffer | null;
  initialPlayheadSec: number;
  onLoadSimpleFile: (file: File, target: SimpleChannel) => Promise<void>;
  onRendererChange: (renderer: AdvancedRenderer | null) => void;
  onHasAudioChange: (hasAudio: boolean) => void;
  onTransportToggleChange: (toggle: (() => void) | null) => void;
  onPlayheadChange: (time: number) => void;
  onError: (message: string) => void;
}) {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [tracks, setTracks] = useState<StudioTrack[]>([]);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [zoom, setZoom] = useState(44);
  const [playheadSec, setPlayheadSec] = useState(initialPlayheadSec);
  const [playing, setPlaying] = useState(false);
  const [buffers, setBuffers] = useState<Record<string, AudioBuffer>>({});
  const [initialized, setInitialized] = useState(false);
  const [bpm, setBpm] = useState(100);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopStartSec, setLoopStartSec] = useState(0);
  const [loopEndSec, setLoopEndSec] = useState(8);
  const [selectedChannel, setSelectedChannel] = useState("master");
  const [selectedClip, setSelectedClip] = useState<{ trackId: string; clipId: string } | null>(null);
  const [dragOverTrackId, setDragOverTrackId] = useState<string | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [mixerHeightPct, setMixerHeightPct] = useState(42);
  const [inspectorOpen, setInspectorOpen] = useState(true);

  const dawContainerRef = useRef<HTMLDivElement | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const rafRef = useRef<number | null>(null);
  const playheadRef = useRef(initialPlayheadSec);
  const playingRef = useRef(false);
  const startRef = useRef<(offset?: number) => void>(() => undefined);
  const buffersRef = useRef<Record<string, AudioBuffer>>({});

  // 60fps imperative DOM refs (zero React re-renders during playback)
  const playheadLineRef = useRef<HTMLDivElement | null>(null);
  const lcdTimeRef = useRef<HTMLSpanElement | null>(null);
  const masterPeakDbRef = useRef<HTMLSpanElement | null>(null);
  const masterLufsRef = useRef<HTMLSpanElement | null>(null);
  const meterRefs = useRef<Record<string, LedPeakMeterHandle | null>>({});

  // Undo / Redo history refs
  const pastRef = useRef<DawSnapshot[]>([]);
  const futureRef = useRef<DawSnapshot[]>([]);
  const latestStateRef = useRef<DawSnapshot>({ tracks, master, vocal, beat });
  useEffect(() => {
    latestStateRef.current = { tracks, master, vocal, beat };
  }, [beat, master, tracks, vocal]);

  const reverbOptions = useMemo<StudioSelectOption[]>(
    () =>
      Object.entries(REVERB_SPACES).map(([value, space]) => ({
        value,
        label: isKm ? space.labelKm : space.labelEn,
      })),
    [isKm]
  );

  const pushHistory = useCallback(() => {
    pastRef.current = [...pastRef.current.slice(-(MAX_HISTORY - 1)), cloneSnapshot(latestStateRef.current)];
    futureRef.current = [];
    setCanUndo(true);
    setCanRedo(false);
  }, []);

  const applySnapshot = useCallback(
    (snapshot: DawSnapshot) => {
      setTracks(snapshot.tracks);
      setMaster(snapshot.master);
      setVocal(snapshot.vocal);
      setBeat(snapshot.beat);
    },
    [setBeat, setMaster, setVocal]
  );

  const handleUndo = useCallback(() => {
    const previous = pastRef.current[pastRef.current.length - 1];
    if (!previous) return;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [cloneSnapshot(latestStateRef.current), ...futureRef.current.slice(0, MAX_HISTORY - 1)];
    applySnapshot(previous);
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(true);
  }, [applySnapshot]);

  const handleRedo = useCallback(() => {
    const next = futureRef.current[0];
    if (!next) return;
    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [...pastRef.current.slice(-(MAX_HISTORY - 1)), cloneSnapshot(latestStateRef.current)];
    applySnapshot(next);
    setCanUndo(true);
    setCanRedo(futureRef.current.length > 0);
  }, [applySnapshot]);

  const ensureContext = useCallback(() => {
    if (!ctxRef.current) {
      const AudioContextConstructor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new AudioContextConstructor();
    }
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  const setPlayhead = useCallback(
    (time: number, syncParent = true) => {
      const next = Math.max(0, time);
      playheadRef.current = next;
      if (playheadLineRef.current) {
        playheadLineRef.current.style.left = `${next * zoom}px`;
      }
      if (lcdTimeRef.current) {
        lcdTimeRef.current.textContent = formatLcdTime(next);
      }
      setPlayheadSec(next);
      if (syncParent) onPlayheadChange(next);
    },
    [onPlayheadChange, zoom]
  );

  useEffect(() => {
    buffersRef.current = buffers;
  }, [buffers]);

  useEffect(() => {
    if (initialized) return;
    let restoredTracks: StudioTrack[] = [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StoredProject;
        let customInsertCounter = 3;
        restoredTracks = (parsed.tracks || [])
          .map((track) => {
            const raw = track as Record<string, unknown> | null;
            const isSimple = raw?.sourceChannel === "vocal" || raw?.sourceChannel === "beat";
            const migrated = migrateTrack(track, isSimple ? 1 : customInsertCounter);
            if (migrated && !isSimple) customInsertCounter += 1;
            return migrated;
          })
          .filter((track): track is StudioTrack => Boolean(track));
        setSnapEnabled(parsed.snapEnabled ?? true);
        setZoom(Math.min(120, Math.max(20, parsed.zoom || 44)));
        setBpm(Math.min(240, Math.max(40, Number(parsed.bpm) || 100)));
        setLoopEnabled(Boolean(parsed.loopEnabled));
        setLoopStartSec(Math.max(0, Number(parsed.loopStartSec) || 0));
        setLoopEndSec(Math.max(1, Number(parsed.loopEndSec) || 8));
        const savedPlayhead = Math.max(0, Number(parsed.playheadSec) || 0);
        const restoredPlayhead = initialPlayheadSec > 0 ? initialPlayheadSec : savedPlayhead;
        setPlayheadSec(restoredPlayhead);
        playheadRef.current = restoredPlayhead;
      }
    } catch {
      onError(
        isKm
          ? "មិនអាចស្ដារគម្រោង Studio ដែលបានរក្សាទុកបានទេ"
          : "Saved Studio project could not be restored; starting with the loaded stems."
      );
    }
    const storedVocal = restoredTracks.find((track) => track.sourceChannel === "vocal");
    const storedBeat = restoredTracks.find((track) => track.sourceChannel === "beat");
    setTracks([
      { ...createSimpleTrack("vocal", simpleVocalFile, simpleVocalBuffer), ...(storedVocal ? { name: storedVocal.name } : {}) },
      { ...createSimpleTrack("beat", simpleBeatFile, simpleBeatBuffer), ...(storedBeat ? { name: storedBeat.name } : {}) },
      ...restoredTracks.filter((track) => !track.sourceChannel),
    ]);
    setBuffers({
      ...(simpleVocalBuffer ? { "simple-vocal": simpleVocalBuffer } : {}),
      ...(simpleBeatBuffer ? { "simple-beat": simpleBeatBuffer } : {}),
    });
    setInitialized(true);
  }, [
    initialized,
    initialPlayheadSec,
    isKm,
    onError,
    simpleBeatBuffer,
    simpleBeatFile,
    simpleVocalBuffer,
    simpleVocalFile,
  ]);

  useEffect(() => {
    if (!initialized) return;
    setTracks((current) =>
      current.map((track) => {
        if (track.sourceChannel === "vocal") {
          return { ...createSimpleTrack("vocal", simpleVocalFile, simpleVocalBuffer), name: track.name };
        }
        if (track.sourceChannel === "beat") {
          return { ...createSimpleTrack("beat", simpleBeatFile, simpleBeatBuffer), name: track.name };
        }
        return track;
      })
    );
    setBuffers((current) => {
      const next = { ...current };
      if (simpleVocalBuffer) next["simple-vocal"] = simpleVocalBuffer;
      else delete next["simple-vocal"];
      if (simpleBeatBuffer) next["simple-beat"] = simpleBeatBuffer;
      else delete next["simple-beat"];
      return next;
    });
  }, [initialized, simpleBeatBuffer, simpleBeatFile, simpleVocalBuffer, simpleVocalFile]);

  useEffect(() => {
    if (!initialized) return;
    const state: StoredProject = {
      version: 2,
      tracks,
      snapEnabled,
      zoom,
      playheadSec,
      bpm,
      loopEnabled,
      loopStartSec,
      loopEndSec,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [bpm, initialized, loopEnabled, loopEndSec, loopStartSec, playheadSec, snapEnabled, tracks, zoom]);

  useEffect(() => {
    if (!initialized) return;
    void (async () => {
      try {
        const ctx = ensureContext();
        const next = { ...buffersRef.current };
        for (const track of tracks) {
          for (const clip of track.clips) {
            if (next[clip.fileRef]) continue;
            const blob = await getFile(clip.fileRef);
            if (!blob) {
              onError(`Audio file for “${clip.name}” is unavailable in this browser.`);
              continue;
            }
            next[clip.fileRef] = await ctx.decodeAudioData(await blob.arrayBuffer());
          }
        }
        buffersRef.current = next;
        setBuffers(next);
      } catch {
        onError("Unable to restore one or more Studio audio clips.");
      }
    })();
  }, [ensureContext, initialized, onError, tracks]);

  const trackSettings = useCallback(
    (track: StudioTrack): ChannelSettings => {
      if (track.sourceChannel === "vocal") return vocal;
      if (track.sourceChannel === "beat") return beat;
      return track.config;
    },
    [beat, vocal]
  );

  const duration = useMemo(
    () =>
      tracks
        .flatMap((track) => track.clips)
        .reduce((max, clip) => Math.max(max, clip.startSec + (clip.trimEndSec - clip.trimStartSec)), 0),
    [tracks]
  );
  const timelineDuration = Math.max(60, duration, loopEndSec);
  const timelineWidth = timelineDuration * zoom;
  const beatSeconds = 60 / bpm;
  const barSeconds = beatSeconds * 4;
  const markStride = Math.max(1, Math.ceil(timelineDuration / barSeconds / 110));
  const barMarks = useMemo(
    () =>
      Array.from({ length: Math.ceil(timelineDuration / barSeconds) + 1 }, (_, index) => index).filter(
        (bar) => bar % markStride === 0
      ),
    [barSeconds, markStride, timelineDuration]
  );

  const updateTrack = useCallback((trackId: string, update: (track: StudioTrack) => StudioTrack) => {
    setTracks((current) => current.map((track) => (track.id === trackId ? update(track) : track)));
  }, []);

  const updateSettings = useCallback(
    (track: StudioTrack, update: TrackUpdate, recordHistory = false) => {
      if (recordHistory) pushHistory();
      if (track.sourceChannel === "vocal") {
        setVocal(update);
      } else if (track.sourceChannel === "beat") {
        setBeat(update);
      } else {
        updateTrack(track.id, (current) => ({ ...current, config: update(current.config) }));
      }
    },
    [pushHistory, setBeat, setVocal, updateTrack]
  );

  const resetMeters = useCallback(() => {
    Object.values(meterRefs.current).forEach((handle) => handle?.reset());
    if (masterPeakDbRef.current) masterPeakDbRef.current.textContent = "-∞ dB";
    if (masterLufsRef.current) masterLufsRef.current.textContent = "-∞ LUFS";
  }, []);

  const stop = useCallback(() => {
    sourcesRef.current.forEach((source) => {
      try {
        source.stop();
      } catch {
        // A source may already have reached its end.
      }
    });
    sourcesRef.current = [];
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    playingRef.current = false;
    setPlaying(false);
    setPlayheadSec(playheadRef.current);
    onPlayheadChange(playheadRef.current);
    resetMeters();
  }, [onPlayheadChange, resetMeters]);

  const start = useCallback(
    (offset = playheadRef.current) => {
      const availableTracks = tracks.filter((track) =>
        track.clips.some((clip) => Boolean(buffers[clip.fileRef]))
      );
      if (!availableTracks.length || duration <= 0) return;
      stop();
      const ctx = ensureContext();
      const masterAnalyser = ctx.createAnalyser();
      masterAnalyser.fftSize = 256;
      const masterInput = connectMasterBus(ctx, master, ctx.destination, bypass, masterAnalyser);
      const anySolo = availableTracks.some((track) => trackSettings(track).solo);
      const analyserByTrack = new Map<string, AnalyserNode>();
      const sources: AudioBufferSourceNode[] = [];

      for (const track of availableTracks) {
        const config = trackSettings(track);
        const channelAnalyser = ctx.createAnalyser();
        channelAnalyser.fftSize = 256;
        analyserByTrack.set(track.id, channelAnalyser);
        for (const clip of track.clips) {
          const buffer = buffers[clip.fileRef];
          if (!buffer) continue;
          const clipDuration = clip.trimEndSec - clip.trimStartSec;
          const clipEnd = clip.startSec + clipDuration;
          if (clipEnd <= offset || clip.startSec >= duration) continue;
          const clipOffset = Math.max(0, offset - clip.startSec);
          const sourceOffset = clip.trimStartSec + clipOffset;
          const remaining = clip.trimEndSec - sourceOffset;
          sources.push(
            connectMixerChannel(ctx, buffer, config, {
              destination: masterInput,
              isVocal: track.sourceChannel === "vocal",
              hasVocal: availableTracks.some((item) => item.sourceChannel === "vocal"),
              vocalPocket: master.vocalPocket,
              bypass,
              anySolo,
              analyser: channelAnalyser,
              start: {
                when: ctx.currentTime + Math.max(0, clip.startSec - offset),
                offset: sourceOffset,
                duration: remaining,
              },
            })
          );
        }
      }

      sourcesRef.current = sources;
      playheadRef.current = offset;
      if (playheadLineRef.current) playheadLineRef.current.style.left = `${offset * zoom}px`;
      if (lcdTimeRef.current) lcdTimeRef.current.textContent = formatLcdTime(offset);

      const startedAt = ctx.currentTime;
      const timeDomainData = new Float32Array(masterAnalyser.fftSize);

      const tick = () => {
        const elapsed = offset + (ctx.currentTime - startedAt);
        if (loopEnabled && elapsed >= loopEndSec) {
          startRef.current(loopStartSec);
          return;
        }
        playheadRef.current = elapsed;
        if (playheadLineRef.current) {
          playheadLineRef.current.style.left = `${elapsed * zoom}px`;
        }
        if (lcdTimeRef.current) {
          lcdTimeRef.current.textContent = formatLcdTime(elapsed);
        }

        for (const [trackId, analyser] of analyserByTrack) {
          analyser.getFloatTimeDomainData(timeDomainData);
          let peak = 0;
          for (let i = 0; i < timeDomainData.length; i += 1) {
            const abs = Math.abs(timeDomainData[i]);
            if (abs > peak) peak = abs;
          }
          meterRefs.current[trackId]?.setLevel(peak);
        }

        masterAnalyser.getFloatTimeDomainData(timeDomainData);
        let masterPeak = 0;
        let sumSq = 0;
        for (let i = 0; i < timeDomainData.length; i += 1) {
          const sample = timeDomainData[i];
          const abs = Math.abs(sample);
          if (abs > masterPeak) masterPeak = abs;
          sumSq += sample * sample;
        }
        meterRefs.current.master?.setLevel(masterPeak);

        const rms = Math.sqrt(sumSq / timeDomainData.length);
        const peakDb = masterPeak > 0.0001 ? 20 * Math.log10(masterPeak) : -Infinity;
        const approxLufs = rms > 0.0001 ? 20 * Math.log10(rms) - 0.7 : -Infinity;
        if (masterPeakDbRef.current) {
          masterPeakDbRef.current.textContent = Number.isFinite(peakDb) ? `${peakDb.toFixed(1)} dB` : "-∞ dB";
        }
        if (masterLufsRef.current) {
          masterLufsRef.current.textContent = Number.isFinite(approxLufs) ? `${approxLufs.toFixed(1)} LUFS` : "-∞ LUFS";
        }

        if (elapsed >= duration) {
          stop();
          setPlayhead(0);
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      playingRef.current = true;
      setPlaying(true);
      rafRef.current = requestAnimationFrame(tick);
    },
    [
      buffers,
      bypass,
      duration,
      ensureContext,
      loopEnabled,
      loopEndSec,
      loopStartSec,
      master,
      setPlayhead,
      stop,
      trackSettings,
      tracks,
      zoom,
    ]
  );

  useEffect(() => {
    startRef.current = start;
  }, [start]);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    if (!initialized) return;
    onRendererChange(async () => {
      const availableTracks = tracks.filter((track) =>
        track.clips.some((clip) => Boolean(buffers[clip.fileRef]))
      );
      if (!availableTracks.length || duration <= 0) throw new Error("No playable audio clips are loaded.");
      const sampleRate = Math.max(
        44100,
        ...availableTracks.flatMap((track) =>
          track.clips.map((clip) => buffers[clip.fileRef]?.sampleRate || 44100)
        )
      );
      const offline = new OfflineAudioContext(2, Math.ceil((duration + 2.5) * sampleRate), sampleRate);
      const masterInput = connectMasterBus(offline, master, offline.destination, bypass);
      const anySolo = availableTracks.some((track) => trackSettings(track).solo);
      for (const track of availableTracks) {
        const config = trackSettings(track);
        for (const clip of track.clips) {
          const buffer = buffers[clip.fileRef];
          if (!buffer) continue;
          connectMixerChannel(offline, buffer, config, {
            destination: masterInput,
            isVocal: track.sourceChannel === "vocal",
            hasVocal: availableTracks.some((item) => item.sourceChannel === "vocal"),
            vocalPocket: master.vocalPocket,
            bypass,
            anySolo,
            start: {
              when: clip.startSec,
              offset: clip.trimStartSec,
              duration: clip.trimEndSec - clip.trimStartSec,
            },
          });
        }
      }
      const rendered = await offline.startRendering();
      const firstClip = availableTracks.flatMap((track) => track.clips)[0];
      return {
        blob: encodeAudioBufferToWav(rendered),
        baseName: firstClip?.name.replace(/\.[^.]+$/, "") || "musickh-studio-mix",
      };
    });
    return () => onRendererChange(null);
  }, [
    buffers,
    bypass,
    duration,
    initialized,
    master,
    onRendererChange,
    trackSettings,
    tracks,
  ]);

  const hasAudio = tracks.some((track) => track.clips.some((clip) => Boolean(buffers[clip.fileRef])));
  useEffect(() => onHasAudioChange(hasAudio), [hasAudio, onHasAudioChange]);

  useEffect(() => {
    onTransportToggleChange(() => (playingRef.current ? stop() : start(playheadRef.current)));
    return () => onTransportToggleChange(null);
  }, [onTransportToggleChange, start, stop]);

  useEffect(
    () => () => {
      onPlayheadChange(playheadRef.current);
      stop();
      if (ctxRef.current) void ctxRef.current.close();
    },
    [onPlayheadChange, stop]
  );

  const snap = useCallback(
    (value: number) => {
      const grid = snapEnabled ? beatSeconds / 4 : 0;
      return grid ? Math.max(0, Math.round(value / grid) * grid) : Math.max(0, value);
    },
    [beatSeconds, snapEnabled]
  );

  const addTrack = () => {
    pushHistory();
    const insertNumber = tracks.length + 1;
    const track: StudioTrack = {
      id: uid("track"),
      name: `Insert ${insertNumber}`,
      color: TRACK_COLORS[(insertNumber - 1) % TRACK_COLORS.length],
      config: { ...DEFAULT_CHANNEL_SETTINGS },
      clips: [],
    };
    setTracks((current) => [...current, track]);
    setSelectedChannel(track.id);
  };

  const addClips = async (track: StudioTrack, fileList: FileList | null, dropStartSec = 0) => {
    if (!fileList || fileList.length === 0) return;
    if (track.sourceChannel) {
      const file = fileList[0];
      if (file) {
        pushHistory();
        await onLoadSimpleFile(file, track.sourceChannel);
      }
      return;
    }
    try {
      const ctx = ensureContext();
      const addedClips: StudioClip[] = [];
      const newBuffers: Record<string, AudioBuffer> = {};
      for (const file of Array.from(fileList)) {
        const fileRef = uid("file");
        await putFile(fileRef, file);
        const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
        newBuffers[fileRef] = buffer;
        addedClips.push({
          id: uid("clip"),
          fileRef,
          name: file.name,
          startSec: snap(dropStartSec),
          durationSec: buffer.duration,
          trimStartSec: 0,
          trimEndSec: buffer.duration,
        });
      }
      pushHistory();
      setBuffers((current) => ({ ...current, ...newBuffers }));
      updateTrack(track.id, (current) => ({ ...current, clips: [...current.clips, ...addedClips] }));
      if (addedClips[0]) {
        setSelectedClip({ trackId: track.id, clipId: addedClips[0].id });
      }
    } catch {
      onError("Unable to load this audio clip.");
    }
  };

  const deleteClip = useCallback(
    (trackId: string, clipId: string) => {
      const targetTrack = tracks.find((t) => t.id === trackId);
      const targetClip = targetTrack?.clips.find((c) => c.id === clipId);
      if (!targetClip) return;
      pushHistory();
      const remainingRefs = new Set(
        tracks
          .flatMap((t) => t.clips)
          .filter((c) => c.id !== clipId)
          .map((c) => c.fileRef)
      );
      updateTrack(trackId, (current) => ({
        ...current,
        clips: current.clips.filter((item) => item.id !== clipId),
      }));
      if (!remainingRefs.has(targetClip.fileRef) && !targetTrack?.sourceChannel) {
        setBuffers((current) => {
          const next = { ...current };
          delete next[targetClip.fileRef];
          return next;
        });
      }
      setSelectedClip((current) => (current?.clipId === clipId ? null : current));
    },
    [pushHistory, tracks, updateTrack]
  );

  const splitSelectedClip = useCallback(() => {
    if (!selectedClip) return;
    const track = tracks.find((t) => t.id === selectedClip.trackId);
    const clip = track?.clips.find((c) => c.id === selectedClip.clipId);
    if (!track || !clip) return;
    const splitTime = playheadRef.current;
    const clipLen = clip.trimEndSec - clip.trimStartSec;
    const clipEnd = clip.startSec + clipLen;
    if (splitTime <= clip.startSec + 0.05 || splitTime >= clipEnd - 0.05) return;

    pushHistory();
    const offsetInClip = splitTime - clip.startSec;
    const splitSourceSec = clip.trimStartSec + offsetInClip;
    const leftClip: StudioClip = {
      ...clip,
      trimEndSec: splitSourceSec,
    };
    const rightClip: StudioClip = {
      ...clip,
      id: uid("clip"),
      startSec: splitTime,
      trimStartSec: splitSourceSec,
      trimEndSec: clip.trimEndSec,
    };
    updateTrack(track.id, (current) => ({
      ...current,
      clips: current.clips.flatMap((item) => (item.id === clip.id ? [leftClip, rightClip] : [item])),
    }));
    setSelectedClip({ trackId: track.id, clipId: rightClip.id });
  }, [pushHistory, selectedClip, tracks, updateTrack]);

  const duplicateSelectedClip = useCallback(() => {
    if (!selectedClip) return;
    const track = tracks.find((t) => t.id === selectedClip.trackId);
    const clip = track?.clips.find((c) => c.id === selectedClip.clipId);
    if (!track || !clip) return;
    pushHistory();
    const clipLen = clip.trimEndSec - clip.trimStartSec;
    const clone: StudioClip = {
      ...clip,
      id: uid("clip"),
      startSec: snap(clip.startSec + clipLen),
    };
    updateTrack(track.id, (current) => ({
      ...current,
      clips: [...current.clips, clone],
    }));
    setSelectedClip({ trackId: track.id, clipId: clone.id });
  }, [pushHistory, selectedClip, snap, tracks, updateTrack]);

  // Pro DAW keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        handleRedo();
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        if (playingRef.current) stop();
        else start(playheadRef.current);
        return;
      }
      if (event.key.toLowerCase() === "s" && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        splitSelectedClip();
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selectedClip) {
        event.preventDefault();
        deleteClip(selectedClip.trackId, selectedClip.clipId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteClip, handleRedo, handleUndo, selectedClip, splitSelectedClip, start, stop]);

  const moveClip = (trackId: string, clipId: string, startSec: number) => {
    updateTrack(trackId, (track) => ({
      ...track,
      clips: track.clips.map((clip) => (clip.id === clipId ? { ...clip, startSec: snap(startSec) } : clip)),
    }));
  };

  const trimClipLeft = (trackId: string, clipId: string, deltaSec: number, origStart: number, origTrimStart: number) => {
    updateTrack(trackId, (track) => ({
      ...track,
      clips: track.clips.map((clip) => {
        if (clip.id !== clipId) return clip;
        const maxTrimStart = clip.trimEndSec - 0.1;
        const nextTrimStart = Math.max(0, Math.min(maxTrimStart, snap(origTrimStart + deltaSec)));
        const appliedDelta = nextTrimStart - origTrimStart;
        return {
          ...clip,
          startSec: Math.max(0, origStart + appliedDelta),
          trimStartSec: nextTrimStart,
        };
      }),
    }));
  };

  const trimClipRight = (trackId: string, clipId: string, nextDurationSec: number) => {
    updateTrack(trackId, (track) => ({
      ...track,
      clips: track.clips.map((clip) => {
        if (clip.id !== clipId) return clip;
        const maxDur = (buffers[clip.fileRef]?.duration || clip.durationSec) - clip.trimStartSec;
        const clampedDur = Math.max(0.15, Math.min(maxDur, snap(nextDurationSec)));
        return {
          ...clip,
          trimEndSec: clip.trimStartSec + clampedDur,
        };
      }),
    }));
  };

  const seekFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setPlayhead(snap((event.clientX - rect.left) / zoom));
  };

  const renderFxSlot = (
    track: StudioTrack,
    number: number,
    title: string,
    enabledKey: keyof ChannelSettings,
    content: React.ReactNode
  ) => {
    const config = trackSettings(track);
    const enabled = Boolean(config[enabledKey]);
    return (
      <details key={`${track.id}-fx-${number}`} open={number <= 2} className="rounded-lg border border-white/[0.08] bg-white/[0.02]">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-2.5 py-1.5 text-[11px] text-slate-200">
          <button
            type="button"
            aria-label={`${enabled ? "Disable" : "Enable"} ${title}`}
            aria-pressed={enabled}
            onClick={(event) => {
              event.preventDefault();
              updateSettings(track, (current) => ({ ...current, [enabledKey]: !enabled }), true);
            }}
            className={`h-2.5 w-2.5 shrink-0 rounded-full border ${
              enabled
                ? "border-emerald-300 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]"
                : "border-zinc-600 bg-zinc-700"
            }`}
          />
          <span className="font-mono text-[10px] text-zinc-500">{number}</span>
          <span className="truncate">{title}</span>
        </summary>
        <div className={`space-y-1.5 border-t border-white/[0.06] px-2.5 py-2 ${enabled ? "" : "pointer-events-none opacity-40"}`}>
          {content}
        </div>
      </details>
    );
  };

  const selectedTrack = tracks.find((track) => track.id === selectedChannel) || tracks[0];
  const selectedTrackConfig = selectedTrack ? trackSettings(selectedTrack) : null;

  const canSplit = useMemo(() => {
    if (!selectedClip) return false;
    const track = tracks.find((t) => t.id === selectedClip.trackId);
    const clip = track?.clips.find((c) => c.id === selectedClip.clipId);
    if (!clip) return false;
    const clipEnd = clip.startSec + (clip.trimEndSec - clip.trimStartSec);
    return playheadSec > clip.startSec + 0.05 && playheadSec < clipEnd - 0.05;
  }, [playheadSec, selectedClip, tracks]);

  return (
    <div
      ref={dawContainerRef}
      className="flex h-[calc(100dvh-9.75rem)] min-h-[460px] flex-col overflow-hidden text-white"
    >
      <section
        className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a0a12]"
        style={{ height: `calc(${100 - mixerHeightPct}% - 5px)` }}
      >
        <div className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={playing ? stop : () => start(playheadRef.current)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white transition hover:bg-violet-500"
              aria-label={playing ? (isKm ? "ផ្អាក" : "Pause") : isKm ? "ចាក់" : "Play"}
              title="Space"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stop();
                setPlayhead(0);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-slate-300 hover:text-white"
              aria-label={isKm ? "ឈប់ និងត្រឡប់ដើម" : "Stop and rewind"}
            >
              <Square className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-pressed={loopEnabled}
              onClick={() => setLoopEnabled((current) => !current)}
              className={`h-8 rounded-lg border px-2.5 text-[11px] ${
                loopEnabled
                  ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
                  : "border-white/[0.1] text-slate-400 hover:text-white"
              }`}
            >
              {isKm ? "ចាក់ឡើងវិញ" : "Loop"}
            </button>
            <span
              ref={lcdTimeRef}
              className="min-w-[88px] rounded-md border border-white/[0.08] bg-black/40 px-2 py-1 text-center font-mono text-xs tabular-nums text-emerald-300"
            >
              {formatLcdTime(playheadSec)}
            </span>

            <div className="mx-1 h-5 w-px bg-white/[0.08]" />

            <button
              type="button"
              onClick={splitSelectedClip}
              disabled={!canSplit}
              title={isKm ? "កាត់ឃ្លីប (S)" : "Split at playhead (S)"}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] px-2 text-[11px] text-slate-300 hover:text-white disabled:opacity-35"
            >
              <Scissors className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isKm ? "កាត់" : "Split"}</span>
            </button>
            <button
              type="button"
              onClick={duplicateSelectedClip}
              disabled={!selectedClip}
              title={isKm ? "ចម្លងឃ្លីប" : "Duplicate clip"}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] px-2 text-[11px] text-slate-300 hover:text-white disabled:opacity-35"
            >
              <Copy className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{isKm ? "ចម្លង" : "Dup"}</span>
            </button>
            <button
              type="button"
              onClick={() => selectedClip && deleteClip(selectedClip.trackId, selectedClip.clipId)}
              disabled={!selectedClip}
              title={isKm ? "លុបឃ្លីប (Del)" : "Delete clip (Del)"}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] px-2 text-[11px] text-rose-300 hover:border-rose-400/40 disabled:opacity-35"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>

            <div className="mx-1 h-5 w-px bg-white/[0.08]" />

            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title={isKm ? "ត្រឡប់ក្រោយ (Ctrl+Z)" : "Undo (Cmd/Ctrl+Z)"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-slate-300 hover:text-white disabled:opacity-35"
              aria-label={isKm ? "ត្រឡប់ក្រោយ" : "Undo"}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title={isKm ? "ធ្វើឡើងវិញ (Ctrl+Shift+Z)" : "Redo (Cmd/Ctrl+Shift+Z)"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-slate-300 hover:text-white disabled:opacity-35"
              aria-label={isKm ? "ធ្វើឡើងវិញ" : "Redo"}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] px-2 text-[10px] text-zinc-400">
              BPM
              <input
                type="number"
                min={40}
                max={240}
                value={bpm}
                onChange={(event) => setBpm(Math.min(240, Math.max(40, Number(event.target.value) || 40)))}
                className="w-11 bg-transparent text-center font-mono text-xs tabular-nums text-white outline-none"
                aria-label="Tempo in beats per minute"
              />
            </label>
            <span className="inline-flex h-8 items-center rounded-lg border border-white/[0.1] px-2 font-mono text-[11px] text-slate-300">
              4/4
            </span>
            <button
              type="button"
              onClick={() => setSnapEnabled((current) => !current)}
              aria-pressed={snapEnabled}
              className={`h-8 rounded-lg border px-2.5 text-[11px] ${
                snapEnabled
                  ? "border-violet-400/40 bg-violet-500/15 text-violet-200"
                  : "border-white/[0.1] text-slate-400 hover:text-white"
              }`}
            >
              {isKm ? "តម្រឹម" : "Snap"}
            </button>
            <button
              type="button"
              onClick={() => setZoom((current) => Math.max(20, current - 12))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-slate-300 hover:text-white"
              aria-label={isKm ? "បង្រួម" : "Zoom out"}
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((current) => Math.min(120, current + 12))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-slate-300 hover:text-white"
              aria-label={isKm ? "ពង្រីក" : "Zoom in"}
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={addTrack}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-3 text-xs font-semibold text-white hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" /> {isKm ? "បន្ថែមឆានែល" : "Track"}
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid min-w-0 grid-cols-[210px_minmax(0,1fr)]">
            <div className="sticky left-0 z-10 border-r border-white/[0.08] bg-[#0a0a12]">
              <div className="flex h-7 items-center px-3 font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                {isKm ? "តារាងចាក់ · ឆានែល" : "Playlist · Tracks"}
              </div>
              {tracks.map((track, idx) => {
                const config = trackSettings(track);
                return (
                  <div
                    key={track.id}
                    className={`relative flex h-[76px] flex-col justify-center gap-1.5 border-t border-white/[0.06] px-3 pl-4 ${
                      selectedChannel === track.id ? "bg-white/[0.03]" : ""
                    }`}
                    onClick={() => setSelectedChannel(track.id)}
                  >
                    <span className="absolute inset-y-2 left-0 w-1 rounded-r" style={{ backgroundColor: track.color }} />
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[9px] text-zinc-500">{idx + 1}</span>
                      <input
                        value={track.name}
                        onChange={(event) => updateTrack(track.id, (current) => ({ ...current, name: event.target.value }))}
                        aria-label={`${track.name} track name`}
                        className="min-w-0 flex-1 bg-transparent text-xs font-medium text-white outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-pressed={config.muted}
                        onClick={(event) => {
                          event.stopPropagation();
                          updateSettings(track, (current) => ({ ...current, muted: !current.muted }), true);
                        }}
                        className={`h-5 w-6 rounded border text-[9px] font-bold ${
                          config.muted ? "border-rose-400/40 bg-rose-500/15 text-rose-200" : "border-white/[0.08] text-zinc-400"
                        }`}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        aria-pressed={config.solo}
                        onClick={(event) => {
                          event.stopPropagation();
                          updateSettings(track, (current) => ({ ...current, solo: !current.solo }), true);
                        }}
                        className={`h-5 w-6 rounded border text-[9px] font-bold ${
                          config.solo ? "border-amber-400/40 bg-amber-500/15 text-amber-200" : "border-white/[0.08] text-zinc-400"
                        }`}
                      >
                        S
                      </button>
                      <label className="ml-auto inline-flex h-5 cursor-pointer items-center gap-1 rounded border border-white/[0.08] px-1.5 text-[9px] text-zinc-300 hover:text-white">
                        <Upload className="h-3 w-3" />
                        {track.sourceChannel ? (isKm ? "សំឡេង" : "Stem") : isKm ? "ឃ្លីប" : "Clip"}
                        <input
                          type="file"
                          accept="audio/*"
                          multiple={!track.sourceChannel}
                          className="hidden"
                          onChange={(event) => {
                            void addClips(track, event.currentTarget.files);
                            event.currentTarget.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="min-w-0 overflow-x-auto">
              <div
                className="relative"
                style={{
                  width: Math.max(800, timelineWidth),
                  height: 28 + Math.max(1, tracks.length) * TRACK_HEIGHT,
                  backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px)`,
                  backgroundSize: `${Math.max(1, beatSeconds * zoom)}px 100%`,
                }}
              >
                <div
                  className="absolute inset-x-0 top-0 h-7 cursor-pointer border-b border-white/[0.08] bg-white/[0.015]"
                  onPointerDown={seekFromPointer}
                >
                  {barMarks.map((bar) => (
                    <span
                      key={bar}
                      className="pointer-events-none absolute top-1 font-mono text-[9px] tabular-nums text-zinc-500"
                      style={{ left: `${bar * barSeconds * zoom + 4}px` }}
                    >
                      {bar + 1}
                    </span>
                  ))}
                  {loopEnabled && (
                    <div
                      role="button"
                      aria-label={isKm ? "ផ្លាស់ទីតំបន់ចាក់ឡើងវិញ" : "Move loop region"}
                      tabIndex={0}
                      className="absolute top-0 h-6 cursor-grab border-x border-emerald-300/60 bg-emerald-400/15"
                      style={{
                        left: loopStartSec * zoom,
                        width: Math.max(24, (loopEndSec - loopStartSec) * zoom),
                      }}
                      onPointerDown={(event) => {
                        event.stopPropagation();
                        event.currentTarget.setPointerCapture(event.pointerId);
                        const startX = event.clientX;
                        const originalStart = loopStartSec;
                        const width = loopEndSec - loopStartSec;
                        const onMove = (moveEvent: PointerEvent) => {
                          const nextStart = snap(originalStart + (moveEvent.clientX - startX) / zoom);
                          setLoopStartSec(nextStart);
                          setLoopEndSec(nextStart + width);
                        };
                        const onUp = () => {
                          window.removeEventListener("pointermove", onMove);
                          window.removeEventListener("pointerup", onUp);
                        };
                        window.addEventListener("pointermove", onMove);
                        window.addEventListener("pointerup", onUp);
                      }}
                    >
                      <span
                        className="absolute left-0 top-0 h-full w-1.5 cursor-ew-resize"
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          event.currentTarget.setPointerCapture(event.pointerId);
                          const startX = event.clientX;
                          const origStart = loopStartSec;
                          const onMove = (moveEvent: PointerEvent) => {
                            const next = Math.min(loopEndSec - 0.5, snap(origStart + (moveEvent.clientX - startX) / zoom));
                            setLoopStartSec(Math.max(0, next));
                          };
                          const onUp = () => {
                            window.removeEventListener("pointermove", onMove);
                            window.removeEventListener("pointerup", onUp);
                          };
                          window.addEventListener("pointermove", onMove);
                          window.addEventListener("pointerup", onUp);
                        }}
                      />
                      <span className="pointer-events-none absolute left-2 top-0.5 text-[8px] uppercase tracking-widest text-emerald-200">
                        Loop
                      </span>
                      <span
                        className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize"
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          event.currentTarget.setPointerCapture(event.pointerId);
                          const startX = event.clientX;
                          const origEnd = loopEndSec;
                          const onMove = (moveEvent: PointerEvent) => {
                            const next = Math.max(loopStartSec + 0.5, snap(origEnd + (moveEvent.clientX - startX) / zoom));
                            setLoopEndSec(next);
                          };
                          const onUp = () => {
                            window.removeEventListener("pointermove", onMove);
                            window.removeEventListener("pointerup", onUp);
                          };
                          window.addEventListener("pointermove", onMove);
                          window.addEventListener("pointerup", onUp);
                        }}
                      />
                    </div>
                  )}
                </div>

                {tracks.map((track, index) => (
                  <div
                    key={track.id}
                    className={`absolute inset-x-0 border-b border-white/[0.06] transition-colors ${
                      dragOverTrackId === track.id ? "bg-violet-500/10 ring-1 ring-inset ring-violet-400/50" : ""
                    }`}
                    style={{ top: 28 + index * TRACK_HEIGHT, height: TRACK_HEIGHT }}
                    onPointerDown={seekFromPointer}
                    onClick={() => setSelectedChannel(track.id)}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (dragOverTrackId !== track.id) setDragOverTrackId(track.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverTrackId === track.id) setDragOverTrackId(null);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      setDragOverTrackId(null);
                      const rect = event.currentTarget.getBoundingClientRect();
                      const dropSec = Math.max(0, (event.clientX - rect.left) / zoom);
                      void addClips(track, event.dataTransfer.files, dropSec);
                    }}
                  >
                    {track.clips.map((clip) => {
                      const buffer = buffers[clip.fileRef];
                      const clipWidthPx = Math.max(30, (clip.trimEndSec - clip.trimStartSec) * zoom);
                      const isClipSelected = selectedClip?.trackId === track.id && selectedClip?.clipId === clip.id;
                      return (
                        <div
                          key={clip.id}
                          className={`absolute top-2 h-[60px] cursor-grab overflow-hidden rounded-md border px-2 pt-1 text-[10px] text-white shadow-sm active:cursor-grabbing ${
                            isClipSelected ? "ring-1 ring-white/80" : ""
                          }`}
                          style={{
                            left: clip.startSec * zoom,
                            width: clipWidthPx,
                            borderColor: isClipSelected ? "#ffffffcc" : `${track.color}88`,
                            backgroundColor: `${track.color}22`,
                          }}
                          onPointerDown={(event) => {
                            event.stopPropagation();
                            setSelectedClip({ trackId: track.id, clipId: clip.id });
                            setSelectedChannel(track.id);
                            event.currentTarget.setPointerCapture(event.pointerId);
                            const startX = event.clientX;
                            const originalStart = clip.startSec;
                            let moved = false;
                            pushHistory();
                            const onMove = (moveEvent: PointerEvent) => {
                              if (Math.abs(moveEvent.clientX - startX) > 2) moved = true;
                              moveClip(track.id, clip.id, originalStart + (moveEvent.clientX - startX) / zoom);
                            };
                            const onUp = () => {
                              if (!moved) {
                                pastRef.current = pastRef.current.slice(0, -1);
                                setCanUndo(pastRef.current.length > 0);
                              }
                              window.removeEventListener("pointermove", onMove);
                              window.removeEventListener("pointerup", onUp);
                            };
                            window.addEventListener("pointermove", onMove);
                            window.addEventListener("pointerup", onUp);
                          }}
                        >
                          <span className="relative z-[1] block truncate pr-4 text-[10px] font-medium">{clip.name}</span>
                          <WaveformCanvas
                            buffer={buffer}
                            color={track.color}
                            trimStartSec={clip.trimStartSec}
                            trimEndSec={clip.trimEndSec}
                            widthPx={clipWidthPx - 12}
                          />
                          <button
                            type="button"
                            aria-label={`Remove ${clip.name}`}
                            className="absolute right-1 top-1 z-[2] rounded bg-black/50 p-0.5 text-white/80 hover:text-white"
                            onPointerDown={(event) => event.stopPropagation()}
                            onClick={(event) => {
                              event.stopPropagation();
                              deleteClip(track.id, clip.id);
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>

                          {/* Left edge trim handle */}
                          <span
                            role="button"
                            aria-label={`Trim start of ${clip.name}`}
                            tabIndex={0}
                            className="absolute left-0 top-0 z-[2] h-full w-2 cursor-ew-resize hover:bg-white/20"
                            onPointerDown={(event) => {
                              event.stopPropagation();
                              setSelectedClip({ trackId: track.id, clipId: clip.id });
                              event.currentTarget.setPointerCapture(event.pointerId);
                              const startX = event.clientX;
                              const origStart = clip.startSec;
                              const origTrimStart = clip.trimStartSec;
                              pushHistory();
                              const onMove = (moveEvent: PointerEvent) =>
                                trimClipLeft(
                                  track.id,
                                  clip.id,
                                  (moveEvent.clientX - startX) / zoom,
                                  origStart,
                                  origTrimStart
                                );
                              const onUp = () => {
                                window.removeEventListener("pointermove", onMove);
                                window.removeEventListener("pointerup", onUp);
                              };
                              window.addEventListener("pointermove", onMove);
                              window.addEventListener("pointerup", onUp);
                            }}
                          />

                          {/* Right edge trim handle */}
                          <span
                            role="button"
                            aria-label={`Trim end of ${clip.name}`}
                            tabIndex={0}
                            className="absolute right-0 top-0 z-[2] h-full w-2 cursor-ew-resize hover:bg-white/20"
                            onPointerDown={(event) => {
                              event.stopPropagation();
                              setSelectedClip({ trackId: track.id, clipId: clip.id });
                              event.currentTarget.setPointerCapture(event.pointerId);
                              const startX = event.clientX;
                              const originalDuration = clip.trimEndSec - clip.trimStartSec;
                              pushHistory();
                              const onMove = (moveEvent: PointerEvent) =>
                                trimClipRight(track.id, clip.id, originalDuration + (moveEvent.clientX - startX) / zoom);
                              const onUp = () => {
                                window.removeEventListener("pointermove", onMove);
                                window.removeEventListener("pointerup", onUp);
                              };
                              window.addEventListener("pointermove", onMove);
                              window.addEventListener("pointerup", onUp);
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                ))}
                {tracks.every((track) => track.clips.length === 0) && (
                  <button
                    type="button"
                    onClick={addTrack}
                    className="absolute left-4 top-12 rounded-lg border border-dashed border-white/[0.14] px-4 py-3 text-xs text-zinc-400 hover:border-violet-400/40 hover:text-zinc-200"
                  >
                    {isKm ? "ទម្លាក់ឯកសារសំឡេង ឬចុច + Track ដើម្បីចាប់ផ្ដើម" : "Drop audio stems or click + Track to begin"}
                  </button>
                )}
                <div
                  ref={playheadLineRef}
                  className="pointer-events-none absolute bottom-0 top-0 z-[3] w-px bg-amber-300 shadow-[0_0_7px_rgba(252,211,77,0.8)]"
                  style={{ left: playheadSec * zoom }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Draggable Vertical Split Handle */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={isKm ? "ទាញដើម្បីប្ដូរទំហំ Playlist និង Mixer" : "Resize Playlist and Mixer panels"}
        tabIndex={0}
        onPointerDown={(event) => {
          event.preventDefault();
          const container = dawContainerRef.current;
          if (!container) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const rect = container.getBoundingClientRect();
          const onMove = (moveEvent: PointerEvent) => {
            const relY = moveEvent.clientY - rect.top;
            const topPct = (relY / Math.max(1, rect.height)) * 100;
            const nextMixerPct = Math.max(22, Math.min(70, 100 - topPct));
            setMixerHeightPct(nextMixerPct);
          };
          const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        }}
        className="group flex h-2.5 shrink-0 cursor-row-resize items-center justify-center"
      >
        <span className="h-1 w-12 rounded-full bg-white/15 transition-colors group-hover:bg-violet-400/70" />
      </div>

      <section
        className="flex min-h-0 gap-2 overflow-hidden"
        style={{ height: `calc(${mixerHeightPct}% - 5px)` }}
      >
        <div className="min-w-0 flex-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0a0a12]">
          <div className="flex h-full min-w-max items-stretch gap-1 p-1.5">
            {/* Master Strip */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setSelectedChannel("master")}
              className={`flex w-[88px] shrink-0 flex-col items-center gap-0.5 rounded-lg border px-1.5 py-1.5 ${
                selectedChannel === "master"
                  ? "border-amber-400/60 bg-amber-400/[0.06]"
                  : "border-white/[0.08] bg-white/[0.02]"
              }`}
            >
              <span className="max-w-full truncate text-[10px] font-semibold text-amber-200">Master</span>
              <div className="flex w-full items-center justify-center gap-1.5 py-0.5">
                <LedPeakMeter
                  ref={(el) => {
                    meterRefs.current.master = el;
                  }}
                />
                <input
                  aria-label="Master volume fader"
                  type="range"
                  min="0.5"
                  max="1.5"
                  step="0.01"
                  value={master.gain}
                  onDoubleClick={() => {
                    pushHistory();
                    setMaster((current) => ({ ...current, gain: DEFAULT_MASTER.gain }));
                  }}
                  onPointerDown={pushHistory}
                  onChange={(event) => setMaster((current) => ({ ...current, gain: Number(event.target.value) }))}
                  className="h-[72px] w-4 accent-amber-400 [direction:rtl] [writing-mode:vertical-lr]"
                />
              </div>
              <span className="font-mono text-[9px] tabular-nums text-zinc-300">{formatDb(master.gain)}</span>
              <div className="mt-1 w-full space-y-0.5 border-t border-white/[0.06] pt-1 text-center font-mono text-[8px] tabular-nums">
                <div className="flex justify-between text-zinc-400">
                  <span>PK</span>
                  <span ref={masterPeakDbRef} className="text-amber-200">-∞ dB</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>INT</span>
                  <span ref={masterLufsRef} className="text-emerald-300">-∞ LUFS</span>
                </div>
              </div>
            </div>

            {/* Channel Strips */}
            {tracks.map((track, idx) => {
              const config = trackSettings(track);
              const selected = selectedChannel === track.id;
              const insertLabel =
                track.sourceChannel === "vocal"
                  ? "Insert 1"
                  : track.sourceChannel === "beat"
                    ? "Insert 2"
                    : `Insert ${idx + 1}`;
              return (
                <div
                  key={`strip-${track.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedChannel(track.id)}
                  className={`flex w-[76px] shrink-0 flex-col items-center gap-0.5 rounded-lg border px-1.5 py-1.5 ${
                    selected ? "bg-white/[0.04]" : "border-white/[0.08] bg-white/[0.02]"
                  }`}
                  style={{ borderColor: selected ? `${track.color}aa` : undefined }}
                >
                  <span className="max-w-full truncate text-[10px] font-semibold" style={{ color: track.color }}>
                    {track.name}
                  </span>
                  <span className="font-mono text-[8px] text-zinc-500">{insertLabel}</span>
                  <div className="flex w-full items-center justify-center gap-1.5">
                    <LedPeakMeter
                      compact
                      ref={(el) => {
                        meterRefs.current[track.id] = el;
                      }}
                    />
                    <input
                      aria-label={`${track.name} volume fader`}
                      type="range"
                      min="0"
                      max="1.5"
                      step="0.01"
                      value={config.volume}
                      onDoubleClick={() =>
                        updateSettings(
                          track,
                          (current) => ({ ...current, volume: track.sourceChannel === "beat" ? 0.92 : 1 }),
                          true
                        )
                      }
                      onPointerDown={pushHistory}
                      onChange={(event) =>
                        updateSettings(track, (current) => ({ ...current, volume: Number(event.target.value) }))
                      }
                      className="h-16 w-4 accent-violet-400 [direction:rtl] [writing-mode:vertical-lr]"
                      onClick={(event) => event.stopPropagation()}
                    />
                  </div>
                  <span className="font-mono text-[9px] tabular-nums text-zinc-400">{formatDb(config.volume)}</span>
                  <div className="flex w-full items-center gap-1">
                    <button
                      type="button"
                      aria-pressed={config.muted}
                      onClick={(event) => {
                        event.stopPropagation();
                        updateSettings(track, (current) => ({ ...current, muted: !current.muted }), true);
                      }}
                      className={`h-4 flex-1 rounded border text-[8px] font-bold ${
                        config.muted ? "border-rose-400/40 bg-rose-500/15 text-rose-200" : "border-white/[0.08] text-zinc-500"
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      aria-pressed={config.solo}
                      onClick={(event) => {
                        event.stopPropagation();
                        updateSettings(track, (current) => ({ ...current, solo: !current.solo }), true);
                      }}
                      className={`h-4 flex-1 rounded border text-[8px] font-bold ${
                        config.solo ? "border-amber-400/40 bg-amber-500/15 text-amber-200" : "border-white/[0.08] text-zinc-500"
                      }`}
                    >
                      S
                    </button>
                  </div>
                  <span className="mt-0.5 w-full text-center font-mono text-[8px] tabular-nums text-zinc-500">
                    {formatPan(config.pan)}
                  </span>
                  <StudioSlider
                    ariaLabel={`${track.name} pan`}
                    value={config.pan}
                    min={-1}
                    max={1}
                    step={0.01}
                    defaultValue={0}
                    accent="cyan"
                    onChange={(value) => updateSettings(track, (current) => ({ ...current, pan: value }))}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Inspector: Master FX Rack or 6-Slot Insert FX Rack (Collapsible) */}
        {!inspectorOpen ? (
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            title={isKm ? "បើកផ្ទាំង FX" : "Open FX Inspector"}
            aria-label={isKm ? "បើកផ្ទាំង FX" : "Open FX Inspector"}
            className="flex w-9 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-[#0a0a12] text-zinc-400 transition-colors hover:border-violet-500/40 hover:bg-white/[0.04] hover:text-white"
          >
            <PanelRightOpen className="h-4 w-4 text-violet-300" />
            <span className="font-mono text-[9px] uppercase tracking-widest [writing-mode:vertical-rl]">
              FX
            </span>
          </button>
        ) : (
        <aside className="flex w-[300px] shrink-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a0a12]">
          {selectedChannel === "master" ? (
            <>
              <div className="flex h-9 shrink-0 items-center justify-between border-b border-white/[0.08] px-3">
                <div>
                  <div className="text-xs font-semibold text-amber-200">
                    {isKm ? "ឧបករណ៍កែសំឡេងមេ" : "Master FX Rack"}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      pushHistory();
                      setMaster(DEFAULT_MASTER);
                    }}
                    title={isKm ? "កំណត់ Master ឡើងវិញ" : "Reset master settings"}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/[0.08] text-zinc-400 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorOpen(false)}
                    title={isKm ? "បិទផ្ទាំង FX" : "Collapse FX Inspector"}
                    aria-label={isKm ? "បិទផ្ទាំង FX" : "Collapse FX Inspector"}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/[0.08] text-zinc-400 hover:text-white"
                  >
                    <PanelRightClose className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-2.5 py-2">
                <StudioSelect
                  label={isKm ? "កម្រិតសំឡេងគោលដៅ" : "Target Streaming Loudness"}
                  value={String(master.targetLufs)}
                  onChange={(value) => {
                    pushHistory();
                    setMaster((current) => ({ ...current, targetLufs: Number(value) as MasterSettings["targetLufs"] }));
                  }}
                  options={LUFS_OPTIONS}
                  minMenuWidth={0}
                />
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>{isKm ? "កម្រិតសំឡេងចេញ" : "Master Output Gain"}</span>
                    <span className="font-mono tabular-nums text-amber-200">{Math.round(master.gain * 100)}%</span>
                  </div>
                  <StudioSlider
                    ariaLabel="Master output gain"
                    value={master.gain}
                    min={0.5}
                    max={1.5}
                    step={0.01}
                    defaultValue={DEFAULT_MASTER.gain}
                    accent="amber"
                    onChange={(value) => setMaster((current) => ({ ...current, gain: value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>{isKm ? "កម្លាំងបុក" : "Punch / Glue"}</span>
                      <span className="font-mono tabular-nums">{Math.round(master.punch * 100)}%</span>
                    </div>
                    <StudioSlider
                      ariaLabel="Master bus punch"
                      value={master.punch}
                      min={0}
                      max={1}
                      step={0.05}
                      defaultValue={DEFAULT_MASTER.punch}
                      accent="amber"
                      onChange={(value) => setMaster((current) => ({ ...current, punch: value }))}
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>{isKm ? "ភាពកក់ក្ដៅ" : "Tape Warmth"}</span>
                      <span className="font-mono tabular-nums">{Math.round(master.warmth * 100)}%</span>
                    </div>
                    <StudioSlider
                      ariaLabel="Analog tape warmth"
                      value={master.warmth}
                      min={0}
                      max={1}
                      step={0.05}
                      defaultValue={DEFAULT_MASTER.warmth}
                      accent="amber"
                      onChange={(value) => setMaster((current) => ({ ...current, warmth: value }))}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span className="truncate">{isKm ? "កម្រិតកំណត់កំពូល" : "True Peak Limiter Ceiling"}</span>
                    <span className="font-mono tabular-nums text-amber-200">{master.limiterCeilingDb.toFixed(1)} dBTP</span>
                  </div>
                  <StudioSlider
                    ariaLabel="Limiter ceiling"
                    value={master.limiterCeilingDb}
                    min={-3}
                    max={-0.1}
                    step={0.1}
                    defaultValue={DEFAULT_MASTER.limiterCeilingDb}
                    accent="amber"
                    onChange={(value) => setMaster((current) => ({ ...current, limiterCeilingDb: value }))}
                  />
                </div>
                <label className="flex items-center gap-2 border-t border-white/[0.06] pt-1.5 text-[10px] text-zinc-300">
                  <input
                    type="checkbox"
                    checked={master.vocalPocket}
                    onChange={(event) => {
                      pushHistory();
                      setMaster((current) => ({ ...current, vocalPocket: event.target.checked }));
                    }}
                    className="accent-emerald-400"
                  />
                  {isKm ? "ចន្លោះសំឡេងច្រៀង (-2.5 dB @ 2.5 kHz)" : "Auto Vocal Pocket (-2.5 dB @ 2.5 kHz)"}
                </label>
              </div>
            </>
          ) : !selectedTrack || !selectedTrackConfig ? (
            <div className="p-3 text-xs text-zinc-500">{isKm ? "ជ្រើសរើសឆានែល Mixer" : "Select a mixer channel."}</div>
          ) : (
            <>
              <div className="flex h-9 shrink-0 items-center justify-between border-b border-white/[0.08] px-3">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold" style={{ color: selectedTrack.color }}>
                    {selectedTrack.name} · {isKm ? "FX ៦ រន្ធ" : "Insert FX (1-6)"}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings(
                        selectedTrack,
                        () =>
                          selectedTrack.sourceChannel === "vocal"
                            ? DEFAULT_VOCAL_SETTINGS
                            : selectedTrack.sourceChannel === "beat"
                              ? DEFAULT_BEAT_SETTINGS
                              : DEFAULT_CHANNEL_SETTINGS,
                        true
                      )
                    }
                    title={isKm ? "កំណត់ FX ឡើងវិញ" : "Reset channel effects"}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/[0.08] text-zinc-400 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorOpen(false)}
                    title={isKm ? "បិទផ្ទាំង FX" : "Collapse FX Inspector"}
                    aria-label={isKm ? "បិទផ្ទាំង FX" : "Collapse FX Inspector"}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/[0.08] text-zinc-400 hover:text-white"
                  >
                    <PanelRightClose className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
                {renderFxSlot(
                  selectedTrack,
                  1,
                  isKm ? "កាត់បាសរំខាន HPF" : "HPF / De-Mud",
                  "hpfEnabled",
                  <div>
                    <div className="flex justify-between text-[10px] text-zinc-400">
                      <span>{isKm ? "ប្រេកង់ HPF" : "High-pass frequency"}</span>
                      <span className="font-mono tabular-nums text-zinc-200">{selectedTrackConfig.highpassHz} Hz</span>
                    </div>
                    <StudioSlider
                      ariaLabel={isKm ? "ប្រេកង់ HPF" : "High-pass frequency"}
                      value={selectedTrackConfig.highpassHz}
                      min={20}
                      max={200}
                      step={1}
                      defaultValue={90}
                      accent="purple"
                      onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, highpassHz: value }))}
                    />
                  </div>
                )}
                {renderFxSlot(
                  selectedTrack,
                  2,
                  isKm ? "តុល្យភាព 3-Band EQ" : "3-Band EQ",
                  "eqEnabled",
                  <>
                    <EqCurvePreview
                      lowDb={selectedTrackConfig.lowDb}
                      midDb={selectedTrackConfig.midDb}
                      highDb={selectedTrackConfig.highDb}
                      highpassHz={selectedTrackConfig.highpassHz}
                      hpfEnabled={selectedTrackConfig.hpfEnabled}
                      enabled={selectedTrackConfig.eqEnabled}
                    />
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          [isKm ? "ទាប" : "Low", "lowDb"],
                          [isKm ? "កណ្ដាល" : "Mid", "midDb"],
                          [isKm ? "ខ្ពស់" : "High", "highDb"],
                        ] as const
                      ).map(([label, key]) => (
                        <div key={key}>
                          <div className="flex justify-between text-[10px] text-zinc-400">
                            <span>{label}</span>
                            <span className="font-mono tabular-nums text-zinc-200">
                              {selectedTrackConfig[key] > 0 ? "+" : ""}
                              {selectedTrackConfig[key]} dB
                            </span>
                          </div>
                          <StudioSlider
                            ariaLabel={label}
                            value={selectedTrackConfig[key]}
                            min={-12}
                            max={12}
                            step={0.5}
                            defaultValue={0}
                            accent="purple"
                            onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, [key]: value }))}
                          />
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {renderFxSlot(
                  selectedTrack,
                  3,
                  isKm ? "កាត់សំឡេង S (6.5k)" : "De-Esser (6.5k)",
                  "deEsserEnabled",
                  <div>
                    <div className="flex justify-between text-[10px] text-zinc-400">
                      <span>{isKm ? "កម្រិត De-Esser" : "De-Esser amount"}</span>
                      <span className="font-mono tabular-nums text-zinc-200">{Math.round(selectedTrackConfig.deEsser * 100)}%</span>
                    </div>
                    <StudioSlider
                      ariaLabel={isKm ? "កម្រិត De-Esser" : "De-Esser amount"}
                      value={selectedTrackConfig.deEsser}
                      min={0}
                      max={1}
                      step={0.05}
                      defaultValue={0}
                      accent="cyan"
                      onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, deEsser: value }))}
                    />
                  </div>
                )}
                {renderFxSlot(
                  selectedTrack,
                  4,
                  isKm ? "បង្ហាប់សំឡេង" : "Compressor",
                  "compressorEnabled",
                  <div>
                    <div className="flex justify-between text-[10px] text-zinc-400">
                      <span>{isKm ? "កម្រិតបង្ហាប់" : "Compressor amount"}</span>
                      <span className="font-mono tabular-nums text-zinc-200">{Math.round(selectedTrackConfig.compAmount * 100)}%</span>
                    </div>
                    <StudioSlider
                      ariaLabel={isKm ? "កម្រិតបង្ហាប់" : "Compressor amount"}
                      value={selectedTrackConfig.compAmount}
                      min={0}
                      max={1}
                      step={0.05}
                      defaultValue={0}
                      accent="amber"
                      onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, compAmount: value }))}
                    />
                  </div>
                )}
                {renderFxSlot(
                  selectedTrack,
                  5,
                  isKm ? "សំឡេងលាន់ Reverb" : "Studio Reverb",
                  "reverbEnabled",
                  <>
                    <div>
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>{isKm ? "កម្រិតសើម" : "Reverb wet"}</span>
                        <span className="font-mono tabular-nums text-zinc-200">{Math.round(selectedTrackConfig.reverbWet * 100)}%</span>
                      </div>
                      <StudioSlider
                        ariaLabel={isKm ? "កម្រិតសើម" : "Reverb wet"}
                        value={selectedTrackConfig.reverbWet}
                        min={0}
                        max={0.8}
                        step={0.02}
                        defaultValue={0}
                        accent="cyan"
                        onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, reverbWet: value }))}
                      />
                    </div>
                    <StudioSelect
                      label={isKm ? "បន្ទប់" : "Room"}
                      value={selectedTrackConfig.reverbSpace}
                      onChange={(value) =>
                        updateSettings(
                          selectedTrack,
                          (current) => ({ ...current, reverbSpace: value as ReverbSpace }),
                          true
                        )
                      }
                      options={reverbOptions}
                      minMenuWidth={0}
                    />
                  </>
                )}
                {renderFxSlot(
                  selectedTrack,
                  6,
                  isKm ? "សំឡេងអេកូ Delay" : `Echo / Delay (${selectedTrackConfig.delayMs}ms)`,
                  "delayEnabled",
                  <>
                    <div>
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>{isKm ? "កម្រិតសើម" : "Delay wet"}</span>
                        <span className="font-mono tabular-nums text-zinc-200">{Math.round(selectedTrackConfig.delayWet * 100)}%</span>
                      </div>
                      <StudioSlider
                        ariaLabel={isKm ? "កម្រិតសើម" : "Delay wet"}
                        value={selectedTrackConfig.delayWet}
                        min={0}
                        max={0.5}
                        step={0.02}
                        defaultValue={0}
                        accent="cyan"
                        onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, delayWet: value }))}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-zinc-400">
                      <span>{isKm ? "រយៈពេល Delay" : "Delay time"}</span>
                      <span className="font-mono tabular-nums">{selectedTrackConfig.delayMs} ms</span>
                    </div>
                    <StudioSlider
                      ariaLabel="Delay time"
                      value={selectedTrackConfig.delayMs}
                      min={80}
                      max={500}
                      step={10}
                      defaultValue={220}
                      accent="cyan"
                      onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, delayMs: value }))}
                    />
                  </>
                )}
              </div>
            </>
          )}
        </aside>
        )}
      </section>
    </div>
  );
}
