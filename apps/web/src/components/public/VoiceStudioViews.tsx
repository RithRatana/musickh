"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  CheckCircle2,
  Mic2,
  ShieldCheck,
  Sliders,
  Users,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useI18n } from "@/i18n/I18nProvider";
import { useStudioHref } from "@/lib/use-site-urls";

const VOICE_MODELS = [
  {
    id: "mekong-male",
    name: "Mekong Acoustic Male",
    lang: "km/en",
    category: "ballad",
    license: "Authorized Studio Original",
    descKm: "សំឡេងបុរសទន់ភ្លន់ កក់ក្ដៅ ស័ក្តិសមសម្រាប់បទមនោសញ្ចេតនា និងអាគូស្ទីក។",
    descEn: "Warm baritone timbre tailored for Khmer ballads, acoustic guitar, and slow pop.",
    pitchHint: "RMVPE • Index 0.75",
  },
  {
    id: "pp-female",
    name: "Phnom Penh Studio Female",
    lang: "km/en",
    category: "pop",
    license: "Authorized Studio Original",
    descKm: "សំឡេងនារីស្រទន់ ច្បាស់ល្អ សម្រាប់បទប៉ុបសម័យថ្មី និងអ៊ីនឌី។",
    descEn: "Clear expressive soprano engineered for modern Khmer pop and contemporary indie.",
    pitchHint: "RMVPE • Index 0.70",
  },
  {
    id: "khmer-classical",
    name: "Khmer Classical Narrator",
    lang: "km",
    category: "traditional",
    license: "Authorized Studio Original",
    descKm: "សំឡេងរណ្តំ ធ្ងន់ធ្ងរ សម្រាប់ភ្លេងបុរាណ រាំវង់ និងការនិទានបើកឆាក។",
    descEn: "Resonant classical Khmer voice suited for traditional Romvong, Kantrum, and intros.",
    pitchHint: "RMVPE • Index 0.80",
  },
  {
    id: "lofi-vocalist",
    name: "Warm Lo-Fi Vocalist",
    lang: "en",
    category: "lofi",
    license: "Authorized Studio Original",
    descKm: "សំឡេងស្រាលស្ងប់ ទន់ភ្លន់ សម្រាប់ចង្វាក់ Lo-Fi និងបទស្ងប់អារម្មណ៍។",
    descEn: "Airy mid-range vocal texture built for chill Lo-Fi beats and ambient tracks.",
    pitchHint: "RMVPE • Index 0.65",
  },
];

export function VoiceStudioHubView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const songCoverHref = useStudioHref("/ai-song-cover");

  return (
    <PublicPageShell breadcrumbs={[{ labelKm: "ស្ទូឌីយោសំឡេង", labelEn: "Voice Studio" }]}>
      <section className="space-y-5 max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/25 bg-[#B026FF]/10 px-3 py-1 text-xs font-semibold text-[#B026FF]">
          <Mic2 className="h-3.5 w-3.5" />
          <span>{isKm ? "ស្ទូឌីយោសំឡេងខ្មែរ RVC v2 & SoulX-Singer-SVC" : "Khmer Voice Studio • RVC v2 & SoulX-Singer-SVC"}</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
          {isKm ? "ក្លូនសំឡេងតារាផលិតកម្មពេញមួយបទ ដោយមានការអនុញ្ញាត" : "Authorized Full-Song Voice Cloning & Studio Models"}
        </h1>
        <p className="text-base text-[var(--text-muted)] leading-relaxed">
          {isKm
            ? "ប្ដូរសំឡេងច្រៀងពេញមួយបទដោយប្រើគំរូ RVC v2 ដែលមានអាជ្ញាប័ណ្ណ ឬសំឡេងយោងដែលមានការអនុញ្ញាតរយៈពេល ១៥–៦០ វិនាទីតាមរយៈ SoulX-Singer-SVC។"
            : "Convert vocals across a full song with licensed RVC v2 models or an authorized 15–60s reference using SoulX-Singer-SVC, with automated Demucs separation and FFmpeg mixing."}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href={songCoverHref} className="inline-flex h-11 items-center gap-2 rounded-lg btn-logo px-6 text-sm font-bold">
            <span>{isKm ? "បើកស្ទូឌីយោក្លូនសំឡេង" : "Launch Voice Conversion"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/voice-studio/models"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 text-sm font-semibold hover:border-[#B026FF]/40"
          >
            <Users className="h-4 w-4 text-[#B026FF]" />
            <span>{isKm ? "មើលគំរូសំឡេងតារា" : "Browse Voice Models"}</span>
          </Link>
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        <Link
          href="/voice-studio/convert"
          className="card-hover studio-panel rounded-xl p-6 space-y-4 hover:border-[#B026FF]/40 group"
        >
          <div className="flex items-center justify-between">
            <span className="h-11 w-11 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
              <AudioWaveform className="h-5 w-5" />
            </span>
            <span className="rounded-md bg-[#B026FF]/12 border border-[#B026FF]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#B026FF]">
              {isKm ? "មានដំណើរការ" : "Available Now"}
            </span>
          </div>
          <div>
            <h2 className="text-xl font-bold group-hover:text-[#B026FF] transition-colors">
              {isKm ? "បម្លែង និងក្លូនសំឡេង (Voice Conversion)" : "Voice Conversion & Full-Song Remix"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              {isKm
                ? "គាំទ្រគំរូ RVC ដែលមានអាជ្ញាប័ណ្ណ និងសំឡេងយោងដែលមានការអនុញ្ញាតរយៈពេល ១៥–៦០ វិនាទីតាមរយៈ SoulX-Singer-SVC។"
                : "Supports licensed RVC models and authorized 15–60s reference audio through SoulX-Singer-SVC, with RMVPE pitch tracking and automatic instrumental mixing."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF]">
            {isKm ? "ស្វែងយល់លម្អិត" : "View Pipeline Details"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link
          href="/voice-studio/models"
          className="card-hover studio-panel rounded-xl p-6 space-y-4 hover:border-[#B026FF]/40 group"
        >
          <div className="flex items-center justify-between">
            <span className="h-11 w-11 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="rounded-md bg-[#B026FF]/12 border border-[#B026FF]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#B026FF]">
              {isKm ? "មានអាជ្ញាប័ណ្ណ" : "Licensed Roster"}
            </span>
          </div>
          <div>
            <h2 className="text-xl font-bold group-hover:text-[#B026FF] transition-colors">
              {isKm ? "គំរូសំឡេងតារា (Voice Models)" : "Authorized Voice Models"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              {isKm
                ? "រុករកបញ្ជីគំរូសំឡេងខ្មែរ និងអង់គ្លេសដែលមានការអនុញ្ញាតត្រឹមត្រូវសម្រាប់ផលិតកម្មចម្រៀង និងការក្លូនសំឡេងប្រកបដោយក្រមសីលធម៌។"
                : "Browse our curated catalog of consented Khmer and English studio voice models governed by production licensing and consent verification."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF]">
            {isKm ? "មើលបញ្ជីគំរូសំឡេង" : "Explore Voice Models"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </section>
    </PublicPageShell>
  );
}

export function VoiceStudioConvertView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const songCoverHref = useStudioHref("/ai-song-cover");

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "ស្ទូឌីយោសំឡេង", labelEn: "Voice Studio", href: "/voice-studio" },
        { labelKm: "បម្លែង និងក្លូនសំឡេង", labelEn: "Voice Conversion" },
      ]}
    >
      <section className="space-y-5 max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/35 bg-[#B026FF]/12 px-3 py-1 text-xs font-semibold text-[#B026FF]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{isKm ? "ដំណើរការផ្ទាល់ (8 ក្រេឌីត / បទ)" : "Live in Studio (/ai-song-cover • 8 Credits)"}</span>
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {isKm ? "ប្រព័ន្ធក្លូនសំឡេងពេញមួយបទ (Full-Song Voice Cloning)" : "Full-Song Voice Conversion Pipeline"}
        </h1>
        <p className="text-base text-[var(--text-muted)] leading-relaxed">
          {isKm
            ? "បញ្ចូលបទចម្រៀងដើម និងជ្រើសសំឡេងគំរូ 30–45 វិនាទី ឬគំរូតារា RVC។ ប្រព័ន្ធដំណើរការដោយស្វ័យប្រវត្តិទាំង ៣ ដំណាក់កាល ដោយរក្សាភ្លេងដើមមិនឲ្យបាត់បង់គុណភាព។"
            : "Upload a full song and pair it with a 30–45s reference clip or licensed RVC model. Our 3-stage pipeline isolates vocals, converts pitch/timbre, and remixes the master track."}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href={songCoverHref} className="inline-flex h-11 items-center gap-2 rounded-lg btn-logo px-6 text-sm font-bold">
            <span>{isKm ? "ចាប់ផ្ដើមក្លូនសំឡេង" : "Open Voice Conversion"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/voice-studio/models"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 text-sm font-semibold hover:border-[#B026FF]/40"
          >
            {isKm ? "មើលគំរូសំឡេង" : "View Voice Models"}
          </Link>
        </div>
      </section>

      <section className="grid md:grid-cols-3 gap-5">
        {[
          {
            step: "01",
            titleKm: "បំបែកសំឡេងដោយ Demucs",
            titleEn: "Auto Demucs Separation",
            descKm: "បំបែកបទចម្រៀងដើមទៅជា Vocals និង Instrumental ដោយស្វ័យប្រវត្តិពេលបើក Full-Song Remix។",
            descEn: "Automatically splits the uploaded song into clean vocals and instrumental stems.",
          },
          {
            step: "02",
            titleKm: "បម្លែងសំឡេង RVC v2 / SoulX-Singer-SVC",
            titleEn: "RVC v2 / SoulX-Singer-SVC",
            descKm: "បម្លែងសំឡេងច្រៀងដោយប្រើ RMVPE/CREPE/Harvest F0, Pitch Shift (-24 ដល់ +24) និង Index Rate។",
            descEn: "Converts vocals using RMVPE/CREPE/Harvest pitch tracking, semitone shift, and index blending.",
          },
          {
            step: "03",
            titleKm: "ផ្គុំភ្លេងវិញដោយ FFmpeg",
            titleEn: "FFmpeg Master Auto-Mix",
            descKm: "ផ្គុំសំឡេងច្រៀងដែលបានក្លូនជាមួយភ្លេងសុទ្ធដើម រក្សាតុល្យភាពសំឡេង និងនាំចេញជា MP3 192k។",
            descEn: "Balances and mixes converted vocals back onto the original instrumental into a stereo master.",
          },
        ].map((item) => (
          <div key={item.step} className="studio-panel rounded-xl p-6 space-y-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/25 text-xs font-extrabold text-[#B026FF]">
              {item.step}
            </span>
            <h2 className="font-bold text-base">{isKm ? item.titleKm : item.titleEn}</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {isKm ? item.descKm : item.descEn}
            </p>
          </div>
        ))}
      </section>

      <section className="studio-panel rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-[#B026FF]/20">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#B026FF] mt-0.5 shrink-0" />
          <div>
            <h3 className="font-bold text-sm">
              {isKm ? "ការបញ្ជាក់ការអនុញ្ញាតពីតារាច្រៀង (Mandatory Consent)" : "Mandatory Artist Authorization & Consent"}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {isKm
                ? "រាល់ការក្លូនសំឡេងត្រូវតែមានការបញ្ជាក់ការអនុញ្ញាតត្រឹមត្រូវពីម្ចាស់សំឡេង ឬផលិតកម្ម។"
                : "Every conversion request requires explicit confirmation of production artist authorization."}
            </p>
          </div>
        </div>
        <Sliders className="h-5 w-5 text-[#B026FF]/70 hidden sm:block shrink-0" />
      </section>
    </PublicPageShell>
  );
}

export function VoiceStudioModelsView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const songCoverHref = useStudioHref("/ai-song-cover");
  const [langFilter, setLangFilter] = useState<"all" | "km" | "en">("all");

  const visibleModels = VOICE_MODELS.filter((m) => {
    if (langFilter === "all") return true;
    return m.lang.includes(langFilter);
  });

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "ស្ទូឌីយោសំឡេង", labelEn: "Voice Studio", href: "/voice-studio" },
        { labelKm: "គំរូសំឡេងតារា", labelEn: "Voice Models" },
      ]}
    >
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {isKm ? "បញ្ជីគំរូសំឡេងស្ទូឌីយោដែលមានអាជ្ញាប័ណ្ណ" : "Authorized Studio Voice Models"}
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-muted)]">
            {isKm
              ? "គំរូសំឡេងផ្លូវការដែលរួចរាល់សម្រាប់ប្រើប្រាស់ក្នុង Voice Studio របស់ MusicKH AI។"
              : "Licensed, production-ready Khmer and English voice models available inside the MusicKH AI studio."}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1 text-xs shrink-0 self-start">
          {(["all", "km", "en"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setLangFilter(f)}
              className={`px-3 py-1.5 rounded-md font-semibold transition ${
                langFilter === f
                  ? "bg-[#B026FF] text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {f === "all" ? (isKm ? "ទាំងអស់" : "All") : f.toUpperCase()}
            </button>
          ))}
        </div>
      </section>

      <section className="grid sm:grid-cols-2 gap-5">
        {visibleModels.map((m) => (
          <div key={m.id} className="studio-panel rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center shrink-0">
                    <Mic2 className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-bold text-base">{m.name}</h2>
                    <span className="text-[11px] text-[var(--text-muted)]">{m.license}</span>
                  </div>
                </div>
                <span className="rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[10px] font-bold text-[#B026FF] uppercase">
                  {m.lang}
                </span>
              </div>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                {isKm ? m.descKm : m.descEn}
              </p>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)] text-xs">
              <span className="text-[var(--text-muted)] font-medium">{m.pitchHint}</span>
              <Link href={songCoverHref} className="font-bold text-[#B026FF] hover:underline">
                {isKm ? "ប្រើក្នុងស្ទូឌីយោ →" : "Use Model →"}
              </Link>
            </div>
          </div>
        ))}
      </section>

      <section className="studio-panel rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-base">
            {isKm ? "ចង់បន្ថែមគំរូសំឡេងតារាផលិតកម្មផ្ទាល់ខ្លួន?" : "Need Custom Production Artist Voice Models?"}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            {isKm
              ? "អ្នកគ្រប់គ្រងផលិតកម្មអាចចុះបញ្ជីគំរូ RVC ថ្មីតាម Admin Console ឬប្រើមុខងារ 30–45s Zero-Shot ភ្លាមៗ។"
              : "Production admins can onboard licensed RVC checkpoints via Admin Console, or use 30–45s Zero-Shot cloning immediately."}
          </p>
        </div>
        <Link
          href="/support"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-[#B026FF]/30 bg-[#B026FF]/10 px-4 text-xs font-bold text-[#B026FF] hover:bg-[#B026FF]/15 whitespace-nowrap shrink-0"
        >
          {isKm ? "ទាក់ទងក្រុមការងារ" : "Contact Licensing"}
        </Link>
      </section>
    </PublicPageShell>
  );
}
