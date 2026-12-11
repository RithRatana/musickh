"use client";

import React, { useState } from "react";
import { Download, Play, Scissors, Upload } from "lucide-react";
import { StudioToolShell } from "@/components/StudioToolShell";
import { usePlayer } from "@/components/AudioPlayer";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch, resolveFileUrl } from "@/lib/api";

interface EditResult {
  id: string;
  filename: string;
  duration_seconds: number;
  size_bytes: number;
  waveform_peaks?: number[];
  download_url: string;
}

export default function AudioEditorPage() {
  const { locale, t } = useI18n();
  const { pushToast } = useToast();
  const { playTrack } = usePlayer();
  const isKm = locale === "km";

  const [operation, setOperation] = useState<"trim" | "mix" | "merge" | "effects">("trim");
  const [file1, setFile1] = useState<File | null>(null);
  const [file2, setFile2] = useState<File | null>(null);

  // Trim / Volume / Fade / Export
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(30);
  const [volumeGain, setVolumeGain] = useState(1.0);
  const [fadeIn, setFadeIn] = useState(0);
  const [fadeOut, setFadeOut] = useState(0);
  const [exportFormat, setExportFormat] = useState<"mp3" | "wav" | "flac">("mp3");

  // Audio Effects (integrated inside Audio Editor)
  const [reverb, setReverb] = useState(false);
  const [echoDelayMs, setEchoDelayMs] = useState(0);
  const [pitchShift, setPitchShift] = useState(0);
  const [tempoRate, setTempoRate] = useState(1.0);
  const [bassDb, setBassDb] = useState(0);
  const [trebleDb, setTrebleDb] = useState(0);
  const [compressor, setCompressor] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<EditResult | null>(null);

  const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

  const handleProcess = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!file1) {
      pushToast(isKm ? "សូមជ្រើសរើសឯកសារសំឡេងទី ១" : "Please upload the primary audio track.", "error");
      return;
    }
    if (file1.size > MAX_UPLOAD_BYTES) {
      const msg = isKm ? "ឯកសារទី ១ លើសទំហំ 50 MB" : "Track A exceeds 50 MB limit.";
      setErrorMsg(msg);
      pushToast(msg, "error");
      return;
    }
    if ((operation === "mix" || operation === "merge") && !file2) {
      pushToast(isKm ? "សូមជ្រើសរើសឯកសារសំឡេងទី ២" : "Please upload a second track to mix or merge.", "error");
      return;
    }
    if (file2 && file2.size > MAX_UPLOAD_BYTES) {
      const msg = isKm ? "ឯកសារទី ២ លើសទំហំ 50 MB" : "Track B exceeds 50 MB limit.";
      setErrorMsg(msg);
      pushToast(msg, "error");
      return;
    }
    if (operation === "trim" && endSec > 0 && endSec <= startSec) {
      const msg = isKm ? "ពេលបញ្ចប់ត្រូវតែធំជាងពេលចាប់ផ្ដើម" : "End time must be greater than start time.";
      setErrorMsg(msg);
      pushToast(msg, "error");
      return;
    }
    setProcessing(true);
    try {
      const fd = new FormData();
      fd.append("file", file1);

      if (operation === "effects") {
        fd.append("reverb", String(reverb));
        fd.append("echo_delay_ms", String(echoDelayMs));
        fd.append("pitch_shift", String(pitchShift));
        fd.append("tempo_rate", String(tempoRate));
        fd.append("bass_db", String(bassDb));
        fd.append("treble_db", String(trebleDb));
        fd.append("compressor", String(compressor));
        fd.append("export_format", exportFormat);
        const res = await apiFetch<EditResult>("/audio-dsp/effects", { method: "POST", body: fd });
        setResult(res);
      } else {
        if (file2 && (operation === "mix" || operation === "merge")) {
          fd.append("second_file", file2);
        }
        fd.append("operation", operation);
        fd.append("start_seconds", String(startSec));
        fd.append("end_seconds", String(endSec));
        fd.append("volume_gain", String(volumeGain));
        fd.append("fade_in_seconds", String(fadeIn));
        fd.append("fade_out_seconds", String(fadeOut));
        fd.append("export_format", exportFormat);
        const res = await apiFetch<EditResult>("/audio-dsp/edit", { method: "POST", body: fd });
        setResult(res);
      }
      pushToast(isKm ? "កាត់ត និងរក្សាទុកក្នុងបណ្ណាល័យជោគជ័យ" : "Audio processed, exported, and saved to library!", "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Processing failed";
      setErrorMsg(msg);
      pushToast(msg, "error");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <StudioToolShell
      title={isKm ? "កាត់តសំឡេង (Audio Editor)" : "Audio Editor"}
      description={
        isKm
          ? "កាត់ Trim/Cut, តភ្ជាប់ Merge, លាយ Mix សំឡេងច្រៀង និងភ្លេងសុទ្ធ, កែសម្រួលកម្រិតសំឡេង, Fade In/Out និង Audio Effects ដោយ FFmpeg ផ្ទាល់។"
          : "Trim & cut, merge audio, mix vocals and instrumentals, adjust volume, apply fade in/out, and add audio effects via FFmpeg."
      }
      icon={<Scissors className="h-5 w-5" />}
      badgeText="FFmpeg Live • 0 Credits"
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleProcess} className="lg:col-span-7 studio-panel rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-xs">
            {(
              [
                { id: "trim", en: "Trim & Fade", km: "កាត់ Trim & Fade" },
                { id: "mix", en: "Mix Tracks", km: "លាយ Mix" },
                { id: "merge", en: "Merge Audio", km: "តភ្ជាប់ Merge" },
                { id: "effects", en: "Audio Effects", km: "បែបផែន FX" },
              ] as const
            ).map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => setOperation(op.id)}
                className={`px-3 py-1.5 rounded-md font-semibold transition ${
                  operation === op.id
                    ? "bg-[#B026FF] text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {isKm ? op.km : op.en}
              </button>
            ))}
          </div>

          <div className={`grid gap-4 ${operation === "mix" || operation === "merge" ? "sm:grid-cols-2" : ""}`}>
            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 cursor-pointer hover:border-[#B026FF]/50 text-center">
              <Upload className="h-5 w-5 text-[#B026FF]" />
              <span className="text-xs font-semibold truncate max-w-full">
                {file1 ? file1.name : isKm ? "១. បញ្ចូលឯកសារសំឡេងទី ១" : "1. Upload Audio Track A"}
              </span>
              <input type="file" accept=".mp3,.wav,.flac,.ogg,.m4a" className="hidden" onChange={(e) => setFile1(e.target.files?.[0] || null)} />
            </label>

            {(operation === "mix" || operation === "merge") && (
              <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#B026FF]/40 bg-[var(--bg-elevated)] p-5 cursor-pointer hover:border-[#B026FF] text-center">
                <Upload className="h-5 w-5 text-[#B026FF]" />
                <span className="text-xs font-semibold truncate max-w-full">
                  {file2 ? file2.name : isKm ? "២. បញ្ចូលឯកសារសំឡេងទី ២" : "2. Upload Audio Track B"}
                </span>
                <input type="file" accept=".mp3,.wav,.flac,.ogg,.m4a" className="hidden" onChange={(e) => setFile2(e.target.files?.[0] || null)} />
              </label>
            )}
          </div>

          {operation === "trim" && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] mb-1">{t("common.start")}</label>
                <input type="number" min={0} step={0.5} value={startSec} onChange={(e) => setStartSec(Number(e.target.value))} className="w-full h-9 rounded-lg studio-input px-3 tabular-nums" />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1">{t("common.end")}</label>
                <input type="number" min={0} step={0.5} value={endSec} onChange={(e) => setEndSec(Number(e.target.value))} className="w-full h-9 rounded-lg studio-input px-3 tabular-nums" />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1">{t("common.fadeIn")}</label>
                <input type="number" min={0} max={15} step={0.5} value={fadeIn} onChange={(e) => setFadeIn(Number(e.target.value))} className="w-full h-9 rounded-lg studio-input px-3 tabular-nums" />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1">{t("common.fadeOut")}</label>
                <input type="number" min={0} max={15} step={0.5} value={fadeOut} onChange={(e) => setFadeOut(Number(e.target.value))} className="w-full h-9 rounded-lg studio-input px-3 tabular-nums" />
              </div>
            </div>
          )}

          {operation === "effects" ? (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">{t("common.pitchShift")} ({pitchShift > 0 ? `+${pitchShift}` : pitchShift} st)</label>
                  <input type="range" min={-12} max={12} value={pitchShift} onChange={(e) => setPitchShift(Number(e.target.value))} className="w-full accent-[#B026FF]" />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">{t("common.tempo")} ({tempoRate.toFixed(2)}x)</label>
                  <input type="range" min={0.5} max={1.8} step={0.05} value={tempoRate} onChange={(e) => setTempoRate(Number(e.target.value))} className="w-full accent-[#B026FF]" />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">{t("common.echoDelay")} ({echoDelayMs} ms)</label>
                  <input type="range" min={0} max={600} step={20} value={echoDelayMs} onChange={(e) => setEchoDelayMs(Number(e.target.value))} className="w-full accent-[#B026FF]" />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">{t("common.bassEq")} ({bassDb > 0 ? `+${bassDb}` : bassDb} dB)</label>
                  <input type="range" min={-10} max={10} step={1} value={bassDb} onChange={(e) => setBassDb(Number(e.target.value))} className="w-full accent-[#B026FF]" />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">{t("common.trebleEq")} ({trebleDb > 0 ? `+${trebleDb}` : trebleDb} dB)</label>
                  <input type="range" min={-10} max={10} step={1} value={trebleDb} onChange={(e) => setTrebleDb(Number(e.target.value))} className="w-full accent-[#B026FF]" />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 cursor-pointer">
                  <span className="font-semibold">{t("common.studioReverb")}</span>
                  <input type="checkbox" checked={reverb} onChange={(e) => setReverb(e.target.checked)} className="accent-[#B026FF] h-4 w-4" />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 cursor-pointer">
                  <span className="font-semibold">{t("common.dynamicCompressor")}</span>
                  <input type="checkbox" checked={compressor} onChange={(e) => setCompressor(e.target.checked)} className="accent-[#B026FF] h-4 w-4" />
                </label>
              </div>
              <div className="text-xs">
                <label className="block text-[var(--text-muted)] mb-1">{t("common.exportFormat")}</label>
                <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value as "mp3" | "wav" | "flac")} className="w-full sm:w-56 h-9 rounded-lg studio-input px-3">
                  <option value="mp3">MP3 (192 kbps)</option>
                  <option value="wav">WAV (Lossless)</option>
                  <option value="flac">FLAC (Lossless)</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] mb-1">{t("common.volumeGain")} ({Math.round(volumeGain * 100)}%)</label>
                <input type="range" min={0.2} max={2.5} step={0.05} value={volumeGain} onChange={(e) => setVolumeGain(Number(e.target.value))} className="w-full accent-[#B026FF]" />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1">{t("common.exportFormat")}</label>
                <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value as "mp3" | "wav" | "flac")} className="w-full h-9 rounded-lg studio-input px-3">
                  <option value="mp3">MP3 (192 kbps)</option>
                  <option value="wav">WAV (Lossless)</option>
                  <option value="flac">FLAC (Lossless)</option>
                </select>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-3.5 py-2.5 text-xs text-[#FF2BD6]">
              {errorMsg}
            </div>
          )}

          <button type="submit" disabled={processing || !file1} className="w-full h-11 rounded-lg btn-logo text-sm font-bold disabled:opacity-50 transition">
            {processing ? (isKm ? "កំពុងដំណើរការ..." : "Processing...") : isKm ? "ដំណើរការ និងនាំចេញ" : "Process & Export"}
          </button>
        </form>

        <div className="lg:col-span-5 studio-panel rounded-xl p-6 space-y-4">
          <h2 className="font-bold text-sm">{isKm ? "លទ្ធផលដែលបាននាំចេញ" : "Exported Audio"}</h2>
          {!result ? (
            <p className="text-xs text-[var(--text-muted)] py-8 text-center">
              {isKm ? "ឯកសារដែលបានកាត់ត ឬបន្ថែម FX នឹងបង្ហាញនៅទីនេះ។" : "Your edited or FX-processed audio will appear here."}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#B026FF]/35 bg-[#B026FF]/[0.06] p-4 space-y-1">
                <div className="font-bold text-sm truncate">{result.filename}</div>
                <div className="text-xs text-[var(--text-muted)] tabular-nums">
                  {result.duration_seconds}s • {(result.size_bytes / 1024).toFixed(1)} KB
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    playTrack({
                      id: result.id,
                      title: result.filename,
                      subtitle: "Audio Editor Export",
                      url: result.download_url,
                      peaks: result.waveform_peaks,
                    })
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg btn-logo px-4 text-xs font-bold"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{isKm ? "ចាក់ស្តាប់" : "Play"}</span>
                </button>
                <a
                  href={resolveFileUrl(result.download_url)}
                  download
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-4 text-xs font-semibold hover:border-[#B026FF]/40"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isKm ? "ទាញយក" : "Download"}</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </StudioToolShell>
  );
}
