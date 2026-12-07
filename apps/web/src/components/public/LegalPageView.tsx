"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Copyright,
  FileCheck2,
  Mail,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useI18n } from "@/i18n/I18nProvider";

export type LegalDocSlug = "privacy" | "terms" | "copyright";

interface LegalArticle {
  id: string;
  titleKm: string;
  titleEn: string;
  paragraphsKm: string[];
  paragraphsEn: string[];
  bulletsKm?: string[];
  bulletsEn?: string[];
}

interface LegalDocSpec {
  slug: LegalDocSlug;
  icon: typeof ShieldCheck;
  badgeKm: string;
  badgeEn: string;
  titleKm: string;
  titleEn: string;
  summaryKm: string;
  summaryEn: string;
  updatedKm: string;
  updatedEn: string;
  articles: LegalArticle[];
}

const LEGAL_DOCS: Record<LegalDocSlug, LegalDocSpec> = {
  privacy: {
    slug: "privacy",
    icon: ShieldCheck,
    badgeKm: "ផ្លូវច្បាប់ · គោលការណ៍ឯកជនភាព",
    badgeEn: "Legal · Privacy Policy",
    titleKm: "គោលការណ៍ឯកជនភាព (Privacy Policy)",
    titleEn: "Privacy Policy",
    summaryKm:
      "របៀបដែល MusicKH AI ប្រមូល ប្រើប្រាស់ ការពារ និងរក្សាទុកព័ត៌មានគណនី រួមទាំងឯកសារអូឌីយ៉ូរបស់អ្នក។",
    summaryEn:
      "How MusicKH AI collects, uses, protects, and retains your account information and Studio audio uploads.",
    updatedKm: "ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ៖ ធ្នូ ២០២៦",
    updatedEn: "Last updated: December 2026",
    articles: [
      {
        id: "data-collected",
        titleKm: "១. ព័ត៌មានដែលយើងប្រមូល",
        titleEn: "1. Information We Collect",
        paragraphsKm: [
          "នៅពេលអ្នកបង្កើតគណនី ឬប្រើប្រាស់ MusicKH AI Studio យើងប្រមូលតែព័ត៌មានចាំបាច់ដើម្បីដំណើរការសេវាកម្ម និងការពារគណនីរបស់អ្នកប៉ុណ្ណោះ។",
        ],
        paragraphsEn: [
          "When you register or use MusicKH AI Studio, we collect only the information necessary to operate the platform and keep your account secure.",
        ],
        bulletsKm: [
          "ព័ត៌មានគណនី៖ អ៊ីមែល ឈ្មោះបង្ហាញ ពាក្យសម្ងាត់ដែលបានអ៊ិនគ្រីប (Argon2/Bcrypt) និងភាសាដែលជ្រើសរើស។",
          "ទិន្នន័យការងារ Studio៖ ឯកសារអូឌីយ៉ូដែលអ្នក Upload, Prompt តន្ត្រី, ប្រវត្តិ Job និងសមតុល្យក្រេឌីត។",
          "កំណត់ហេតុសុវត្ថិភាព៖ ពេលវេលាចូលគណនី និងកំណត់ហេតុបច្ចេកទេសដើម្បីការពារការវាយប្រហារ និងការបំពាន។",
        ],
        bulletsEn: [
          "Account details: email address, display name, hashed password credentials, and language/theme preferences.",
          "Studio workspace data: uploaded audio files, generation prompts, job status records, and credit ledger entries.",
          "Security telemetry: session records and audit logs used to prevent unauthorized access and abuse.",
        ],
      },
      {
        id: "audio-privacy",
        titleKm: "២. ភាពឯកជននៃឯកសារអូឌីយ៉ូ និងបទចម្រៀង",
        titleEn: "2. Audio Uploads & Private Library",
        paragraphsKm: [
          "រាល់ឯកសារអូឌីយ៉ូដែលអ្នក Upload និងបទចម្រៀងដែលបានបង្កើតនៅក្នុង Studio ត្រូវបានរក្សាទុកជាឯកជនក្នុង Music Library របស់គណនីអ្នកផ្ទាល់ជាលំនាំដើម។",
          "យើងមិនលក់ទិន្នន័យផ្ទាល់ខ្លួនរបស់អ្នក ហើយមិនចែករំលែកបទចម្រៀងឯកជនរបស់អ្នកជាសាធារណៈដោយគ្មានការយល់ព្រមពីអ្នកឡើយ។",
        ],
        paragraphsEn: [
          "All audio files you upload and tracks you generate stay private inside your personal Studio Music Library by default.",
          "We never sell your personal information, and we never publish private tracks publicly without your explicit consent.",
        ],
      },
      {
        id: "cookies-security",
        titleKm: "៣. Cookies និងសុវត្ថិភាពសម័យប្រើប្រាស់",
        titleEn: "3. Cookies & Session Security",
        paragraphsKm: [
          "យើងប្រើប្រាស់ Cookies ដែលចាំបាច់សម្រាប់រក្សាភាសា (ខ្មែរ/អង់គ្លេស), រូបរាង (Dark/Light) និងសុវត្ថិភាពការចូលគណនី (HttpOnly Session & CSRF Protection)។",
        ],
        paragraphsEn: [
          "We use essential cookies to remember your language and theme settings and to maintain secure HttpOnly authenticated sessions with CSRF protection.",
        ],
      },
      {
        id: "retention-deletion",
        titleKm: "៤. ការរក្សាទុក និងការស្នើលុបទិន្នន័យ",
        titleEn: "4. Data Retention & Deletion Rights",
        paragraphsKm: [
          "អ្នកអាចលុបបទចម្រៀង គម្រោង ឬឯកសាររបស់អ្នកចេញពី Studio Library និង Trash បានគ្រប់ពេល។ សម្រាប់ការស្នើលុបគណនី និងទិន្នន័យទាំងស្រុង សូមទាក់ទង support@rithratana.com។",
        ],
        paragraphsEn: [
          "You can delete songs, projects, and uploaded files from your Studio Library and Trash at any time. To request full account deletion, email support@rithratana.com.",
        ],
      },
    ],
  },
  terms: {
    slug: "terms",
    icon: Scale,
    badgeKm: "ផ្លូវច្បាប់ · លក្ខខណ្ឌប្រើប្រាស់",
    badgeEn: "Legal · Terms of Service",
    titleKm: "លក្ខខណ្ឌប្រើប្រាស់ (Terms of Service)",
    titleEn: "Terms of Service",
    summaryKm:
      "ច្បាប់ និងលក្ខខណ្ឌនៃការប្រើប្រាស់វេបសាយ MusicKH AI, Studio, ក្រេឌីត និងការទទួលខុសត្រូវរបស់អ្នកប្រើប្រាស់។",
    summaryEn:
      "The terms governing your access to the MusicKH AI public website, Studio workspace, credits, and acceptable use.",
    updatedKm: "ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ៖ ធ្នូ ២០២៦",
    updatedEn: "Last updated: December 2026",
    articles: [
      {
        id: "acceptance",
        titleKm: "១. ការទទួលយកលក្ខខណ្ឌ និងគណនី",
        titleEn: "1. Acceptance & Account Responsibility",
        paragraphsKm: [
          "ដោយការចូលប្រើប្រាស់ MusicKH AI អ្នកយល់ព្រមគោរពតាមលក្ខខណ្ឌទាំងនេះ។ អ្នកទទួលខុសត្រូវក្នុងការរក្សាពាក្យសម្ងាត់ និងសុវត្ថិភាពគណនីរបស់អ្នក។",
        ],
        paragraphsEn: [
          "By accessing MusicKH AI, you agree to these Terms of Service. You are responsible for safeguarding your account credentials and all activity performed under your account.",
        ],
      },
      {
        id: "acceptable-use",
        titleKm: "២. ការប្រើប្រាស់ដែលអនុញ្ញាត និងការហាមឃាត់",
        titleEn: "2. Acceptable Use & Prohibited Conduct",
        paragraphsKm: [
          "MusicKH AI ត្រូវបានបង្កើតឡើងសម្រាប់ការច្នៃប្រឌិតតន្ត្រី និងអូឌីយ៉ូស្របច្បាប់។ សកម្មភាពខាងក្រោមត្រូវបានហាមឃាត់ដាច់ខាត៖",
        ],
        paragraphsEn: [
          "MusicKH AI is built for lawful, ethical music and audio production. The following activities are strictly prohibited:",
        ],
        bulletsKm: [
          "ការក្លូន ឬបម្លែងសំឡេងអ្នកដទៃដោយគ្មានការអនុញ្ញាតជាលាយលក្ខណ៍អក្សរពីម្ចាស់សំឡេង។",
          "ការបង្ហោះមាតិកាបំពានសិទ្ធិអ្នកនិពន្ធ ការបន្លំអត្តសញ្ញាណ ឬមាតិកាខុសច្បាប់។",
          "ការព្យាយាមវាយប្រហារប្រព័ន្ធ បំពាន Rate Limit ឬរំលងការត្រួតពិនិត្យសុវត្ថិភាព។",
        ],
        bulletsEn: [
          "Cloning or converting any individual's voice without verified written authorization.",
          "Uploading infringing copyrighted material, deceptive impersonation, or unlawful content.",
          "Attempting to disrupt infrastructure, bypass rate limits, or circumvent security controls.",
        ],
      },
      {
        id: "credits-refunds",
        titleKm: "៣. ក្រេឌីត និងការបង្វិលក្រេឌីតវិញ",
        titleEn: "3. Credits & Automated Job Refunds",
        paragraphsKm: [
          "ឧបករណ៍ AI មួយចំនួនក្នុង Studio ប្រើប្រាស់ក្រេឌីតតាមប្រភេទការងារ។ ប្រសិនបើការងារបរាជ័យ ឬត្រូវបានបោះបង់ដោយបច្ចេកទេស ប្រព័ន្ធនឹងបង្វិលក្រេឌីតចូលគណនីអ្នកវិញដោយស្វ័យប្រវត្តិ។",
        ],
        paragraphsEn: [
          "Certain Studio AI tools consume credits per job. If a job fails due to a system error or is cancelled before completion, credits are automatically refunded to your account balance.",
        ],
      },
      {
        id: "service-availability",
        titleKm: "៤. ស្ថិរភាពសេវា និងការកែប្រែ",
        titleEn: "4. Service Availability & Updates",
        paragraphsKm: [
          "យើងអាចធ្វើបច្ចុប្បន្នភាពម៉ូដែល AI, ជួសជុលប្រព័ន្ធ ឬបិទ/បើកមុខងារមួយចំនួនជាបណ្តោះអាសន្នដើម្បីរក្សាគុណភាព និងសុវត្ថិភាពសេវាកម្ម។",
        ],
        paragraphsEn: [
          "We may update AI models, perform scheduled maintenance, or temporarily pause specific features to preserve platform quality and security.",
        ],
      },
    ],
  },
  copyright: {
    slug: "copyright",
    icon: Copyright,
    badgeKm: "ផ្លូវច្បាប់ · សិទ្ធិអ្នកនិពន្ធ និងការយល់ព្រមសំឡេង",
    badgeEn: "Legal · Copyright & Voice Consent",
    titleKm: "គោលការណ៍សិទ្ធិអ្នកនិពន្ធ និងការយល់ព្រមសំឡេង",
    titleEn: "Copyright & Voice Consent Policy",
    summaryKm:
      "ការការពារសិទ្ធិសិល្បករ ការហាមឃាត់ការប្រើសំឡេងដោយគ្មានការអនុញ្ញាត និងនីតិវិធីស្នើដកមាតិកា (Takedown)។",
    summaryEn:
      "How MusicKH AI protects copyright holders, enforces voice-owner consent, and handles takedown notices.",
    updatedKm: "ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ៖ ធ្នូ ២០២៦",
    updatedEn: "Last updated: December 2026",
    articles: [
      {
        id: "voice-consent-rule",
        titleKm: "១. គោលការណ៍ការយល់ព្រមម្ចាស់សំឡេង (Mandatory Consent)",
        titleEn: "1. Mandatory Voice-Owner Consent",
        paragraphsKm: [
          "MusicKH AI តម្រូវឱ្យគ្រប់ម៉ូដែលសំឡេង RVC និងដំណើរការសំឡេងក្លូនទាំងអស់ត្រូវមានការយល់ព្រមច្បាស់លាស់ពីម្ចាស់សំឡេង។ ការប្រើប្រាស់សំឡេងតារាចម្រៀង ឬបុគ្គលសាធារណៈដោយគ្មានសិទ្ធិត្រូវបានហាមឃាត់ដាច់ខាត។",
        ],
        paragraphsEn: [
          "MusicKH AI requires explicit authorization from the voice owner for all RVC voice models and cloning workflows. Unauthorized use of any artist's or public figure's voice is strictly prohibited.",
        ],
      },
      {
        id: "copyright-respect",
        titleKm: "២. ការគោរពកម្មសិទ្ធិបញ្ញា",
        titleEn: "2. Respect for Original Copyright",
        paragraphsKm: [
          "អ្នកប្រើប្រាស់ត្រូវធានាថាឯកសារអូឌីយ៉ូ ទំនុកច្រៀង ឬបទភ្លេងដែល Upload ចូល Studio ជាស្នាដៃផ្ទាល់ខ្លួន ឬមានសិទ្ធិអនុញ្ញាតត្រឹមត្រូវ។",
        ],
        paragraphsEn: [
          "Users must ensure that any audio files, lyrics, or musical recordings uploaded to Studio are either original works or used with proper licensing and rights.",
        ],
      },
      {
        id: "takedown-notice",
        titleKm: "៣. នីតិវិធីរាយការណ៍ការបំពាន (Takedown Notice)",
        titleEn: "3. Copyright & Voice Takedown Procedure",
        paragraphsKm: [
          "ប្រសិនបើអ្នកជាម្ចាស់សិទ្ធិ ឬម្ចាស់សំឡេង ហើយជឿថាមាតិកាណាមួយបំពានសិទ្ធិរបស់អ្នក សូមផ្ញើអ៊ីមែលមក support@rithratana.com ដោយភ្ជាប់ព័ត៌មានខាងក្រោម៖",
        ],
        paragraphsEn: [
          "If you are a rights holder or voice owner and believe content on MusicKH AI infringes your rights, send a notice to support@rithratana.com including:",
        ],
        bulletsKm: [
          "ឈ្មោះពេញ និងព័ត៌មានទំនាក់ទំនងរបស់ម្ចាស់សិទ្ធិ ឬតំណាងស្របច្បាប់។",
          "ការពិពណ៌នាអំពីស្នាដៃ ឬសំឡេងដែលត្រូវបានបំពាន និង URL ឬ Job/Model ID ពាក់ព័ន្ធ។",
          "សេចក្តីបញ្ជាក់ដោយស្មោះត្រង់ថាការប្រើប្រាស់នោះមិនមានការអនុញ្ញាតពីម្ចាស់សិទ្ធិទេ។",
        ],
        bulletsEn: [
          "Full name and contact details of the rights holder or authorized representative.",
          "Identification of the protected work or voice and the specific URL, model name, or ID.",
          "A good-faith statement that the disputed use is not authorized by the rights owner.",
        ],
      },
      {
        id: "enforcement",
        titleKm: "៤. វិធានការអនុវត្ត",
        titleEn: "4. Enforcement & Repeat Infringers",
        paragraphsKm: [
          "ក្រុមការងាររបស់យើងនឹងត្រួតពិនិត្យសំណើឱ្យបានឆាប់រហ័ស ដកមាតិកា ឬម៉ូដែលសំឡេងដែលបំពានចេញ និងផ្អាកគណនីដែលបំពានជាប្រចាំ។",
        ],
        paragraphsEn: [
          "Our team reviews verified notices promptly, removes infringing content or models, and suspends accounts that repeatedly violate copyright or voice-consent rules.",
        ],
      },
    ],
  },
};

const LEGAL_TABS: Array<{ slug: LegalDocSlug; km: string; en: string }> = [
  { slug: "privacy", km: "គោលការណ៍ឯកជនភាព", en: "Privacy Policy" },
  { slug: "terms", km: "លក្ខខណ្ឌប្រើប្រាស់", en: "Terms of Service" },
  { slug: "copyright", km: "សិទ្ធិអ្នកនិពន្ធ & សំឡេង", en: "Copyright & Voice Consent" },
];

export function LegalPageView({ slug }: { slug: LegalDocSlug }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const doc = LEGAL_DOCS[slug];
  const Icon = doc.icon;

  return (
    <PublicPageShell>
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-8 sm:pt-10 sm:pb-12 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Icon className="h-3.5 w-3.5 text-[#EC168C]" />
            <span>{isKm ? doc.badgeKm : doc.badgeEn}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm ? doc.titleKm : doc.titleEn}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm ? doc.summaryKm : doc.summaryEn}
          </p>

          <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Calendar className="h-3.5 w-3.5" />
            <span>{isKm ? doc.updatedKm : doc.updatedEn}</span>
          </div>

          {/* 3-Tab Switcher Across Legal Pages */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {LEGAL_TABS.map((tab) => {
              const active = tab.slug === slug;
              return (
                <Link
                  key={tab.slug}
                  href={`/${tab.slug}`}
                  className={`inline-flex h-9 items-center rounded-lg px-3.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#EC168C] text-white shadow-xs"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {isKm ? tab.km : tab.en}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Two-Column Legal Reading Layout */}
      <section className="grid gap-8 lg:grid-cols-12 items-start">
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
          <div className="studio-panel rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isKm ? "មាតិកា" : "Sections"}
            </div>
            <nav className="space-y-1">
              {doc.articles.map((art) => (
                <a
                  key={art.id}
                  href={`#${art.id}`}
                  className="block rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[#EC168C] transition"
                >
                  {isKm ? art.titleKm : art.titleEn}
                </a>
              ))}
            </nav>
          </div>

          <div className="studio-panel rounded-xl p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
              <FileCheck2 className="h-3.5 w-3.5 text-[#EC168C]" />
              <span>{isKm ? "ទំនាក់ទំនងផ្លូវច្បាប់" : "Legal Contact"}</span>
            </div>
            <p className="text-[11px] leading-5 text-[var(--text-secondary)]">
              {isKm
                ? "សម្រាប់សំណួរអំពីឯកជនភាព ឬសិទ្ធិអ្នកនិពន្ធ សូមទាក់ទងមក៖"
                : "For privacy, terms, or copyright inquiries, contact:"}
            </p>
            <a
              href="mailto:support@rithratana.com"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EC168C] hover:underline"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>support@rithratana.com</span>
            </a>
          </div>
        </aside>

        <div className="lg:col-span-9 space-y-5">
          {doc.articles.map((art) => {
            const paragraphs = isKm ? art.paragraphsKm : art.paragraphsEn;
            const bullets = isKm ? art.bulletsKm : art.bulletsEn;
            return (
              <article
                key={art.id}
                id={art.id}
                className="scroll-mt-28 studio-panel rounded-xl p-6 sm:p-8 space-y-4"
              >
                <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                  {isKm ? art.titleKm : art.titleEn}
                </h2>
                <div className="space-y-3 text-sm leading-7 text-[var(--text-secondary)]">
                  {paragraphs.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
                {bullets && bullets.length > 0 && (
                  <ul className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4 text-sm leading-6 text-[var(--text-secondary)]">
                    {bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2.5">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#EC168C]" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}

          {/* Bottom Legal Contact Card */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {isKm ? "មានសំណួរ ឬសំណើផ្នែកផ្លូវច្បាប់?" : "Questions or Legal Requests?"}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {isKm
                  ? "ផ្ញើសារមកកាន់ក្រុមការងារ MusicKH AI តាមអ៊ីមែល ឬទំព័រទាក់ទងជំនួយ។"
                  : "Reach our compliance and support team via email or the contact form."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href="mailto:support@rithratana.com"
                className="btn-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
              >
                <Mail className="h-3.5 w-3.5 text-[#EC168C]" />
                <span>support@rithratana.com</span>
              </a>
              <Link
                href="/help/contact"
                className="btn-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
              >
                <span>{isKm ? "ទាក់ទងជំនួយ" : "Contact Form"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}
