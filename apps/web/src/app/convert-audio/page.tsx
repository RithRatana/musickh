"use client";

import React, { useState } from "react";
import { Download, Play, RefreshCw, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { usePlayer } from "@/components/AudioPlayer";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch, resolveFileUrl } from "@/lib/api";

export default function ConvertAudioPage() {
  const { pushToast } = useToast();
  const { playTrack } = usePlayer();
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [targetFormat, setTargetFormat] = useState("mp3");
  const [bitrate, setBitrate] = useState("192k");
  const [sampleRate, setSampleRate] = useState("44100");
  const [converting, setConverting] = useState(false);
  const [result, setResult] = useState<any>(null);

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
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-[#171717]">
            <RefreshCw className="h-6 w-6 text-[#B026FF]" />
            <span>{t("convertAudio.title")}</span>
          </h1>
          <p className="text-sm text-[#737373] mt-1">{t("convertAudio.subtitle")}</p>
        </div>

        <form onSubmit={handleConvert} className="studio-panel rounded-xl p-6 space-y-5">
          <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAFAFA] p-6 cursor-pointer hover:border-[#B026FF]/50 hover:bg-[#B026FF]/12 transition">
            <Upload className="h-5 w-5 text-[#B026FF]" />
            <span className="text-sm text-[#171717]">
              {file ? file.name : t("convertAudio.uploadLabel")}
            </span>
            <input
              type="file"
              accept=".wav,.mp3,.flac,.ogg,.m4a,.aac"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#737373] mb-1.5">
                {t("convertAudio.targetFormat")}
              </label>
              <select
                value={targetFormat}
                onChange={(e) => setTargetFormat(e.target.value)}
                className="w-full rounded-lg studio-input px-3.5 py-2.5 text-sm"
              >
                <option value="mp3">MP3 (.mp3)</option>
                <option value="wav">WAV Lossless (.wav)</option>
                <option value="flac">FLAC Lossless (.flac)</option>
                <option value="ogg">OGG Vorbis (.ogg)</option>
                <option value="m4a">M4A / AAC (.m4a)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#737373] mb-1.5">{t("common.bitrate")}</label>
              <select
                value={bitrate}
                onChange={(e) => setBitrate(e.target.value)}
                className="w-full rounded-lg studio-input px-3.5 py-2.5 text-sm"
              >
                <option value="128k">128 kbps</option>
                <option value="192k">192 kbps</option>
                <option value="256k">256 kbps</option>
                <option value="320k">320 kbps</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#737373] mb-1.5">{t("common.sampleRate")}</label>
              <select
                value={sampleRate}
                onChange={(e) => setSampleRate(e.target.value)}
                className="w-full rounded-lg studio-input px-3.5 py-2.5 text-sm"
              >
                <option value="44100">44.1 kHz (CD)</option>
                <option value="48000">48 kHz (Studio)</option>
                <option value="22050">22.05 kHz</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={converting}
            className="rounded-lg btn-primary font-semibold px-6 py-3 text-sm disabled:opacity-50"
          >
            {converting ? t("convertAudio.converting") : t("convertAudio.convertBtn")}
          </button>
        </form>

        {result && (
          <div className="studio-panel rounded-xl border-[#B026FF]/35 p-5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="font-bold text-sm text-[#171717] truncate">{result.filename}</div>
              <div className="text-xs text-[#737373] mt-0.5">
                {result.format.toUpperCase()} • {(result.size_bytes / 1024).toFixed(1)} KB
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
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
                className="inline-flex items-center gap-1.5 rounded-lg btn-primary px-3.5 py-2 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" /> {t("common.play")}
              </button>
              <a
                href={resolveFileUrl(result.download_url)}
                download
                className="inline-flex items-center gap-1.5 rounded-lg btn-secondary px-3.5 py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" /> {t("common.download")}
              </a>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
