"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Disc3, Music2, Search, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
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
  AdvancedSettings,
  CreditCostDisplay,
  GenerateButton,
  GenerationResultCard,
  InstrumentSelector,
  LyricsEditor,
  ModeSwitcher,
  MoodSelector,
  PromptComposer,
  StyleSelector,
  VocalSelector,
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
        apiFetch<{ items: SongItem[] }>("/library/songs"),
      ]);
      setProjects(pRes.items || []);
      setJobs((jRes.items || []).filter((j) => j.job_type === "music"));
      setSongs(sRes.items || []);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    loadContext();
    fetchStudioRuntimeConfig()
      .then((res) => {
        if (res?.config) {
          setRuntimeConfig(res.config);
        }
      })
      .catch(() => {});

    const timer = setInterval(loadContext, 5000);
    return () => clearInterval(timer);
  }, [loadContext]);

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
      pushToast(isKm ? "បានបោះបង់ការងារ និងបង្វិលក្រេឌីតវិញ" : "Job cancelled and credits refunded.", "info");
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
          ? `បានបញ្ជូនទៅផលិត (${res.credits_cost} ក្រេឌីត)`
          : `Queued music generation (${res.credits_cost} credits)`,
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
        {/* LEFT PANE: Suno-Inspired Dark Music Prompt Composer */}
        <form
          ref={formRef}
          onSubmit={handleGenerate}
          className="w-full lg:w-[500px] xl:w-[560px] lg:h-full min-h-0 shrink-0 rounded-xl border border-[#252D5C] bg-[#0D1126] flex flex-col overflow-hidden"
        >
          {/* Fixed Composer Header */}
          <div className="shrink-0 px-4 sm:px-5 py-3.5 border-b border-[#252D5C] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-8 w-8 rounded-lg bg-[#B026FF]/15 border border-[#B026FF]/30 text-[#B026FF] flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-[#FAFAFA] truncate">
                  {t("create.title")}
                </h1>
              </div>
            </div>
            <ModeSwitcher mode={mode} onChange={setMode} isKm={isKm} />
          </div>

          {/* Scrollable Composer Workspace */}
          <div className="flex-1 min-h-0 p-4 sm:p-5 space-y-4 overflow-y-auto studio-scroll">
            <PromptComposer
              value={prompt}
              onChange={setPrompt}
              mode={mode}
              isKm={isKm}
              onSubmitShortcut={() => formRef.current?.requestSubmit()}
            />

            {mode === "custom" && (
              <LyricsEditor
                lyrics={lyrics}
                onChange={setLyrics}
                instrumentalOnly={instrumentalOnly}
                onInstrumentalChange={handleInstrumentalChange}
                isKm={isKm}
              />
            )}

            {/* Organized Music Controls */}
            <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-4 sm:p-5 space-y-5">
              <StyleSelector
                genre={genre}
                onGenreChange={setGenre}
                excludeStyles={excludeStyles}
                onExcludeChange={setExcludeStyles}
                showExclude={mode === "custom"}
                isKm={isKm}
              />

              <VocalSelector
                vocalType={vocalType}
                onVocalTypeChange={handleVocalTypeChange}
                songLanguage={songLanguage}
                onSongLanguageChange={setSongLanguage}
                isKm={isKm}
              />

              {mode === "custom" && (
                <>
                  <MoodSelector selected={moods} onToggle={toggleMood} isKm={isKm} />
                  <InstrumentSelector selected={instruments} onToggle={toggleInstrument} isKm={isKm} />
                </>
              )}
            </div>

            <AdvancedSettings
              title={title}
              onTitleChange={setTitle}
              projectId={projectId}
              onProjectIdChange={setProjectId}
              projects={projects}
              duration={duration}
              onDurationChange={setDuration}
              maxDurationSeconds={maxDurationSeconds}
              bpm={bpm}
              onBpmChange={setBpm}
              selectedEngine={selectedEngine}
              onEngineChange={setSelectedEngine}
              instrumentalOnly={instrumentalOnly}
              isKm={isKm}
            />
          </div>

          {/* Fixed Bottom Create Footer */}
          <div className="shrink-0 p-4 border-t border-[#252D5C] bg-[#0D1126] space-y-2.5">
            {toolBlockedReason && (
              <div className="rounded-xl border border-[#FF2BD6]/35 bg-[#FF2BD6]/15 px-3 py-2 text-xs text-[#FF8CE8]">
                {toolBlockedReason}
              </div>
            )}
            <label className="flex items-start gap-2.5 rounded-xl border border-[#252D5C] bg-[#121733] px-3 py-2 text-[11px] leading-snug text-[#D4D4D8] cursor-pointer">
              <input
                type="checkbox"
                checked={copyrightConsent}
                onChange={(e) => setCopyrightConsent(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#B026FF]"
              />
              <span>
                {isKm
                  ? "ខ្ញុំបញ្ជាក់ថា prompt និងទំនុកច្រៀងនេះជាស្នាដៃដើម និងមិនស្នើសុំចម្លងសំឡេងសិល្បករ ឬបទចម្រៀងមានកម្មសិទ្ធិបញ្ញាឡើយ។"
                  : "I confirm this prompt and lyrics describe an original work and do not imitate a living artist or copyrighted recording."}
              </span>
            </label>
            <CreditCostDisplay estimatedCost={estimatedCost} isKm={isKm} />
            <GenerateButton
              submitting={submitting}
              disabled={!canSubmit || !copyrightConsent || Boolean(toolBlockedReason)}
              estimatedCost={estimatedCost}
              isKm={isKm}
            />
          </div>
        </form>

        {/* RIGHT PANE: Generated Tracks & Live Job Queue */}
        <section className="flex-1 min-w-0 lg:h-full min-h-[360px] rounded-xl border border-[#252D5C] bg-[#121733] flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-[#252D5C] flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-[#252D5C] bg-[#0B0F21] p-1 text-xs">
              <button
                type="button"
                onClick={() => setRightTab("tracks")}
                className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition ${
                  rightTab === "tracks"
                    ? "bg-[#192044] text-[#FAFAFA]"
                    : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                }`}
              >
                <Disc3 className="h-3.5 w-3.5 text-[#B026FF]" />
                <span>{isKm ? "បទដែលបានផលិត" : "Generated Tracks"}</span>
                <span className="text-[10px] text-[#A1A1AA] tabular-nums">({songs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab("queue")}
                className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition ${
                  rightTab === "queue"
                    ? "bg-[#192044] text-[#FAFAFA]"
                    : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                }`}
              >
                <Music2 className="h-3.5 w-3.5 text-[#B026FF]" />
                <span>{isKm ? "ជួរផលិតកម្ម" : "Queue"}</span>
                {activeQueueCount > 0 && (
                  <span className="rounded-md bg-[#B026FF] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {activeQueueCount}
                  </span>
                )}
              </button>
            </div>

            {rightTab === "tracks" && (
              <div className="relative flex-1 sm:flex-none sm:w-56">
                <Search className="h-3.5 w-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder={isKm ? "ស្វែងរកបទចម្រៀង..." : "Filter tracks..."}
                  className="w-full h-8.5 rounded-lg border border-[#252D5C] bg-[#0B0F21] pl-8 pr-3 text-xs text-[#FAFAFA] placeholder:text-[#71717A]"
                />
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 sm:p-5 space-y-3">
            {rightTab === "tracks" ? (
              filteredSongs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#252D5C] bg-[#0B0F21]/60 p-10 text-center space-y-2">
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
                filteredSongs.map((song) => (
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
              )
            ) : jobs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#252D5C] bg-[#0B0F21]/60 p-10 text-center text-xs text-[#A1A1AA]">
                {isKm ? "គ្មានការងារកំពុងដំណើរការក្នុងជួរទេ។" : "No generation jobs in queue."}
              </div>
            ) : (
              jobs.map((job) => (
                <GenerationResultCard
                  key={job.id}
                  job={job}
                  onCancel={cancelJob}
                  onRetry={retryJob}
                  isKm={isKm}
                />
              ))
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
