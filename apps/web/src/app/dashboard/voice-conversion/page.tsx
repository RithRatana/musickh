"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  AudioWaveform,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  Globe,
  Info,
  Library,
  Lock,
  Mic2,
  Music2,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { StudioAccordion, StudioSelect } from "@/components/StudioSelect";
import { BeforeAfterAudioCompare, ComparisonAudioBundle } from "@/components/BeforeAfterAudioCompare";
import {
  ArrangementControlsPanel,
  ArrangementMode,
  ArrangementState,
  RecreationMode,
} from "@/components/ArrangementControlsPanel/ArrangementControlsPanel";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch, resolveFileUrl } from "@/lib/api";

interface AnalyzedAudio {
  id: string;
  filename: string;
  size_bytes: number;
  duration_seconds: number;
  sample_rate: number;
  channels: number;
  codec_name: string;
  waveform_peaks: number[];
  preview_url: string;
  quality: {
    rms_db: number;
    silence_ratio: number;
    snr_db: number;
    is_acceptable: boolean;
    warnings: string[];
  };
}

interface VocalStudioResult {
  id: string;
  filename: string;
  duration_seconds: number;
  size_bytes: number;
  download_url: string;
}

interface AuthorizedVoiceModel {
  id: string;
  name: string;
  slug: string;
  description?: string;
  owner_name: string;
  availability_status?: "active" | "maintenance" | "disabled";
  model_type: string;
  language: string;
  license_type: string;
  supports_reference_audio: boolean;
  min_reference_seconds: number;
  max_reference_seconds: number;
  capabilities: {
    pitch_shift?: boolean;
    f0_methods?: string[];
    index_rate?: boolean;
    protect_ratio?: boolean;
    voice_similarity?: boolean;
    conversion_quality?: string[];
    preserve_timing?: boolean;
    feature_retrieval?: boolean;
  };
}

interface SongConversionJobItem {
  id: string;
  source_filename: string;
  source_duration_seconds?: number | null;
  voice_model_name: string;
  voice_model_type: string;
  status: string;
  stage: string;
  progress: number;
  output_mode: string;
  visibility: "private" | "public";
  retry_count: number;
  credits_cost: number;
  recreation_mode?: string;
  mastering_report?: {
    engine_used?: string;
    output_lufs?: number;
    true_peak_db?: number;
  } | null;
  error_message?: string | null;
  created_at: string;
  audio: ComparisonAudioBundle;
  events: { id: string; stage: string; progress: number; message: string; created_at: string }[];
}

const PIPELINE_STAGES = [
  { key: "queued", labelEn: "Queued", labelKm: "កំពុងរង់ចាំ" },
  { key: "analyzing_audio", labelEn: "Analyzing", labelKm: "វិភាគសំឡេង" },
  { key: "separating_vocals", labelEn: "Separating", labelKm: "បំបែកសំឡេង" },
  { key: "extracting_features", labelEn: "Features", labelKm: "វិភាគ Key & BPM" },
  { key: "converting_voice", labelEn: "Voice AI", labelKm: "បម្លែងសំឡេង" },
  { key: "generating_instrumental", labelEn: "New Music", labelKm: "បង្កើតភ្លេងថ្មី" },
  { key: "mixing_audio", labelEn: "Auto-Master", labelKm: "Mix & Master" },
  { key: "finalizing", labelEn: "Finalizing", labelKm: "បញ្ចប់" },
  { key: "completed", labelEn: "Completed", labelKm: "បានបញ្ចប់" },
];

const ACCEPTED_AUDIO_EXTENSIONS = [".mp3", ".wav", ".flac"];

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return mins > 0 ? `${mins}:${rem.toString().padStart(2, "0")}` : `${rem}s`;
}

function formatLicenseLabel(licenseType: string, isKm: boolean): string {
  const norm = (licenseType || "").toLowerCase();
  if (norm === "authorized_original" || norm === "licensed_commercial") {
    return isKm ? "អាជ្ញាប័ណ្ណផ្លូវការ" : "Authorized";
  }
  if (norm === "studio_internal") {
    return isKm ? "ស្ទូឌីយោផ្លូវការ" : "Studio Official";
  }
  return licenseType.replaceAll("_", " ");
}

export default function FullSongVoiceConversionStudioPage() {
  const { pushToast } = useToast();
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  // Models & runtime
  const [runtimeMode, setRuntimeMode] = useState<string>("mock_local_cpu");
  const [models, setModels] = useState<AuthorizedVoiceModel[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>("");
  const [langFilter, setLangFilter] = useState<string>("ALL");

  // Voice B mode
  const [voiceSourceMode, setVoiceSourceMode] = useState<"upload" | "library">("library");

  // Step 1 (Song A) & Step 2 (Voice B) uploads
  const [uploadingSong, setUploadingSong] = useState(false);
  const [draggingSong, setDraggingSong] = useState(false);
  const [songAsset, setSongAsset] = useState<AnalyzedAudio | null>(null);
  const [songOriginalFile, setSongOriginalFile] = useState<File | null>(null);
  const [vocalStudioMode, setVocalStudioMode] = useState<"auto" | "manual">("auto");
  const [vocalDenoise, setVocalDenoise] = useState(0.45);
  const [vocalCompressor, setVocalCompressor] = useState(true);
  const [vocalReverbFx, setVocalReverbFx] = useState(false);
  const [vocalPresence, setVocalPresence] = useState(1.5);
  const [vocalExport, setVocalExport] = useState<"wav" | "flac" | "mp3">("wav");
  const [vocalEnhancing, setVocalEnhancing] = useState(false);
  const [vocalStudioResult, setVocalStudioResult] = useState<VocalStudioResult | null>(null);
  const [uploadingRef, setUploadingRef] = useState(false);
  const [draggingRef, setDraggingRef] = useState(false);
  const [refAsset, setRefAsset] = useState<AnalyzedAudio | null>(null);

  // Settings (Suno-tuned defaults for strong belting high notes across ALL models)
  const [instrumentalMode, setInstrumentalMode] = useState<"suno_cover" | "ai_original">("suno_cover");
  const [vocalReverb, setVocalReverb] = useState<"auto" | "off" | "studio" | "lush_hall">("auto");
  const [vocalMixBalance, setVocalMixBalance] = useState<"auto" | "blend" | "balanced" | "lead">("auto");
  const [vocalAutotune, setVocalAutotune] = useState<"auto" | "off" | "natural" | "strong">("auto");
  const [stylePrompt, setStylePrompt] = useState("");
  const [aiBpm, setAiBpm] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [pitchShift, setPitchShift] = useState(0);
  const [f0Method, setF0Method] = useState("rmvpe");
  const [indexRate, setIndexRate] = useState(0.65);
  const [protectRatio, setProtectRatio] = useState(0.35);
  const [beltingStrength, setBeltingStrength] = useState(75);
  const [voiceSimilarity, setVoiceSimilarity] = useState(0.8);
  const [conversionQuality, setConversionQuality] = useState<"standard" | "high">("high");
  const [outputMode, setOutputMode] = useState<
    "final_mix" | "converted_vocals" | "original_instrumental" | "generated_instrumental" | "stems_zip"
  >("final_mix");
  const [visibility, setVisibility] = useState<"private" | "public">("private");

  // Single clean confirmation checkbox
  const [rightsConfirmed, setRightsConfirmed] = useState(false);

  // Auto-first instrumental & arrangement (100% original copyright-free by default)
  const [arrangementMode, setArrangementMode] = useState<ArrangementMode>("auto");
  const [recreationMode, setRecreationMode] = useState<RecreationMode>("original_composition");
  const [genre, setGenre] = useState("auto");
  const [mood, setMood] = useState("auto");
  const [bpm, setBpm] = useState(96);
  const [instruments, setInstruments] = useState<string[]>(["Piano", "Strings", "Bass Guitar", "Studio Drums"]);
  const [arrangement, setArrangement] = useState<ArrangementState>({
    drums_style: "modern_kit",
    bass_style: "warm_sub",
    chord_progression: "auto_original",
    harmony_texture: "layered_pads",
    structure: "intro_verse_chorus_outro",
    dynamics: "dynamic_build",
  });

  const toggleInstrument = (inst: string) => {
    setInstruments((prev) =>
      prev.includes(inst) ? prev.filter((item) => item !== inst) : [...prev, inst],
    );
  };

  // Jobs & abuse report modal
  const [jobs, setJobs] = useState<SongConversionJobItem[]>([]);
  const [refreshingJobs, setRefreshingJobs] = useState(false);
  const [clearingTracks, setClearingTracks] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const jobsInFlightRef = useRef(false);
  const hasLoadedJobsRef = useRef(false);
  const hasLoadedModelsRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [abuseJobId, setAbuseJobId] = useState<string | null>(null);
  const [abuseReason, setAbuseReason] = useState("unauthorized_voice");
  const [abuseDetails, setAbuseDetails] = useState("");

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) || null,
    [models, selectedModelId],
  );
  const caps = selectedModel?.capabilities || {};
  const realInferenceAvailable = runtimeMode === "remote_nvidia_gpu";
  const minRefSec = selectedModel?.min_reference_seconds || 15;
  const maxRefSec = selectedModel?.max_reference_seconds || 60;

  const availableLangs = useMemo(
    () => Array.from(new Set(models.map((m) => m.language.toUpperCase()).filter(Boolean))),
    [models],
  );

  const filteredModels = useMemo(() => {
    return models.filter((model) => {
      if (langFilter !== "ALL" && model.language.toUpperCase() !== langFilter) {
        return false;
      }
      return true;
    });
  }, [langFilter, models]);

  const hasActiveJobs = useMemo(
    () => jobs.some((j) => j.status === "queued" || j.status === "processing"),
    [jobs],
  );

  const loadModels = useCallback(async (allowRetry = true) => {
    const maxAttempts = allowRetry ? 2 : 1;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const [mRes, rtRes] = await Promise.all([
          apiFetch<{ runtime_mode: string; items: AuthorizedVoiceModel[] }>("/song-conversion/models"),
          apiFetch<{ config?: { tools?: { voice_conversion?: { default_engine?: string } } } }>("/studio/runtime-config").catch(() => null),
        ]);
        const adminEngine = (rtRes?.config?.tools?.voice_conversion?.default_engine || "").toLowerCase();
        if (adminEngine === "rvc-v2") {
          setVoiceSourceMode("library");
        } else if (adminEngine === "soulx-singer-svc" || adminEngine === "soulx") {
          setVoiceSourceMode("upload");
        }
        setRuntimeMode(mRes.runtime_mode);
        setModels(mRes.items);
        hasLoadedModelsRef.current = true;
        setLoadError(null);
        if (mRes.items.length) {
          const queryModelId =
            typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("modelId")
              : null;
          setSelectedModelId((prev) => {
            if (prev && mRes.items.some((m) => m.id === prev && m.availability_status !== "maintenance")) return prev;
            if (queryModelId && mRes.items.some((m) => m.id === queryModelId && m.availability_status !== "maintenance")) {
              return queryModelId;
            }
            const activeItems = mRes.items.filter((m) => m.availability_status !== "maintenance");
            const refCapable = activeItems.find((m) => m.supports_reference_audio);
            return (refCapable || activeItems[0])?.id || "";
          });
        }
        return;
      } catch (err: unknown) {
        const isTimeout = err instanceof Error && /timed out/i.test(err.message);
        if (isTimeout && attempt + 1 < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          continue;
        }
        if (hasLoadedModelsRef.current && isTimeout) return;
        setLoadError(err instanceof Error ? err.message : isKm ? "មិនអាចផ្ទុកទិន្នន័យការបំប្លែងសំឡេងបានទេ។" : "Failed to load Voice Conversion.");
        return;
      }
    }
  }, [isKm]);

  const loadJobs = useCallback(async (showSpinner = false, silent = false) => {
    if (jobsInFlightRef.current && !showSpinner) return;
    jobsInFlightRef.current = true;
    if (showSpinner) setRefreshingJobs(true);
    try {
      const jRes = await apiFetch<{ items: SongConversionJobItem[] }>("/song-conversion/jobs?limit=15");
      setJobs(jRes.items);
      hasLoadedJobsRef.current = true;
      setLoadError(null);
    } catch (err: unknown) {
      const isTimeout = err instanceof Error && /timed out/i.test(err.message);
      if (silent || (hasLoadedJobsRef.current && !showSpinner) || (isTimeout && !showSpinner)) {
        return;
      }
      setLoadError(err instanceof Error ? err.message : isKm ? "មិនអាចផ្ទុកបញ្ជីការងារបានទេ។" : "Failed to load conversion jobs.");
    } finally {
      jobsInFlightRef.current = false;
      if (showSpinner) setRefreshingJobs(false);
    }
  }, [isKm]);

  useEffect(() => {
    void Promise.all([loadModels(), loadJobs()]);
  }, [loadModels, loadJobs]);

  const [smoothProgressByJob, setSmoothProgressByJob] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadJobs(false, true);
    }, 2500);
    return () => clearInterval(timer);
  }, [hasActiveJobs, loadJobs]);

  useEffect(() => {
    if (!hasActiveJobs) return;
    const ticker = setInterval(() => {
      setSmoothProgressByJob((prev) => {
        const next: Record<string, number> = { ...prev };
        for (const j of jobs) {
          if (j.status !== "queued" && j.status !== "processing") continue;
          const base = Math.max(1, j.progress || 1);
          const cap = j.stage === "queued" ? 10
            : j.stage === "analyzing_audio" ? 20
            : (j.stage === "separating_vocals" || j.stage === "separating_stems") ? 36
            : j.stage === "extracting_features" ? 50
            : j.stage === "converting_voice" ? 68
            : j.stage === "generating_instrumental" ? 82
            : j.stage === "mixing_audio" ? 92
            : j.stage === "finalizing" ? 98
            : Math.min(95, base + 6);
          const maxAllowed = Math.min(cap, base + 6);
          const cur = Math.min(maxAllowed, Math.max(base, prev[j.id] ?? base));
          next[j.id] = cur < maxAllowed ? cur + 1 : cur;
        }
        return next;
      });
    }, 900);
    return () => clearInterval(ticker);
  }, [hasActiveJobs, jobs]);

  const handleUploadAudio = async (file: File, role: "song" | "reference") => {
    const lowerName = file.name.toLowerCase();
    const validExt = ACCEPTED_AUDIO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      pushToast(
        isKm ? "សូមជ្រើសរើសឯកសារសំឡេងប្រភេទ MP3, WAV ឬ FLAC ប៉ុណ្ណោះ" : "Please upload an MP3, WAV, or FLAC audio file.",
        "error",
      );
      return;
    }

    const setter = role === "song" ? setUploadingSong : setUploadingRef;
    setter(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("role", role);
      const res = await apiFetch<AnalyzedAudio>("/song-conversion/analyze-upload", {
        method: "POST",
        body: fd,
      });
      if (role === "song") {
        setSongOriginalFile(file);
        setVocalStudioResult(null);
        setSongAsset(res);
      } else {
        setRefAsset(res);
      }
      pushToast(
        isKm
          ? role === "song"
            ? "បានបញ្ចូលបទចម្រៀង A ជោគជ័យ"
            : "បានបញ្ចូលសំឡេង B ជោគជ័យ"
          : `Uploaded ${res.filename}`,
        "success",
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : isKm ? "ការបញ្ចូលឯកសារបរាជ័យ" : "Upload failed";
      pushToast(msg, "error");
    } finally {
      setter(false);
    }
  };

  const handleVocalStudioEnhance = async () => {
    if (!songOriginalFile) {
      pushToast(isKm ? "សូមបញ្ចូលបទចម្រៀង A ជាមុនសិន" : "Upload Song A before enhancing.", "error");
      return;
    }
    setVocalEnhancing(true);
    try {
      const fd = new FormData();
      fd.append("file", songOriginalFile);
      fd.append("noise_reduction", "true");
      fd.append("vocal_cleaning", "true");
      fd.append("normalize", "true");
      fd.append("denoise_strength", String(vocalStudioMode === "auto" ? 0.45 : vocalDenoise));
      fd.append("compressor", String(vocalStudioMode === "auto" ? true : vocalCompressor));
      fd.append("reverb", String(vocalStudioMode === "auto" ? false : vocalReverbFx));
      fd.append("presence_db", String(vocalStudioMode === "auto" ? 1.5 : vocalPresence));
      fd.append("export_format", vocalExport);
      const result = await apiFetch<VocalStudioResult>("/audio-dsp/enhance", { method: "POST", body: fd });
      setVocalStudioResult(result);
      pushToast(isKm ? "បានកែលម្អសំឡេងរួចរាល់" : "Vocal Studio processing completed.", "success");
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : (isKm ? "មិនអាចកែលម្អសំឡេងបានទេ" : "Vocal Studio processing failed."), "error");
    } finally {
      setVocalEnhancing(false);
    }
  };

  const voiceBReady = voiceSourceMode === "upload" ? Boolean(refAsset) : Boolean(selectedModelId);

  const handleStartConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!songAsset) {
      pushToast(isKm ? "សូមបញ្ចូលបទចម្រៀងដើម (បទ A) ជាមុនសិន" : "Please upload Song A first.", "error");
      return;
    }
    if (voiceSourceMode === "upload" && !refAsset) {
      pushToast(
        isKm ? `សូមបញ្ចូលសំឡេង B (យ៉ាងតិច ${minRefSec} វិនាទី) ជាមុនសិន` : `Please upload Voice B (at least ${minRefSec}s) first.`,
        "error",
      );
      return;
    }
    if (!selectedModelId) {
      pushToast(isKm ? "សូមជ្រើសរើសគំរូសំឡេង" : "Please select a voice model.", "error");
      return;
    }
    if (!rightsConfirmed) {
      pushToast(
        isKm ? "សូមធីកបញ្ជាក់សិទ្ធិប្រើប្រាស់មុនចាប់ផ្ដើម" : "Please confirm rights checkbox before starting.",
        "error",
      );
      return;
    }

    const effectiveRecreationMode =
      instrumentalMode === "ai_original"
        ? "original_composition"
        : instrumentalMode === "suno_cover"
          ? "authorized_melody_recreation"
          : "classic_cover";

    setSubmitting(true);
    try {
      const res = await apiFetch<{ job_id: string; credits_cost: number }>("/song-conversion/jobs", {
        method: "POST",
        body: JSON.stringify({
          source_file_id: songAsset.id,
          voice_model_id: selectedModelId,
          reference_file_id: voiceSourceMode === "upload" && refAsset ? refAsset.id : undefined,
          recreation_mode: instrumentalMode === "ai_original" ? "original_composition" : effectiveRecreationMode,
          instrumental_mode: instrumentalMode === "ai_original" ? "ai_original" : "original",
          style_prompt: instrumentalMode === "ai_original" && stylePrompt.trim() ? stylePrompt.trim() : undefined,
          vocal_reverb: arrangementMode === "auto" ? "auto" : vocalReverb,
          vocal_mix_balance: arrangementMode === "auto" ? "auto" : vocalMixBalance,
          vocal_autotune: arrangementMode === "auto" ? "auto" : vocalAutotune,
          arrangement_mode: instrumentalMode === "ai_original" ? "auto" : arrangementMode,
          output_mode: outputMode,
          visibility,
          genre: arrangementMode === "auto" ? "auto" : genre === "auto" ? "Khmer Pop" : genre,
          mood: arrangementMode === "auto" ? "auto" : mood === "auto" ? "Emotional" : mood,
          bpm:
            instrumentalMode === "ai_original"
              ? aiBpm.trim()
                ? Math.max(50, Math.min(200, Math.round(Number(aiBpm))))
                : null
              : arrangementMode === "auto"
                ? null
                : bpm,
          instruments: arrangementMode === "auto" ? [] : instruments,
          arrangement,
          pitch_shift: pitchShift,
          f0_method: f0Method,
          index_rate: indexRate,
          protect_ratio: protectRatio,
          rms_mix_rate: Number((1 - beltingStrength / 100).toFixed(2)),
          voice_similarity: voiceSimilarity,
          conversion_quality: conversionQuality,
          preserve_timing: true,
          voice_authorization_confirmed: true,
          original_audio_rights_confirmed: true,
          melody_rights_confirmed: true,
          commercial_use_requested: false,
        }),
      });
      pushToast(
        isKm
          ? "បានចាប់ផ្ដើមបម្លែងសំឡេង + បង្កើតភ្លេងថ្មី"
          : "Voice conversion & original instrumental queued.",
        "success",
      );
      void loadJobs();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : isKm ? "ការចាប់ផ្ដើមបម្លែងបរាជ័យ" : "Failed to start conversion";
      pushToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      await apiFetch(`/song-conversion/jobs/${jobId}/cancel`, { method: "POST" });
      pushToast(isKm ? "បានបោះបង់ការងារ" : "Job cancelled.", "info");
      void loadJobs();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : isKm ? "ការបោះបង់បរាជ័យ" : "Cancel failed", "error");
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      await apiFetch(`/song-conversion/jobs/${jobId}/retry`, { method: "POST" });
      pushToast(isKm ? "បានបញ្ជូនការងារសាកល្បងម្ដងទៀត" : "Job queued for retry.", "success");
      void loadJobs();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : isKm ? "ការសាកល្បងម្ដងទៀតបរាជ័យ" : "Retry failed", "error");
    }
  };

  const handleToggleVisibility = async (job: SongConversionJobItem) => {
    const nextVis = job.visibility === "private" ? "public" : "private";
    try {
      await apiFetch(`/song-conversion/jobs/${job.id}/visibility`, {
        method: "PATCH",
        body: JSON.stringify({ visibility: nextVis }),
      });
      void loadJobs();
    } catch {
      // ignore
    }
  };

  const handleClearSingleTrack = async (jobId: string) => {
    try {
      await apiFetch(`/song-conversion/jobs/${jobId}`, { method: "DELETE" });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      pushToast(isKm ? "បានសម្អាតបទចម្រៀងចេញពីបញ្ជី" : "Track cleared from list.", "info");
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : isKm ? "មិនអាចសម្អាតបានទេ" : "Failed to clear track", "error");
    }
  };

  const handleClearAllTracks = async () => {
    if (clearingTracks) return;
    const clearable = jobs.filter((j) => j.status === "completed" || j.status === "failed" || j.status === "cancelled");
    if (clearable.length === 0) return;
    setClearingTracks(true);
    try {
      await apiFetch("/song-conversion/jobs", { method: "DELETE" });
      setJobs((prev) => prev.filter((j) => j.status === "queued" || j.status === "processing"));
      pushToast(isKm ? "បានសម្អាតបទចម្រៀងទាំងអស់រួចរាល់" : "Cleared finished tracks.", "info");
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : isKm ? "មិនអាចសម្អាតបានទេ" : "Failed to clear tracks", "error");
    } finally {
      setClearingTracks(false);
    }
  };

  const handleSubmitAbuse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!abuseJobId || abuseDetails.trim().length < 5) return;
    try {
      await apiFetch("/song-conversion/abuse-report", {
        method: "POST",
        body: JSON.stringify({
          target_job_id: abuseJobId,
          reason: abuseReason,
          details: abuseDetails,
        }),
      });
      pushToast(isKm ? "បានផ្ញើរបាយការណ៍សុវត្ថិភាពរួចរាល់" : "Abuse report submitted for review.", "success");
      setAbuseJobId(null);
      setAbuseDetails("");
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : isKm ? "ការផ្ញើរបាយការណ៍បរាជ័យ" : "Report failed", "error");
    }
  };


  const readinessHint = !realInferenceAvailable
    ? isKm
      ? "GPU Worker មិនទាន់ភ្ជាប់ — មិនទាន់អាចចាប់ផ្ដើមដំណើរការ AI ពិតបានទេ"
      : "GPU worker offline — real AI inference is currently unavailable"
    : !songAsset
    ? isKm
      ? "ជំហានទី ១៖ សូមបញ្ចូលបទចម្រៀងពេញ (បទ A) ជាមុនសិន"
      : "Step 1: Upload full Song A first"
    : !voiceBReady
    ? isKm
      ? `ជំហានទី ២៖ សូមជ្រើសរើស Model ឬបញ្ចូលសំឡេង B`
      : "Step 2: Select a voice model or upload Voice B"
    : !rightsConfirmed
    ? isKm
      ? "សូមធីកប្រអប់បញ្ជាក់សិទ្ធិខាងលើដើម្បីចាប់ផ្ដើម"
      : "Tick the confirmation checkbox above to start"
    : null;

  return (
    <AppShell>
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 lg:h-full lg:overflow-hidden">
        {/* LEFT PANE: Full-Height Split-Pane Voice Conversion Controls */}
        <form
          onSubmit={handleStartConversion}
          className="w-full lg:w-[500px] xl:w-[560px] lg:h-full min-h-0 shrink-0 rounded-xl border border-white/[0.08] bg-[#0D1124]/85 flex flex-col overflow-hidden"
        >
          {/* Fixed Slim Pane Header */}
          <div className="shrink-0 px-4 py-2.5 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#D8B4FE]">
                <Mic2 className="h-3.5 w-3.5" />
              </span>
              <h1 className="text-xs font-semibold tracking-tight text-white truncate">
                {isKm ? "បម្លែងសំឡេង AI" : "AI Voice Conversion"}
              </h1>
              <Link href="/dashboard/audio-enhancement" className="ml-2 inline-flex items-center gap-1 rounded-md border border-[#A855F7]/30 bg-[#9333EA]/10 px-2 py-1 text-[10px] font-semibold text-[#D8B4FE] hover:bg-[#9333EA]/20 whitespace-nowrap">
                <Sliders className="h-3 w-3" />
                {isKm ? "Vocal Studio" : "Vocal Studio"}
              </Link>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-medium shrink-0 ${
                realInferenceAvailable
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                  : "border-pink-500/25 bg-pink-500/10 text-pink-300"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  realInferenceAvailable ? "bg-emerald-400 animate-pulse" : "bg-pink-400"
                }`}
              />
              <span>
                {realInferenceAvailable
                  ? isKm
                    ? "GPU រួចរាល់"
                    : "GPU Ready"
                  : isKm
                  ? "GPU មិនទាន់ភ្ជាប់"
                  : "GPU Offline"}
              </span>
            </div>
          </div>

          {/* Scrollable Steps Body */}
          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll divide-y divide-white/[0.06]">
            {loadError && (
              <div className="p-3 bg-pink-500/10 text-xs text-pink-200 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 min-w-0">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{loadError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void Promise.all([loadModels(), loadJobs(true)])}
                  className="inline-flex h-6 items-center rounded-md border border-pink-500/35 bg-pink-500/15 px-2 text-[10px] font-semibold text-pink-100 transition hover:bg-pink-500/25 shrink-0"
                >
                  {isKm ? "ព្យាយាមម្ដងទៀត" : "Retry"}
                </button>
              </div>
            )}
            {/* STEP 1: Upload Song A */}
            <section className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-xs text-white flex items-center gap-2">
                  <span
                    className={`h-5 w-5 rounded-md text-[10px] font-bold inline-flex items-center justify-center ${
                      songAsset
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-[#9333EA]/20 text-[#D8B4FE]"
                    }`}
                  >
                    {songAsset ? <Check className="h-3 w-3" /> : "1"}
                  </span>
                  <span>{isKm ? "បញ្ចូលបទចម្រៀងដើម (Song A)" : "Source Song (Song A)"}</span>
                </h2>
                {songAsset ? (
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#9333EA]/15 px-2 py-0.5 text-[10px] font-medium text-[#D8B4FE] tabular-nums">
                      <CheckCircle2 className="h-3 w-3" />
                      {formatDuration(songAsset.duration_seconds)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSongAsset(null)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-pink-500/25 bg-pink-500/10 text-pink-200 hover:bg-pink-500/20 transition"
                      title={isKm ? "លុបបទ A" : "Remove Song A"}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[10px] font-medium text-[#7D76A3]">MP3 · WAV · FLAC</span>
                )}
              </div>

              {!songAsset ? (
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDraggingSong(true);
                  }}
                  onDragLeave={() => setDraggingSong(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDraggingSong(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) void handleUploadAudio(f, "song");
                  }}
                  className={`group flex min-h-[76px] items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-4 cursor-pointer transition-all ${
                    draggingSong
                      ? "border-[#EC4899] bg-[#9333EA]/15"
                      : "border-white/[0.12] bg-[#080B18]/70 hover:border-[#A855F7]/50 hover:bg-[#101530]/60"
                  }`}
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#9333EA]/15 text-[#D8B4FE]">
                    {uploadingSong ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  </span>
                  <div className="text-left min-w-0">
                    <div className="text-xs font-medium text-white truncate">
                      {uploadingSong
                        ? isKm
                          ? "កំពុងវិភាគ និងបញ្ចូលបទ A..."
                          : "Uploading & Analyzing Song A..."
                        : isKm
                        ? "អូសទម្លាក់ ឬចុចជ្រើសរើសបទចម្រៀងពេញ (Song A)"
                        : "Drop or click to upload full Song A"}
                    </div>
                    <div className="text-[11px] text-[#8E88AE]">
                      {isKm ? "AI បំបែកសំឡេងច្រៀង និងភ្លេងដោយស្វ័យប្រវត្តិ" : "AI separates vocals & instrumentals automatically"}
                    </div>
                  </div>
                  <input
                    type="file"
                    accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac"
                    className="hidden"
                    disabled={uploadingSong}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadAudio(f, "song");
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#070A18]/75 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-8 w-8 rounded-lg bg-purple-500/20 border border-purple-400/30 text-purple-300 inline-flex items-center justify-center shrink-0">
                        <Music2 className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{songAsset.filename}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 tabular-nums mt-0.5">
                          <span className="font-semibold text-purple-300">{songAsset.codec_name.toUpperCase()}</span>
                          <span>· {songAsset.sample_rate} Hz</span>
                          <span>· {(songAsset.size_bytes / (1024 * 1024)).toFixed(2)} MB</span>
                        </div>
                      </div>
                    </div>
                    <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-semibold text-white hover:border-purple-400/60 transition shrink-0">
                      <Upload className="h-3 w-3" />
                      <span>{isKm ? "ប្តូរបទ" : "Replace"}</span>
                      <input
                        type="file"
                        accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac"
                        className="hidden"
                        disabled={uploadingSong}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadAudio(f, "song");
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>

                  <div className="flex items-end gap-[2px] h-8 px-1">
                    {songAsset.waveform_peaks.map((p, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
                        className="flex-1 rounded-xs bg-gradient-to-t from-purple-500 to-pink-400"
                      />
                    ))}
                  </div>

                  <audio controls src={resolveFileUrl(songAsset.preview_url)} className="w-full h-9" />
                </div>
              )}
            </section>

            {/* VOCAL STUDIO: Process Song A without leaving Voice Conversion */}
            <section className="mx-4 mb-3 rounded-xl border border-[#A855F7]/25 bg-[#100D25]/80 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-white flex items-center gap-2">
                    <Sliders className="h-3.5 w-3.5 text-[#D8B4FE]" />
                    {isKm ? "Vocal Studio — កែលម្អសំឡេងច្រៀង" : "Vocal Studio — Clean & Polish Audio"}
                  </h3>
                  <p className="mt-1 text-[10px] text-[#9C96B8]">
                    {isKm ? "កែសំឡេងបទ A ដោយមិនចាំបាច់ចាកចេញពី Voice Conversion" : "Enhance Song A here before continuing with voice conversion."}
                  </p>
                </div>
                <span className="rounded-md border border-[#10B981]/25 bg-[#10B981]/10 px-2 py-1 text-[9px] text-[#6EE7B7]">FFmpeg DSP</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setVocalStudioMode("auto")} className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${vocalStudioMode === "auto" ? "border-[#A855F7] bg-[#9333EA]/20 text-white" : "border-white/10 text-[#A8A2C3]"}`}>
                  {isKm ? "ស្វ័យប្រវត្តិ" : "Auto Studio"}
                </button>
                <button type="button" onClick={() => setVocalStudioMode("manual")} className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${vocalStudioMode === "manual" ? "border-[#A855F7] bg-[#9333EA]/20 text-white" : "border-white/10 text-[#A8A2C3]"}`}>
                  {isKm ? "កែដោយដៃ" : "Manual Studio"}
                </button>
              </div>
              {vocalStudioMode === "manual" && (
                <div className="space-y-2 rounded-lg border border-white/[0.08] bg-[#080B18]/70 p-3">
                  <div>
                    <div className="flex justify-between text-[10px] text-[#B8B3D1]"><span>{isKm ? "កម្រិតកាត់សំឡេងរំខាន" : "Noise Reduction"}</span><span>{Math.round(vocalDenoise * 100)}%</span></div>
                    <input aria-label="Noise reduction strength" type="range" min={0.1} max={1} step={0.05} value={vocalDenoise} onChange={(e) => setVocalDenoise(Number(e.target.value))} className="w-full accent-[#B026FF]" />
                  </div>
                  <label className="flex items-center justify-between text-[11px] text-[#D8D3E8]">
                    {isKm ? "Compressor" : "Vocal Compressor"}
                    <input type="checkbox" checked={vocalCompressor} onChange={(e) => setVocalCompressor(e.target.checked)} className="accent-[#B026FF]" />
                  </label>
                  <label className="flex items-center justify-between text-[11px] text-[#D8D3E8]">
                    {isKm ? "Reverb" : "Studio Reverb"}
                    <input type="checkbox" checked={vocalReverbFx} onChange={(e) => setVocalReverbFx(e.target.checked)} className="accent-[#B026FF]" />
                  </label>
                  <div>
                    <div className="flex justify-between text-[10px] text-[#B8B3D1]"><span>{isKm ? "ភាពច្បាស់សំឡេង" : "Vocal Presence"}</span><span>{vocalPresence.toFixed(1)} dB</span></div>
                    <input aria-label="Vocal presence EQ" type="range" min={-4} max={4} step={0.5} value={vocalPresence} onChange={(e) => setVocalPresence(Number(e.target.value))} className="w-full accent-[#B026FF]" />
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                <select aria-label="Vocal Studio export format" value={vocalExport} onChange={(e) => setVocalExport(e.target.value as "wav" | "flac" | "mp3")} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080B18] px-2.5 py-2 text-[10px] text-white">
                  <option value="wav">WAV 24-bit</option><option value="flac">FLAC</option><option value="mp3">MP3 320 kbps</option>
                </select>
                <button type="button" disabled={!songOriginalFile || vocalEnhancing} onClick={() => void handleVocalStudioEnhance()} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#9333EA] to-[#C026D3] px-3 py-2 text-[10px] font-bold text-white disabled:opacity-40">
                  <Sparkles className="h-3 w-3" />
                  {vocalEnhancing ? (isKm ? "កំពុងកែ..." : "Processing...") : (isKm ? "កែលម្អសំឡេង" : "Enhance Audio")}
                </button>
              </div>
              {vocalStudioResult && (
                <div className="space-y-2 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] p-3">
                  <div className="text-[11px] font-semibold text-emerald-200">{vocalStudioResult.filename}</div>
                  <audio controls src={resolveFileUrl(vocalStudioResult.download_url)} className="h-9 w-full" />
                  <a href={resolveFileUrl(vocalStudioResult.download_url)} download className="inline-flex rounded-md border border-white/10 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-white/5">
                    {isKm ? "ទាញយកសំឡេងដែលបានកែលម្អ" : "Download Enhanced Audio"}
                  </a>
                </div>
              )}
            </section>

            {/* STEP 2: Target Voice Model / Voice B */}
            <section className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-xs text-white flex items-center gap-2">
                  <span
                    className={`h-5 w-5 rounded-md text-[10px] font-bold inline-flex items-center justify-center ${
                      voiceBReady
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-[#9333EA]/20 text-[#D8B4FE]"
                    }`}
                  >
                    {voiceBReady ? <Check className="h-3 w-3" /> : "2"}
                  </span>
                  <span>{isKm ? "សំឡេងគោលដៅ (Voice B)" : "Target Voice (Voice B)"}</span>
                </h2>

                <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#080B18] p-0.5 text-[11px] font-medium shrink-0">
                  <button
                    type="button"
                    onClick={() => setVoiceSourceMode("library")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                      voiceSourceMode === "library"
                        ? "bg-[#9333EA] text-white"
                        : "text-[#9D97BC] hover:text-white"
                    }`}
                  >
                    <Library className="h-3 w-3" />
                    <span>{isKm ? "គំរូសំឡេង" : "Models"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceSourceMode("upload")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                      voiceSourceMode === "upload"
                        ? "bg-[#9333EA] text-white"
                        : "text-[#9D97BC] hover:text-white"
                    }`}
                  >
                    <Mic2 className="h-3 w-3" />
                    <span>{isKm ? "បញ្ចូលសំឡេង" : "Upload"}</span>
                  </button>
                </div>
              </div>

              {voiceSourceMode === "upload" ? (
                <>
                  {!refAsset ? (
                    <label
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDraggingRef(true);
                      }}
                      onDragLeave={() => setDraggingRef(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDraggingRef(false);
                        const f = e.dataTransfer.files?.[0];
                        if (f) void handleUploadAudio(f, "reference");
                      }}
                      className={`group flex min-h-[76px] items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-4 cursor-pointer transition-all ${
                        draggingRef
                          ? "border-[#EC4899] bg-[#9333EA]/15"
                          : "border-white/[0.12] bg-[#080B18]/70 hover:border-[#A855F7]/50 hover:bg-[#101530]/60"
                      }`}
                    >
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#9333EA]/15 text-[#D8B4FE]">
                        {uploadingRef ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Mic2 className="h-4 w-4" />}
                      </span>
                      <div className="text-left min-w-0">
                        <div className="text-xs font-medium text-white truncate">
                          {uploadingRef
                            ? isKm
                              ? "កំពុងត្រួតពិនិត្យគុណភាពសំឡេង B..."
                              : "Analyzing Voice B..."
                            : isKm
                            ? `អូសទម្លាក់ ឬចុចជ្រើសរើសសំឡេង B (${minRefSec}–${maxRefSec} វិនាទី)`
                            : `Drop or click to upload Voice B (${minRefSec}–${maxRefSec}s)`}
                        </div>
                        <div className="text-[11px] text-[#8E88AE]">
                          {isKm
                            ? "សំឡេងស្អាតគ្មានភ្លេងរំខាន ១៥ វិនាទីឡើងទៅ"
                            : "Clean dry vocal sample (15s+ without background music)"}
                        </div>
                      </div>
                      <input
                        type="file"
                        accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac"
                        className="hidden"
                        disabled={uploadingRef}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadAudio(f, "reference");
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                  ) : (
                    <div className="rounded-xl border border-white/10 bg-[#070A18]/75 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-8 w-8 rounded-lg bg-purple-500/20 border border-purple-400/30 text-purple-300 inline-flex items-center justify-center shrink-0">
                            <Mic2 className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{refAsset.filename}</div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 tabular-nums mt-0.5">
                              <span className="font-semibold text-purple-300">{formatDuration(refAsset.duration_seconds)}</span>
                              <span>· SNR {refAsset.quality.snr_db} dB</span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRefAsset(null)}
                          className="inline-flex h-7 items-center rounded-lg border border-pink-500/30 bg-pink-500/10 px-2 text-pink-200 hover:bg-pink-500/20 transition"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <audio controls src={resolveFileUrl(refAsset.preview_url)} className="w-full h-9" />
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  {availableLangs.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setLangFilter("ALL")}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          langFilter === "ALL"
                            ? "border-purple-400/50 bg-purple-500/20 text-purple-200"
                            : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                        }`}
                      >
                        {isKm ? `ទាំងអស់ (${models.length})` : `All (${models.length})`}
                      </button>
                      {availableLangs.map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setLangFilter(lang)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold uppercase transition ${
                            langFilter === lang
                              ? "border-purple-400/50 bg-purple-500/20 text-purple-200"
                              : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-2">
                    {filteredModels.map((m) => {
                      const isMaintenance = m.availability_status === "maintenance";
                      const selected = !isMaintenance && m.id === selectedModelId;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={isMaintenance}
                          onClick={() => !isMaintenance && setSelectedModelId(m.id)}
                          className={`text-left rounded-lg border px-2.5 py-2 transition ${
                            isMaintenance
                              ? "border-pink-500/20 bg-pink-500/5 opacity-60 cursor-not-allowed"
                              : selected
                              ? "border-[#C026D3]/70 bg-[#9333EA]/15"
                              : "border-white/[0.07] bg-[#080B18]/65 hover:border-purple-400/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`h-5 w-5 rounded inline-flex items-center justify-center shrink-0 ${
                                  selected
                                    ? "bg-[#9333EA] text-white"
                                    : "bg-white/5 text-slate-400"
                                }`}
                              >
                                {selected ? <Check className="h-3 w-3" /> : <Mic2 className="h-3 w-3" />}
                              </span>
                              <span className="font-semibold text-xs text-white truncate">{m.name}</span>
                            </div>
                            <span className="text-[10px] font-medium uppercase text-[#A78BFA] shrink-0">
                              {m.language}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#8E88AE] truncate mt-0.5 pl-7">
                            {m.owner_name} · {formatLicenseLabel(m.license_type, isKm)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* STEP 3: Auto Instrumental / Advanced Flip Panel */}
            <section className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-xs text-white flex items-center gap-2">
                  <span className="h-5 w-5 rounded-md bg-[#9333EA]/20 text-[#D8B4FE] text-[10px] font-bold inline-flex items-center justify-center">
                    3
                  </span>
                  <span>{isKm ? "កំណត់សូរ & បង្កើតបទថ្មី" : "Tune & Create"}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    showAdvanced
                      ? "border-[#A855F7]/60 bg-[#9333EA]/20 text-white"
                      : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:text-white"
                  }`}
                >
                  <Sliders className="h-3 w-3 text-purple-400" />
                  <span>{isKm ? "កម្រិតខ្ពស់" : "Advanced"}</span>
                  {showAdvanced ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>
              </div>

              {showAdvanced ? (
                /* Flipped View: Clean Advanced Settings */
                <div className="rounded-xl border border-white/[0.08] bg-[#080B18]/75 p-3.5 space-y-3.5">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#9D97BC] mb-1">
                        {isKm ? "ទម្រង់លទ្ធផល" : "Output Mode"}
                      </label>
                      <StudioSelect
                        value={outputMode}
                        ariaLabel={isKm ? "ទម្រង់លទ្ធផល" : "Output Mode"}
                        onChange={(val) =>
                          setOutputMode(
                            val as
                              | "final_mix"
                              | "converted_vocals"
                              | "original_instrumental"
                              | "generated_instrumental"
                              | "stems_zip",
                          )
                        }
                        triggerClassName="h-8 rounded-lg text-xs"
                        options={[
                          {
                            value: "final_mix",
                            label: isKm ? "បទពេញ Master" : "Full Mastered Song",
                            icon: <Music2 className="h-3.5 w-3.5" />,
                          },
                          {
                            value: "stems_zip",
                            label: isKm ? "គ្រប់ Stems / ZIP" : "All Stems / ZIP",
                            icon: <Package className="h-3.5 w-3.5" />,
                          },
                          {
                            value: "converted_vocals",
                            label: isKm ? "តែសំឡេងថ្មី" : "Converted Vocals Only",
                            icon: <Mic2 className="h-3.5 w-3.5" />,
                          },
                          {
                            value: "generated_instrumental",
                            label: isKm ? "តែភ្លេងថ្មី" : "New Instrumental Only",
                            icon: <Sparkles className="h-3.5 w-3.5" />,
                          },
                        ]}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#9D97BC] mb-1">
                        {isKm ? "ភាពឯកជន" : "Visibility"}
                      </label>
                      <StudioSelect
                        value={visibility}
                        ariaLabel={isKm ? "ភាពឯកជន" : "Visibility"}
                        onChange={(val) => setVisibility(val as "private" | "public")}
                        triggerClassName="h-8 rounded-lg text-xs"
                        options={[
                          { value: "private", label: isKm ? "ឯកជន" : "Private", icon: <Lock className="h-3.5 w-3.5" /> },
                          { value: "public", label: isKm ? "សាធារណៈ" : "Public", icon: <Globe className="h-3.5 w-3.5" /> },
                        ]}
                      />
                    </div>

                    {caps.f0_methods && caps.f0_methods.length > 0 && (
                      <div>
                        <label className="block text-[11px] text-[#9D97BC] mb-1">{t("common.pitchExtraction")}</label>
                        <StudioSelect
                          value={f0Method}
                          ariaLabel={t("common.pitchExtraction")}
                          onChange={(val) => setF0Method(val)}
                          triggerClassName="h-8 rounded-lg text-xs"
                          minMenuWidth={160}
                          options={caps.f0_methods.map((m) => ({ value: m, label: m.toUpperCase() }))}
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] text-[#9D97BC] mb-1">{t("common.conversionQuality")}</label>
                      <StudioSelect
                        value={conversionQuality}
                        ariaLabel={t("common.conversionQuality")}
                        onChange={(val) => setConversionQuality(val as "standard" | "high")}
                        triggerClassName="h-8 rounded-lg text-xs"
                        minMenuWidth={160}
                        options={[
                          { value: "high", label: isKm ? "ខ្ពស់ (ស្ទូឌីយោ)" : "High (Studio)" },
                          { value: "standard", label: isKm ? "ស្តង់ដារ" : "Standard" },
                        ]}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#9D97BC] mb-1">
                        {isKm ? "ភាពច្បាស់ Model (Index)" : "Model Strength (Index)"} ({indexRate})
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={indexRate}
                        onChange={(e) => setIndexRate(Number(e.target.value))}
                        className="w-full accent-[#EC4899]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#9D97BC] mb-1">
                        {isKm ? "ការពារព្យញ្ជនៈ (Protect)" : "Consonant Protect"} ({protectRatio})
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={0.5}
                        step={0.01}
                        value={protectRatio}
                        onChange={(e) => setProtectRatio(Number(e.target.value))}
                        className="w-full accent-[#EC4899]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#9D97BC] mb-1">
                        {isKm ? "កម្លាំងស្រែក (Vocal Belt Power)" : "Vocal Belt Power"} ({beltingStrength}%)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={beltingStrength}
                        onChange={(e) => setBeltingStrength(Number(e.target.value))}
                        className="w-full accent-[#EC4899]"
                      />
                    </div>
                  </div>

                  {caps.pitch_shift !== false && (
                    <StudioAccordion
                      title={isKm ? "កម្រិតសូរសំឡេង (Pitch / Key Shift)" : "Pitch / Key Shift"}
                      summary={`${pitchShift > 0 ? `+${pitchShift}` : pitchShift} ${isKm ? "សេមីតូន" : "st"}`}
                      icon={<Sliders className="h-3.5 w-3.5" />}
                      defaultOpen={false}
                    >
                      <div className="pt-3 space-y-2.5">
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          value={pitchShift}
                          onChange={(e) => setPitchShift(Number(e.target.value))}
                          className="w-full accent-[#EC4899]"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            { val: -12, label: isKm ? "-12 (ស្រី → ប្រុស)" : "-12 (F → M)" },
                            { val: 0, label: isKm ? "0 (សូរដើម)" : "0 (Original)" },
                            { val: 12, label: isKm ? "+12 (ប្រុស → ស្រី)" : "+12 (M → F)" },
                          ].map((preset) => (
                            <button
                              key={preset.val}
                              type="button"
                              onClick={() => setPitchShift(preset.val)}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                pitchShift === preset.val
                                  ? "border-[#EC4899]/60 bg-[#9333EA]/25 text-white"
                                  : "border-[#252D5C] bg-[#090D1F] text-[#9D97BC] hover:text-white"
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </StudioAccordion>
                  )}

                  {/* Compact Collapsed Accordion for Studio Mixing & Auto-Tune (Zero Clutter) */}
                  <StudioAccordion
                    title={isKm ? "Studio Mixing & Auto-Tune" : "Studio Mixing & Auto-Tune"}
                    summary={`${vocalReverb === "auto" ? "Studio" : vocalReverb === "lush_hall" ? "Hall" : vocalReverb === "off" ? "Dry" : "Studio"} · ${vocalAutotune === "off" ? "Tune Off" : vocalAutotune}`}
                    icon={<Sliders className="h-3.5 w-3.5" />}
                    defaultOpen={false}
                  >
                    <div className="pt-3 space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-white">
                            {isKm ? "Reverb សំឡេងច្រៀង" : "Vocal Reverb"}
                          </span>
                          <span className="text-[10px] text-[#A855F7] capitalize">{vocalReverb.replace("_", " ")}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {([
                            { id: "auto", label: "Auto" },
                            { id: "off", label: "Off" },
                            { id: "studio", label: "Studio" },
                            { id: "lush_hall", label: "Hall" },
                          ] as const).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setVocalReverb(opt.id)}
                              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                vocalReverb === opt.id
                                  ? "border-[#EC4899]/70 bg-[#9333EA]/25 text-white"
                                  : "border-[#252D5C] bg-[#0B0F21] text-[#9D97BC] hover:text-white"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-white">
                            {isKm ? "កម្រិតសំឡេងចូលភ្លេង" : "Vocal Mix Balance"}
                          </span>
                          <span className="text-[10px] text-[#9D97BC] capitalize">{vocalMixBalance}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {([
                            { id: "auto", label: "Auto" },
                            { id: "blend", label: "Blend" },
                            { id: "balanced", label: "Balanced" },
                            { id: "lead", label: "Lead" },
                          ] as const).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setVocalMixBalance(opt.id)}
                              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                vocalMixBalance === opt.id
                                  ? "border-[#EC4899]/70 bg-[#9333EA]/25 text-white"
                                  : "border-[#252D5C] bg-[#0B0F21] text-[#9D97BC] hover:text-white"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-white">
                            {isKm ? "Auto-Tune (Pitch Lock)" : "Vocal Auto-Tune"}
                          </span>
                          <span className="text-[10px] text-[#A855F7] capitalize">{vocalAutotune}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {([
                            { id: "off", label: "Off" },
                            { id: "auto", label: "Auto" },
                            { id: "natural", label: "Natural" },
                            { id: "strong", label: "Strong" },
                          ] as const).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setVocalAutotune(opt.id)}
                              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                vocalAutotune === opt.id
                                  ? "border-[#EC4899]/70 bg-[#9333EA]/25 text-white"
                                  : "border-[#252D5C] bg-[#0B0F21] text-[#9D97BC] hover:text-white"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </StudioAccordion>
                </div>
              ) : (
                /* Default View: Instrumental Mode + Arrangement + Pitch */
                <div className="space-y-3">
                  {/* Instrumental Mode Selector: Original vs AI Original Backing (100% Copyright-Free) */}
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#E5E2F5]">
                        {isKm ? "ប្រភេទភ្លេង (Instrumental Mode)" : "Instrumental Mode"}
                      </span>
                      <span className="text-[10px] font-mono text-[#9D97BC]">
                        {instrumentalMode === "ai_original" ? "ACE-Step 1.5 Turbo" : "Standard"}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setInstrumentalMode("suno_cover")}
                        className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                          instrumentalMode === "suno_cover"
                            ? "border-[#A855F7]/80 bg-[#9333EA]/20 text-white"
                            : "border-white/[0.08] bg-white/[0.02] text-[#9D97BC] hover:border-white/20 hover:text-white"
                        }`}
                      >
                        <div className="text-xs font-semibold">
                          {isKm ? "Cover ពីភ្លេងដើម (កែ 20–30% ដាច់ Copyright)" : "Copyright-Safe Cover (20–30% AI)"}
                        </div>
                        <div className="text-[10px] text-[#9D97BC] mt-0.5">
                          {isKm ? "យក Melody ដើម 20–30% + ភ្លេងថ្មី ~75% ដាច់ Copyright" : "25% original melody guide + 75% new AI instrumental"}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setInstrumentalMode("ai_original")}
                        className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                          instrumentalMode === "ai_original"
                            ? "border-[#EC4899]/80 bg-[#EC4899]/15 text-white"
                            : "border-white/[0.08] bg-white/[0.02] text-[#9D97BC] hover:border-white/20 hover:text-white"
                        }`}
                      >
                        <div className="text-xs font-semibold">
                          {isKm ? "ភ្លេងថ្មី (AI បង្កើតថ្មី)" : "New Instrumental"}
                        </div>
                        <div className="text-[10px] text-[#9D97BC] mt-0.5">
                          {isKm ? "ACE-Step 1.5 បង្កើតភ្លេងថ្មីទាំងស្រុង" : "Brand-new ACE-Step 1.5 instrumental"}
                        </div>
                      </button>
                    </div>

                    {instrumentalMode === "ai_original" && (
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-2 pt-1">
                        <div>
                          <label className="block text-[11px] text-[#9D97BC] mb-1">
                            {isKm ? "Style Prompt ភ្លេងថ្មី (ទុកទទេ = ស្វ័យប្រវត្តិ)" : "Style Prompt (optional — auto if blank)"}
                          </label>
                          <input
                            type="text"
                            value={stylePrompt}
                            onChange={(e) => setStylePrompt(e.target.value)}
                            maxLength={600}
                            placeholder={
                              isKm
                                ? "ឧ. Khmer pop ballad, piano, acoustic guitar, lush strings, live drums"
                                : "e.g. Emotional Khmer pop ballad, grand piano, acoustic guitar, strings, live drums"
                            }
                            className="w-full rounded-lg border border-white/[0.1] bg-[#0D0A1A] px-3 py-2 text-xs text-white placeholder:text-[#6E688A] focus:border-[#EC4899]/60 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#9D97BC] mb-1">
                            {isKm ? "BPM (ស្វ័យប្រវត្តិ)" : "BPM (Auto)"}
                          </label>
                          <input
                            type="number"
                            min={50}
                            max={200}
                            value={aiBpm}
                            onChange={(e) => setAiBpm(e.target.value)}
                            placeholder="Auto"
                            className="w-full rounded-lg border border-white/[0.1] bg-[#0D0A1A] px-3 py-2 text-xs text-white placeholder:text-[#6E688A] focus:border-[#EC4899]/60 focus:outline-none tabular-nums"
                          />
                        </div>
                      </div>
                    )}
                  </div>



                </div>
              )}
            </section>
          </div>

          {/* Fixed Slim Bottom CTA Footer */}
          <div className="shrink-0 px-4 py-3 border-t border-white/[0.06] bg-[#0B0F21]/90 space-y-2">
            <label className="flex items-center gap-2 text-[11px] text-[#9D97BC] cursor-pointer hover:text-slate-200 transition">
              <input
                type="checkbox"
                checked={rightsConfirmed}
                onChange={(e) => setRightsConfirmed(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#EC4899] shrink-0"
              />
              <ShieldCheck className="h-3.5 w-3.5 text-purple-400 shrink-0" />
              <span className="leading-snug">
                {isKm
                  ? "ខ្ញុំបញ្ជាក់ថាខ្ញុំមានសិទ្ធិប្រើប្រាស់បទចម្រៀង និងគំរូសំឡេងដែលបានជ្រើសរើសនេះ។"
                  : "I confirm I have rights/permission to process this song and use the selected voice."}
              </span>
            </label>

            {readinessHint && (
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Info className="h-3 w-3 text-purple-400 shrink-0" />
                <span className="truncate">{readinessHint}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={
                submitting ||
                !realInferenceAvailable ||
                !songAsset ||
                !voiceBReady ||
                !rightsConfirmed
              }
              className="w-full h-10 rounded-lg bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white text-xs font-semibold shadow-[0_6px_20px_rgba(236,72,153,0.25)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 transition flex items-center justify-center gap-2"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {submitting
                  ? isKm
                    ? "កំពុងចាប់ផ្ដើម..."
                    : "Starting..."
                  : isKm
                  ? "បម្លែងសំឡេង & បង្កើតភ្លេងថ្មី"
                  : "Convert & Generate Original Track"}
              </span>
            </button>
          </div>
        </form>

        {/* RIGHT PANE: Full-Height Scrollable Generated Tracks Feed */}
        <section className="flex-1 min-w-0 lg:h-full min-h-[360px] rounded-xl border border-white/[0.08] bg-[#0D1124]/85 flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 py-2.5 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <h2 className="font-semibold text-xs text-white flex items-center gap-2">
              <AudioWaveform className="h-3.5 w-3.5 text-[#C084FC]" />
              <span>{isKm ? "លទ្ធផលបទចម្រៀង" : "Generated Tracks"}</span>
            </h2>
            <div className="flex items-center gap-1.5">
              <span className="rounded-md bg-white/[0.05] border border-white/[0.08] px-2 py-0.5 text-[11px] font-medium text-slate-300 tabular-nums">
                {jobs.length}
              </span>
              {jobs.some((j) => j.status === "completed" || j.status === "failed" || j.status === "cancelled") && (
                <button
                  type="button"
                  onClick={() => void handleClearAllTracks()}
                  disabled={clearingTracks}
                  className="inline-flex h-6 items-center gap-1 rounded-md border border-pink-500/25 bg-pink-500/10 px-2 text-[10px] font-medium text-pink-200 hover:bg-pink-500/20 disabled:opacity-50 transition"
                  title={isKm ? "សម្អាតបទដែលបានបញ្ចប់ទាំងអស់" : "Clear all finished tracks"}
                >
                  <Trash2 className="h-3 w-3" />
                  <span>{isKm ? "សម្អាត" : "Clear"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadJobs(true)}
                disabled={refreshingJobs}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.04] text-slate-400 hover:text-white transition"
                title={isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
              >
                <RefreshCw className={`h-3 w-3 ${refreshingJobs ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3 space-y-2">
            {jobs.length === 0 ? (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6 text-xs text-slate-400 space-y-2">
                <div className="h-10 w-10 rounded-xl bg-purple-500/15 border border-purple-400/25 text-purple-300 flex items-center justify-center">
                  <Mic2 className="h-4 w-4" />
                </div>
                <p className="font-semibold text-white">
                  {isKm ? "មិនទាន់មានលទ្ធផលបទថ្មីទេ" : "No tracks yet"}
                </p>
                <p className="text-[11px] max-w-xs leading-relaxed text-[#8E88AE]">
                  {isKm
                    ? "បញ្ចូលបទ A ជ្រើសរើស Model រួចចុចបង្កើត ដើម្បីស្ដាប់ និងទាញយកបទថ្មីនៅទីនេះ។"
                    : "Upload Song A, choose a voice model, and create to play and download here."}
                </p>
              </div>
            ) : (
              jobs.map((job) => {
                const currentStage = PIPELINE_STAGES.find((s) => s.key === job.stage);
                const isCompleted = job.status === "completed";
                const isRunning = job.status === "queued" || job.status === "processing";

                if (isCompleted) {
                  return (
                    <BeforeAfterAudioCompare
                      key={job.id}
                      audio={job.audio}
                      title={job.source_filename.replace(/\.(mp3|wav|flac)$/i, "")}
                      subtitle={job.voice_model_name}
                      masterLufs={job.mastering_report?.output_lufs}
                      isKm={isKm}
                      actions={
                        <>
                          <button
                            type="button"
                            onClick={() => void handleToggleVisibility(job)}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-white hover:border-purple-400/40 transition"
                            title={job.visibility === "private" ? (isKm ? "ឯកជន (ចុចដើម្បីប្ដូរជាសាធារណៈ)" : "Private (click to make public)") : (isKm ? "សាធារណៈ (ចុចដើម្បីប្ដូរជាឯកជន)" : "Public (click to make private)")}
                          >
                            {job.visibility === "private" ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3 text-purple-400" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setAbuseJobId(job.id)}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-pink-300 hover:border-pink-400/40 transition"
                            title={isKm ? "រាយការណ៍" : "Report"}
                          >
                            <Flag className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleClearSingleTrack(job.id)}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-pink-500/25 bg-pink-500/10 text-pink-200 hover:bg-pink-500/20 transition"
                            title={isKm ? "សម្អាតបទនេះ" : "Clear track"}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      }
                    />
                  );
                }

                const displayProgress = isRunning
                  ? Math.max(job.progress || 1, smoothProgressByJob[job.id] ?? (job.progress || 1))
                  : job.progress;

                return (
                  <div
                    key={job.id}
                    className="rounded-lg border border-white/[0.07] bg-[#080B18]/75 px-3 py-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-xs text-white truncate">{job.source_filename}</div>
                        <div className="text-[10px] text-[#8E88AE] truncate">
                          {job.voice_model_name}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <StatusBadge status={job.status} progress={displayProgress} />
                        {isRunning ? (
                          <button
                            type="button"
                            onClick={() => void handleCancelJob(job.id)}
                            className="inline-flex h-6 items-center gap-1 rounded-md border border-pink-500/30 bg-pink-500/10 px-2 text-[10px] font-medium text-pink-200 hover:bg-pink-500/20 transition"
                          >
                            <XCircle className="h-3 w-3" />
                            <span>{isKm ? "បោះបង់" : "Cancel"}</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleRetryJob(job.id)}
                              className="inline-flex h-6 items-center gap-1 rounded-md border border-purple-500/30 bg-purple-500/15 px-2 text-[10px] font-medium text-purple-200 hover:bg-purple-500/25 transition"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>{isKm ? "ម្ដងទៀត" : "Retry"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleClearSingleTrack(job.id)}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-pink-500/25 bg-pink-500/10 text-pink-200 hover:bg-pink-500/20 transition"
                              title={isKm ? "សម្អាត" : "Clear"}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isRunning && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-medium text-purple-300">
                            {currentStage ? (isKm ? currentStage.labelKm : currentStage.labelEn) : job.stage}
                          </span>
                          <span className="tabular-nums font-semibold text-purple-200">{displayProgress}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500"
                            style={{ width: `${Math.max(1, displayProgress)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {job.error_message && (
                      <div className="rounded-md border border-pink-500/25 bg-pink-500/10 px-2 py-1 text-[10px] text-pink-200 truncate">
                        {job.error_message}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Abuse Report Modal */}
      {abuseJobId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm px-4"
          onClick={() => setAbuseJobId(null)}
        >
          <form
            onSubmit={handleSubmitAbuse}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0F142C] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Flag className="h-4 w-4 text-pink-400" />
              <span>{isKm ? "រាយការណ៍ការប្រើសំឡេងខុសច្បាប់" : "Report Unauthorized Voice / Abuse"}</span>
            </h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">{t("common.reason")}</label>
              <StudioSelect
                value={abuseReason}
                ariaLabel={t("common.reason")}
                onChange={(val) => setAbuseReason(val)}
                options={[
                  { value: "unauthorized_voice", label: t("common.unauthorizedVoice") },
                  { value: "copyright_infringement", label: t("common.copyrightInfringement") },
                  { value: "other", label: t("common.otherPolicyViolation") },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">{t("common.details")}</label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={abuseDetails}
                onChange={(e) => setAbuseDetails(e.target.value)}
                placeholder={isKm ? "ពិពណ៌នាអំពីបញ្ហាសិទ្ធិ ឬការអនុញ្ញាត..." : "Describe the authorization or copyright issue..."}
                className="w-full rounded-xl border border-white/15 bg-[#070A18] text-white p-3 text-xs outline-none focus:border-purple-400"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAbuseJobId(null)}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-white/15 px-4 text-xs font-semibold text-slate-300 hover:bg-white/5 transition"
              >
                {isKm ? "បោះបង់" : "Cancel"}
              </button>
              <button
                type="submit"
                className="inline-flex h-9 items-center justify-center rounded-xl bg-gradient-to-r from-[#9333EA] to-[#EC4899] px-4 text-white text-xs font-bold transition hover:brightness-110"
              >
                {isKm ? "ផ្ញើរបាយការណ៍" : "Submit Report"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
