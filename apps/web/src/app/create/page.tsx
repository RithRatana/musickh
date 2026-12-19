"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock, Disc3, FileText, FolderKanban, Globe, Music2, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect } from "@/components/StudioSelect";
import { StudioTrackCard } from "@/components/StudioTrackCard";
import { usePlayer } from "@/components/AudioPlayer";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import {
  fetchStudioRuntimeConfig,
  type StudioRuntimeConfig,
} from "@/lib/studio-runtime-config";
import {
  GenerateButton,
  GenerationResultCard,
  LyricsEditor,
  PromptComposer,
  type MusicJobItem,
} from "@/components/composer";

interface ProjectOption {
  id: string;
  name?: string;
  title?: string;
}

interface SongItem {
  id: string;
  title: string;
  genre?: string;
  source_type?: string;
  bpm?: number;
  duration_seconds?: number;
  is_favorite?: boolean;
  download_url?: string;
  waveform_peaks?: number[];
  audio_url?: string;
  file_url?: string;
  created_at?: string;
}

export default function CreateMusicPage() {
  const { pushToast } = useToast();
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { locale, t } = useI18n();
  const isKm = locale === "km";
  const formRef = useRef<HTMLFormElement | null>(null);

  const [mode, setMode] = useState<"simple" | "custom">("simple");
  const [prompt, setPrompt] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("Khmer Pop");
  const [excludeStyles, setExcludeStyles] = useState("");
  const [moods, setMoods] = useState<string[]>([]);
  const [instruments, setInstruments] = useState<string[]>([]);
  const [vocalType, setVocalType] = useState<"female" | "male" | "duet" | "instrumental">("female");
  const [songLanguage, setSongLanguage] = useState("Khmer");
  const [instrumentalOnly, setInstrumentalOnly] = useState(false);
  const [duration, setDuration] = useState(60);
  const [bpm, setBpm] = useState(105);
  const [selectedEngine, setSelectedEngine] = useState("auto");
  const [projectId, setProjectId] = useState("");
  const [runtimeConfig, setRuntimeConfig] = useState<StudioRuntimeConfig | null>(null);

  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [jobs, setJobs] = useState<MusicJobItem[]>([]);
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [rightTab, setRightTab] = useState<"tracks" | "queue">("tracks");
  const [filterText, setFilterText] = useState("");
  const [copyrightConsent, setCopyrightConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "instrumental") {
      setInstrumentalOnly(true);
      setVocalType("instrumental");
      setMode("custom");
    }
    const qPrompt = params.get("prompt");
    if (qPrompt && qPrompt.trim()) {
      setPrompt(qPrompt.trim());
    }
    const qStyle = params.get("style");
    if (qStyle && qStyle.trim()) {
      setGenre(qStyle.trim());
    }
    const raw = sessionStorage.getItem("musickh_draft_lyrics");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { title?: string; lyrics?: string };
        if (parsed.title) setTitle(parsed.title);
        if (parsed.lyrics) setLyrics(parsed.lyrics);
        setMode("custom");
        setInstrumentalOnly(false);
      } catch {
        // ignore invalid draft
      }
      sessionStorage.removeItem("musickh_draft_lyrics");
    }
  }, []);

  const loadContext = useCallback(async () => {
    try {
      const [pRes, jRes, sRes] = await Promise.all([
        apiFetch<{ items: ProjectOption[] }>("/projects"),
        apiFetch<{ items: Array<MusicJobItem & { job_type?: string }> }>("/jobs/history?limit=15"),
        apiFetch<{ items: SongItem[] }>("/library/songs?source_type=music_gen"),
      ]);
      setProjects(pRes.items || []);
      setJobs((jRes.items || []).filter((j) => j.job_type === "music"));
      setSongs(
        (sRes.items || []).filter(
          (s) =>
            (!s.source_type || s.source_type === "music_gen") &&
            (s.genre || "").toLowerCase() !== "voice conversion"
        )
      );
    } catch {
      // handled gracefully
    }
  }, []);

  const hasActiveMusicJob = jobs.some((j) =>
    ["queued", "processing", "running", "pending"].includes(String(j.status || "").toLowerCase())
  );

  useEffect(() => {
    void loadContext();
    fetchStudioRuntimeConfig()
      .then((res) => {
        if (res?.config) {
          setRuntimeConfig(res.config);
        }
      })
      .catch(() => {});
  }, [loadContext]);

  useEffect(() => {
    if (!hasActiveMusicJob) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void loadContext();
    }, 5000);
    return () => clearInterval(timer);
  }, [hasActiveMusicJob, loadContext]);

  const activeToolPolicy = useMemo(() => {
    const tools = runtimeConfig?.tools;
    if (!tools) return null;
    return instrumentalOnly
      ? tools.instrumental_generator || tools.ai_music_generator || null
      : tools.ai_music_generator || null;
  }, [runtimeConfig, instrumentalOnly]);

  const maxDurationSeconds = activeToolPolicy?.max_duration_seconds ?? 180;
  const baseCreditCost = activeToolPolicy?.credit_cost ?? 10;
  const toolBlockedReason = useMemo(() => {
    if (runtimeConfig?.maintenance_mode) {
      return isKm
        ? "ស្ទូឌីយោកំពុងស្ថិតក្រោមការថែទាំប្រព័ន្ធ។"
        : "Studio is currently in maintenance mode.";
    }
    if (activeToolPolicy?.maintenance) {
      return isKm
        ? "ឧបករណ៍បង្កើតតន្ត្រីកំពុងស្ថិតក្រោមការថែទាំបណ្តោះអាសន្ន។"
        : "This music generation tool is currently under maintenance.";
    }
    if (activeToolPolicy && !activeToolPolicy.enabled) {
      return isKm
        ? "ឧបករណ៍នេះត្រូវបានបិទដោយអ្នកគ្រប់គ្រងប្រព័ន្ធ។"
        : "This music generation tool is currently disabled by administrators.";
    }
    return null;
  }, [runtimeConfig, activeToolPolicy, isKm]);

  useEffect(() => {
    if (duration > maxDurationSeconds) {
      const clamped = [30, 60, 120, 180].filter((d) => d <= maxDurationSeconds).pop() ?? 30;
      setDuration(clamped);
    }
  }, [duration, maxDurationSeconds]);

  const handleVocalTypeChange = (next: "female" | "male" | "duet" | "instrumental") => {
    setVocalType(next);
    setInstrumentalOnly(next === "instrumental");
  };

  const handleInstrumentalChange = (next: boolean) => {
    setInstrumentalOnly(next);
    if (next) {
      setVocalType("instrumental");
    } else if (vocalType === "instrumental") {
      setVocalType("female");
    }
  };

  const toggleMood = (m: string) => {
    setMoods((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const toggleInstrument = (inst: string) => {
    setInstruments((prev) => (prev.includes(inst) ? prev.filter((x) => x !== inst) : [...prev, inst]));
  };

  const estimatedCost = duration <= 60 ? baseCreditCost : baseCreditCost * 2;

  const canSubmit = useMemo(() => {
    return prompt.trim().length >= 3 || (mode === "custom" && !instrumentalOnly && lyrics.trim().length >= 3);
  }, [prompt, mode, instrumentalOnly, lyrics]);

  const cancelJob = async (jobId: string) => {
    try {
      await apiFetch(`/jobs/music/${jobId}/cancel`, { method: "POST" });
      pushToast(isKm ? "បានបោះបង់ការងារ" : "Job cancelled.", "info");
      loadContext();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Cancel failed", "error");
    }
  };

  const retryJob = async (jobId: string) => {
    if (!copyrightConsent) {
      pushToast(
        isKm
          ? "សូមធីកបញ្ជាក់ការគោរពសិទ្ធិអ្នកនិពន្ធជាមុនសិន។"
          : "Please confirm the copyright attestation checkbox before retrying.",
        "error"
      );
      return;
    }
    try {
      await apiFetch(`/jobs/music/${jobId}/retry`, {
        method: "POST",
        body: JSON.stringify({ copyright_consent_confirmed: true }),
      });
      pushToast(isKm ? "បានដាក់ការងារឡើងវិញ" : "Music job retried.", "success");
      loadContext();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Retry failed", "error");
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const parts: string[] = [];
    if (genre.trim()) parts.push(`Genre: ${genre.trim()}`);
    if (moods.length) parts.push(`Mood: ${moods.join(", ")}`);
    if (instruments.length) parts.push(`Instruments: ${instruments.join(", ")}`);
    if (instrumentalOnly) {
      parts.push("[Instrumental Only]");
    } else {
      parts.push(`Vocals: ${vocalType} (${songLanguage})`);
    }
    if (prompt.trim()) parts.push(prompt.trim());
    if (mode === "custom" && !instrumentalOnly && lyrics.trim()) {
      parts.push(`\nLyrics:\n${lyrics.trim()}`);
    }

    const composedPrompt = parts.join(". ");
    if (composedPrompt.trim().length < 3 || !canSubmit) {
      pushToast(isKm ? "សូមបញ្ចូលការពណ៌នា ឬទំនុកច្រៀង!" : "Please enter a song description or lyrics.", "error");
      return;
    }

    if (!copyrightConsent) {
      pushToast(
        isKm
          ? "សូមធីកបញ្ជាក់ការគោរពសិទ្ធិអ្នកនិពន្ធមុនពេលបង្កើតតន្ត្រី។"
          : "Please confirm the copyright attestation before generating music.",
        "error"
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ credits_cost: number }>("/jobs/music", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim() || `${genre} Track`,
          prompt: composedPrompt.slice(0, 1950),
          negative_prompt: excludeStyles.trim() || undefined,
          genre,
          duration_seconds: duration,
          bpm,
          project_id: projectId || undefined,
          music_engine: selectedEngine === "auto" ? undefined : selectedEngine,
          instrumental: instrumentalOnly,
          copyright_consent_confirmed: copyrightConsent,
        }),
      });
      pushToast(
        isKm
          ? "បានបញ្ជូនទៅផលិត"
          : "Queued music generation",
        "success"
      );
      setRightTab("queue");
      loadContext();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Failed to queue music job", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleFav = async (song: SongItem) => {
    try {
      await apiFetch(`/library/songs/${song.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_favorite: !song.is_favorite }),
      });
      loadContext();
    } catch {
      // ignore
    }
  };

  const activeQueueCount = jobs.filter((j) => j.status === "queued" || j.status === "processing").length;

  const filteredSongs = songs.filter((s) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (s.title || "").toLowerCase().includes(q) || (s.genre || "").toLowerCase().includes(q);
  });

  return (
    <AppShell>
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 lg:h-full lg:overflow-hidden">
        {/* LEFT PANE: Slim Music Prompt Composer */}
        <form
          ref={formRef}
          onSubmit={handleGenerate}
          className="w-full lg:w-[490px] xl:w-[540px] lg:h-full min-h-0 shrink-0 lg:border-r lg:border-white/[0.06] flex flex-col overflow-hidden"
        >
          {/* Top Bar: Title | Prompt / Own Lyrics | Model Selector */}
          <div className="shrink-0 px-4 py-2.5 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-7 w-7 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#D8B4FE] flex items-center justify-center shrink-0">
                <Music2 className="h-3.5 w-3.5" />
              </span>
              <h1 className="text-xs font-bold text-white truncate hidden sm:block">
                {t("create.title")}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setPrompt("");
                  setLyrics("");
                  setTitle("");
                }}
                title={isKm ? "សម្អាត" : "Reset"}
                aria-label={isKm ? "សម្អាត" : "Reset"}
                className="h-7 w-7 shrink-0 inline-flex items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] hover:border-white/[0.16] text-slate-300 hover:text-white transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-white/[0.08] bg-white/[0.02] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setMode("simple")}
                className={`inline-flex h-7 items-center whitespace-nowrap rounded-md px-3 text-[11px] font-semibold leading-none transition-colors ${
                  mode === "simple"
                    ? "bg-[#9333EA]/25 text-white border border-[#A855F7]/35"
                    : "text-slate-400 hover:text-white border border-transparent"
                }`}
              >
                {isKm ? "សរសេរគំនិត" : "Prompt"}
              </button>
              <button
                type="button"
                onClick={() => setMode("custom")}
                className={`inline-flex h-7 items-center whitespace-nowrap rounded-md px-3 text-[11px] font-semibold leading-none transition-colors ${
                  mode === "custom"
                    ? "bg-[#9333EA]/25 text-white border border-[#A855F7]/35"
                    : "text-slate-400 hover:text-white border border-transparent"
                }`}
              >
                {isKm ? "ទំនុកច្រៀងផ្ទាល់ខ្លួន" : "Own Lyrics"}
              </button>
            </div>

            <div className="flex w-[156px] shrink-0 justify-end">
              <StudioSelect
                value={selectedEngine}
                onChange={setSelectedEngine}
                ariaLabel={isKm ? "ជ្រើសរើសម៉ូដែល" : "Model"}
                className="w-fit shrink-0"
                triggerClassName="!w-auto !h-8 !rounded-lg !border-white/[0.10] !bg-white/[0.03] !px-2.5 !gap-1.5 text-[11px] whitespace-nowrap leading-none"
                minMenuWidth={244}
                align="right"
                options={[
                  { value: "auto", label: isKm ? "ស្វ័យប្រវត្តិ" : "Auto (Best)", description: isKm ? "ជ្រើសម៉ូដែលល្អបំផុត" : "Automatically picks best engine" },
                  { value: "suno_v3", label: "Suno V3", description: isKm ? "សំឡេងច្បាស់ និងភ្លេងសម្បូរបែប" : "Crisp vocals & rich arrangement" },
                  { value: "lyria", label: "Lyria 3 Pro", description: isKm ? "គុណភាពស្ទូឌីយោ Google" : "Structured vocals & full production" },
                  { value: "mureka", label: "Mureka V8", description: isKm ? "ស៊ីជម្រៅ និងសំនៀងធម្មជាតិ" : "Natural harmonies & refined instruments" },
                  { value: "elevenlabs", label: "ElevenLabs Music", description: isKm ? "គ្រប់គ្រងសំឡេងលម្អិត" : "Polished songs with fine control" },
                  { value: "ace_step", label: "ACE-Step (GPU)", description: isKm ? "ម៉ូដែលស្ទូឌីយោ GPU" : "Self-hosted GPU studio model" },
                ]}
              />
            </div>
          </div>

          {/* Scrollable Composer Workspace */}
          <div className="flex-1 min-h-0 p-3.5 sm:p-4 space-y-3.5 overflow-y-auto studio-scroll">
            {mode === "custom" && !instrumentalOnly && (
              <LyricsEditor
                lyrics={lyrics}
                onChange={setLyrics}
                instrumentalOnly={instrumentalOnly}
                onInstrumentalChange={handleInstrumentalChange}
                isKm={isKm}
              />
            )}

            <PromptComposer
              value={prompt}
              onChange={setPrompt}
              mode={mode}
              isKm={isKm}
              onSubmitShortcut={() => formRef.current?.requestSubmit()}
            />

            {/* Quick Action Bar: + Lyrics | Instrumental Only */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {mode === "simple" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("custom");
                      handleInstrumentalChange(false);
                    }}
                    className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] hover:border-white/[0.16] px-2.5 text-[11px] font-medium text-slate-300 hover:text-white transition-colors"
                  >
                    <FileText className="h-3 w-3 text-[#C084FC]" />
                    <span>+ {isKm ? "ទំនុកច្រៀង" : "Lyrics"}</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={instrumentalOnly}
                onClick={() => handleInstrumentalChange(!instrumentalOnly)}
                className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-medium leading-none transition-colors ${
                  instrumentalOnly
                    ? "border-[#A855F7]/50 bg-[#9333EA]/20 text-[#E9D5FF]"
                    : "border-white/[0.08] bg-white/[0.02] text-slate-300 hover:border-white/[0.16] hover:text-white"
                }`}
              >
                <Music2 className="h-3 w-3" />
                <span>{isKm ? "ភ្លេងសុទ្ធ" : "Instrumental Only"}</span>
              </button>
            </div>

            {/* Inspiration Genre Chips */}
            <div className="space-y-1.5 border-t border-white/[0.06] pt-3">
              <div className="text-[11px] font-medium text-slate-400">
                {isKm ? "ស្ទីលភ្លេងពេញនិយម" : "Inspiration"}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Khmer Pop",
                  "Modern Romvong",
                  "Kantrum",
                  "Acoustic Ballad",
                  "Lo-Fi Chill",
                  "EDM / Club",
                  "R&B / Soul",
                  "Cinematic",
                  "Hip-Hop / Rap",
                  "Rock / Indie",
                ].map((g) => {
                  const active = genre === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGenre(g)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? "border-[#A855F7]/50 bg-[#9333EA]/20 text-white"
                          : "border-white/[0.06] bg-white/[0.02] text-slate-300 hover:border-white/[0.16] hover:text-white"
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title (Own Lyrics mode) */}
            {mode === "custom" && (
              <div className="space-y-1 border-t border-white/[0.06] pt-3">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{isKm ? "ចំណងជើងបទ (ស្រេចចិត្ត)" : "Title (optional)"}</span>
                  <span className="tabular-nums">{title.length}/80</span>
                </div>
                <input
                  type="text"
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isKm ? "បញ្ចូលចំណងជើងបទ..." : "Enter music title..."}
                  className="w-full h-8.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 text-xs text-white placeholder:text-slate-500 focus:border-white/[0.2] focus:outline-none transition-colors"
                />
              </div>
            )}

            {/* Vocal Gender inline selector when not instrumental */}
            {!instrumentalOnly && (
              <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                <span className="text-[11px] font-medium text-slate-300">
                  {isKm ? "សំឡេងច្រៀង" : "Vocal Gender"}
                </span>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: "female", label: isKm ? "ស្រី" : "Female" },
                      { id: "male", label: isKm ? "ប្រុស" : "Male" },
                      { id: "duet", label: isKm ? "ច្រៀងគូ" : "Duet" },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleVocalTypeChange(v.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        vocalType === v.id
                          ? "border-[#A855F7]/50 bg-[#9333EA]/20 text-white"
                          : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-white/[0.16] hover:text-white"
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 1-Row Compact Dropdowns: Language | Duration | Save to Project */}
            <div className="grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3">
              {!instrumentalOnly && (
                <div className="min-w-0">
                  <StudioSelect
                    value={songLanguage}
                    ariaLabel={isKm ? "ភាសាច្រៀង" : "Language"}
                    onChange={setSongLanguage}
                    options={[
                      { value: "Khmer", label: isKm ? "ភាសាខ្មែរ" : "Khmer" },
                      { value: "English", label: isKm ? "អង់គ្លេស" : "English" },
                      { value: "Khmer & English", label: isKm ? "ខ្មែរ+អង់គ្លេស" : "Bilingual" },
                    ]}
                    triggerClassName="!h-8.5 !rounded-lg !px-2.5 text-[11px]"
                    minMenuWidth={0}
                    icon={<Globe className="h-3 w-3" />}
                  />
                </div>
              )}

              <div className="min-w-0">
                <StudioSelect
                  value={String(duration)}
                  ariaLabel={isKm ? "រយៈពេល" : "Duration"}
                  onChange={(v) => setDuration(Number(v))}
                  options={[
                    { value: "30", label: "30s" },
                    { value: "60", label: "60s" },
                    { value: "120", label: "120s" },
                  ]}
                  triggerClassName="!h-8.5 !rounded-lg !px-2.5 text-[11px]"
                  minMenuWidth={0}
                  icon={<Clock className="h-3 w-3" />}
                />
              </div>

              <div className={`min-w-0 ${instrumentalOnly ? "col-span-2" : ""}`}>
                <StudioSelect
                  value={projectId}
                  ariaLabel={isKm ? "រក្សាទុកក្នុងគម្រោង" : "Save to Project"}
                  onChange={setProjectId}
                  options={[
                    { value: "", label: isKm ? "កន្លែងធ្វើការទូទៅ" : "Workspace" },
                    ...projects.map((p) => ({ value: p.id, label: p.name || p.title || p.id })),
                  ]}
                  triggerClassName="!h-8.5 !rounded-lg !px-2.5 text-[11px]"
                  minMenuWidth={0}
                  icon={<FolderKanban className="h-3 w-3" />}
                />
              </div>
            </div>
          </div>

          <div className="shrink-0 px-4 pt-2.5 pb-4 border-t border-white/[0.08] space-y-2">
            {toolBlockedReason && (
              <div className="rounded-lg border border-pink-500/30 bg-pink-500/10 px-3 py-1.5 text-[11px] text-pink-200">
                {toolBlockedReason}
              </div>
            )}
            <label className="flex items-start gap-2 text-[11px] leading-snug text-[#9D97BC] hover:text-[#D4D4D8] cursor-pointer transition">
              <input
                type="checkbox"
                checked={copyrightConsent}
                onChange={(e) => setCopyrightConsent(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#9333EA]"
              />
              <span>
                {isKm
                  ? "ខ្ញុំបញ្ជាក់ថា ការពិពណ៌នា និងទំនុកច្រៀងនេះជាស្នាដៃដើម និងមិនចម្លងសំឡេងសិល្បករ ឬបទមានកម្មសិទ្ធិបញ្ញាឡើយ។"
                  : "I confirm this prompt and lyrics describe an original work and do not imitate a living artist or copyrighted recording."}
              </span>
            </label>

            <GenerateButton
              submitting={submitting}
              disabled={!canSubmit || !copyrightConsent || Boolean(toolBlockedReason)}
              estimatedCost={estimatedCost}
              isKm={isKm}
            />
          </div>
        </form>

        {/* RIGHT PANE: Generated Tracks */}
        <section className="flex-1 min-w-0 lg:h-full min-h-[360px] flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center gap-2">
            <Disc3 className="h-4 w-4 text-[#C084FC]" />
            <span className="text-xs font-semibold text-white">
              {isKm ? "បទដែលបានផលិត" : "Generated Tracks"}
            </span>
            <span className="text-[11px] text-[#9D97BC] tabular-nums">({songs.length})</span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 sm:p-5 space-y-3">
            {jobs
              .filter((job) => job.status === "queued" || job.status === "processing")
              .map((job) => (
                <GenerationResultCard
                  key={job.id}
                  job={job}
                  onCancel={cancelJob}
                  onRetry={retryJob}
                  isKm={isKm}
                />
              ))}

            {songs.length === 0 && activeQueueCount === 0 ? (
              <div className="rounded-lg border border-dashed border-[#252D5C] bg-white/[0.02] p-10 text-center space-y-2">
                <Music2 className="h-8 w-8 text-[#71717A] mx-auto" />
                <p className="text-sm font-semibold text-[#FAFAFA]">
                  {isKm ? "មិនទាន់មានបទចម្រៀងទេ" : "No generated tracks yet"}
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  {isKm
                    ? "សរសេរការពិពណ៌នានៅខាងឆ្វេង រួចចុច បង្កើតតន្ត្រី ដើម្បីចាប់ផ្ដើម។"
                    : "Write a prompt on the left and click Create Music to start generating."}
                </p>
              </div>
            ) : (
              songs.map((song) => (
                <StudioTrackCard
                  key={song.id}
                  song={song}
                  isCurrent={currentTrack?.id === song.id}
                  isPlaying={currentTrack?.id === song.id && isPlaying}
                  onPlay={() =>
                    playTrack({
                      id: song.id,
                      title: song.title,
                      subtitle: song.genre || "MusicKH AI",
                      url: song.download_url || song.audio_url || song.file_url || "",
                      peaks: song.waveform_peaks,
                    })
                  }
                  onToggleFavorite={() => toggleFav(song)}
                />
              ))
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
