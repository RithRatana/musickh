"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, Disc3, Download, Play, Upload, Wand2 } from "lucide-react";
import { StudioToolShell } from "@/components/StudioToolShell";
import { usePlayer } from "@/components/AudioPlayer";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch, resolveFileUrl } from "@/lib/api";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

interface DspResult {
  id: string;
  song_id?: string;
  filename: string;
  duration_seconds: number;
  size_bytes: number;
  waveform_peaks?: number[];
  download_url: string;
}

export default function AudioEnhancementPage() {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const { playTrack } = usePlayer();
  const isKm = locale === "km";

  const [file, setFile] = useState<File | null>(null);
  const [noiseReduction, setNoiseReduction] = useState(true);
  const [vocalCleaning, setVocalCleaning] = useState(true);
  const [normalize, setNormalize] = useState(true);
  const [denoiseStrength, setDenoiseStrength] = useState(0.5);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<DspResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!file) {
      pushToast(isKm ? "សូមជ្រើសរើសឯកសារសំឡេងជាមុនសិន" : "Please upload an audio file first.", "error");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      const msg = isKm ? "ទំហំឯកសារលើសកំណត់ 50 MB" : "File exceeds the 50 MB upload limit.";
      setErrorMsg(msg);
      pushToast(msg, "error");
      return;
    }
    setProcessing(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("noise_reduction", String(noiseReduction));
      fd.append("vocal_cleaning", String(vocalCleaning));
      fd.append("normalize", String(normalize));
      fd.append("denoise_strength", String(denoiseStrength));
      const res = await apiFetch<DspResult>("/audio-dsp/enhance", { method: "POST", body: fd });
      setResult(res);
      pushToast(isKm ? "កែលម្អគុណភាពសំឡេងបានជោគជ័យ" : "Audio enhanced and saved to your library!", "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Enhancement failed";
      setErrorMsg(msg);
      pushToast(msg, "error");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <StudioToolShell
      title={isKm ? "កែលម្អគុណភាពសំឡេង (Audio Enhancer)" : "Audio Enhancer"}
      description={
        isKm
          ? "កាត់បន្ថយសំឡេងរំខាន (Denoising) សម្អាតសំឡេងច្រៀង (Highpass + Presence EQ) និងកែសម្រួលកម្រិតសំឡេង EBU R128 Normalization ដោយ FFmpeg ផ្ទាល់។"
          : "Apply real FFmpeg noise reduction (afftdn), vocal clarity cleaning (highpass + presence EQ), and EBU R128 loudness normalization."
      }
      icon={<Wand2 className="h-5 w-5" />}
      badgeText="FFmpeg Live • 0 Credits"
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 studio-panel rounded-xl p-6 space-y-5">
          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 cursor-pointer hover:border-[#B026FF]/50 transition text-center">
            <Upload className="h-5 w-5 text-[#B026FF]" />
            <span className="text-xs sm:text-sm font-semibold">
              {file ? file.name : isKm ? "ជ្រើសរើសឯកសារសំឡេង (MP3, WAV, FLAC)" : "Upload audio file (MP3, WAV, FLAC)"}
            </span>
            <input
              type="file"
              accept=".mp3,.wav,.flac,.ogg,.m4a"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          <div className="space-y-3">
            <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-xs cursor-pointer">
              <div>
                <div className="font-bold">{isKm ? "កាត់បន្ថយសំឡេងរំខាន (Noise Reduction / Denoising)" : "Noise Reduction & Denoising (afftdn)"}</div>
                <div className="text-[var(--text-muted)]">{isKm ? "កាត់សំឡេងរំខានផ្ទៃខាងក្រោយ" : "Reduce steady background hiss and room noise"}</div>
              </div>
              <input type="checkbox" checked={noiseReduction} onChange={(e) => setNoiseReduction(e.target.checked)} className="accent-[#B026FF] h-4 w-4" />
            </label>

            {noiseReduction && (
              <div className="px-1">
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  {isKm ? `កម្រិតកាត់សំឡេងរំខាន (${Math.round(denoiseStrength * 100)}%)` : `Denoise Strength (${Math.round(denoiseStrength * 100)}%)`}
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={denoiseStrength}
                  onChange={(e) => setDenoiseStrength(Number(e.target.value))}
                  className="w-full accent-[#B026FF]"
                />
              </div>
            )}

            <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-xs cursor-pointer">
              <div>
                <div className="font-bold">{isKm ? "សម្អាតសំឡេងច្រៀង (Vocal Cleaning)" : "Vocal Cleaning (80Hz Highpass + 3.2kHz Presence)"}</div>
                <div className="text-[var(--text-muted)]">{isKm ? "កាត់សំឡេងរំញ័រទាប និងបង្កើនភាពច្បាស់នៃសំឡេង" : "Removes low rumble and enhances vocal articulation"}</div>
              </div>
              <input type="checkbox" checked={vocalCleaning} onChange={(e) => setVocalCleaning(e.target.checked)} className="accent-[#B026FF] h-4 w-4" />
            </label>

            <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-xs cursor-pointer">
              <div>
                <div className="font-bold">{isKm ? "កែសម្រួលកម្រិតសំឡេងស្មើ (Loudness Normalization)" : "EBU R128 Normalization (-16 LUFS)"}</div>
                <div className="text-[var(--text-muted)]">{isKm ? "កំណត់កម្រិតសំឡេងស្តង់ដារស្ទូឌីយោ" : "Balances overall loudness to -16 LUFS streaming target"}</div>
              </div>
              <input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} className="accent-[#B026FF] h-4 w-4" />
            </label>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-3.5 py-2.5 text-xs text-[#FF2BD6] flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={processing || !file}
            className="w-full h-11 rounded-lg btn-logo text-sm font-bold disabled:opacity-50 transition"
          >
            {processing ? (isKm ? "កំពុងដំណើរការ..." : "Enhancing Audio...") : isKm ? "ចាប់ផ្ដើមកែលម្អសំឡេង" : "Enhance Audio"}
          </button>
        </form>

        <div className="lg:col-span-5 studio-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm">{isKm ? "លទ្ធផលដែលបានកែលម្អ" : "Enhanced Output"}</h2>
            {result?.song_id && (
              <Link href="/library" className="inline-flex items-center gap-1 text-xs font-semibold text-[#B026FF] hover:underline">
                <Disc3 className="h-3.5 w-3.5" />
                <span>{isKm ? "មើលក្នុងបណ្ណាល័យ" : "In Library"}</span>
              </Link>
            )}
          </div>
          {!result ? (
            <p className="text-xs text-[var(--text-muted)] py-8 text-center">
              {isKm ? "បញ្ចូលឯកសារសំឡេង និងចុចចាប់ផ្ដើម ដើម្បីស្តាប់ និងទាញយកលទ្ធផល។" : "Upload an audio file and run enhancement to preview and download."}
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
                      subtitle: "Enhanced Audio",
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
                  <span>{isKm ? "ទាញយក MP3" : "Download MP3"}</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </StudioToolShell>
  );
}
