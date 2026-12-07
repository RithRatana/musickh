"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Mic2, Play, ShieldCheck, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { usePlayer } from "@/components/AudioPlayer";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export default function VoiceConversionPage() {
  const { pushToast } = useToast();
  const { playTrack } = usePlayer();
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [cloneMode, setCloneMode] = useState<"zeroshot" | "model">("zeroshot");
  const [models, setModels] = useState<any[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [songFile, setSongFile] = useState<File | null>(null);
  const [refFile, setRefFile] = useState<File | null>(null);
  const [fullSongRemix, setFullSongRemix] = useState(true);
  const [consent, setConsent] = useState(true);
  const [pitchShift, setPitchShift] = useState(0);
  const [indexRate, setIndexRate] = useState(0.75);
  const protectRatio = 0.33;
  const [f0Method, setF0Method] = useState("rmvpe");
  const [jobs, setJobs] = useState<any[]>([]);
  const [songs, setSongs] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [mRes, jRes, sRes] = await Promise.all([
        apiFetch<{ items: any[] }>("/library/voice-models"),
        apiFetch<{ items: any[] }>("/jobs/history?limit=10"),
        apiFetch<{ items: any[] }>("/library/songs"),
      ]);
      setModels(mRes.items);
      if (mRes.items.length) {
        setSelectedModel((prev) => prev || mRes.items[0].id);
      }
      setJobs(jRes.items.filter((j) => j.job_type === "rvc"));
      setSongs(sRes.items.filter((s) => s.source_type === "rvc").slice(0, 6));
    } catch {
      // handled
    }
  }, []);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 5000);
    return () => clearInterval(timer);
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!songFile) {
      pushToast(isKm ? "សូមជ្រើសរើសបទចម្រៀងដើមជាមុនសិន" : "Please upload the source song", "error");
      return;
    }
    if (cloneMode === "zeroshot" && !refFile) {
      pushToast(isKm ? "សូមជ្រើសរើសសំឡេងគំរូ ៣០–៤៥ វិនាទីរបស់តារា" : "Please upload a 30–45s target voice sample", "error");
      return;
    }
    if (!consent) {
      pushToast(isKm ? "សូមបញ្ជាក់ការអនុញ្ញាតពីតារាក្នុងផលិតកម្ម" : "Please confirm production artist authorization", "error");
      return;
    }

    setSubmitting(true);
    try {
      const fd1 = new FormData();
      fd1.append("file", songFile);
      fd1.append("kind", "audio");
      const upSong = await apiFetch<{ id: string }>("/library/upload", { method: "POST", body: fd1 });

      let refId: string | undefined;
      if (cloneMode === "zeroshot" && refFile) {
        const fd2 = new FormData();
        fd2.append("file", refFile);
        fd2.append("kind", "audio");
        const upRef = await apiFetch<{ id: string }>("/library/upload", { method: "POST", body: fd2 });
        refId = upRef.id;
      }

      await apiFetch("/jobs/rvc", {
        method: "POST",
        body: JSON.stringify({
          source_file_id: upSong.id,
          voice_model_id: cloneMode === "model" ? selectedModel : undefined,
          reference_file_id: refId,
          full_song_remix: fullSongRemix,
          consent_confirmed: consent,
          pitch_shift: pitchShift,
          index_rate: indexRate,
          protect_ratio: protectRatio,
          f0_method: f0Method,
        }),
      });
      pushToast(isKm ? "បានបញ្ជូនទៅក្លូនសំឡេងពេញមួយបទ (8 ក្រេឌីត)" : "Full-song voice clone queued (8 credits)", "success");
      setSongFile(null);
      setRefFile(null);
      loadData();
    } catch (err: any) {
      pushToast(err.message || "Conversion failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Mic2 className="h-6 w-6 text-[#EC168C]" />
                <span>{isKm ? "ក្លូនសំឡេងតារាផលិតកម្ម" : "Production Voice Cloning"}</span>
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {isKm
                  ? "ប្ដូរសំឡេងច្រៀងពីតារាមួយទៅតារាមួយទៀតក្នុងផលិតកម្មពេញមួយបទ"
                  : "Convert a full song from one production artist voice to another"}
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setCloneMode("zeroshot")}
                className={`px-3 py-1.5 rounded-md font-semibold ${cloneMode === "zeroshot" ? "bg-[#EC168C] text-white" : "text-[var(--text-muted)]"}`}
              >
                {isKm ? "សំឡេងគំរូ 30-45s" : "30-45s Sample"}
              </button>
              <button
                type="button"
                onClick={() => setCloneMode("model")}
                className={`px-3 py-1.5 rounded-md font-semibold ${cloneMode === "model" ? "bg-[#EC168C] text-white" : "text-[var(--text-muted)]"}`}
              >
                {isKm ? "គំរូតារា RVC" : "Studio Model"}
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 cursor-pointer hover:border-[#EC168C]/50 text-center">
              <Upload className="h-5 w-5 text-[#EC168C]" />
              <span className="text-xs font-semibold">
                {songFile ? songFile.name : isKm ? "១. បញ្ចូលបទចម្រៀងដើម (ពេញមួយបទ)" : "1. Upload Full Source Song"}
              </span>
              <input type="file" accept=".wav,.mp3,.flac,.ogg,.m4a" className="hidden" onChange={(e) => setSongFile(e.target.files?.[0] || null)} />
            </label>

            {cloneMode === "zeroshot" ? (
              <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#EC168C]/40 bg-[var(--bg-elevated)] p-5 cursor-pointer hover:border-[#EC168C] text-center">
                <Mic2 className="h-5 w-5 text-emerald-700" />
                <span className="text-xs font-semibold">
                  {refFile ? refFile.name : isKm ? "២. សំឡេងគំរូតារា (30–45 វិនាទី)" : "2. Target Voice Sample (30–45s)"}
                </span>
                <input type="file" accept=".wav,.mp3,.flac,.ogg,.m4a" className="hidden" onChange={(e) => setRefFile(e.target.files?.[0] || null)} />
              </label>
            ) : (
              <div className="flex flex-col justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <label className="block text-xs text-[var(--text-muted)] mb-1.5">
                  {isKm ? "២. ជ្រើសរើសតារាក្នុងផលិតកម្ម" : "2. Production Studio Artist"}
                </label>
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 text-sm"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3">
            <div>
              <div className="text-xs font-bold">{isKm ? "ផ្គុំភ្លេងសុទ្ធវិញពេញមួយបទ (Auto Demucs + Remix)" : "Full-Song Auto Demucs + Instrumental Remix"}</div>
              <div className="text-[11px] text-[var(--text-muted)]">{isKm ? "បំបែកសំឡេងច្រៀង ក្លូន ហើយបញ្ចូលភ្លេងដើមវិញដោយស្វ័យប្រវត្តិ" : "Automatically separates vocals, clones voice, and remixes with instrumental"}</div>
            </div>
            <button
              type="button"
              onClick={() => setFullSongRemix((v) => !v)}
              className={`h-5 w-10 rounded-full p-0.5 transition ${fullSongRemix ? "bg-[#EC168C]" : "bg-slate-600"}`}
            >
              <div className={`h-4 w-4 rounded-full bg-white transition-transform ${fullSongRemix ? "translate-x-5" : "translate-x-0"}`} />
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">{t("common.pitchShift")} ({pitchShift})</label>
              <input type="range" min={-12} max={12} value={pitchShift} onChange={(e) => setPitchShift(Number(e.target.value))} className="w-full accent-[#EC168C]" />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">{isKm ? "អត្រាលិបិក្រម" : "Index Rate"} ({indexRate})</label>
              <input type="range" min={0} max={1} step={0.05} value={indexRate} onChange={(e) => setIndexRate(Number(e.target.value))} className="w-full accent-[#EC168C]" />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">{isKm ? "វិធីសាស្ត្រ F0" : "F0 Method"}</label>
              <select value={f0Method} onChange={(e) => setF0Method(e.target.value)} className="w-full h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs">
                <option value="rmvpe">RMVPE</option>
                <option value="crepe">CREPE</option>
                <option value="harvest">Harvest</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[var(--text-muted)] cursor-pointer">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#EC168C]" />
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
              {isKm ? "បញ្ជាក់ថាសំឡេងគំរូនេះជាកម្មសិទ្ធិ និងមានការអនុញ្ញាតពីតារាក្នុងផលិតកម្ម" : "I confirm this voice sample is authorized by our production company artist"}
            </span>
          </label>

          <button type="submit" disabled={submitting} className="w-full h-11 rounded-lg bg-[#EC168C] text-white font-bold text-sm hover:bg-[#D1127B] disabled:opacity-50 transition">
            {submitting ? (isKm ? "កំពុងដំណើរការ..." : "Processing...") : (isKm ? "ចាប់ផ្តើមក្លូនសំឡេងពេញមួយបទ (8 ក្រេឌីត)" : "Clone Full Song Voice (8 Credits)")}
          </button>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
            <h2 className="font-bold text-base">{isKm ? "បទដែលបានក្លូនរួច" : "Cloned Tracks"}</h2>
            {songs.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">{isKm ? "មិនទាន់មានបទដែលបានក្លូននៅឡើយទេ" : "No cloned songs yet."}</p>
            ) : (
              songs.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                  <span className="text-xs font-semibold truncate">{s.title}</span>
                  {s.download_url && (
                    <button
                      onClick={() => playTrack({ id: s.id, title: s.title, subtitle: "Cloned Voice", url: s.download_url, peaks: s.waveform_peaks })}
                      className="h-8 w-8 rounded-lg bg-[#EC168C] text-white flex items-center justify-center shrink-0"
                    >
                      <Play className="h-4 w-4 ml-0.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
            <h2 className="font-bold text-base">{isKm ? "ជួរក្លូនសំឡេង" : "Conversion Queue"}</h2>
            {jobs.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">{isKm ? "មិនទាន់មានការងារនៅឡើយទេ" : "No conversion jobs yet."}</p>
            ) : (
              jobs.map((j) => (
                <div key={j.id} className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                  <span className="truncate pr-2">{j.title}</span>
                  <StatusBadge status={j.status} progress={j.progress} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
