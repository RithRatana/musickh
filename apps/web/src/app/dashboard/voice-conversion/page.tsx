"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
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
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { StudioSelect } from "@/components/StudioSelect";
import { BeforeAfterAudioCompare } from "@/components/BeforeAfterAudioCompare";
import {
  ArrangementControlsPanel,
  ArrangementState,
  RecreationMode,
} from "@/components/ArrangementControlsPanel/ArrangementControlsPanel";
import {
  ExtendedAudioBundle,
  VoiceConversionAudioDeck,
} from "@/components/VoiceConversionAudioDeck/VoiceConversionAudioDeck";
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
  copyright_governance?: {
    copyright_review_status?: string;
    commercial_export_allowed?: boolean;
  } | null;
  mastering_report?: {
    engine_used?: string;
    output_lufs?: number;
    true_peak_db?: number;
  } | null;
  error_message?: string | null;
  created_at: string;
  audio: ExtendedAudioBundle;
  events: { id: string; stage: string; progress: number; message: string; created_at: string }[];
}

const PIPELINE_STAGES = [
  { key: "queued", labelEn: "Uploading / Queued", labelKm: "កំពុងរង់ចាំ" },
  { key: "analyzing_audio", labelEn: "Analyzing Audio", labelKm: "វិភាគសំឡេង" },
  { key: "separating_vocals", labelEn: "Separating Vocals", labelKm: "បំបែកសំឡេងច្រៀង" },
  { key: "extracting_features", labelEn: "Extracting Features", labelKm: "ទាញលក្ខណៈសំឡេង" },
  { key: "converting_voice", labelEn: "Converting Voice", labelKm: "បម្លែងសំឡេង" },
  { key: "generating_instrumental", labelEn: "Generating Instrumental", labelKm: "បង្កើតភ្លេងថ្មី" },
  { key: "mixing_audio", labelEn: "Mixing & Mastering", labelKm: "ផ្គុំភ្លេង និង Master" },
  { key: "finalizing", labelEn: "Finalizing", labelKm: "បញ្ចប់ឯកសារ" },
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
  const [modelSearch, setModelSearch] = useState("");
  const [langFilter, setLangFilter] = useState<string>("ALL");

  // Voice B mode: "upload" (default: Upload Voice B 15s+) or "library" (optional preset model)
  const [voiceSourceMode, setVoiceSourceMode] = useState<"upload" | "library">("upload");

  // Step 1 (Song A) & Step 2 (Voice B) uploads + drag states
  const [uploadingSong, setUploadingSong] = useState(false);
  const [draggingSong, setDraggingSong] = useState(false);
  const [songAsset, setSongAsset] = useState<AnalyzedAudio | null>(null);
  const [uploadingRef, setUploadingRef] = useState(false);
  const [draggingRef, setDraggingRef] = useState(false);
  const [refAsset, setRefAsset] = useState<AnalyzedAudio | null>(null);

  // Settings (Quick + Advanced collapsible)
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [pitchShift, setPitchShift] = useState(0);
  const [f0Method, setF0Method] = useState("rmvpe");
  const [indexRate, setIndexRate] = useState(0.75);
  const [protectRatio, setProtectRatio] = useState(0.33);
  const [voiceSimilarity, setVoiceSimilarity] = useState(0.75);
  const [conversionQuality, setConversionQuality] = useState<"standard" | "high">("high");
  const [preserveTiming, setPreserveTiming] = useState(true);
  const [outputMode, setOutputMode] = useState<
    "final_mix" | "converted_vocals" | "original_instrumental" | "generated_instrumental" | "stems_zip"
  >("final_mix");
  const [visibility, setVisibility] = useState<"private" | "public">("private");

  // Authorization & rights confirmations
  const [voiceAuthConfirmed, setVoiceAuthConfirmed] = useState(false);
  const [sourceRightsConfirmed, setSourceRightsConfirmed] = useState(false);
  const [melodyRightsConfirmed, setMelodyRightsConfirmed] = useState(false);
  const [commercialUseRequested, setCommercialUseRequested] = useState(false);

  // Recreation mode & arrangement controls
  const [recreationMode, setRecreationMode] = useState<RecreationMode>("authorized_melody_recreation");
  const [genre, setGenre] = useState("Khmer Pop");
  const [mood, setMood] = useState("Uplifting");
  const [bpm, setBpm] = useState(105);
  const [instruments, setInstruments] = useState<string[]>(["Piano", "Bass Guitar", "Studio Drums", "Synth Pad"]);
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
    const query = modelSearch.trim().toLowerCase();
    return models.filter((model) => {
      if (langFilter !== "ALL" && model.language.toUpperCase() !== langFilter) {
        return false;
      }
      if (!query) return true;
      return [model.name, model.slug, model.owner_name, model.model_type, model.language, model.license_type].some((value) =>
        value.toLowerCase().includes(query),
      );
    });
  }, [langFilter, modelSearch, models]);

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

  // Initial load once on mount
  useEffect(() => {
    void Promise.all([loadModels(), loadJobs()]);
  }, [loadModels, loadJobs]);

  // Smart polling: ONLY poll jobs every 5s while active jobs exist, tab is visible, and no prior poll is in flight
  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadJobs(false, true);
    }, 5000);
    return () => clearInterval(timer);
  }, [hasActiveJobs, loadJobs]);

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
        setSongAsset(res);
      } else {
        setRefAsset(res);
      }
      pushToast(
        isKm
          ? role === "song"
            ? "បានបញ្ចូលបទចម្រៀង A ជោគជ័យ"
            : "បានបញ្ចូលសំឡេង B ជោគជ័យ"
          : `Analyzed & uploaded ${res.filename}`,
        "success",
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : isKm ? "ការបញ្ចូលឯកសារបរាជ័យ" : "Upload failed";
      pushToast(msg, "error");
    } finally {
      setter(false);
    }
  };

  const voiceBReady = voiceSourceMode === "upload" ? Boolean(refAsset) : Boolean(selectedModelId);

  const handleStartConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!songAsset) {
      pushToast(isKm ? "សូមបញ្ចូលបទចម្រៀងដើម (បទ A) ជាមុនសិន" : "Please upload original Song A first.", "error");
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
    if (!voiceAuthConfirmed || !sourceRightsConfirmed) {
      pushToast(
        isKm
          ? "សូមបញ្ជាក់ទាំងសិទ្ធិប្រើសំឡេង B និងសិទ្ធិបទចម្រៀង A"
          : "Both Voice B authorization and Song A rights confirmations are required.",
        "error",
      );
      return;
    }
    if (recreationMode === "authorized_melody_recreation" && !melodyRightsConfirmed) {
      pushToast(
        isKm
          ? "សូមបញ្ជាក់សិទ្ធិលើ Melody ដើម ឬប្តូរទៅ Original Composition Mode។"
          : "Please confirm melody rights or switch to Original Composition mode.",
        "error",
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ job_id: string; credits_cost: number }>("/song-conversion/jobs", {
        method: "POST",
        body: JSON.stringify({
          source_file_id: songAsset.id,
          voice_model_id: selectedModelId,
          reference_file_id: voiceSourceMode === "upload" && refAsset ? refAsset.id : undefined,
          recreation_mode: recreationMode,
          output_mode: outputMode,
          visibility,
          genre,
          mood,
          bpm,
          instruments,
          arrangement,
          pitch_shift: pitchShift,
          f0_method: f0Method,
          index_rate: indexRate,
          protect_ratio: protectRatio,
          voice_similarity: voiceSimilarity,
          conversion_quality: conversionQuality,
          preserve_timing: preserveTiming,
          voice_authorization_confirmed: voiceAuthConfirmed,
          original_audio_rights_confirmed: sourceRightsConfirmed,
          melody_rights_confirmed: melodyRightsConfirmed,
          commercial_use_requested: commercialUseRequested,
        }),
      });
      pushToast(
        isKm
          ? `បានចាប់ផ្ដើមបម្លែងសំឡេង A → សំឡេង B (${res.credits_cost} ក្រេឌីត)`
          : `Voice conversion A → B queued (${res.credits_cost} credits).`,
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
      pushToast(isKm ? "បានបោះបង់ការងារ និងសងក្រេឌីតវិញ" : "Job cancelled and credits refunded.", "info");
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

  const creditsCost = outputMode === "stems_zip" ? 12 : 8;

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
      ? `ជំហានទី ២៖ សូមបញ្ចូលសំឡេង B (${minRefSec} វិនាទីឡើងទៅ)`
      : `Step 2: Upload Voice B (${minRefSec}s+)`
    : !voiceAuthConfirmed || !sourceRightsConfirmed
    ? isKm
      ? "សូមធីកបញ្ជាក់សិទ្ធិទាំង ២ ខាងលើដើម្បីចាប់ផ្ដើម"
      : "Confirm both rights checkboxes above to start"
    : null;

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Clean Minimal Studio Title Row (no heavy header bar) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B026FF]">
              {isKm ? "ស្ទូឌីយោបម្លែងសំឡេង · A → B" : "AI VOICE STUDIO · A → B"}
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#171717]">
              {isKm ? "ការបំប្លែងសំឡេងច្រៀងដោយប្រើ AI" : "AI Singing Voice Conversion"}
            </h1>
            <p className="text-xs text-[#737373] mt-1">
              {isKm
                ? "បញ្ចូលបទ A និងសំឡេង B ដើម្បីប្រែសំឡេងច្រៀងដោយរក្សាភ្លេងដើមនៅដដែល"
                : "Upload Song A and target Voice B to convert vocals while keeping the original instrumental intact"}
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold shrink-0 self-start sm:self-end ${
              realInferenceAvailable
                ? "border-[#B026FF]/35 bg-[#B026FF]/10 text-[#D896FF]"
                : "border-[#FF2BD6]/35 bg-[#FF2BD6]/10 text-[#FF8CE8]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                realInferenceAvailable ? "bg-[#B026FF] animate-pulse" : "bg-[#FF2BD6]"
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

        {loadError && (
          <div className="rounded-xl border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-4 py-3 text-xs text-[#FF8CE8] flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{loadError}</span>
            </span>
            <button
              type="button"
              onClick={() => void Promise.all([loadModels(), loadJobs(true)])}
              className="inline-flex h-8 items-center rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-3 font-semibold text-[#FF8CE8] transition hover:bg-[#FF2BD6]/20 shrink-0"
            >
              {isKm ? "ព្យាយាមម្ដងទៀត" : "Retry"}
            </button>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: 3-Step A -> B Conversion Form */}
          <form onSubmit={handleStartConversion} className="lg:col-span-7 space-y-5">
            {/* STEP 1: Upload Full Song A */}
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2.5">
                  <span
                    className={`h-6 w-6 rounded-lg text-xs font-bold inline-flex items-center justify-center ${
                      songAsset
                        ? "bg-[#B026FF]/15 border border-[#B026FF]/35 text-[#D896FF]"
                        : "bg-[#B026FF]/12 border border-[#B026FF]/30 text-[#B026FF]"
                    }`}
                  >
                    {songAsset ? <Check className="h-3.5 w-3.5" /> : "1"}
                  </span>
                  <span>{isKm ? "បញ្ចូលបទចម្រៀងដើម — បទ A (ពេញមួយបទ)" : "Upload Original Song — Song A (Full Track)"}</span>
                </h2>
                {songAsset ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#B026FF]/10 border border-[#B026FF]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#D896FF] tabular-nums">
                      <CheckCircle2 className="h-3 w-3" />
                      {formatDuration(songAsset.duration_seconds)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSongAsset(null)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-2 text-[11px] font-semibold text-[#FF8CE8] hover:bg-[#FF2BD6]/20 transition"
                      title={isKm ? "លុបបទ A" : "Remove Song A"}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#737373]">MP3, WAV, FLAC</span>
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
                  className={`flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 cursor-pointer transition text-center ${
                    draggingSong
                      ? "border-[#B026FF] bg-[#B026FF]/12"
                      : "border-[#D4D4D8] bg-[#FAFAFA] hover:border-[#B026FF]/60"
                  }`}
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#B026FF]/10 border border-[#B026FF]/25 text-[#B026FF]">
                    {uploadingSong ? <RefreshCw className="h-5 w-5 animate-spin" /> : <Music2 className="h-5 w-5" />}
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#171717]">
                      {uploadingSong
                        ? isKm
                          ? "កំពុងវិភាគ និងបញ្ចូលបទ A..."
                          : "Uploading & Analyzing Song A..."
                        : isKm
                        ? "អូសទម្លាក់ ឬចុចជ្រើសរើសបទចម្រៀងពេញ (បទ A)"
                        : "Drag & drop or click to upload full Song A"}
                    </div>
                    <div className="text-[11px] text-[#737373] mt-0.5">
                      {isKm ? "គាំទ្រ MP3, WAV, FLAC · សំឡេងច្រៀងក្នុងបទនេះនឹងត្រូវបម្លែង" : "Supports MP3, WAV, FLAC · Vocals in this song will be converted"}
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
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-8 w-8 rounded-lg bg-[#B026FF]/15 border border-[#B026FF]/25 text-[#B026FF] inline-flex items-center justify-center shrink-0">
                        <Music2 className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#171717] truncate">{songAsset.filename}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#737373] tabular-nums mt-0.5">
                          <span className="font-semibold text-[#B026FF]">{songAsset.codec_name.toUpperCase()}</span>
                          <span>· {songAsset.sample_rate} Hz</span>
                          <span>· {songAsset.channels === 2 ? (isKm ? "ស្តេរេអូ" : "Stereo") : isKm ? "ម៉ូណូ" : "Mono"}</span>
                          <span>· {(songAsset.size_bytes / (1024 * 1024)).toFixed(2)} MB</span>
                        </div>
                      </div>
                    </div>
                    <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-semibold text-[#171717] hover:border-[#B026FF]/50 transition shrink-0">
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

                  {/* Waveform */}
                  <div className="flex items-end gap-[2px] h-9 px-1">
                    {songAsset.waveform_peaks.map((p, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
                        className="flex-1 rounded-xs bg-gradient-to-t from-[#B026FF] to-[#B026FF]/80"
                      />
                    ))}
                  </div>

                  <audio controls src={resolveFileUrl(songAsset.preview_url)} className="w-full h-9" />
                </div>
              )}
            </section>

            {/* STEP 2: Target Voice B (Default: Upload 15s+ Voice B | Optional Tab: Preset Voice Library) */}
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2.5">
                  <span
                    className={`h-6 w-6 rounded-lg text-xs font-bold inline-flex items-center justify-center ${
                      voiceBReady
                        ? "bg-[#B026FF]/15 border border-[#B026FF]/35 text-[#D896FF]"
                        : "bg-[#B026FF]/15 border border-[#B026FF]/30 text-[#B026FF]"
                    }`}
                  >
                    {voiceBReady ? <Check className="h-3.5 w-3.5" /> : "2"}
                  </span>
                  <span>
                    {isKm
                      ? `បញ្ចូលសំឡេងគោលដៅ — សំឡេង B (${minRefSec} វិនាទីឡើងទៅ)`
                      : `Target Voice — Voice B (${minRefSec}s+)`}
                  </span>
                </h2>

                {/* Mode Switcher: Upload Voice B vs Preset Library */}
                <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-0.5 text-[11px] font-semibold shrink-0">
                  <button
                    type="button"
                    onClick={() => setVoiceSourceMode("upload")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                      voiceSourceMode === "upload"
                        ? "bg-[#B026FF] text-white"
                        : "text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    <Mic2 className="h-3 w-3" />
                    <span>{isKm ? "បញ្ចូលសំឡេង B" : "Upload Voice B"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceSourceMode("library")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                      voiceSourceMode === "library"
                        ? "bg-[#B026FF] text-white"
                        : "text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    <Library className="h-3 w-3" />
                    <span>{isKm ? "គំរូសំឡេងស្រាប់" : "Voice Library"}</span>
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
                      className={`flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 cursor-pointer transition text-center ${
                        draggingRef
                          ? "border-[#B026FF] bg-[#B026FF]/10"
                          : "border-[#D4D4D8] bg-[#FAFAFA] hover:border-[#B026FF]"
                      }`}
                    >
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#B026FF]/10 border border-[#B026FF]/25 text-[#B026FF]">
                        {uploadingRef ? <RefreshCw className="h-5 w-5 animate-spin" /> : <Mic2 className="h-5 w-5" />}
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-[#171717]">
                          {uploadingRef
                            ? isKm
                              ? "កំពុងត្រួតពិនិត្យគុណភាពសំឡេង B..."
                              : "Analyzing Voice B Quality..."
                            : isKm
                            ? `អូសទម្លាក់ ឬចុចជ្រើសរើសសំឡេង B (${minRefSec}–${maxRefSec} វិនាទី)`
                            : `Drag & drop or click to upload Voice B (${minRefSec}–${maxRefSec}s)`}
                        </div>
                        <div className="text-[11px] text-[#737373] mt-0.5">
                          {isKm
                            ? "ណែនាំ៖ សំឡេងស្អាតគ្មានភ្លេងរំខាន យ៉ាងតិច ១៥ វិនាទី ដើម្បីឱ្យលទ្ធផលដូចសំឡេង B ខ្លាំង"
                            : "Tip: Clean dry vocal (at least 15s, no background noise) for the highest similarity"}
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
                    <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-8 w-8 rounded-lg bg-[#B026FF]/15 border border-[#B026FF]/25 text-[#B026FF] inline-flex items-center justify-center shrink-0">
                            <Mic2 className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#171717] truncate">{refAsset.filename}</div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#737373] tabular-nums mt-0.5">
                              <span className="font-semibold text-[#B026FF]">{formatDuration(refAsset.duration_seconds)}</span>
                              <span>· {isKm ? "ភាពស្ងាត់" : "Silence"} {Math.round(refAsset.quality.silence_ratio * 100)}%</span>
                              <span>· SNR {refAsset.quality.snr_db} dB</span>
                              <span
                                className={`font-semibold ${
                                  refAsset.quality.warnings.length === 0 ? "text-[#D896FF]" : "text-[#FF8CE8]"
                                }`}
                              >
                                · {refAsset.quality.warnings.length === 0 ? (isKm ? "គុណភាពល្អ" : "Good Quality") : isKm ? "គួរពិនិត្យ" : "Check Warning"}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-semibold text-[#171717] hover:border-[#B026FF]/60 transition">
                            <Upload className="h-3 w-3" />
                            <span>{isKm ? "ប្តូរ" : "Replace"}</span>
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
                          <button
                            type="button"
                            onClick={() => setRefAsset(null)}
                            className="inline-flex h-7 items-center rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-2 text-[#FF8CE8] hover:bg-[#FF2BD6]/20 transition"
                            title={isKm ? "លុបសំឡេង B" : "Remove Voice B"}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      {refAsset.quality.warnings.length > 0 && (
                        <div className="rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-3 py-2 flex items-center gap-2 text-[11px] text-[#FF8CE8]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {isKm
                              ? `សំឡេង B មានភាពស្ងាត់ សំឡេងរំខាន ឬរយៈពេលខុសពីការណែនាំ (${minRefSec}–${maxRefSec} វិនាទី)។`
                              : `Voice B has silence, noise, or duration outside optimal ${minRefSec}–${maxRefSec}s.`}
                          </span>
                        </div>
                      )}

                      <audio controls src={resolveFileUrl(refAsset.preview_url)} className="w-full h-9" />
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    {availableLangs.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLangFilter("ALL")}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            langFilter === "ALL"
                              ? "border-[#B026FF]/50 bg-[#B026FF]/12 text-[#B026FF]"
                              : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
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
                                ? "border-[#B026FF]/50 bg-[#B026FF]/12 text-[#B026FF]"
                                : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
                            }`}
                          >
                            {lang}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="relative w-full sm:w-52">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#737373]" />
                      <input
                        value={modelSearch}
                        onChange={(event) => setModelSearch(event.target.value)}
                        placeholder={isKm ? "ស្វែងរកគំរូសំឡេង..." : "Search voices..."}
                        aria-label={isKm ? "ស្វែងរកគំរូសំឡេង" : "Search voice models"}
                        className="w-full h-8 rounded-lg studio-input pl-8.5 pr-3 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {filteredModels.map((m) => {
                      const isMaintenance = m.availability_status === "maintenance";
                      const selected = !isMaintenance && m.id === selectedModelId;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={isMaintenance}
                          onClick={() => !isMaintenance && setSelectedModelId(m.id)}
                          className={`text-left rounded-xl border p-3 space-y-1.5 transition ${
                            isMaintenance
                              ? "border-[#FF2BD6]/35 bg-[#FF2BD6]/5 opacity-75 cursor-not-allowed"
                              : selected
                              ? "border-[#B026FF] bg-[#B026FF]/12 ring-1 ring-[#B026FF]/25"
                              : "border-[#E5E7EB] bg-[#FAFAFA] hover:border-[#B026FF]/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`h-6 w-6 rounded-md inline-flex items-center justify-center shrink-0 ${
                                  isMaintenance
                                    ? "bg-[#FF2BD6]/15 border border-[#FF2BD6]/35 text-[#FF8CE8]"
                                    : selected
                                    ? "bg-[#B026FF] text-white"
                                    : "bg-white border border-[#E5E7EB] text-[#737373]"
                                }`}
                              >
                                {selected ? <Check className="h-3 w-3" /> : <Mic2 className="h-3 w-3" />}
                              </span>
                              <span className="font-bold text-xs text-[#171717] truncate">{m.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isMaintenance && (
                                <span className="rounded-md bg-[#FF2BD6]/15 border border-[#FF2BD6]/35 px-1.5 py-0.5 text-[10px] font-semibold text-[#FF8CE8]">
                                  {isKm ? "កំពុងជួសជុល" : "Maintenance"}
                                </span>
                              )}
                              <span className="rounded-md bg-white border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#B026FF]">
                                {m.language}
                              </span>
                            </div>
                          </div>
                          <div className="text-[10px] text-[#737373] truncate">
                            {m.owner_name} · {formatLicenseLabel(m.license_type, isKm)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* STEP 3: Settings, Rights & Convert A -> B */}
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/30 text-[#B026FF] text-xs font-bold inline-flex items-center justify-center">
                    3
                  </span>
                  <span>{isKm ? "កំណត់សូរ និងបម្លែងសំឡេង" : "Tune & Convert"}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-semibold text-[#737373] hover:text-[#171717] transition"
                >
                  <Sliders className="h-3 w-3 text-[#B026FF]" />
                  <span>{isKm ? "កម្រិតខ្ពស់" : "Advanced"}</span>
                  {showAdvanced ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>
              </div>

              {/* Pitch Presets */}
              {caps.pitch_shift !== false && (
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#171717]">
                      {isKm ? "កម្រិតសូរសំឡេង (Pitch)" : "Pitch / Key Shift"}
                    </label>
                    <span className="rounded-md bg-white border border-[#E5E7EB] px-2 py-0.5 text-[11px] font-bold text-[#B026FF] tabular-nums">
                      {pitchShift > 0 ? `+${pitchShift}` : pitchShift} {isKm ? "សេមីតូន" : "st"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    value={pitchShift}
                    onChange={(e) => setPitchShift(Number(e.target.value))}
                    className="w-full accent-[#B026FF]"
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
                        className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition ${
                          pitchShift === preset.val
                            ? "border-[#B026FF]/50 bg-[#B026FF]/12 text-[#B026FF]"
                            : "border-[#E5E7EB] bg-white text-[#737373] hover:text-[#171717]"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Output Mode & Visibility */}
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#737373] mb-1.5">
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
                    options={[
                      {
                        value: "final_mix",
                        label: isKm ? "បទពេញ (សំឡេងថ្មី + ភ្លេង Master)" : "Full Mastered Song",
                        description: isKm
                          ? "បញ្ចូលសំឡេងថ្មី B ជាមួយភ្លេងថ្មី និង Master រួចរាល់"
                          : "Converted vocals blended with new/recreated instrumental",
                        badge: isKm ? "8 ក្រេឌីត" : "8 cr",
                        icon: <Music2 className="h-3.5 w-3.5" />,
                      },
                      {
                        value: "generated_instrumental",
                        label: isKm ? "ភ្លេងថ្មីសុទ្ធ (ACE-Step)" : "New Instrumental Only",
                        description: isKm
                          ? "ទាញយកភ្លេងថ្មីដែលបង្កើតដោយ AI គ្មានសំឡេងច្រៀង"
                          : "Newly generated original instrumental arrangement",
                        badge: isKm ? "8 ក្រេឌីត" : "8 cr",
                        icon: <Sparkles className="h-3.5 w-3.5" />,
                      },
                      {
                        value: "converted_vocals",
                        label: isKm ? "តែសំឡេង B ដែលបម្លែងរួច" : "Converted Vocals Only",
                        description: isKm
                          ? "ទាញយកតែសំឡេងច្រៀងស្អាតគ្មានភ្លេង"
                          : "Dry converted singing vocals without music",
                        badge: isKm ? "8 ក្រេឌីត" : "8 cr",
                        icon: <Mic2 className="h-3.5 w-3.5" />,
                      },
                      {
                        value: "original_instrumental",
                        label: isKm ? "តែភ្លេងសុទ្ធដើម A" : "Original Instrumental Only",
                        description: isKm
                          ? "ភ្លេងខារ៉ាអូខេដើមពីបទ A គ្មានសំឡេងច្រៀង"
                          : "Clean karaoke backing track from Song A",
                        badge: isKm ? "8 ក្រេឌីត" : "8 cr",
                        icon: <AudioWaveform className="h-3.5 w-3.5" />,
                      },
                      {
                        value: "stems_zip",
                        label: isKm ? "គ្រប់ Stems / ZIP" : "All Stems / ZIP Export",
                        description: isKm
                          ? "បទពេញ + សំឡេង B + ភ្លេងសុទ្ធ A ក្នុង ZIP តែមួយ"
                          : "Full mix, converted vocals & instrumental bundle",
                        badge: isKm ? "12 ក្រេឌីត" : "12 cr",
                        icon: <Package className="h-3.5 w-3.5" />,
                      },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#737373] mb-1.5">
                    {isKm ? "ភាពឯកជន" : "Visibility"}
                  </label>
                  <StudioSelect
                    value={visibility}
                    ariaLabel={isKm ? "ភាពឯកជន" : "Visibility"}
                    onChange={(val) => setVisibility(val as "private" | "public")}
                    options={[
                      {
                        value: "private",
                        label: isKm ? "ឯកជន (ណែនាំ)" : "Private (Recommended)",
                        description: isKm
                          ? "មានតែអ្នកប៉ុណ្ណោះដែលអាចមើល និងស្ដាប់បាន"
                          : "Only visible inside your private Studio library",
                        icon: <Lock className="h-3.5 w-3.5" />,
                      },
                      {
                        value: "public",
                        label: isKm ? "សាធារណៈ (ជ្រើសរើសបើក)" : "Public (Opt-In)",
                        description: isKm
                          ? "អនុញ្ញាតឱ្យបង្ហាញលើបណ្ណាល័យសាធារណៈ"
                          : "Allow sharing to the public showcase",
                        icon: <Globe className="h-3.5 w-3.5" />,
                      },
                    ]}
                  />
                </div>
              </div>

              {/* Collapsible Advanced Settings */}
              {showAdvanced && (
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    {caps.f0_methods && caps.f0_methods.length > 0 && (
                      <div>
                        <label className="block text-xs text-[#737373] mb-1">{t("common.pitchExtraction")}</label>
                        <StudioSelect
                          value={f0Method}
                          ariaLabel={t("common.pitchExtraction")}
                          onChange={(val) => setF0Method(val)}
                          triggerClassName="h-9 rounded-lg"
                          minMenuWidth={180}
                          options={caps.f0_methods.map((m) => ({
                            value: m,
                            label: m.toUpperCase(),
                          }))}
                        />
                      </div>
                    )}

                    {caps.conversion_quality && caps.conversion_quality.length > 0 && (
                      <div>
                        <label className="block text-xs text-[#737373] mb-1">{t("common.conversionQuality")}</label>
                        <StudioSelect
                          value={conversionQuality}
                          ariaLabel={t("common.conversionQuality")}
                          onChange={(val) => setConversionQuality(val as "standard" | "high")}
                          triggerClassName="h-9 rounded-lg"
                          minMenuWidth={180}
                          options={caps.conversion_quality.map((q) => ({
                            value: q,
                            label: isKm
                              ? q === "high"
                                ? "ខ្ពស់ (ស្ទូឌីយោ)"
                                : "ស្តង់ដារ"
                              : q === "high"
                              ? "High (Studio)"
                              : "Standard",
                          }))}
                        />
                      </div>
                    )}

                    {caps.index_rate !== false && (
                      <div>
                        <label className="block text-xs text-[#737373] mb-1">
                          {isKm ? "អត្រាសន្ទស្សន៍ (Index Rate)" : "Index Rate"} ({indexRate})
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={indexRate}
                          onChange={(e) => setIndexRate(Number(e.target.value))}
                          className="w-full accent-[#B026FF]"
                        />
                      </div>
                    )}

                    {caps.protect_ratio !== false && (
                      <div>
                        <label className="block text-xs text-[#737373] mb-1">
                          {isKm ? "ការពារព្យញ្ជនៈ (Protect)" : "Consonant Protect"} ({protectRatio})
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={0.5}
                          step={0.01}
                          value={protectRatio}
                          onChange={(e) => setProtectRatio(Number(e.target.value))}
                          className="w-full accent-[#B026FF]"
                        />
                      </div>
                    )}

                    {caps.voice_similarity !== false && (
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-[#737373] mb-1">
                          {isKm ? "ភាពស្រដៀងសំឡេង B" : "Voice B Similarity"} ({Math.round(voiceSimilarity * 100)}%)
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={voiceSimilarity}
                          onChange={(e) => setVoiceSimilarity(Number(e.target.value))}
                          className="w-full accent-[#B026FF]"
                        />
                      </div>
                    )}
                  </div>

                  {caps.preserve_timing !== false && (
                    <label className="flex items-center gap-2 text-xs text-[#737373] cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={preserveTiming}
                        onChange={(e) => setPreserveTiming(e.target.checked)}
                        className="accent-[#B026FF]"
                      />
                      <span>
                        {isKm
                          ? "រក្សាចង្វាក់ និងការតម្រឹមពេលវេលាជាមួយភ្លេងដើម A"
                          : "Preserve original Song A vocal timing & instrumental alignment"}
                      </span>
                    </label>
                  )}
                </div>
              )}

              {/* Mode, Genre, Mood, Tempo, Instruments & Arrangement Controls */}
              <ArrangementControlsPanel
                isKm={isKm}
                recreationMode={recreationMode}
                onRecreationModeChange={setRecreationMode}
                genre={genre}
                onGenreChange={setGenre}
                mood={mood}
                onMoodChange={setMood}
                bpm={bpm}
                onBpmChange={setBpm}
                instruments={instruments}
                onToggleInstrument={toggleInstrument}
                arrangement={arrangement}
                onArrangementChange={setArrangement}
                melodyRightsConfirmed={melodyRightsConfirmed}
                onMelodyRightsConfirmedChange={setMelodyRightsConfirmed}
                commercialUseRequested={commercialUseRequested}
                onCommercialUseRequestedChange={setCommercialUseRequested}
              />

              {/* Mandatory Authorization & Copyright Confirmations */}
              <div className="rounded-xl border border-[#B026FF]/20 bg-[#B026FF]/12 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
                  <ShieldCheck className="h-4 w-4 text-[#B026FF]" />
                  <span>{isKm ? "ការបញ្ជាក់សិទ្ធិ (ចាំបាច់)" : "Authorization & Rights (Required)"}</span>
                </div>
                <label className="flex items-start gap-2.5 text-xs text-[#737373] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={voiceAuthConfirmed}
                    onChange={(e) => setVoiceAuthConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#B026FF]"
                  />
                  <span>
                    {isKm
                      ? "ខ្ញុំបញ្ជាក់ថាខ្ញុំមានសិទ្ធិ និងការអនុញ្ញាតត្រឹមត្រូវក្នុងការប្រើសំឡេង B នេះ។"
                      : "I confirm I hold explicit authorization to use Voice B."}
                  </span>
                </label>
                <label className="flex items-start gap-2.5 text-xs text-[#737373] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sourceRightsConfirmed}
                    onChange={(e) => setSourceRightsConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#B026FF]"
                  />
                  <span>
                    {isKm
                      ? "ខ្ញុំបញ្ជាក់ថាខ្ញុំមានសិទ្ធិប្រើប្រាស់ និងកែសម្រួលបទចម្រៀង A ដែលបានបញ្ចូល។"
                      : "I confirm I hold the rights or permission to process uploaded Song A."}
                  </span>
                </label>
              </div>

              {readinessHint && (
                <div className="text-[11px] text-[#737373] flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5 text-[#B026FF] shrink-0" />
                  <span>{readinessHint}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  !realInferenceAvailable ||
                  !songAsset ||
                  !voiceBReady ||
                  !voiceAuthConfirmed ||
                  !sourceRightsConfirmed ||
                  (recreationMode === "authorized_melody_recreation" && !melodyRightsConfirmed)
                }
                className="w-full h-11 rounded-xl btn-primary text-sm font-semibold shadow-[0_8px_24px_rgba(236,22,140,0.2)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(236,22,140,0.28)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0 transition flex items-center justify-center gap-2"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {submitting
                    ? isKm
                      ? "កំពុងបញ្ជូន..."
                      : "Submitting..."
                    : isKm
                    ? `បម្លែងសំឡេង A → សំឡេង B · ${creditsCost} ក្រេឌីត`
                    : `Convert Voice A → Voice B · ${creditsCost} Credits`}
                </span>
              </button>
            </section>
          </form>

          {/* RIGHT: Sticky Processing Pipeline, Job Controls & Before/After A/B Comparison */}
          <div className="lg:col-span-5 lg:sticky lg:top-0 space-y-5">
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
                  <span className="h-7 w-7 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/25 text-[#B026FF] inline-flex items-center justify-center">
                    <AudioWaveform className="h-3.5 w-3.5" />
                  </span>
                  <span>{isKm ? "ជួរដំណើរការ និងលទ្ធផល" : "Conversion Jobs & Results"}</span>
                </h2>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 text-[11px] font-semibold text-[#737373] tabular-nums">
                    {jobs.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadJobs(true)}
                    disabled={refreshingJobs}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717] transition"
                    title={isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
                    aria-label={isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshingJobs ? "animate-spin" : ""}`} />
                  </button>
                </div>
              </div>

              {jobs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D4D4D8] py-10 px-5 text-center text-xs text-[#737373] space-y-2.5">
                  <div className="h-11 w-11 rounded-xl bg-[#B026FF]/12 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center mx-auto">
                    <Mic2 className="h-5 w-5" />
                  </div>
                  <p className="font-semibold text-[#171717]">
                    {isKm ? "មិនទាន់មានលទ្ធផលបម្លែងសំឡេងទេ" : "No conversion results yet"}
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    {isKm
                      ? "ដាក់បទ A និងសំឡេង B នៅខាងឆ្វេង រួចចុចបម្លែង ដើម្បីស្ដាប់ប្រៀបធៀប និងទាញយកលទ្ធផលនៅទីនេះ។"
                      : "Upload Song A and Voice B on the left, then click Convert to listen, compare A/B, and download here."}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[68vh] overflow-y-auto studio-scroll pr-0.5">
                  {jobs.map((job) => {
                    const currentStageIdx = PIPELINE_STAGES.findIndex((s) => s.key === job.stage);
                    const currentStage = PIPELINE_STAGES.find((s) => s.key === job.stage);
                    return (
                      <div
                        key={job.id}
                        className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-[#171717] truncate">{job.source_filename}</div>
                            <div className="text-[11px] text-[#737373] mt-0.5">
                              {job.voice_model_name} · {job.credits_cost} {t("common.credits")}
                            </div>
                          </div>
                          <StatusBadge status={job.status} progress={job.progress} />
                        </div>

                        {/* Stage Progress */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-[#B026FF]">
                              {currentStage ? (isKm ? currentStage.labelKm : currentStage.labelEn) : job.stage.replaceAll("_", " ")}
                            </span>
                            <span className="tabular-nums text-[#737373]">{job.progress}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#E5E7EB] overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                job.status === "failed" ? "bg-[#FF2BD6]" : "bg-[#B026FF]"
                              }`}
                              style={{ width: `${Math.max(5, job.progress)}%` }}
                            />
                          </div>
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {PIPELINE_STAGES.slice(1, 7).map((st, idx) => {
                              const stagePos = idx + 1;
                              const done = job.status === "completed" || currentStageIdx > stagePos;
                              const active = currentStageIdx === stagePos && job.status === "processing";
                              return (
                                <span
                                  key={st.key}
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                                    done
                                      ? "bg-[#B026FF]/15 text-[#D896FF]"
                                      : active
                                      ? "bg-[#B026FF]/15 text-[#B026FF] font-semibold"
                                      : "bg-white text-[#737373]"
                                  }`}
                                >
                                  {isKm ? st.labelKm : st.labelEn}
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        {job.error_message && (
                          <div className="rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 p-2.5 text-xs text-[#FF8CE8]">
                            {job.error_message}
                          </div>
                        )}

                        {/* Before / After A/B Audio Comparison & Stem/Mastering Deck */}
                        {job.status === "completed" && (
                          <div className="space-y-3">
                            <BeforeAfterAudioCompare audio={job.audio} isKm={isKm} />
                            <VoiceConversionAudioDeck
                              isKm={isKm}
                              audio={job.audio}
                              recreationMode={job.recreation_mode}
                              copyrightGovernance={job.copyright_governance}
                              masteringReport={job.mastering_report}
                            />
                          </div>
                        )}

                        {/* Job Controls */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] text-[11px]">
                          <div className="flex items-center gap-1.5">
                            {(job.status === "queued" || job.status === "processing") && (
                              <button
                                type="button"
                                onClick={() => void handleCancelJob(job.id)}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-2.5 font-semibold text-[#FF8CE8] transition hover:bg-[#FF2BD6]/20"
                              >
                                <XCircle className="h-3 w-3" />
                                <span>{isKm ? "បោះបង់" : "Cancel"}</span>
                              </button>
                            )}
                            {(job.status === "failed" || job.status === "cancelled") && (
                              <button
                                type="button"
                                onClick={() => void handleRetryJob(job.id)}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#B026FF]/30 bg-[#B026FF]/10 px-2.5 font-semibold text-[#B026FF] transition hover:bg-[#B026FF]/20"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>{isKm ? "សាកល្បងម្ដងទៀត" : "Retry"}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleToggleVisibility(job)}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[#737373] transition hover:text-[#171717]"
                            >
                              {job.visibility === "private" ? (
                                <Lock className="h-3 w-3" />
                              ) : (
                                <Globe className="h-3 w-3 text-[#B026FF]" />
                              )}
                              <span>{job.visibility === "private" ? (isKm ? "ឯកជន" : "Private") : isKm ? "សាធារណៈ" : "Public"}</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setAbuseJobId(job.id)}
                            className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[#737373] hover:bg-[#FF2BD6]/10 hover:text-[#FF8CE8] transition"
                          >
                            <Flag className="h-3 w-3" />
                            <span>{isKm ? "រាយការណ៍" : "Report"}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Abuse Report Modal */}
      {abuseJobId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
          onClick={() => setAbuseJobId(null)}
        >
          <form
            onSubmit={handleSubmitAbuse}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-bold text-sm text-[#171717] flex items-center gap-2">
              <Flag className="h-4 w-4 text-[#FF8CE8]" />
              <span>{isKm ? "រាយការណ៍ការប្រើសំឡេងខុសច្បាប់" : "Report Unauthorized Voice / Abuse"}</span>
            </h3>
            <div>
              <label className="block text-xs text-[#737373] mb-1">{t("common.reason")}</label>
              <select
                value={abuseReason}
                onChange={(e) => setAbuseReason(e.target.value)}
                className="w-full h-9.5 rounded-xl studio-input px-3 text-xs"
              >
                <option value="unauthorized_voice">{t("common.unauthorizedVoice")}</option>
                <option value="copyright_infringement">{t("common.copyrightInfringement")}</option>
                <option value="other">{t("common.otherPolicyViolation")}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#737373] mb-1">{t("common.details")}</label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={abuseDetails}
                onChange={(e) => setAbuseDetails(e.target.value)}
                placeholder={isKm ? "ពិពណ៌នាអំពីបញ្ហាសិទ្ធិ ឬការអនុញ្ញាត..." : "Describe the authorization or copyright issue..."}
                className="w-full rounded-xl studio-input p-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAbuseJobId(null)}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-[#E5E7EB] px-4 text-xs font-semibold text-[#171717] transition hover:bg-[#FAFAFA]"
              >
                {isKm ? "បោះបង់" : "Cancel"}
              </button>
              <button
                type="submit"
                className="inline-flex h-9 items-center justify-center rounded-xl bg-[#FF2BD6] px-4 text-white text-xs font-bold transition hover:bg-[#FF2BD6]"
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
