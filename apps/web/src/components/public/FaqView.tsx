"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  HelpCircle,
  Mail,
  Search,
  Sparkles,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

type FaqCategory = "all" | "general" | "ai-voice" | "account" | "safety";

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, "all">;
  qKm: string;
  qEn: string;
  aKm: string;
  aEn: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "what-is-musickh",
    category: "general",
    qKm: "តើ MusicKH AI ជាអ្វី?",
    qEn: "What is MusicKH AI?",
    aKm: "MusicKH AI គឺជាវេទិកាបង្កើតតន្ត្រី AI, ស្ទូឌីយោបម្លែងសំឡេង RVC ដែលមានការអនុញ្ញាត និងឧបករណ៍កែច្នៃអូឌីយ៉ូ (បំបែកសំឡេង, សម្អាតសំឡេង, បម្លែងទម្រង់) ដែលបង្កើតឡើងសម្រាប់សិល្បករខ្មែរ និងសកល។",
    aEn: "MusicKH AI is an AI music creation, authorized RVC voice conversion, and studio audio processing platform built for Cambodian and global creators.",
  },
  {
    id: "public-vs-studio",
    category: "general",
    qKm: "តើវេបសាយសាធារណៈ និង MusicKH AI Studio ខុសគ្នាដូចម្តេច?",
    qEn: "How is the public website different from MusicKH AI Studio?",
    aKm: "វេបសាយសាធារណៈអនុញ្ញាតឱ្យអ្នកស្វែងយល់ពីឧបករណ៍ ឯកសារ និងមេរៀនដោយមិនបាច់ចូលគណនី។ ចំណែកការផលិតបទចម្រៀង បម្លែងសំឡេង និងបំបែក Stems ពិតប្រាកដ កើតឡើងនៅក្នុង Studio ដែលមានការការពារគណនី។",
    aEn: "The public website lets anyone explore features, documentation, and tutorials without logging in. Actual AI generation, voice conversion, and stem separation happen inside the authenticated Studio workspace.",
  },
  {
    id: "khmer-support",
    category: "general",
    qKm: "តើ MusicKH AI គាំទ្រភាសាខ្មែរពេញលេញទេ?",
    qEn: "Does MusicKH AI fully support Khmer?",
    aKm: "បាទ/ចាស។ ទាំងវេបសាយសាធារណៈ និង Studio គាំទ្រភាសាខ្មែរ និងអង់គ្លេសពេញលេញ រួមទាំង Lyrics Studio សម្រាប់រៀបចំទំនុកច្រៀងខ្មែរ។",
    aEn: "Yes. Both the public website and Studio provide full Khmer and English localization, including Lyrics Studio for structuring Khmer lyrics.",
  },
  {
    id: "audio-formats",
    category: "ai-voice",
    qKm: "តើប្រព័ន្ធគាំទ្រឯកសារអូឌីយ៉ូទម្រង់អ្វីខ្លះ និងទំហំប៉ុន្មាន?",
    qEn: "What audio formats and file sizes are supported?",
    aKm: "Studio គាំទ្រឯកសារ WAV, MP3, FLAC និង M4A ដែលមានទំហំអតិបរមា 50MB ក្នុងមួយឯកសារ។ សម្រាប់លទ្ធផលបំបែកសំឡេង និង RVC ល្អបំផុត សូមប្រើ WAV ឬ FLAC។",
    aEn: "Studio supports WAV, MP3, FLAC, and M4A uploads up to 50MB per file. For the cleanest stem separation and RVC voice conversion, lossless WAV or FLAC is recommended.",
  },
  {
    id: "rvc-best-results",
    category: "ai-voice",
    qKm: "ធ្វើដូចម្តេចទើបបម្លែងសំឡេង RVC បានច្បាស់ និងធម្មជាតិ?",
    qEn: "How do I get the cleanest RVC voice conversion results?",
    aKm: "ប្រើសំឡេងច្រៀងស្អាតគ្មានភ្លេងលាយ (Dry Vocal) ហើយកំណត់ Pitch Shift ឱ្យត្រូវ៖ 0 សម្រាប់ភេទដូចគ្នា, +12 ពីប្រុសទៅស្រី, ឬ -12 ពីស្រីទៅប្រុស។",
    aEn: "Start with a dry, noise-free vocal recording (run Vocal Separation first if needed) and set Pitch Shift accurately: 0 for same range, +12 male→female, or -12 female→male.",
  },
  {
    id: "stem-separation",
    category: "ai-voice",
    qKm: "តើ Vocal Separation អាចបំបែកបានប៉ុន្មានផ្នែក?",
    qEn: "How many stems can Vocal Separation extract?",
    aKm: "អ្នកអាចបំបែកជា 2-Stem (សំឡេងច្រៀង + ភ្លេងសុទ្ធ) ឬ 4-Stem (Vocals, Drums, Bass, Other) ដោយប្រើម៉ាស៊ីន Demucs ក្នុង Studio។",
    aEn: "You can extract either 2 stems (Vocals + Instrumental) or 4 stems (Vocals, Drums, Bass, Other) using the Demucs engine in Studio.",
  },
  {
    id: "credits-refund",
    category: "account",
    qKm: "បើការងារ AI បរាជ័យ តើក្រេឌីតរបស់ខ្ញុំត្រូវកាត់បាត់ទេ?",
    qEn: "Will I lose credits if an AI job fails?",
    aKm: "ទេ។ ប្រសិនបើការងារណាមួយបរាជ័យ ឬត្រូវបានបោះបង់មុនចប់ ប្រព័ន្ធនឹងបង្វិលក្រេឌីតចូលគណនីរបស់អ្នកវិញដោយស្វ័យប្រវត្តិ។",
    aEn: "No. Whenever a job fails or is cancelled, credits are automatically refunded back to your account ledger.",
  },
  {
    id: "free-trial",
    category: "account",
    qKm: "តើខ្ញុំអាចចុះឈ្មោះសាកល្បងដោយឥតគិតថ្លៃបានទេ?",
    qEn: "Can I create an account and explore Studio for free?",
    aKm: "បាន។ អ្នកអាចចុះឈ្មោះគណនីនៅក្នុង Studio ដោយមិនចាំបាច់ភ្ជាប់កាតធនាគារឡើយ។",
    aEn: "Yes. You can register a Studio account and test available tools with no credit card required.",
  },
  {
    id: "voice-consent",
    category: "safety",
    qKm: "តើខ្ញុំអាចក្លូន ឬប្រើសំឡេងអ្នកចម្រៀងល្បីដោយគ្មានការអនុញ្ញាតបានទេ?",
    qEn: "Can I clone or use someone else's voice without permission?",
    aKm: "មិនបានទេ។ MusicKH AI ហាមឃាត់ដាច់ខាតការប្រើប្រាស់ ឬក្លូនសំឡេងបុគ្គលណាម្នាក់ដោយគ្មានការយល់ព្រមពីម្ចាស់សំឡេង។",
    aEn: "No. MusicKH AI strictly prohibits unauthorized voice cloning or impersonation. All voice models require explicit voice-owner consent.",
  },
  {
    id: "data-privacy",
    category: "safety",
    qKm: "តើបទចម្រៀង និងឯកសារដែលខ្ញុំបង្កើតត្រូវបានបង្ហាញជាសាធារណៈទេ?",
    qEn: "Are my uploaded files and generated tracks made public?",
    aKm: "ទេ។ រាល់ឯកសារអូឌីយ៉ូ និងបទចម្រៀងរបស់អ្នកត្រូវបានរក្សាទុកជាឯកជនក្នុង Music Library របស់គណនីអ្នកផ្ទាល់។",
    aEn: "No. Every file you upload and track you generate stays private inside your personal Studio Music Library.",
  },
];

export function FaqView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioHomeHref = useStudioHref("/");
  const [category, setCategory] = useState<FaqCategory>("all");
  const [query, setQuery] = useState("");
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return `${item.qKm} ${item.qEn} ${item.aKm} ${item.aEn}`.toLowerCase().includes(q);
    });
  }, [category, query]);

  const tabs: Array<{ id: FaqCategory; km: string; en: string }> = [
    { id: "all", km: "ទាំងអស់", en: "All" },
    { id: "general", km: "ទូទៅ", en: "General" },
    { id: "ai-voice", km: "តន្ត្រី & សំឡេង", en: "AI & Voice" },
    { id: "account", km: "គណនី & ក្រេឌីត", en: "Account & Credits" },
    { id: "safety", km: "សុវត្ថិភាព & សិទ្ធិ", en: "Safety & Rights" },
  ];

  return (
    <PublicPageShell>
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-8 sm:pt-10 sm:pb-12 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <HelpCircle className="h-3.5 w-3.5 text-[#EC168C]" />
            <span>{isKm ? "សំណួរញឹកញាប់ (FAQ)" : "Frequently Asked Questions"}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm ? "ចម្លើយរហ័សសម្រាប់សំណួររបស់អ្នក" : "Quick Answers About MusicKH AI"}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm
              ? "ស្វែងរកចម្លើយច្បាស់លាស់អំពីការប្រើប្រាស់ Studio, ទម្រង់ឯកសារអូឌីយ៉ូ, ក្រេឌីត និងគោលការណ៍សុវត្ថិភាពសំឡេង។"
              : "Clear answers about MusicKH AI Studio workflows, supported audio formats, credit refunds, and voice consent safeguards."}
          </p>

          <div className="mx-auto max-w-lg pt-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isKm ? "ស្វែងរកសំណួរ..." : "Search questions..."}
                className="w-full h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#EC168C] focus:outline-none transition"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition ${
                  category === tab.id
                    ? "bg-[#EC168C] text-white shadow-xs"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {isKm ? tab.km : tab.en}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Accordion List */}
      <section className="mx-auto max-w-4xl space-y-3">
        {filtered.length === 0 ? (
          <div className="studio-panel rounded-xl p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {isKm ? "រកមិនឃើញសំណួរដែលត្រូវគ្នាទេ" : "No matching questions found"}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
              className="btn-secondary inline-flex h-9 items-center rounded-lg px-4 text-xs font-semibold"
            >
              {isKm ? "បង្ហាញសំណួរទាំងអស់" : "Reset filters"}
            </button>
          </div>
        ) : (
          filtered.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div
                key={item.id}
                className="studio-panel rounded-xl p-5 sm:p-6"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 text-left text-sm sm:text-base font-semibold text-[var(--text-primary)]"
                >
                  <span>{isKm ? item.qKm : item.qEn}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
                      isOpen ? "rotate-180 text-[#EC168C]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-4 border-t border-[var(--border-subtle)] pt-4 text-sm leading-7 text-[var(--text-secondary)]">
                    {isKm ? item.aKm : item.aEn}
                  </p>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Support Footer Card */}
      <section className="mx-auto max-w-4xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 sm:p-10 text-center space-y-4">
        <h2 className="text-xl font-bold text-[var(--text-primary)]">
          {isKm ? "នៅតែមានសំណួរបន្ថែមមែនទេ?" : "Still have questions?"}
        </h2>
        <p className="mx-auto max-w-xl text-sm leading-7 text-[var(--text-secondary)]">
          {isKm
            ? "ក្រុមការងារជំនួយរបស់ MusicKH AI រីករាយជួយឆ្លើយតប ឬអ្នកអាចអានឯកសារណែនាំលម្អិតបន្ថែម។"
            : "Reach out to our support team directly or browse our full documentation and Studio tutorials."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            href="/help/contact"
            className="btn-primary inline-flex min-h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <span>{isKm ? "ទាក់ទងក្រុមជំនួយ" : "Contact Support"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <a
            href="mailto:support@rithratana.com"
            className="btn-secondary inline-flex min-h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <Mail className="h-3.5 w-3.5 text-[#EC168C]" />
            <span>support@rithratana.com</span>
          </a>
          <Link
            href="/documentation"
            className="btn-secondary inline-flex min-h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{isKm ? "ឯកសារណែនាំ" : "Documentation"}</span>
          </Link>
          <Link
            href={studioHomeHref}
            className="btn-secondary inline-flex min-h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#EC168C]" />
            <span>{isKm ? "បើក Studio" : "Open Studio"}</span>
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
}
