"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  CheckCircle2,
  Clock,
  FileAudio,
  RefreshCw,
  Sliders,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useI18n } from "@/i18n/I18nProvider";
import { useStudioHref } from "@/lib/use-site-urls";

export function AudioToolsHubView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  return (
    <PublicPageShell breadcrumbs={[{ labelKm: "ឧបករណ៍សំឡេង", labelEn: "Audio Tools" }]}>
      <section className="space-y-5 max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/25 bg-[#B026FF]/10 px-3 py-1 text-xs font-semibold text-[#B026FF]">
          <AudioWaveform className="h-3.5 w-3.5" />
          <span>{isKm ? "ឧបករណ៍កែសម្រួលសំឡេងស្ទូឌីយោ" : "Studio DSP & Stem Separation Suite"}</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
          {isKm ? "ឧបករណ៍បំបែកសំឡេង និងបម្លែងទ្រង់ទ្រាយសំឡេង" : "Vocal Separation, Stems & Audio Processing Tools"}
        </h1>
        <p className="text-base text-[var(--text-muted)] leading-relaxed">
          {isKm
            ? "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធដោយប្រើ Demucs (htdemucs) ព្រមទាំងបម្លែងទ្រង់ទ្រាយឯកសារសំឡេង MP3, WAV, FLAC, OGG និង M4A ដោយឥតគិតក្រេឌីត។"
            : "Extract clean vocals and instrumentals with Demucs (htdemucs) and convert studio audio formats between MP3, WAV, FLAC, OGG, and M4A at zero credit cost."}
        </p>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        <Link
          href="/audio-tools/separation"
          className="card-hover studio-panel rounded-xl p-6 space-y-4 hover:border-[#B026FF]/40 group"
        >
          <div className="flex items-center justify-between">
            <span className="h-11 w-11 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
              <AudioWaveform className="h-5 w-5" />
            </span>
            <span className="rounded-md bg-[#B026FF]/12 border border-[#B026FF]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#B026FF]">
              {isKm ? "មានដំណើរការ" : "Live in Studio"}
            </span>
          </div>
          <div>
            <h2 className="text-xl font-bold group-hover:text-[#B026FF] transition-colors">
              {isKm ? "បំបែកសំឡេងច្រៀង និងទាញយកភ្លេងសុទ្ធ" : "Vocal Separation & Instrumental Extraction"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              {isKm
                ? "គាំទ្ររបៀប 2-Stems (Vocals / Instrumental) និង 4-Stems (Vocals / Drums / Bass / Other) ដោយ Demucs និង UVR MDX។"
                : "Split any track into 2-Stems (Vocals & Instrumental) or 4-Stems (Vocals, Drums, Bass, Other) with Demucs and UVR MDX."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF]">
            {isKm ? "មើលលម្អិត" : "Explore Separation"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link
          href="/audio-tools/processing"
          className="card-hover studio-panel rounded-xl p-6 space-y-4 hover:border-[#B026FF]/40 group"
        >
          <div className="flex items-center justify-between">
            <span className="h-11 w-11 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
              <RefreshCw className="h-5 w-5" />
            </span>
            <span className="rounded-md bg-[#B026FF]/12 border border-[#B026FF]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#B026FF]">
              {isKm ? "ឥតគិតក្រេឌីត" : "Free in Studio"}
            </span>
          </div>
          <div>
            <h2 className="text-xl font-bold group-hover:text-[#B026FF] transition-colors">
              {isKm ? "បម្លែង និងកែសម្រួលសំឡេង (Audio Processing)" : "Audio Processing & Format Converter"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              {isKm
                ? "បម្លែងឯកសារសំឡេងដោយ FFmpeg កំណត់ Bitrate (128k–320k) និង Sample Rate (22.05kHz–48kHz) ដោយឥតគិតក្រេឌីត។"
                : "Lossless and compressed FFmpeg transcoding with customizable bitrate (128k–320k) and sample rate (22.05kHz–48kHz) at zero credit cost."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF]">
            {isKm ? "មើលលម្អិត" : "Explore Audio Processing"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </section>
    </PublicPageShell>
  );
}

export function AudioSeparationView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const stemSplitterHref = useStudioHref("/stem-splitter");

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "ឧបករណ៍សំឡេង", labelEn: "Audio Tools", href: "/audio-tools" },
        { labelKm: "បំបែកសំឡេងច្រៀង", labelEn: "Vocal Separation" },
      ]}
    >
      <section className="space-y-5 max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/35 bg-[#B026FF]/12 px-3 py-1 text-xs font-semibold text-[#B026FF]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{isKm ? "ដំណើរការផ្ទាល់ (6 ក្រេឌីត / បទ)" : "Live in Studio (/stem-splitter • 6 Credits)"}</span>
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {isKm ? "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធដោយ Demucs" : "Vocal Separation & Instrumental Extraction"}
        </h1>
        <p className="text-base text-[var(--text-muted)] leading-relaxed">
          {isKm
            ? "ប្រើម៉ូឌែល Demucs htdemucs ឬ UVR MDX ដើម្បីទាញយកសំឡេងច្រៀងស្អាតសម្រាប់ការក្លូនសំឡេង ឬទាញយកភ្លេងសុទ្ធសម្រាប់ខារ៉ាអូខេ និងការ Remix។"
            : "Use Demucs htdemucs or UVR MDX to isolate clean acapella vocals for voice cloning or extract crisp backing instrumentals for karaoke and remixing."}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href={stemSplitterHref} className="inline-flex h-11 items-center gap-2 rounded-lg btn-logo px-6 text-sm font-bold">
            <span>{isKm ? "បើកឧបករណ៍បំបែកសំឡេង" : "Open Stem Separation"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section id="instrumental" className="scroll-mt-28 grid md:grid-cols-2 gap-6">
        <div className="studio-panel rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-[#B026FF] font-bold text-base">
            <AudioWaveform className="h-5 w-5" />
            <h2>{isKm ? "របៀប 2-Stems (Vocals + Instrumental)" : "2-Stems Mode (Vocals + Instrumental)"}</h2>
          </div>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            {isKm
              ? "ល្អបំផុតសម្រាប់បង្កើតភ្លេងខារ៉ាអូខេ និងរៀបចំសំឡេងច្រៀងស្អាតសម្រាប់ Voice Studio។ ទាញយកទាំងឯកសារ Vocals និង Instrumental ដាច់ដោយឡែក។"
              : "Ideal for karaoke backing tracks and preparing clean vocal tracks for Voice Studio. Download both Vocals and Instrumental stems separately."}
          </p>
        </div>

        <div className="studio-panel rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-[#B026FF] font-bold text-base">
            <Sliders className="h-5 w-5" />
            <h2>{isKm ? "របៀប 4-Stems (Vocals, Drums, Bass, Other)" : "4-Stems Mode (Vocals, Drums, Bass, Other)"}</h2>
          </div>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            {isKm
              ? "បំបែកឧបករណ៍ភ្លេងកាន់តែលម្អិតសម្រាប់ផលិតករ DJ និងអ្នក Remix ដែលចង់កែសម្រួលស្គរ បាស និងមេឡូឌីដោយឡែក។"
              : "Granular multi-track stem separation built for producers, DJs, and remix engineers working with drums, bass, and melodic layers."}
          </p>
        </div>
      </section>
    </PublicPageShell>
  );
}

export function AudioProcessingView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const audioConverterHref = useStudioHref("/audio-converter");

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "ឧបករណ៍សំឡេង", labelEn: "Audio Tools", href: "/audio-tools" },
        { labelKm: "បម្លែង និងកែសម្រួលសំឡេង", labelEn: "Audio Processing" },
      ]}
    >
      <section className="space-y-5 max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/35 bg-[#B026FF]/12 px-3 py-1 text-xs font-semibold text-[#B026FF]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{isKm ? "ដំណើរការផ្ទាល់ • ឥតគិតក្រេឌីត" : "Live in Studio (/audio-converter • 0 Credits)"}</span>
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {isKm ? "បម្លែងទ្រង់ទ្រាយសំឡេង FFmpeg កម្រិតស្ទូឌីយោ" : "Studio Audio Processing & Format Converter"}
        </h1>
        <p className="text-base text-[var(--text-muted)] leading-relaxed">
          {isKm
            ? "បម្លែងឯកសារសំឡេងរវាង MP3, WAV, FLAC, OGG និង M4A ភ្លាមៗជាមួយការកំណត់ Bitrate និង Sample Rate ដោយមិនកាត់ក្រេឌីតឡើយ។"
            : "Instantly transcode audio between MP3, WAV, FLAC, OGG, and M4A with studio bitrate and sample-rate presets—completely free of credit deductions."}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href={audioConverterHref} className="inline-flex h-11 items-center gap-2 rounded-lg btn-logo px-6 text-sm font-bold">
            <span>{isKm ? "បើកឧបករណ៍បម្លែងសំឡេង" : "Open Audio Converter"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        <div className="studio-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-bold text-base">
              <FileAudio className="h-5 w-5 text-[#B026FF]" />
              <span>{isKm ? "បម្លែងទ្រង់ទ្រាយ FFmpeg" : "FFmpeg Format Transcoding"}</span>
            </span>
            <span className="rounded-md bg-[#B026FF]/12 border border-[#B026FF]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#B026FF]">
              {isKm ? "មានដំណើរការ" : "Live"}
            </span>
          </div>
          <ul className="space-y-2 text-sm text-[var(--text-muted)]">
            <li>• {isKm ? "ទ្រង់ទ្រាយ៖ MP3, WAV (PCM 16-bit), FLAC, OGG, M4A (AAC)" : "Formats: MP3, WAV (PCM 16-bit), FLAC, OGG Vorbis, M4A (AAC)"}</li>
            <li>• {isKm ? "Bitrate៖ 128 kbps, 192 kbps, 256 kbps, 320 kbps" : "Bitrates: 128 kbps, 192 kbps, 256 kbps, 320 kbps"}</li>
            <li>• {isKm ? "Sample Rate៖ 22.05 kHz, 44.1 kHz (CD), 48 kHz (Studio)" : "Sample Rates: 22.05 kHz, 44.1 kHz (CD), 48 kHz (Studio)"}</li>
          </ul>
        </div>

        <div className="studio-panel rounded-xl p-6 space-y-4 border-dashed">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-bold text-base">
              <Clock className="h-5 w-5 text-[#B026FF]" />
              <span>{isKm ? "AI Mastering & LUFS Normalization" : "AI Mastering & LUFS Loudness"}</span>
            </span>
            <span className="rounded-md bg-[#B026FF]/10 border border-[#B026FF]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#B026FF]">
              {isKm ? "មកដល់ឆាប់ៗ" : "Coming Soon"}
            </span>
          </div>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            {isKm
              ? "ការកែតម្រូវកម្រិតសំឡេងស្វ័យប្រវត្តិ (-14 LUFS សម្រាប់ Spotify/YouTube) និង EQ Mastering កំពុងស្ថិតក្នុងដំណាក់កាលអភិវឌ្ឍន៍។"
              : "Automated loudness normalization (-14 LUFS for streaming platforms) and studio EQ mastering are currently on our roadmap and not yet active."}
          </p>
        </div>
      </section>
    </PublicPageShell>
  );
}
