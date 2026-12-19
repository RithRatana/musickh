"use client";

import React, { useState } from "react";
import { Download, FileAudio, Gauge, Play, Radio, RefreshCw, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { usePlayer } from "@/components/AudioPlayer";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch, resolveFileUrl } from "@/lib/api";

export default function ConvertAudioPage() {
  const { pushToast } = useToast();
  const { playTrack } = usePlayer();
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [file, setFile] = useState<File | null>(null);
  const [targetFormat, setTargetFormat] = useState("mp3");
  const [bitrate, setBitrate] = useState("192k");
  const [sampleRate, setSampleRate] = useState("44100");
  const [converting, setConverting] = useState(false);
  const [result, setResult] = useState<any>(null);

  const formatOptions: StudioSelectOption[] = [
    { value: "mp3", label: "MP3 (.mp3)", description: isKm ? "ពេញនិយម ទំហំតូច" : "Universal compressed audio", badge: "Popular" },
    { value: "wav", label: "WAV (.wav)", description: isKm ? "គុណភាពដើមមិនបាត់បង់" : "Uncompressed studio master", badge: "Lossless" },
    { value: "flac", label: "FLAC (.flac)", description: isKm ? "គុណភាពខ្ពស់ ទំហំសមល្មម" : "Lossless compressed", badge: "Hi-Res" },
    { value: "ogg", label: "OGG Vorbis (.ogg)", description: isKm ? "ល្អសម្រាប់ Web & Streaming" : "Open web streaming format" },
    { value: "m4a", label: "M4A / AAC (.m4a)", description: isKm ? "គុណភាពច្បាស់លើ Apple / Mobile" : "High efficiency AAC audio" },
  ];

  const bitrateOptions: StudioSelectOption[] = [
    { value: "128k", label: "128 kbps", description: isKm ? "ទំហំតូចបំផុត" : "Compact size" },
    { value: "192k", label: "192 kbps", description: isKm ? "ស្តង់ដារល្អ" : "Balanced quality", badge: isKm ? "ស្តង់ដារ" : "Standard" },
    { value: "256k", label: "256 kbps", description: isKm ? "គុណភាពខ្ពស់" : "High quality" },
    { value: "320k", label: "320 kbps", description: isKm ? "គុណភាពខ្ពស់បំផុតសម្រាប់ MP3" : "Maximum MP3 fidelity", badge: "HD" },
  ];

  const sampleRateOptions: StudioSelectOption[] = [
    { value: "44100", label: "44.1 kHz (CD)", description: isKm ? "ស្តង់ដារចម្រៀង និងផ្សាយផ្ទាល់" : "Music & CD standard", badge: "CD" },
    { value: "48000", label: isKm ? "48 kHz (ស្ទូឌីយោ)" : "48 kHz (Studio)", description: isKm ? "ស្តង់ដារស្ទូឌីយោ និងវីដេអូ" : "Video & studio production", badge: isKm ? "ស្ទូឌីយោ" : "Studio" },
    { value: "22050", label: "22.05 kHz", description: isKm ? "ទំហំស្រាលសម្រាប់សំឡេងនិយាយ" : "Lightweight voice audio" },
  ];

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      pushToast(t("convertAudio.chooseFileError"), "error");
      return;
    }
    setConverting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("target_format", targetFormat);
      fd.append("bitrate", bitrate);
      fd.append("sample_rate", sampleRate);

      const res = await apiFetch("/library/convert-audio", {
        method: "POST",
        body: fd,
      });
      setResult(res);
      pushToast(t("convertAudio.successToast"), "success");
    } catch (err: any) {
      pushToast(err.message || t("convertAudio.failedToast"), "error");
    } finally {
      setConverting(false);
    }
  };

  return (
    <AppShell>
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:h-full lg:overflow-hidden">
        {/* Left: Full-Height Converter Controls Pane */}
        <form
          onSubmit={handleConvert}
          className="w-full lg:w-[58%] flex flex-col min-h-0 lg:border-r lg:border-white/[0.06] overflow-hidden"
        >
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <h1 className="text-sm font-bold text-[#F5F3FF] flex items-center gap-2">
              <FileAudio className="h-4 w-4 text-[#A855F7]" />
              <span>{t("convertAudio.title")}</span>
            </h1>
            <span className="rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#D8B4FE] uppercase">
              {targetFormat} · {bitrate}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-4">
            <label className="flex items-center gap-3.5 rounded-lg border border-dashed border-white/[0.14] bg-white/[0.02] px-4 py-5 cursor-pointer hover:border-white/[0.2] hover:bg-[#111630] transition">
              <div className="h-9 w-9 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#D8B4FE] flex items-center justify-center shrink-0">
                <Upload className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#F5F3FF] truncate">
                  {file ? file.name : t("convertAudio.uploadLabel")}
                </div>
                <div className="text-[11px] text-[#8E88AD] mt-0.5">
                  {file
                    ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                    : isKm
                      ? "គាំទ្រ WAV, MP3, FLAC, OGG, M4A, AAC"
                      : "Supports WAV, MP3, FLAC, OGG, M4A, AAC"}
                </div>
              </div>
              <input
                type="file"
                accept=".wav,.mp3,.flac,.ogg,.m4a,.aac"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>

            <div className="grid sm:grid-cols-3 gap-3">
              <StudioSelect
                minMenuWidth={0}
                label={t("convertAudio.targetFormat")}
                value={targetFormat}
                onChange={setTargetFormat}
                options={formatOptions}
                icon={<FileAudio className="h-3.5 w-3.5" />}
              />
              <StudioSelect
                minMenuWidth={0}
                label={t("common.bitrate")}
                value={bitrate}
                onChange={setBitrate}
                options={bitrateOptions}
                icon={<Gauge className="h-3.5 w-3.5" />}
              />
              <StudioSelect
                minMenuWidth={0}
                label={t("common.sampleRate")}
                value={sampleRate}
                onChange={setSampleRate}
                options={sampleRateOptions}
                icon={<Radio className="h-3.5 w-3.5" />}
              />
            </div>
          </div>

          <div className="shrink-0 p-4 border-t border-white/[0.06] bg-transparent">
            <button
              type="submit"
              disabled={converting || !file}
              className="w-full h-9.5 rounded-lg btn-primary font-semibold px-5 text-xs disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${converting ? "animate-spin" : ""}`} />
              <span>{converting ? t("convertAudio.converting") : t("convertAudio.convertBtn")}</span>
            </button>
          </div>
        </form>

        {/* Right: Full-Height Output Pane */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
            <h2 className="font-semibold text-xs text-[#F5F3FF]">
              {isKm ? "លទ្ធផលដែលបានបំប្លែង" : "Converted Output"}
            </h2>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 flex flex-col justify-center">
            {!result ? (
              <div className="text-center space-y-2 py-8">
                <FileAudio className="h-6 w-6 text-[#6E6891] mx-auto" />
                <p className="text-xs text-[#8E88AD]">
                  {isKm ? "ជ្រើសរើសឯកសារសំឡេង និងទម្រង់ដែលចង់បាន រួចចុចបំប្លែង។" : "Pick an audio file and target format to convert."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border border-[#A855F7]/30 bg-[#9333EA]/10 p-4 space-y-1">
                  <div className="font-semibold text-sm text-[#F5F3FF] truncate">{result.filename}</div>
                  <div className="text-xs text-[#B8B3D1] tabular-nums">
                    {result.format.toUpperCase()} · {(result.size_bytes / 1024).toFixed(1)} KB
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      playTrack({
                        id: result.id,
                        title: result.filename,
                        subtitle: t("convertAudio.title"),
                        url: result.download_url,
                      })
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg btn-primary px-4 text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{t("common.play")}</span>
                  </button>
                  <a
                    href={resolveFileUrl(result.download_url)}
                    download
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] px-4 text-xs font-semibold text-[#F5F3FF] transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t("common.download")}</span>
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
