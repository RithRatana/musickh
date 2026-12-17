"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Plus, Play, RotateCcw, Save, Square, Trash2, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { StudioSlider } from "@/components/StudioSlider";
import { createImpulseResponse } from "@/lib/audio-wav-export";

type ReverbSpace = "room" | "hall" | "plate" | "booth";

export interface AdvancedMasterSettings {
  gain: number;
  punch: number;
  warmth: number;
  limiterCeilingDb: number;
  targetLufs: -14 | -11 | -9 | -16;
  vocalPocket: boolean;
}

interface TrackEffectRack {
  lowDb: number;
  midDb: number;
  highDb: number;
  highpassHz: number;
  deEsser: number;
  compAmount: number;
  reverbWet: number;
  reverbSpace: ReverbSpace;
}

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
  muted: boolean;
  solo: boolean;
  volume: number;
  pan: number;
  effects: TrackEffectRack;
  clips: StudioClip[];
}

interface StudioProjectState {
  version: 1;
  tracks: StudioTrack[];
  snapEnabled: boolean;
  zoom: number;
  playheadSec: number;
  master: AdvancedMasterSettings;
}

const STORAGE_KEY = "musickh:mixing-mastering:advanced-project";

const DEFAULT_RACK: TrackEffectRack = {
  lowDb: 0,
  midDb: 0,
  highDb: 0,
  highpassHz: 20,
  deEsser: 0,
  compAmount: 0,
  reverbWet: 0,
  reverbSpace: "room",
};

const REVERB_OPTIONS: StudioSelectOption[] = [
  { value: "room", label: "Small Room" },
  { value: "hall", label: "Warm Hall" },
  { value: "plate", label: "Plate" },
  { value: "booth", label: "Studio Booth" },
];

const LufsOptions: StudioSelectOption[] = [
  { value: "-14", label: "-14 LUFS · Spotify / YT" },
  { value: "-11", label: "-11 LUFS · Club / Loud" },
  { value: "-9", label: "-9 LUFS · Max Loud" },
  { value: "-16", label: "-16 LUFS · Podcast" },
];

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function openFileDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("musickh-studio-files", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("files")) db.createObjectStore("files");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function putFile(fileRef: string, file: Blob) {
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

export function AdvancedStudioTimeline({
  master,
  setMaster,
  simpleVocalFile,
  simpleBeatFile,
  simpleVocalBuffer,
  simpleBeatBuffer,
}: {
  master: AdvancedMasterSettings;
  setMaster: (updater: (current: AdvancedMasterSettings) => AdvancedMasterSettings) => void;
  simpleVocalFile: File | null;
  simpleBeatFile: File | null;
  simpleVocalBuffer: AudioBuffer | null;
  simpleBeatBuffer: AudioBuffer | null;
}) {
  const [tracks, setTracks] = useState<StudioTrack[]>([]);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [zoom, setZoom] = useState(44);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [buffers, setBuffers] = useState<Record<string, AudioBuffer>>({});
  const buffersRef = useRef<Record<string, AudioBuffer>>({});
  const [initialized, setInitialized] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const wallStartRef = useRef(0);
  const offsetRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const ensureContext = useCallback(() => {
    if (!ctxRef.current) ctxRef.current = new AudioContext();
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  useEffect(() => {
    buffersRef.current = buffers;
  }, [buffers]);

  useEffect(() => {
    if (initialized) return;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as StudioProjectState;
        setTracks(parsed.tracks || []);
        setSnapEnabled(parsed.snapEnabled ?? true);
        setZoom(parsed.zoom || 44);
        setPlayheadSec(parsed.playheadSec || 0);
        setInitialized(true);
        return;
      } catch {
        // Fall through to simple-track seeding.
      }
    }

    const seeded: StudioTrack[] = [];
    if (simpleVocalFile && simpleVocalBuffer) {
      seeded.push({
        id: uid("track"),
        name: simpleVocalFile.name.replace(/\.[^.]+$/, "") || "Vocal",
        muted: false,
        solo: false,
        volume: 1,
        pan: 0,
        effects: { ...DEFAULT_RACK },
        clips: [{ id: uid("clip"), fileRef: "simple-vocal", name: simpleVocalFile.name, startSec: 0, durationSec: simpleVocalBuffer.duration, trimStartSec: 0, trimEndSec: simpleVocalBuffer.duration }],
      });
      setBuffers((current) => ({ ...current, "simple-vocal": simpleVocalBuffer }));
    }
    if (simpleBeatFile && simpleBeatBuffer) {
      seeded.push({
        id: uid("track"),
        name: simpleBeatFile.name.replace(/\.[^.]+$/, "") || "Beat",
        muted: false,
        solo: false,
        volume: 0.92,
        pan: 0,
        effects: { ...DEFAULT_RACK },
        clips: [{ id: uid("clip"), fileRef: "simple-beat", name: simpleBeatFile.name, startSec: 0, durationSec: simpleBeatBuffer.duration, trimStartSec: 0, trimEndSec: simpleBeatBuffer.duration }],
      });
      setBuffers((current) => ({ ...current, "simple-beat": simpleBeatBuffer }));
    }
    setTracks(seeded);
    setInitialized(true);
  }, [initialized, simpleBeatBuffer, simpleBeatFile, simpleVocalBuffer, simpleVocalFile]);

  useEffect(() => {
    if (!initialized) return;
    const state: StudioProjectState = { version: 1, tracks, snapEnabled, zoom, playheadSec, master };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [initialized, master, playheadSec, snapEnabled, tracks, zoom]);

  useEffect(() => {
    if (!initialized) return;
    void (async () => {
      const ctx = ensureContext();
      const next = { ...buffersRef.current };
      for (const track of tracks) {
        for (const clip of track.clips) {
          if (next[clip.fileRef]) continue;
          const blob = await getFile(clip.fileRef);
          if (!blob) continue;
          next[clip.fileRef] = await ctx.decodeAudioData(await blob.arrayBuffer());
        }
      }
      buffersRef.current = next;
      setBuffers(next);
    })();
  }, [ensureContext, initialized, tracks]);

  const duration = useMemo(() => {
    const end = tracks.flatMap((track) => track.clips).reduce((max, clip) => Math.max(max, clip.startSec + (clip.trimEndSec - clip.trimStartSec)), 60);
    return Math.max(60, end);
  }, [tracks]);

  const stop = useCallback(() => {
    sourcesRef.current.forEach((source) => {
      try { source.stop(); } catch { /* already stopped */ }
    });
    sourcesRef.current = [];
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setPlaying(false);
  }, []);

  const start = useCallback((offset = playheadSec) => {
    stop();
    const ctx = ensureContext();
    const anySolo = tracks.some((track) => track.solo);
    const masterGain = ctx.createGain();
    masterGain.gain.value = master.gain;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = master.limiterCeilingDb;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    masterGain.connect(limiter);
    limiter.connect(ctx.destination);

    const sources: AudioBufferSourceNode[] = [];
    for (const track of tracks) {
      if (track.muted || (anySolo && !track.solo)) continue;
      for (const clip of track.clips) {
        const buffer = buffers[clip.fileRef];
        if (!buffer) continue;
        const clipEnd = clip.startSec + (clip.trimEndSec - clip.trimStartSec);
        if (clipEnd <= offset || clip.startSec >= duration) continue;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = track.volume;
        const panner = ctx.createStereoPanner();
        panner.pan.value = track.pan;
        source.connect(panner);
        panner.connect(gain);

        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = track.effects.highpassHz;
        gain.connect(hp);
        const low = ctx.createBiquadFilter();
        low.type = "lowshelf";
        low.frequency.value = 100;
        low.gain.value = track.effects.lowDb;
        hp.connect(low);
        const mid = ctx.createBiquadFilter();
        mid.type = "peaking";
        mid.frequency.value = 2500;
        mid.gain.value = track.effects.midDb;
        low.connect(mid);
        const high = ctx.createBiquadFilter();
        high.type = "highshelf";
        high.frequency.value = 8000;
        high.gain.value = track.effects.highDb;
        mid.connect(high);
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12 - track.effects.compAmount * 18;
        comp.ratio.value = 1 + track.effects.compAmount * 5;
        high.connect(comp);
        comp.connect(masterGain);
        if (track.effects.reverbWet > 0.01) {
          const space = {
            room: { duration: 1.1, decay: 3 },
            hall: { duration: 2.1, decay: 2.4 },
            plate: { duration: 1.6, decay: 1.9 },
            booth: { duration: 0.65, decay: 4 },
          }[track.effects.reverbSpace];
          const convolver = ctx.createConvolver();
          convolver.buffer = createImpulseResponse(ctx, space.duration, space.decay);
          const wetGain = ctx.createGain();
          wetGain.gain.value = track.effects.reverbWet * track.volume;
          comp.connect(convolver);
          convolver.connect(wetGain);
          wetGain.connect(masterGain);
        }

        const clipOffset = Math.max(0, offset - clip.startSec);
        const sourceOffset = clip.trimStartSec + clipOffset;
        const remaining = clip.trimEndSec - sourceOffset;
        source.start(ctx.currentTime + Math.max(0, clip.startSec - offset), sourceOffset, remaining);
        sources.push(source);
      }
    }
    sourcesRef.current = sources;
    offsetRef.current = offset;
    wallStartRef.current = ctx.currentTime;
    setPlaying(true);
    const tick = () => {
      const next = offsetRef.current + (ctx.currentTime - wallStartRef.current);
      setPlayheadSec(next);
      if (next >= duration) {
        stop();
        setPlayheadSec(0);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [buffers, duration, ensureContext, master, playheadSec, stop, tracks]);

  useEffect(() => () => {
    stop();
    if (ctxRef.current) void ctxRef.current.close();
  }, [stop]);

  const addTrack = () => {
    setTracks((current) => [...current, {
      id: uid("track"),
      name: `Track ${current.length + 1}`,
      muted: false,
      solo: false,
      volume: 1,
      pan: 0,
      effects: { ...DEFAULT_RACK },
      clips: [],
    }]);
  };

  const updateTrack = (trackId: string, update: (track: StudioTrack) => StudioTrack) => {
    setTracks((current) => current.map((track) => track.id === trackId ? update(track) : track));
  };

  const addClips = async (trackId: string, files: FileList | null) => {
    if (!files) return;
    const ctx = ensureContext();
    for (const file of Array.from(files)) {
      const fileRef = uid("file");
      await putFile(fileRef, file);
      const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
      setBuffers((current) => ({ ...current, [fileRef]: buffer }));
      updateTrack(trackId, (track) => ({
        ...track,
        clips: [...track.clips, {
          id: uid("clip"),
          fileRef,
          name: file.name,
          startSec: 0,
          durationSec: buffer.duration,
          trimStartSec: 0,
          trimEndSec: buffer.duration,
        }],
      }));
    }
  };

  const snap = (value: number) => snapEnabled ? Math.round(value / 0.25) * 0.25 : value;

  const moveClip = (trackId: string, clipId: string, startSec: number) => {
    updateTrack(trackId, (track) => ({
      ...track,
      clips: track.clips.map((clip) => clip.id === clipId ? { ...clip, startSec: Math.max(0, snap(startSec)) } : clip),
    }));
  };

  const resizeClip = (trackId: string, clipId: string, durationSec: number) => {
    updateTrack(trackId, (track) => ({
      ...track,
      clips: track.clips.map((clip) => clip.id === clipId ? {
        ...clip,
        durationSec: Math.max(0.25, snap(durationSec)),
        trimEndSec: Math.min(clip.trimEndSec, clip.trimStartSec + Math.max(0.25, snap(durationSec))),
      } : clip),
    }));
  };

  const timelineDuration = duration;
  const timelineWidth = timelineDuration * zoom;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={playing ? stop : () => start(playheadSec)} className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-[#9333EA] text-white">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button type="button" onClick={() => { stop(); setPlayheadSec(0); }} className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-white/10"><Square className="h-3.5 w-3.5" /></button>
          <span className="font-mono text-xs text-slate-400">{playheadSec.toFixed(1)}s / {timelineDuration.toFixed(1)}s</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setSnapEnabled((value) => !value)} className={`h-7 rounded border px-2 text-[10px] ${snapEnabled ? "border-violet-400/40 bg-violet-500/15 text-violet-200" : "border-white/10 text-slate-400"}`}>Snap</button>
          <button type="button" onClick={() => setZoom((value) => Math.max(20, value - 12))} className="h-7 w-7 inline-flex items-center justify-center rounded border border-white/10"><ZoomOut className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setZoom((value) => Math.min(120, value + 12))} className="h-7 w-7 inline-flex items-center justify-center rounded border border-white/10"><ZoomIn className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={addTrack} className="h-7 inline-flex items-center gap-1 rounded bg-violet-600 px-2 text-[11px] text-white"><Plus className="h-3.5 w-3.5" />Track</button>
        </div>
      </div>

      <div className="grid grid-cols-[220px_minmax(0,1fr)_260px] gap-3">
        <div className="space-y-2">
          {tracks.map((track) => (
            <div key={track.id} className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-2">
              <input value={track.name} onChange={(event) => updateTrack(track.id, (current) => ({ ...current, name: event.target.value }))} className="w-full rounded border border-white/10 bg-black/20 px-2 py-1 text-xs text-white" />
              <div className="flex gap-1">
                <button type="button" onClick={() => updateTrack(track.id, (current) => ({ ...current, muted: !current.muted }))} className={`h-6 rounded px-2 text-[10px] ${track.muted ? "bg-red-500/30 text-red-200" : "border border-white/10"}`}>M</button>
                <button type="button" onClick={() => updateTrack(track.id, (current) => ({ ...current, solo: !current.solo }))} className={`h-6 rounded px-2 text-[10px] ${track.solo ? "bg-amber-500/30 text-amber-200" : "border border-white/10"}`}>S</button>
                <label className="h-6 ml-auto inline-flex items-center gap-1 rounded border border-white/10 px-2 text-[10px] cursor-pointer"><Upload className="h-3 w-3" />Clip<input type="file" accept="audio/*" multiple className="hidden" onChange={(event) => void addClips(track.id, event.currentTarget.files)} /></label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div><span className="text-[10px] text-slate-400">Volume</span><StudioSlider ariaLabel="Track volume" value={track.volume} min={0} max={1.5} step={0.01} defaultValue={1} accent="purple" onChange={(value) => updateTrack(track.id, (current) => ({ ...current, volume: value }))} /></div>
                <div><span className="text-[10px] text-slate-400">Pan</span><StudioSlider ariaLabel="Track pan" value={track.pan} min={-1} max={1} step={0.01} defaultValue={0} accent="emerald" onChange={(value) => updateTrack(track.id, (current) => ({ ...current, pan: value }))} /></div>
              </div>
            </div>
          ))}
          {tracks.length === 0 && <button type="button" onClick={addTrack} className="w-full rounded-lg border border-dashed border-white/15 py-8 text-xs text-slate-400">Add your first track</button>}
        </div>

        <div className="overflow-x-auto rounded-lg border border-white/[0.08]">
          <div className="relative" style={{ width: timelineWidth, height: Math.max(220, tracks.length * 92 + 24) }} onMouseDown={(event) => {
            if (event.target !== event.currentTarget) return;
            const rect = event.currentTarget.getBoundingClientRect();
            setPlayheadSec(snap(Math.max(0, (event.clientX - rect.left) / zoom)));
          }}>
            <div className="absolute left-0 right-0 top-0 h-5 border-b border-white/[0.08]" />
            {tracks.map((track, index) => (
              <div key={track.id} className="absolute left-0 right-0 border-b border-white/[0.05]" style={{ top: 24 + index * 92, height: 92 }}>
                {track.clips.map((clip) => (
                  <div
                    key={clip.id}
                    className="absolute top-3 h-16 rounded border border-violet-400/40 bg-violet-500/25 px-2 py-1 text-[10px] text-violet-100 cursor-grab"
                    style={{ left: clip.startSec * zoom, width: Math.max(28, (clip.trimEndSec - clip.trimStartSec) * zoom) }}
                    onPointerDown={(event) => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      const originX = event.clientX;
                      const originStart = clip.startSec;
                      const onMove = (moveEvent: PointerEvent) => moveClip(track.id, clip.id, originStart + (moveEvent.clientX - originX) / zoom);
                      const onUp = () => {
                        window.removeEventListener("pointermove", onMove);
                        window.removeEventListener("pointerup", onUp);
                      };
                      window.addEventListener("pointermove", onMove);
                      window.addEventListener("pointerup", onUp);
                    }}
                  >
                    <span className="block truncate">{clip.name}</span>
                    <button type="button" className="absolute right-1 top-1" onClick={() => updateTrack(track.id, (current) => ({ ...current, clips: current.clips.filter((item) => item.id !== clip.id) }))}><Trash2 className="h-3 w-3" /></button>
                    <span
                      className="absolute right-0 top-0 h-full w-2 cursor-ew-resize"
                      onPointerDown={(event) => {
                        event.stopPropagation();
                        event.currentTarget.setPointerCapture(event.pointerId);
                        const originX = event.clientX;
                        const originDuration = clip.trimEndSec - clip.trimStartSec;
                        const onMove = (moveEvent: PointerEvent) => resizeClip(track.id, clip.id, originDuration + (moveEvent.clientX - originX) / zoom);
                        const onUp = () => {
                          window.removeEventListener("pointermove", onMove);
                          window.removeEventListener("pointerup", onUp);
                        };
                        window.addEventListener("pointermove", onMove);
                        window.addEventListener("pointerup", onUp);
                      }}
                    />
                  </div>
                ))}
              </div>
            ))}
            <div className="absolute top-0 bottom-0 w-px bg-amber-300" style={{ left: playheadSec * zoom }} />
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-white/[0.08] p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Master Bus · Loudness & Limiter</span>
            <button type="button" onClick={() => setMaster((current) => ({ ...current, gain: 1.05, punch: 0.45, warmth: 0.2, limiterCeilingDb: -1, targetLufs: -14, vocalPocket: true }))}><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
          <StudioSelect label="Target Streaming Loudness" value={String(master.targetLufs)} onChange={(value) => setMaster((current) => ({ ...current, targetLufs: Number(value) as -14 | -11 | -9 | -16 }))} options={LufsOptions} minMenuWidth={0} />
          <div><span className="text-[10px] text-slate-400">Master Output Gain</span><StudioSlider ariaLabel="Master output gain" value={master.gain} min={0.5} max={1.5} step={0.01} defaultValue={1.05} accent="amber" onChange={(value) => setMaster((current) => ({ ...current, gain: value }))} /></div>
          <div><span className="text-[10px] text-slate-400">Master Bus Punch / Glue</span><StudioSlider ariaLabel="Master bus punch" value={master.punch} min={0} max={1} step={0.05} defaultValue={0.45} accent="amber" onChange={(value) => setMaster((current) => ({ ...current, punch: value }))} /></div>
          <div><span className="text-[10px] text-slate-400">Analog Tape Warmth</span><StudioSlider ariaLabel="Analog tape warmth" value={master.warmth} min={0} max={1} step={0.05} defaultValue={0.2} accent="amber" onChange={(value) => setMaster((current) => ({ ...current, warmth: value }))} /></div>
          <div><span className="text-[10px] text-slate-400">True Peak Limiter Ceiling</span><StudioSlider ariaLabel="Limiter ceiling" value={master.limiterCeilingDb} min={-3} max={-0.1} step={0.1} defaultValue={-1} accent="amber" onChange={(value) => setMaster((current) => ({ ...current, limiterCeilingDb: value }))} /></div>
          <button type="button" onClick={() => localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, tracks, snapEnabled, zoom, playheadSec, master }))} className="h-8 w-full inline-flex items-center justify-center gap-1 rounded border border-white/10 text-xs"><Save className="h-3.5 w-3.5" />Save Project</button>
        </div>
      </div>

      {tracks.map((track) => (
        <details key={`rack-${track.id}`} className="rounded border border-white/[0.08] px-3 py-2">
          <summary className="cursor-pointer text-xs text-slate-300">{track.name} effect rack</summary>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-3">
            {([
              ["lowDb", "Low", -12, 12],
              ["midDb", "Mid", -12, 12],
              ["highDb", "High", -12, 12],
              ["highpassHz", "High-pass", 20, 200],
              ["deEsser", "De-Esser", 0, 1],
              ["compAmount", "Compressor", 0, 1],
              ["reverbWet", "Reverb", 0, 0.8],
            ] as const).map(([key, label, min, max]) => (
              <div key={key}><span className="text-[10px] text-slate-400">{label}</span><StudioSlider ariaLabel={label} value={track.effects[key]} min={min} max={max} step={key === "highpassHz" ? 1 : 0.01} defaultValue={DEFAULT_RACK[key]} accent="purple" onChange={(value) => updateTrack(track.id, (current) => ({ ...current, effects: { ...current.effects, [key]: value } }))} /></div>
            ))}
            <StudioSelect label="Reverb space" value={track.effects.reverbSpace} onChange={(value) => updateTrack(track.id, (current) => ({ ...current, effects: { ...current.effects, reverbSpace: value as ReverbSpace } }))} options={REVERB_OPTIONS} minMenuWidth={0} />
          </div>
        </details>
      ))}
    </div>
  );
}
