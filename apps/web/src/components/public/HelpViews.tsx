"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileText,
  HelpCircle,
  Mail,
  Search,
  ShieldCheck,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useI18n } from "@/i18n/I18nProvider";

const FAQ_DATA = [
  {
    category: "voice",
    qKm: "តើអាចប្រើសំឡេងគំរូ ៣០–៤៥ វិនាទីក្លូនពេញមួយបទបានទេ?",
    aKm: "បាន! នៅទំព័រក្លូនសំឡេង (/voice-conversion) អ្នកអាចបញ្ចូលបទចម្រៀងដើម និងសំឡេងគំរូតារាផលិតកម្ម ៣០–៤៥ វិនាទី ប្រព័ន្ធនឹងបំបែកសំឡេងច្រៀង ក្លូន ហើយផ្គុំភ្លេងសុទ្ធវិញដោយស្វ័យប្រវត្តិ។",
    qEn: "Can I clone a full song using a 30–45s voice sample?",
    aEn: "Yes! On /voice-conversion, upload the source song and a 30–45s consented target voice sample. Our pipeline splits vocals with Demucs, converts the voice, and remixes it with the original instrumental.",
  },
  {
    category: "music",
    qKm: "តើការបង្កើតតន្ត្រី AI អស់ប៉ុន្មានក្រេឌីត?",
    aKm: "បទចម្រៀងរយៈពេលក្រោម ឬស្មើ ៦០ វិនាទី អស់ ១០ ក្រេឌីត និងលើសពី ៦០ វិនាទី អស់ ២០ ក្រេឌីត។ អ្នកប្រើថ្មីទទួលបាន ១០០ ក្រេឌីតដោយឥតគិតថ្លៃ។",
    qEn: "How many credits does AI music generation cost?",
    aEn: "Tracks up to 60 seconds cost 10 credits, and tracks longer than 60 seconds cost 20 credits. New accounts start with 100 free studio credits.",
  },
  {
    category: "audio",
    qKm: "តើការបំបែកសំឡេងច្រៀង និងបម្លែង Format អស់ក្រេឌីតទេ?",
    aKm: "ការបំបែកសំឡេងដោយ Demucs អស់ ៦ ក្រេឌីតក្នុងមួយបទ។ ចំណែកការបម្លែងទ្រង់ទ្រាយសំឡេង (MP3, WAV, FLAC, OGG, M4A) ដោយ FFmpeg គឺឥតគិតក្រេឌីត (0 credits)។",
    qEn: "Do vocal separation and audio conversion cost credits?",
    aEn: "Demucs stem separation costs 6 credits per track. The FFmpeg Audio Converter (MP3, WAV, FLAC, OGG, M4A) is completely free (0 credits).",
  },
  {
    category: "security",
    qKm: "តើឯកសារសំឡេង និងសិទ្ធិអ្នកនិពន្ធត្រូវបានការពារបែបណា?",
    aKm: "ឯកសារទាំងអស់ត្រូវបានរក្សាទុកក្នុង Private Object Storage និងទាញយកតាម Signed URL ដែលមានសុពលភាពកំណត់។ MusicKH AI មិនទាមទារកម្មសិទ្ធិលើស្នាដៃរបស់អ្នកប្រើឡើយ។",
    qEn: "How are my audio files and intellectual property protected?",
    aEn: "All uploads and outputs live in private object storage delivered via time-limited signed URLs. MusicKH AI does not claim ownership over user uploads or generated content.",
  },
  {
    category: "voice",
    qKm: "តើខ្ញុំអាចក្លូនសំឡេងអ្នកដទៃដោយគ្មានការអនុញ្ញាតបានទេ?",
    aKm: "ទេ។ MusicKH AI អនុញ្ញាតតែគំរូសំឡេងដែលមានអាជ្ញាប័ណ្ណ និងការយល់ព្រមត្រឹមត្រូវពីតារាច្រៀង ឬផលិតកម្មប៉ុណ្ណោះ។",
    qEn: "Can I clone someone else's voice without permission?",
    aEn: "No. MusicKH AI strictly requires authorized, consented voice models or explicit production artist authorization for every conversion job.",
  },
];

export function HelpHubView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  return (
    <PublicPageShell>
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-10 sm:pt-10 sm:pb-14 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <HelpCircle className="h-3.5 w-3.5 text-[#B026FF]" />
            <span>{isKm ? "មជ្ឈមណ្ឌលជំនួយ MusicKH AI" : "MusicKH AI Help Center"}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm ? "តើអ្នកត្រូវការជំនួយអ្វីដែរ?" : "How can we help you create?"}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm
              ? "ស្វែងរកឯកសារណែនាំ សំណួរញឹកញាប់ ការកំណត់ក្រេឌីត និងវិធីទាក់ទងក្រុមការងារ MusicKH AI។"
              : "Browse studio documentation, frequently asked questions, credit guidelines, and support channels."}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/help/contact"
              className="btn-primary inline-flex min-h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold"
            >
              <Mail className="h-4 w-4" />
              {isKm ? "ទាក់ទងជំនួយ" : "Contact Support"}
            </Link>
            <Link
              href="/help/documentation"
              className="btn-secondary inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-medium"
            >
              {isKm ? "ឯកសារណែនាំ" : "Documentation"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="grid md:grid-cols-3 gap-6">
        <Link
          href="/help/documentation"
          className="card-hover studio-panel rounded-xl p-6 space-y-4 hover:border-[#B026FF]/40 group"
        >
          <span className="h-11 w-11 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
            <BookOpen className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold group-hover:text-[#B026FF] transition-colors">
              {isKm ? "ឯកសារណែនាំ (Documentation)" : "Documentation"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
              {isKm
                ? "ការណែនាំការប្រើទំនុកច្រៀងខ្មែរ, ការក្លូនសំឡេង 30–45s, Demucs Stems និងតារាងក្រេឌីត។"
                : "Guides for Khmer lyrics prompting, 30–45s voice cloning, Demucs stems, and studio credit costs."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF]">
            {isKm ? "អានឯកសារ" : "Read Docs"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link
          href="/help/faq"
          className="card-hover studio-panel rounded-xl p-6 space-y-4 hover:border-[#B026FF]/40 group"
        >
          <span className="h-11 w-11 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
            <HelpCircle className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold group-hover:text-[#B026FF] transition-colors">
              {isKm ? "សំណួរញឹកញាប់ (FAQ)" : "Frequently Asked Questions"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
              {isKm
                ? "ចម្លើយរហ័សអំពីគុណភាពសំឡេង អាជ្ញាប័ណ្ណតារាច្រៀង ទ្រង់ទ្រាយឯកសារ និងសុវត្ថិភាព។"
                : "Quick answers on audio formats, voice licensing, credit refunds, and private storage."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF]">
            {isKm ? "មើល FAQ" : "Browse FAQ"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link
          href="/help/contact"
          className="card-hover studio-panel rounded-xl p-6 space-y-4 hover:border-[#B026FF]/40 group"
        >
          <span className="h-11 w-11 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
            <Mail className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold group-hover:text-[#B026FF] transition-colors">
              {isKm ? "ទាក់ទងជំនួយ (Contact Support)" : "Contact Support"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
              {isKm
                ? "ទាក់ទងក្រុមការងារសម្រាប់ជំនួយបច្ចេកទេស ការចុះបញ្ជីតារាផលិតកម្ម និងបញ្ហាសិទ្ធិអ្នកនិពន្ធ។"
                : "Reach our team for technical assistance, artist model onboarding, or copyright inquiries."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B026FF]">
            {isKm ? "ទាក់ទងឥឡូវ" : "Get Support"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </section>
    </PublicPageShell>
  );
}

export function HelpDocumentationView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "ជំនួយ", labelEn: "Help", href: "/help" },
        { labelKm: "ឯកសារណែនាំ", labelEn: "Documentation" },
      ]}
    >
      <section className="space-y-3 max-w-3xl">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {isKm ? "ឯកសារណែនាំស្ទូឌីយោ MusicKH AI" : "MusicKH AI Studio Documentation"}
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-muted)]">
          {isKm
            ? "ការណែនាំជាជំហានៗសម្រាប់ការផលិតបទចម្រៀងខ្មែរ ក្លូនសំឡេងពេញមួយបទ និងការគ្រប់គ្រងឯកសារសំឡេង។"
            : "Step-by-step reference for composing Khmer tracks, running full-song voice conversion, and managing studio assets."}
        </p>
      </section>

      <section className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {[
            {
              titleKm: "១. ការសរសេរទំនុកច្រៀង និង Style Prompt",
              titleEn: "1. Structuring Khmer Lyrics & Style Prompts",
              bodyKm:
                "ប្រើស្លាក [Intro], [Verse 1], [Chorus], [Bridge], [Outro] ដើម្បីឲ្យម៉ាស៊ីន ACE-Step រៀបចំរចនាសម្ព័ន្ធបទចម្រៀងបានត្រឹមត្រូវ។ បញ្ជាក់ឧបករណ៍ភ្លេងខ្មែរ (រនាតឯក, ទ្រសោ) និង BPM ក្នុង Style Prompt ដើម្បីទទួលបានសំឡេងច្បាស់បំផុត។",
              bodyEn:
                "Use [Intro], [Verse 1], [Chorus], [Bridge], and [Outro] tags in Custom Mode so ACE-Step follows your song structure. Mention Khmer instruments (Roneat Ek, Tro Sau) and target BPM in the Style Prompt.",
            },
            {
              titleKm: "២. ការក្លូនសំឡេងពេញមួយបទ (30–45s Reference)",
              titleEn: "2. Full-Song Voice Cloning (30–45s Reference)",
              bodyKm:
                "បញ្ចូលបទចម្រៀងដើម និងសំឡេងគំរូស្អាត ៣០–៤៥ វិនាទី (គ្មានសំឡេងរំខាន ឬភ្លេងលាយ)។ បើកជម្រើស Auto Demucs + Remix ដើម្បីឲ្យប្រព័ន្ធបំបែកសំឡេងច្រៀង ក្លូន ហើយផ្គុំភ្លេងសុទ្ធវិញដោយស្វ័យប្រវត្តិ។",
              bodyEn:
                "Upload the full source song plus a clean 30–45s dry vocal reference (minimal reverb or background music). Keep Auto Demucs + Instrumental Remix enabled for automatic full-song output.",
            },
            {
              titleKm: "៣. ការបំបែក Stems និងបម្លែង Format",
              titleEn: "3. Stem Separation & Format Conversion",
              bodyKm:
                "ប្រើ 2-Stems សម្រាប់បំបែក Vocals និង Instrumental ឬ 4-Stems សម្រាប់ Vocals, Drums, Bass, Other។ ប្រើឧបករណ៍ Audio Converter (/convert-audio) ដើម្បីបម្លែងទៅ MP3, WAV, FLAC, OGG ឬ M4A ដោយឥតគិតក្រេឌីត។",
              bodyEn:
                "Select 2-Stems for Vocals/Instrumental or 4-Stems for Drums/Bass separation. Use /convert-audio to transcode to MP3, WAV, FLAC, OGG, or M4A at 0 credits.",
            },
          ].map((doc) => (
            <article key={doc.titleEn} className="studio-panel rounded-xl p-6 space-y-2.5">
              <h2 className="font-bold text-base sm:text-lg text-[#B026FF]">
                {isKm ? doc.titleKm : doc.titleEn}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {isKm ? doc.bodyKm : doc.bodyEn}
              </p>
            </article>
          ))}
        </div>

        <aside className="space-y-5">
          <div className="studio-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 font-bold text-sm">
              <FileText className="h-4 w-4 text-[#B026FF]" />
              <span>{isKm ? "តារាងក្រេឌីតក្នុងស្ទូឌីយោ" : "Studio Credit Reference"}</span>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-2 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)]">{isKm ? "បង្កើតតន្ត្រី (≤ 60s)" : "AI Music (≤ 60s)"}</span>
                <span className="font-bold text-[#B026FF]">10 Credits</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)]">{isKm ? "បង្កើតតន្ត្រី (> 60s)" : "AI Music (> 60s)"}</span>
                <span className="font-bold text-[#B026FF]">20 Credits</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)]">{isKm ? "ក្លូនសំឡេងពេញមួយបទ" : "Voice Conversion"}</span>
                <span className="font-bold text-[#B026FF]">8 Credits</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)]">{isKm ? "បំបែកសំឡេង Demucs" : "Vocal Separation"}</span>
                <span className="font-bold text-[#B026FF]">6 Credits</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--text-muted)]">{isKm ? "បម្លែងទ្រង់ទ្រាយ FFmpeg" : "Audio Converter"}</span>
                <span className="font-bold text-[#B026FF]">{isKm ? "ឥតគិតថ្លៃ (0)" : "Free (0)"}</span>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </PublicPageShell>
  );
}

export function HelpFaqView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const [query, setQuery] = useState("");
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const filtered = FAQ_DATA.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.qKm.toLowerCase().includes(q) ||
      item.aKm.toLowerCase().includes(q) ||
      item.qEn.toLowerCase().includes(q) ||
      item.aEn.toLowerCase().includes(q)
    );
  });

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "ជំនួយ", labelEn: "Help", href: "/help" },
        { labelKm: "សំណួរញឹកញាប់", labelEn: "FAQ" },
      ]}
    >
      <section className="max-w-4xl mx-auto w-full flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {isKm ? "សំណួរដែលសួរញឹកញាប់" : "Frequently Asked Questions"}
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-muted)]">
            {isKm
              ? "ស្វែងរកចម្លើយអំពីការបង្កើតបទចម្រៀង ក្លូនសំឡេង ក្រេឌីត និងសុវត្ថិភាពឯកសារ។"
              : "Find quick answers about AI music generation, voice cloning, credits, and file security."}
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isKm ? "ស្វែងរកសំណួរ..." : "Search questions..."}
            className="w-full h-10 rounded-lg studio-input pl-9 pr-3 text-xs"
          />
        </div>
      </section>

      <section className="space-y-3 max-w-4xl mx-auto w-full">
        {filtered.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.qEn}
              className={`studio-panel rounded-xl transition ${isOpen ? "border-[#B026FF]/40" : ""}`}
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                aria-expanded={isOpen}
              >
                <span className="font-bold text-sm sm:text-base">{isKm ? item.qKm : item.qEn}</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#B026FF] shrink-0 transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-5 pt-3 border-t border-[var(--border-subtle)] text-sm text-[var(--text-muted)] leading-relaxed">
                  {isKm ? item.aKm : item.aEn}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </PublicPageShell>
  );
}

export function HelpContactView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "ជំនួយ", labelEn: "Help", href: "/help" },
        { labelKm: "ទាក់ទងជំនួយ", labelEn: "Contact Support" },
      ]}
    >
      <section className="space-y-4 max-w-3xl">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {isKm ? "ទាក់ទងក្រុមការងារជំនួយ MusicKH AI" : "Contact MusicKH AI Support"}
        </h1>
        <p className="text-base text-[var(--text-muted)] leading-relaxed">
          {isKm
            ? "សម្រាប់ជំនួយបច្ចេកទេស ការចុះបញ្ជីគំរូសំឡេងតារាផលិតកម្ម ឬបញ្ហាសិទ្ធិអ្នកនិពន្ធ សូមទាក់ទងមកកាន់បណ្តាញផ្លូវការរបស់យើង។"
            : "For technical support, production artist voice licensing, or copyright inquiries, reach our team through the official channels below."}
        </p>
      </section>

      <section className="grid md:grid-cols-2 gap-6 max-w-4xl">
        <div className="studio-panel rounded-xl p-6 space-y-4">
          <span className="h-10 w-10 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
            <Mail className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-bold text-base">
              {isKm ? "ជំនួយបច្ចេកទេស និងផលិតកម្ម" : "Technical & Studio Support"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
              {isKm
                ? "ផ្ញើអ៊ីមែលមកក្រុមការងាររបស់យើងដោយភ្ជាប់អ៊ីមែលគណនី និងលេខសម្គាល់ការងារ (Job ID) ប្រសិនបើមានបញ្ហាក្នុងការផលិតបទចម្រៀង។"
                : "Email our studio team with your account email and Job ID for rapid assistance with rendering, audio formats, or voice model onboarding."}
            </p>
          </div>
          <a
            href="mailto:support@rithratana.com?subject=MusicKH%20AI%20Support%20Request"
            className="inline-flex h-10 items-center gap-2 rounded-lg btn-logo px-5 text-xs font-bold"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>support@rithratana.com</span>
          </a>
        </div>

        <div className="studio-panel rounded-xl p-6 space-y-4">
          <span className="h-10 w-10 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] flex items-center justify-center">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-bold text-base">
              {isKm ? "សិទ្ធិអ្នកនិពន្ធ និងការអនុញ្ញាតសំឡេង" : "Copyright & Voice Rights"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
              {isKm
                ? "ពិនិត្យមើលគោលការណ៍កម្មសិទ្ធិបញ្ញា សិទ្ធិលើស្នាដៃ AI និងរបៀបរាយការណ៍បញ្ហាសិទ្ធិអ្នកនិពន្ធ។"
                : "Review our intellectual property notice, user content ownership policy, and copyright reporting procedure."}
            </p>
          </div>
          <Link
            href="/copyright"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#B026FF]/30 bg-[#B026FF]/10 px-5 text-xs font-bold text-[#B026FF] hover:bg-[#B026FF]/15"
          >
            <span>{isKm ? "មើលគោលការណ៍សិទ្ធិអ្នកនិពន្ធ" : "View Copyright Notice"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
}
