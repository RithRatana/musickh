"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, Disc3, Download, Play, Upload, Wand2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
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
  const [studioMode, setStudioMode] = useState<"auto" | "manual">("auto");
  const [compressor, setCompressor] = useState(true);
  const [reverb, setReverb] = useState(false);
  const [bassDb, setBassDb] = useState(0);
  const [presenceDb, setPresenceDb] = useState(1.5);
  const [exportFormat, setExportFormat] = useState<"mp3" | "wav" | "flac">("wav");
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
      fd.append("denoise_strength", String(studioMode === "auto" ? 0.45 : denoiseStrength));
      fd.append("compressor", String(studioMode === "auto" ? true : compressor));
      fd.append("reverb", String(studioMode === "auto" ? false : reverb));
      fd.append("bass_db", String(studioMode === "auto" ? 0 : bassDb));
      fd.append("presence_db", String(studioMode === "auto" ? 1.5 : presenceDb));
      fd.append("export_format", exportFormat);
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
    <AppShell>
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 lg:h-full lg:overflow-hidden">
        {/* Left: Full-Height Enhancement Controls Pane */}
        <form
          onSubmit={handleSubmit}
          className="w-full lg:w-[56%] flex flex-col min-h-0 rounded-xl border border-white/[0.08] bg-[#0D1124]/85 overflow-hidden"
        >
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <h1 className="text-sm font-bold text-[#F5F3FF] flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-[#A855F7]" />
              <span>{isKm ? "កែលម្អគុណភាពសំឡេង" : "Audio Enhancer"}</span>
            </h1>
            <span className="rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 text-[11px] font-medium text-[#6EE7B7]">
              FFmpeg DSP
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-3.5">
            <label className="flex items-center gap-3.5 rounded-lg border border-dashed border-white/[0.14] bg-[#080B1A]/70 px-4 py-5 cursor-pointer hover:border-[#A855F7]/60 hover:bg-[#111630] transition">
              <div className="h-9 w-9 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#D8B4FE] flex items-center justify-center shrink-0">
                <Upload className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#F5F3FF] truncate">
                  {file ? file.name : isKm ? "ជ្រើសរើសឯកសារសំឡេង (MP3, WAV, FLAC)" : "Upload audio file (MP3, WAV, FLAC)"}
                </div>
                <div className="text-[11px] text-[#8E88AD] mt-0.5">
                  {file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : isKm ? "អតិបរមា 50 MB" : "Max 50 MB"}
                </div>
              </div>
              <input
                type="file"
                accept=".mp3,.wav,.flac,.ogg,.m4a"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setStudioMode("auto")} className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${studioMode === "auto" ? "border-[#A855F7] bg-[#9333EA]/20 text-white" : "border-white/[0.08] text-[#8E88AD]"}`}>
                {isKm ? "ស្វ័យប្រវត្តិ" : "Auto Studio"}
              </button>
              <button type="button" onClick={() => setStudioMode("manual")} className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${studioMode === "manual" ? "border-[#A855F7] bg-[#9333EA]/20 text-white" : "border-white/[0.08] text-[#8E88AD]"}`}>
                {isKm ? "កែដោយដៃ" : "Manual Studio"}
              </button>
            </div>
            <div className="space-y-2.5">
              <label className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#080B1A]/70 px-3.5 py-3 text-xs cursor-pointer hover:border-white/[0.16] transition">
                <div className="min-w-0">
                  <div className="font-semibold text-[#F5F3FF]">
                    {isKm ? "កាត់បន្ថយសំឡេងរំខាន (Denoising)" : "Noise Reduction (afftdn)"}
                  </div>
                  <div className="text-[11px] text-[#8E88AD] mt-0.5">
                    {isKm ? "កាត់សំឡេងរំខានផ្ទៃខាងក្រោយ" : "Reduce steady background hiss and room noise"}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={noiseReduction}
                  onChange={(e) => setNoiseReduction(e.target.checked)}
                  className="accent-[#B026FF] h-4 w-4 shrink-0"
                />
              </label>

              {noiseReduction && (
                <div className="rounded-lg border border-white/[0.06] bg-[#080B1A]/50 px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-[11px] text-[#B8B3D1] mb-1.5">
                    <span>{isKm ? "កម្រិតកាត់សំឡេងរំខាន" : "Denoise Strength"}</span>
                    <span className="font-semibold text-[#D8B4FE] tabular-nums">{Math.round(denoiseStrength * 100)}%</span>
                  </div>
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

              <label className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#080B1A]/70 px-3.5 py-3 text-xs cursor-pointer hover:border-white/[0.16] transition">
                <div className="min-w-0">
                  <div className="font-semibold text-[#F5F3FF]">
                    {isKm ? "សម្អាតសំឡេងច្រៀង (Vocal Cleaning)" : "Vocal Cleaning (Highpass + Presence EQ)"}
                  </div>
                  <div className="text-[11px] text-[#8E88AD] mt-0.5">
                    {isKm ? "កាត់សំឡេងរំញ័រទាប និងបង្កើនភាពច្បាស់នៃសំឡេង" : "Removes low rumble and enhances vocal clarity"}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={vocalCleaning}
                  onChange={(e) => setVocalCleaning(e.target.checked)}
                  className="accent-[#B026FF] h-4 w-4 shrink-0"
                />
              </label>

              {studioMode === "manual" && (
                <>
                  <label className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#080B1A]/70 px-3.5 py-3 text-xs">
                    <span className="font-semibold text-[#F5F3FF]">{isKm ? "Compressor" : "Vocal Compressor"}</span>
                    <input type="checkbox" checked={compressor} onChange={(e) => setCompressor(e.target.checked)} className="accent-[#B026FF] h-4 w-4" />
                  </label>
                  <label className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#080B1A]/70 px-3.5 py-3 text-xs">
                    <span className="font-semibold text-[#F5F3FF]">{isKm ? "Reverb" : "Studio Reverb"}</span>
                    <input type="checkbox" checked={reverb} onChange={(e) => setReverb(e.target.checked)} className="accent-[#B026FF] h-4 w-4" />
                  </label>
                  <div className="rounded-lg border border-white/[0.06] bg-[#080B1A]/50 px-3.5 py-2.5">
                    <div className="flex justify-between text-[11px] text-[#B8B3D1]"><span>{isKm ? "Bass" : "Bass EQ"}</span><span>{bassDb.toFixed(1)} dB</span></div>
                    <input aria-label="Bass EQ" type="range" min={-6} max={6} step={0.5} value={bassDb} onChange={(e) => setBassDb(Number(e.target.value))} className="w-full accent-[#B026FF]" />
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#080B1A]/50 px-3.5 py-2.5">
                    <div className="flex justify-between text-[11px] text-[#B8B3D1]"><span>{isKm ? "ភាពច្បាស់សំឡេង" : "Presence / Clarity"}</span><span>{presenceDb.toFixed(1)} dB</span></div>
                    <input aria-label="Presence EQ" type="range" min={-4} max={4} step={0.5} value={presenceDb} onChange={(e) => setPresenceDb(Number(e.target.value))} className="w-full accent-[#B026FF]" />
                  </div>
                </>
              )}
              <div className="rounded-lg border border-white/[0.08] bg-[#080B1A]/70 px-3.5 py-3">
                <div className="text-xs font-semibold text-[#F5F3FF] mb-2">{isKm ? "ទម្រង់ឯកសារចេញ" : "Export Format"}</div>
                <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value as "mp3" | "wav" | "flac")} className="w-full rounded-md bg-[#151A31] border border-white/10 px-3 py-2 text-xs text-white">
                  <option value="wav">WAV · 24-bit</option><option value="flac">FLAC</option><option value="mp3">MP3 · 320 kbps</option>
                </select>
              </div>
              <label className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#080B1A]/70 px-3.5 py-3 text-xs cursor-pointer hover:border-white/[0.16] transition">
                <div className="min-w-0">
                  <div className="font-semibold text-[#F5F3FF]">
                    {isKm ? "កែសម្រួលកម្រិតសំឡេងស្មើ (-16 LUFS)" : "Loudness Normalization (-16 LUFS)"}
                  </div>
                  <div className="text-[11px] text-[#8E88AD] mt-0.5">
                    {isKm ? "កំណត់កម្រិតសំឡេងស្តង់ដារស្ទូឌីយោ" : "Balances loudness to EBU R128 streaming target"}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={normalize}
                  onChange={(e) => setNormalize(e.target.checked)}
                  className="accent-[#B026FF] h-4 w-4 shrink-0"
                />
              </label>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-[#F43F5E]/35 bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs text-[#FDA4AF] flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          <div className="shrink-0 p-4 border-t border-white/[0.06] bg-[#0A0E1F]/90">
            <button
              type="submit"
              disabled={processing || !file}
              className="w-full h-9.5 rounded-lg btn-primary text-xs font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2 transition"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>{processing ? (isKm ? "កំពុងដំណើរការ..." : "Enhancing Audio...") : isKm ? "ចាប់ផ្ដើមកែលម្អសំឡេង" : "Enhance Audio"}</span>
            </button>
          </div>
        </form>

        {/* Right: Full-Height Enhanced Output Pane */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col rounded-xl border border-white/[0.08] bg-[#0D1124]/85 overflow-hidden">
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
            <h2 className="font-semibold text-xs text-[#F5F3FF]">
              {isKm ? "លទ្ធផលដែលបានកែលម្អ" : "Enhanced Output"}
            </h2>
            {result?.song_id && (
              <Link href="/library" className="inline-flex items-center gap-1 text-xs font-medium text-[#D8B4FE] hover:underline">
                <Disc3 className="h-3.5 w-3.5" />
                <span>{isKm ? "មើលក្នុងបណ្ណាល័យ" : "In Library"}</span>
              </Link>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 flex flex-col justify-center">
            {!result ? (
              <div className="text-center space-y-2 py-8">
                <Wand2 className="h-6 w-6 text-[#6E6891] mx-auto" />
                <p className="text-xs text-[#8E88AD]">
                  {isKm ? "បញ្ចូលឯកសារសំឡេង និងចុចចាប់ផ្ដើម ដើម្បីស្តាប់ និងទាញយកលទ្ធផល។" : "Upload an audio file and run enhancement to preview and download."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border border-[#A855F7]/30 bg-[#9333EA]/10 p-4 space-y-1">
                  <div className="font-semibold text-sm text-[#F5F3FF] truncate">{result.filename}</div>
                  <div className="text-xs text-[#B8B3D1] tabular-nums">
                    {result.duration_seconds}s · {(result.size_bytes / 1024).toFixed(1)} KB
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
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg btn-primary px-4 text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{isKm ? "ចាក់ស្តាប់" : "Play"}</span>
                  </button>
                  <a
                    href={resolveFileUrl(result.download_url)}
                    download
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] px-4 text-xs font-semibold text-[#F5F3FF] transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isKm ? `ទាញយក ${exportFormat.toUpperCase()}` : `Download ${exportFormat.toUpperCase()}`}</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
