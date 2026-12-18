"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { StudioSlider } from "@/components/StudioSlider";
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

type AdvancedRenderer = () => Promise<{ blob: Blob; baseName: string }>;
type TrackUpdate = (current: ChannelSettings) => ChannelSettings;
export type AdvancedMasterSettings = MasterSettings;

const STORAGE_KEY = "musickh:mixing-mastering:advanced-project";
const FILE_DB = "musickh-studio-files";
const TRACK_HEIGHT = 76;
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
const REVERB_OPTIONS: StudioSelectOption[] = Object.entries(REVERB_SPACES).map(([value, space]) => ({
  value,
  label: space.labelEn,
}));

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
    clips: file && buffer
      ? [{
          id: `${fileRef}-clip`,
          fileRef,
          name: file.name,
          startSec: 0,
          durationSec: buffer.duration,
          trimStartSec: 0,
          trimEndSec: buffer.duration,
        }]
      : [],
  };
}

function migrateTrack(value: unknown, index: number): StudioTrack | null {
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
  return {
    id: typeof old.id === "string" && !old.id.startsWith("simple-") ? old.id : uid("track"),
    name: typeof old.name === "string" ? old.name : `Track ${index + 1}`,
    color: typeof old.color === "string" ? old.color : TRACK_COLORS[(index + 2) % TRACK_COLORS.length],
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

function ClipWaveform({ buffer, color }: { buffer?: AudioBuffer; color: string }) {
  const bars = useMemo(() => {
    if (!buffer) return [];
    const channel = buffer.getChannelData(0);
    const count = 48;
    return Array.from({ length: count }, (_, index) => {
      const from = Math.floor((index / count) * channel.length);
      const to = Math.max(from + 1, Math.floor(((index + 1) / count) * channel.length));
      let peak = 0;
      for (let sample = from; sample < to; sample += 1) peak = Math.max(peak, Math.abs(channel[sample]));
      return Math.max(0.06, peak);
    });
  }, [buffer]);

  return (
    <span className="pointer-events-none absolute inset-x-2 bottom-1 top-7 flex items-center gap-px opacity-70">
      {bars.map((height, index) => (
        <i
          key={index}
          className="min-w-px flex-1 rounded-full"
          style={{ height: `${Math.max(8, height * 100)}%`, backgroundColor: color }}
        />
      ))}
    </span>
  );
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
  const [meterLevels, setMeterLevels] = useState<Record<string, number>>({});
  const ctxRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const rafRef = useRef<number | null>(null);
  const playheadRef = useRef(initialPlayheadSec);
  const playingRef = useRef(false);
  const startRef = useRef<(offset?: number) => void>(() => undefined);
  const buffersRef = useRef<Record<string, AudioBuffer>>({});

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

  const setPlayhead = useCallback((time: number, syncParent = true) => {
    const next = Math.max(0, time);
    playheadRef.current = next;
    setPlayheadSec(next);
    if (syncParent) onPlayheadChange(next);
  }, [onPlayheadChange]);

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
        restoredTracks = (parsed.tracks || [])
          .map((track, index) => migrateTrack(track, index))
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
      onError("Saved Studio project could not be restored; starting with the loaded stems.");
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
    () => Array.from({ length: Math.ceil(timelineDuration / barSeconds) + 1 }, (_, index) => index)
      .filter((bar) => bar % markStride === 0),
    [barSeconds, markStride, timelineDuration]
  );

  const updateTrack = useCallback((trackId: string, update: (track: StudioTrack) => StudioTrack) => {
    setTracks((current) => current.map((track) => (track.id === trackId ? update(track) : track)));
  }, []);

  const updateSettings = useCallback(
    (track: StudioTrack, update: TrackUpdate) => {
      if (track.sourceChannel === "vocal") {
        setVocal(update);
      } else if (track.sourceChannel === "beat") {
        setBeat(update);
      } else {
        updateTrack(track.id, (current) => ({ ...current, config: update(current.config) }));
      }
    },
    [setBeat, setVocal, updateTrack]
  );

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
    setMeterLevels({});
  }, []);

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
      setPlayhead(offset);
      const startedAt = ctx.currentTime;
      const meterData = new Uint8Array(masterAnalyser.frequencyBinCount);
      const tick = () => {
        const elapsed = offset + (ctx.currentTime - startedAt);
        if (loopEnabled && elapsed >= loopEndSec) {
          startRef.current(loopStartSec);
          return;
        }
        setPlayhead(elapsed, false);
        const levels: Record<string, number> = {};
        for (const [trackId, analyser] of analyserByTrack) {
          analyser.getByteTimeDomainData(meterData);
          let peak = 0;
          for (const sample of meterData) peak = Math.max(peak, Math.abs(sample - 128) / 128);
          levels[trackId] = Math.min(100, Math.round(peak * 150));
        }
        masterAnalyser.getByteTimeDomainData(meterData);
        let masterPeak = 0;
        for (const sample of meterData) masterPeak = Math.max(masterPeak, Math.abs(sample - 128) / 128);
        levels.master = Math.min(100, Math.round(masterPeak * 150));
        setMeterLevels(levels);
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

  const addTrack = () => {
    const index = tracks.length;
    const track: StudioTrack = {
      id: uid("track"),
      name: `Track ${index + 1}`,
      color: TRACK_COLORS[index % TRACK_COLORS.length],
      config: { ...DEFAULT_CHANNEL_SETTINGS },
      clips: [],
    };
    setTracks((current) => [...current, track]);
    setSelectedChannel(track.id);
  };

  const addClips = async (track: StudioTrack, fileList: FileList | null) => {
    if (!fileList) return;
    if (track.sourceChannel) {
      const file = fileList[0];
      if (file) await onLoadSimpleFile(file, track.sourceChannel);
      return;
    }
    try {
      const ctx = ensureContext();
      for (const file of Array.from(fileList)) {
        const fileRef = uid("file");
        await putFile(fileRef, file);
        const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
        setBuffers((current) => ({ ...current, [fileRef]: buffer }));
        const clip: StudioClip = {
          id: uid("clip"),
          fileRef,
          name: file.name,
          startSec: 0,
          durationSec: buffer.duration,
          trimStartSec: 0,
          trimEndSec: buffer.duration,
        };
        updateTrack(track.id, (current) => ({ ...current, clips: [...current.clips, clip] }));
      }
    } catch {
      onError("Unable to load this audio clip.");
    }
  };

  const snap = (value: number) => {
    const grid = snapEnabled ? beatSeconds / 4 : 0;
    return grid ? Math.max(0, Math.round(value / grid) * grid) : Math.max(0, value);
  };
  const moveClip = (trackId: string, clipId: string, startSec: number) => {
    updateTrack(trackId, (track) => ({
      ...track,
      clips: track.clips.map((clip) =>
        clip.id === clipId ? { ...clip, startSec: snap(startSec) } : clip
      ),
    }));
  };
  const resizeClip = (trackId: string, clipId: string, durationSec: number) => {
    updateTrack(trackId, (track) => ({
      ...track,
      clips: track.clips.map((clip) =>
        clip.id === clipId
          ? {
              ...clip,
              durationSec: Math.max(0.25, snap(durationSec)),
              trimEndSec: Math.min(
                clip.trimStartSec + Math.max(0.25, snap(durationSec)),
                buffers[clip.fileRef]?.duration || clip.durationSec
              ),
            }
          : clip
      ),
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
      <details key={`${track.id}-fx-${number}`} open={number === 1} className="rounded-lg border border-white/[0.08] bg-white/[0.02]">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-2.5 py-2 text-[11px] text-slate-200">
          <button
            type="button"
            aria-label={`${enabled ? "Disable" : "Enable"} ${title}`}
            aria-pressed={enabled}
            onClick={(event) => {
              event.preventDefault();
              updateSettings(track, (current) => ({ ...current, [enabledKey]: !enabled }));
            }}
            className={`h-2.5 w-2.5 shrink-0 rounded-full border ${enabled ? "border-emerald-300 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" : "border-zinc-600 bg-zinc-700"}`}
          />
          <span className="font-mono text-[10px] text-zinc-500">Slot {number}</span>
          <span>{title}</span>
        </summary>
        <div className={`space-y-2 border-t border-white/[0.06] px-2.5 py-2 ${enabled ? "" : "pointer-events-none opacity-40"}`}>
          {content}
        </div>
      </details>
    );
  };

  return (
    <div className="flex h-[calc(100dvh-12rem)] min-h-[380px] flex-col gap-2 overflow-hidden text-white">
      <section className="flex min-h-0 flex-[48] flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a0a12]">
        <div className="flex h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={playing ? stop : () => start(playheadSec)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-violet-600 text-white transition hover:bg-violet-500"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stop();
                setPlayhead(0);
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] text-slate-300 hover:text-white"
              aria-label="Stop and rewind"
            >
              <Square className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-pressed={loopEnabled}
              onClick={() => setLoopEnabled((current) => !current)}
              className={`h-9 rounded-lg border px-2.5 text-[11px] ${loopEnabled ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200" : "border-white/[0.1] text-slate-400"}`}
            >
              Loop
            </button>
            <span className="min-w-[94px] rounded-md border border-white/[0.08] bg-black/40 px-2 py-1 text-center font-mono text-xs tabular-nums text-emerald-300">
              {formatLcdTime(playheadSec)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <label className="flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.1] px-2 text-[10px] text-zinc-400">
              BPM
              <input
                type="number"
                min={40}
                max={240}
                value={bpm}
                onChange={(event) => setBpm(Math.min(240, Math.max(40, Number(event.target.value) || 40)))}
                className="w-12 bg-transparent text-center font-mono text-xs tabular-nums text-white outline-none"
                aria-label="Tempo in beats per minute"
              />
            </label>
            <span className="inline-flex h-9 items-center rounded-lg border border-white/[0.1] px-2.5 font-mono text-[11px] text-slate-300">4/4</span>
            <button
              type="button"
              onClick={() => setSnapEnabled((current) => !current)}
              aria-pressed={snapEnabled}
              className={`h-9 rounded-lg border px-2.5 text-[11px] ${snapEnabled ? "border-violet-400/40 bg-violet-500/15 text-violet-200" : "border-white/[0.1] text-slate-400"}`}
            >
              Snap
            </button>
            <button type="button" onClick={() => setZoom((current) => Math.max(20, current - 12))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] text-slate-300" aria-label="Zoom out">
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => setZoom((current) => Math.min(120, current + 12))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] text-slate-300" aria-label="Zoom in">
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={addTrack} className="inline-flex h-9 items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-3 text-xs font-semibold text-white hover:brightness-110">
              <Plus className="h-3.5 w-3.5" /> Track
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid min-w-0 grid-cols-[210px_minmax(0,1fr)]">
            <div className="sticky left-0 z-10 border-r border-white/[0.08] bg-[#0a0a12]">
              <div className="flex h-7 items-center px-3 font-mono text-[9px] uppercase tracking-wider text-zinc-500">Playlist · Tracks</div>
              {tracks.map((track) => {
                const config = trackSettings(track);
                return (
                  <div
                    key={track.id}
                    className="relative flex h-[76px] flex-col justify-center gap-1.5 border-t border-white/[0.06] px-3 pl-4"
                    onClick={() => setSelectedChannel(track.id)}
                  >
                    <span className="absolute inset-y-2 left-0 w-1 rounded-r" style={{ backgroundColor: track.color }} />
                    <input
                      value={track.name}
                      onChange={(event) => updateTrack(track.id, (current) => ({ ...current, name: event.target.value }))}
                      aria-label={`${track.name} track name`}
                      className="w-full bg-transparent text-xs font-medium text-white outline-none"
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-pressed={config.muted}
                        onClick={() => updateSettings(track, (current) => ({ ...current, muted: !current.muted }))}
                        className={`h-5 w-6 rounded border text-[9px] font-bold ${config.muted ? "border-rose-400/40 bg-rose-500/15 text-rose-200" : "border-white/[0.08] text-zinc-400"}`}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        aria-pressed={config.solo}
                        onClick={() => updateSettings(track, (current) => ({ ...current, solo: !current.solo }))}
                        className={`h-5 w-6 rounded border text-[9px] font-bold ${config.solo ? "border-amber-400/40 bg-amber-500/15 text-amber-200" : "border-white/[0.08] text-zinc-400"}`}
                      >
                        S
                      </button>
                      <label className="ml-auto inline-flex h-5 cursor-pointer items-center gap-1 rounded border border-white/[0.08] px-1.5 text-[9px] text-zinc-300 hover:text-white">
                        <Upload className="h-3 w-3" />
                        {track.sourceChannel ? "Stem" : "Clip"}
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
                <div className="absolute inset-x-0 top-0 h-7 border-b border-white/[0.08] bg-white/[0.015]">
                  {barMarks.map((bar) => (
                    <span
                      key={bar}
                      className="absolute top-1 font-mono text-[9px] tabular-nums text-zinc-500"
                      style={{ left: `${bar * barSeconds * zoom + 4}px` }}
                    >
                      {bar + 1}
                    </span>
                  ))}
                  {loopEnabled && (
                    <div
                      role="button"
                      aria-label="Move loop region"
                      tabIndex={0}
                      className="absolute top-0 h-6 cursor-grab border-x border-emerald-300/50 bg-emerald-400/10"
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
                      <span className="absolute left-1 top-0 text-[8px] uppercase tracking-widest text-emerald-200">Loop</span>
                    </div>
                  )}
                </div>
                {tracks.map((track, index) => (
                  <div
                    key={track.id}
                    className="absolute inset-x-0 border-b border-white/[0.06]"
                    style={{ top: 28 + index * TRACK_HEIGHT, height: TRACK_HEIGHT }}
                    onPointerDown={seekFromPointer}
                    onClick={() => setSelectedChannel(track.id)}
                  >
                    {track.clips.map((clip) => {
                      const buffer = buffers[clip.fileRef];
                      return (
                        <div
                          key={clip.id}
                          className="absolute top-2 h-[60px] overflow-hidden rounded-md border px-2 pt-1.5 text-[10px] text-white shadow-sm"
                          style={{
                            left: clip.startSec * zoom,
                            width: Math.max(30, (clip.trimEndSec - clip.trimStartSec) * zoom),
                            borderColor: `${track.color}88`,
                            backgroundColor: `${track.color}22`,
                          }}
                          onPointerDown={(event) => {
                            event.stopPropagation();
                            event.currentTarget.setPointerCapture(event.pointerId);
                            const startX = event.clientX;
                            const originalStart = clip.startSec;
                            const onMove = (moveEvent: PointerEvent) =>
                              moveClip(track.id, clip.id, originalStart + (moveEvent.clientX - startX) / zoom);
                            const onUp = () => {
                              window.removeEventListener("pointermove", onMove);
                              window.removeEventListener("pointerup", onUp);
                            };
                            window.addEventListener("pointermove", onMove);
                            window.addEventListener("pointerup", onUp);
                          }}
                        >
                          <span className="relative z-[1] block truncate">{clip.name}</span>
                          <ClipWaveform buffer={buffer} color={track.color} />
                          <button
                            type="button"
                            aria-label={`Remove ${clip.name}`}
                            className="absolute right-1 top-1 z-[2] rounded bg-black/40 p-0.5 text-white/80 hover:text-white"
                            onPointerDown={(event) => event.stopPropagation()}
                            onClick={(event) => {
                              event.stopPropagation();
                              updateTrack(track.id, (current) => ({
                                ...current,
                                clips: current.clips.filter((item) => item.id !== clip.id),
                              }));
                              setBuffers((current) => {
                                const next = { ...current };
                                delete next[clip.fileRef];
                                return next;
                              });
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                          <span
                            role="button"
                            aria-label={`Trim ${clip.name}`}
                            tabIndex={0}
                            className="absolute right-0 top-0 z-[2] h-full w-2 cursor-ew-resize"
                            onPointerDown={(event) => {
                              event.stopPropagation();
                              event.currentTarget.setPointerCapture(event.pointerId);
                              const startX = event.clientX;
                              const originalDuration = clip.trimEndSec - clip.trimStartSec;
                              const onMove = (moveEvent: PointerEvent) =>
                                resizeClip(track.id, clip.id, originalDuration + (moveEvent.clientX - startX) / zoom);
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
                    Drop audio stems or click + Track to begin
                  </button>
                )}
                <div className="pointer-events-none absolute bottom-0 top-0 z-[3] w-px bg-amber-300 shadow-[0_0_7px_rgba(252,211,77,0.8)]" style={{ left: playheadSec * zoom }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="flex min-h-0 flex-[52] gap-2 overflow-hidden">
        <div className="min-w-0 flex-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0a0a12]">
          <div className="flex h-full min-w-max items-stretch gap-1.5 p-2">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setSelectedChannel("master")}
              className={`flex w-[88px] shrink-0 flex-col items-center gap-1 rounded-lg border px-2 py-2 ${selectedChannel === "master" ? "border-amber-400/60 bg-amber-400/[0.06]" : "border-white/[0.08] bg-white/[0.02]"}`}
            >
              <span className="max-w-full truncate text-[10px] font-semibold text-amber-200">Master</span>
              <div className="flex h-3 w-full items-center rounded-full bg-white/[0.06] p-px">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500" style={{ width: `${meterLevels.master || 0}%` }} />
              </div>
              <span className="font-mono text-[9px] tabular-nums text-zinc-400">{Math.round(master.gain * 100)}%</span>
              <input
                aria-label="Master volume fader"
                type="range"
                min="0.5"
                max="1.5"
                step="0.01"
                value={master.gain}
                onDoubleClick={() => setMaster((current) => ({ ...current, gain: DEFAULT_MASTER.gain }))}
                onChange={(event) => setMaster((current) => ({ ...current, gain: Number(event.target.value) }))}
                className="h-20 w-5 accent-amber-400 [direction:rtl] [writing-mode:vertical-lr]"
              />
              <span className="font-mono text-[9px] tabular-nums text-zinc-500">{formatDb(master.gain)}</span>
              <div className="mt-auto flex items-center gap-1 text-[9px] text-zinc-500">L&nbsp; C&nbsp; R</div>
            </div>

            {tracks.map((track) => {
              const config = trackSettings(track);
              const selected = selectedChannel === track.id;
              return (
                <div
                  key={`strip-${track.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedChannel(track.id)}
                  className={`flex w-[88px] shrink-0 flex-col items-center gap-1 rounded-lg border px-2 py-2 ${selected ? "bg-white/[0.04]" : "border-white/[0.08] bg-white/[0.02]"}`}
                  style={{ borderColor: selected ? `${track.color}aa` : undefined }}
                >
                  <span className="max-w-full truncate text-[10px] font-semibold" style={{ color: track.color }}>{track.name}</span>
                  <div className="flex h-3 w-full items-center rounded-full bg-white/[0.06] p-px">
                    <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500" style={{ width: `${meterLevels[track.id] || 0}%` }} />
                  </div>
                  <span className="font-mono text-[9px] tabular-nums text-zinc-400">{Math.round(config.volume * 100)}%</span>
                  <input
                    aria-label={`${track.name} volume fader`}
                    type="range"
                    min="0"
                    max="1.5"
                    step="0.01"
                    value={config.volume}
                    onDoubleClick={() => updateSettings(track, (current) => ({ ...current, volume: track.sourceChannel === "beat" ? 0.92 : 1 }))}
                    onChange={(event) => updateSettings(track, (current) => ({ ...current, volume: Number(event.target.value) }))}
                    className="h-20 w-5 accent-violet-400 [direction:rtl] [writing-mode:vertical-lr]"
                    onClick={(event) => event.stopPropagation()}
                  />
                  <span className="font-mono text-[9px] tabular-nums text-zinc-500">{formatDb(config.volume)}</span>
                  <div className="flex w-full items-center gap-1">
                    <button
                      type="button"
                      aria-pressed={config.muted}
                      onClick={(event) => {
                        event.stopPropagation();
                        updateSettings(track, (current) => ({ ...current, muted: !current.muted }));
                      }}
                      className={`h-5 flex-1 rounded border text-[9px] font-bold ${config.muted ? "border-rose-400/40 bg-rose-500/15 text-rose-200" : "border-white/[0.08] text-zinc-500"}`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      aria-pressed={config.solo}
                      onClick={(event) => {
                        event.stopPropagation();
                        updateSettings(track, (current) => ({ ...current, solo: !current.solo }));
                      }}
                      className={`h-5 flex-1 rounded border text-[9px] font-bold ${config.solo ? "border-amber-400/40 bg-amber-500/15 text-amber-200" : "border-white/[0.08] text-zinc-500"}`}
                    >
                      S
                    </button>
                  </div>
                  <span className="mt-auto w-full text-center font-mono text-[9px] tabular-nums text-zinc-500">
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

        <aside className="flex w-[290px] shrink-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a0a12]">
          {selectedChannel === "master" ? (
            <>
              <div className="flex h-10 shrink-0 items-center justify-between border-b border-white/[0.08] px-3">
                <div>
                  <div className="text-xs font-semibold text-amber-200">Master FX Rack</div>
                  <div className="text-[9px] text-zinc-500">Master Bus · Loudness &amp; Limiter</div>
                </div>
                <button type="button" onClick={() => setMaster(DEFAULT_MASTER)} title="Reset master settings" className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/[0.08] text-zinc-400 hover:text-white">
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
                <StudioSelect
                  label="Target Streaming Loudness"
                  value={String(master.targetLufs)}
                  onChange={(value) => setMaster((current) => ({ ...current, targetLufs: Number(value) as MasterSettings["targetLufs"] }))}
                  options={LUFS_OPTIONS}
                  minMenuWidth={0}
                />
                <div><div className="flex justify-between text-[10px] text-slate-400"><span>Master Output Gain</span><span className="font-mono tabular-nums text-amber-200">{Math.round(master.gain * 100)}%</span></div><StudioSlider ariaLabel="Master output gain" value={master.gain} min={0.5} max={1.5} step={0.01} defaultValue={DEFAULT_MASTER.gain} accent="amber" onChange={(value) => setMaster((current) => ({ ...current, gain: value }))} /></div>
                <div><div className="flex justify-between text-[10px] text-slate-400"><span>Master Bus Punch / Glue</span><span className="font-mono tabular-nums">{Math.round(master.punch * 100)}%</span></div><StudioSlider ariaLabel="Master bus punch" value={master.punch} min={0} max={1} step={0.05} defaultValue={DEFAULT_MASTER.punch} accent="amber" onChange={(value) => setMaster((current) => ({ ...current, punch: value }))} /></div>
                <div><div className="flex justify-between text-[10px] text-slate-400"><span>Analog Tape Warmth</span><span className="font-mono tabular-nums">{Math.round(master.warmth * 100)}%</span></div><StudioSlider ariaLabel="Analog tape warmth" value={master.warmth} min={0} max={1} step={0.05} defaultValue={DEFAULT_MASTER.warmth} accent="amber" onChange={(value) => setMaster((current) => ({ ...current, warmth: value }))} /></div>
                <div><div className="flex justify-between text-[10px] text-slate-400"><span>True Peak Limiter Ceiling</span><span className="font-mono tabular-nums text-amber-200">{master.limiterCeilingDb.toFixed(1)} dBTP</span></div><StudioSlider ariaLabel="Limiter ceiling" value={master.limiterCeilingDb} min={-3} max={-0.1} step={0.1} defaultValue={DEFAULT_MASTER.limiterCeilingDb} accent="amber" onChange={(value) => setMaster((current) => ({ ...current, limiterCeilingDb: value }))} /></div>
                <label className="flex items-center gap-2 border-t border-white/[0.06] pt-2 text-[10px] text-zinc-300">
                  <input type="checkbox" checked={master.vocalPocket} onChange={(event) => setMaster((current) => ({ ...current, vocalPocket: event.target.checked }))} className="accent-emerald-400" />
                  Auto Vocal Pocket (-2.5 dB @ 2.5 kHz)
                </label>
              </div>
            </>
          ) : (() => {
            const selectedTrack = tracks.find((track) => track.id === selectedChannel) || tracks[0];
            if (!selectedTrack) return <div className="p-3 text-xs text-zinc-500">Select a mixer channel.</div>;
            const config = trackSettings(selectedTrack);
            const slider = (
              label: string,
              key: "highpassHz" | "lowDb" | "midDb" | "highDb" | "deEsser" | "compAmount" | "reverbWet" | "delayWet",
              min: number,
              max: number,
              step: number,
              defaultValue: number,
              accent: "purple" | "emerald" | "amber" | "cyan" = "purple",
              unit = ""
            ) => (
              <div key={key}>
                <div className="flex justify-between text-[10px] text-zinc-400">
                  <span>{label}</span>
                  <span className="font-mono tabular-nums text-zinc-200">{key.endsWith("Db") ? `${config[key] > 0 ? "+" : ""}${config[key]} dB` : `${config[key]}${unit}`}</span>
                </div>
                <StudioSlider
                  ariaLabel={label}
                  value={config[key]}
                  min={min}
                  max={max}
                  step={step}
                  defaultValue={defaultValue}
                  accent={accent}
                  onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, [key]: value }))}
                />
              </div>
            );
            const slot = (
              number: number,
              title: string,
              enabledKey: keyof ChannelSettings,
              body: React.ReactNode
            ) => renderFxSlot(selectedTrack, number, title, enabledKey, body);
            return (
              <>
                <div className="flex h-10 shrink-0 items-center justify-between border-b border-white/[0.08] px-3">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold" style={{ color: selectedTrack.color }}>{selectedTrack.name}</div>
                    <div className="text-[9px] text-zinc-500">Insert FX · 6 slots</div>
                  </div>
                  <button type="button" onClick={() => updateSettings(selectedTrack, () => selectedTrack.sourceChannel === "vocal" ? DEFAULT_VOCAL_SETTINGS : selectedTrack.sourceChannel === "beat" ? DEFAULT_BEAT_SETTINGS : DEFAULT_CHANNEL_SETTINGS)} title="Reset channel effects" className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/[0.08] text-zinc-400 hover:text-white">
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2.5">
                  {slot(1, "HPF / De-Mud", "hpfEnabled", slider("High-pass frequency", "highpassHz", 20, 200, 1, 90, "purple", " Hz"))}
                  {slot(2, "3-Band EQ", "eqEnabled", <div className="grid grid-cols-3 gap-2">{slider("Low", "lowDb", -12, 12, 0.5, 0, "purple", " dB")}{slider("Mid", "midDb", -12, 12, 0.5, 0, "purple", " dB")}{slider("High", "highDb", -12, 12, 0.5, 0, "purple", " dB")}</div>)}
                  {slot(3, "De-Esser · 6.5 kHz", "deEsserEnabled", slider("De-Esser amount", "deEsser", 0, 1, 0.05, 0, "cyan", "%"))}
                  {slot(4, "Compressor", "compressorEnabled", slider("Compressor amount", "compAmount", 0, 1, 0.05, 0, "amber", "%"))}
                  {slot(5, "Studio Reverb", "reverbEnabled", <>
                    {slider("Reverb wet", "reverbWet", 0, 0.8, 0.02, 0, "cyan", "%")}
                    <StudioSelect label="Room" value={config.reverbSpace} onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, reverbSpace: value as ReverbSpace }))} options={REVERB_OPTIONS} minMenuWidth={0} />
                  </>)}
                  {slot(6, "Echo / Delay · 220 ms", "delayEnabled", <>
                    {slider("Delay wet", "delayWet", 0, 0.5, 0.02, 0, "cyan", "%")}
                    <div className="flex justify-between text-[10px] text-zinc-400"><span>Delay time</span><span className="font-mono tabular-nums">{config.delayMs} ms</span></div>
                    <StudioSlider ariaLabel="Delay time" value={config.delayMs} min={80} max={500} step={10} defaultValue={220} accent="cyan" onChange={(value) => updateSettings(selectedTrack, (current) => ({ ...current, delayMs: value }))} />
                  </>)}
                </div>
              </>
            );
          })()}
        </aside>
      </section>
    </div>
  );
}
