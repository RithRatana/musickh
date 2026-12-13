"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Headphones,
  LifeBuoy,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { PublicPageHeader } from "@/components/PublicPageHeader";
import { apiFetch } from "@/lib/api";
import { useI18n } from "@/i18n/I18nProvider";

const SUPPORT_TOPICS = [
  {
    id: "studio-tools",
    icon: Headphones,
    titleKm: "ការបង្កើតបទចម្រៀង និងបម្លែងសំឡេង",
    titleEn: "AI Music & Voice Conversion",
    descKm: "ជំនួយអំពីការបង្កើតបទ AI, ការបម្លែងសំឡេងច្រៀង, ការបំបែក Vocals និងគុណភាពអូឌីយ៉ូ។",
    descEn: "Guidance on AI song synthesis, singing voice conversion, vocal separation, and mastering.",
    category: "technical",
  },
  {
    id: "account-credits",
    icon: CreditCard,
    titleKm: "គណនី និងក្រេឌីតស្ទូឌីយោ",
    titleEn: "Account & Studio Credits",
    descKm: "សំណួរអំពីការចូលគណនី, ការប្រើប្រាស់ក្រេឌីត និងការគ្រប់គ្រងបណ្ណាល័យបទចម្រៀង។",
    descEn: "Questions about sign-in, studio credit usage, job queue status, and your song library.",
    category: "credits",
  },
  {
    id: "voice-rights",
    icon: ShieldCheck,
    titleKm: "សិទ្ធិសំឡេង និងសិទ្ធិអ្នកនិពន្ធ",
    titleEn: "Voice Rights & Copyright",
    descKm: "គោលការណ៍ការពារសិទ្ធិសំឡេងសិល្បករ, សំណើលុបមាតិកា និងការប្រើប្រាស់ស្នាដៃដើម។",
    descEn: "Authorized voice model licensing, takedown notices, and original composition guidelines.",
    category: "voice_rights",
  },
];

const QUICK_FAQS = [
  {
    id: "credits",
    qKm: "តើក្រេឌីតដំណើរការដូចម្តេចក្នុង MusicKH AI?",
    qEn: "How do studio credits work on MusicKH AI?",
    aKm: "រាល់គណនីថ្មីទទួលបានក្រេឌីតសាកល្បងសម្រាប់ប្រើប្រាស់មុខងារបង្កើតបទចម្រៀង AI, បម្លែងសំឡេង និងឧបករណ៍សំឡេង។ បើការងារណាមួយបរាជ័យ ប្រព័ន្ធនឹងមិនកាត់ក្រេឌីតឡើយ។",
    aEn: "New accounts receive starter studio credits to try AI music generation, voice conversion, and audio processing. If a render fails, credits are not consumed.",
  },
  {
    id: "formats",
    qKm: "តើគាំទ្រឯកសារសំឡេងប្រភេទណាខ្លះ?",
    qEn: "Which audio formats are supported for upload and export?",
    aKm: "អ្នកអាចបញ្ចូលឯកសារ MP3, WAV និង FLAC ហើយទាញយកលទ្ធផលជា MP3, WAV ឬ Stems (Vocals / Instrumental) តាមតម្រូវការ។",
    aEn: "You can upload MP3, WAV, and FLAC files and export mastered tracks or isolated Vocal/Instrumental stems in MP3 or WAV format.",
  },
  {
    id: "lyrics-suno",
    qKm: "តើអាចប្រើ Lyrics Studio បង្កើតទំនុកច្រៀងខ្មែរ និងអង់គ្លេសបានទេ?",
    qEn: "Can I write full Khmer and English songs in Lyrics Studio?",
    aKm: "បាន! Lyrics Studio គាំទ្រទាំងភាសាខ្មែរ និងអង់គ្លេស មានរចនាសម្ព័ន្ធ [Verse] [Chorus] [Bridge] ពេញលេញ ហើយអាចចម្លងទៅប្រើក្នុង AI Music Generator ឬ Suno ដោយចុចតែម្តង។",
    aEn: "Yes. Lyrics Studio supports both Khmer and English with complete [Verse], [Chorus], and [Bridge] structure, plus one-click copy for MusicKH AI or Suno.",
  },
  {
    id: "response-time",
    qKm: "តើក្រុមការងារឆ្លើយតបសំណើជំនួយក្នុងរយៈពេលប៉ុន្មាន?",
    qEn: "How fast does the support team respond?",
    aKm: "រាល់សំណើត្រូវបានកត់ត្រាជាមួយលេខ Ticket ភ្លាមៗ ហើយក្រុមការងារយើងឆ្លើយតបតាមអ៊ីមែលក្នុងរយៈពេល ២៤ ម៉ោងធ្វើការ។",
    aEn: "Every request receives a ticket reference immediately, and our support team replies via email within 24 business hours.",
  },
];

export function PublicSupportView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState("technical");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<string | null>("credits");

  const localizeHref = (href: string) => {
    if (!isKm || !href.startsWith("/")) return href;
    if (href === "/kh" || href.startsWith("/kh/")) return href;
    return href === "/" ? "/kh" : `/kh${href}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ticket_id: string }>("/support/contact", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          category,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      setTicketId(res.ticket_id);
      setSubject("");
      setMessage("");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : isKm
            ? "មិនអាចផ្ញើសំណើជំនួយបានទេ សូមសាកម្ដងទៀត"
            : "Unable to submit support request. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicPageShell>
      <PublicPageHeader
        eyebrow={isKm ? "ការគាំទ្រ MusicKH AI" : "MusicKH AI Support"}
        icon={<LifeBuoy className="h-3.5 w-3.5" />}
        title={isKm ? "យើងនៅទីនេះដើម្បីជួយអ្នក" : "Support Center"}
        subtitle={
          isKm
            ? "ផ្ញើសំណើជំនួយផ្ទាល់មកក្រុមការងារបច្ចេកទេស ឬស្វែងរកចម្លើយរហ័សអំពីការប្រើប្រាស់ MusicKH AI Studio។"
            : "Get direct help from our engineering and creator support team, or find quick answers about MusicKH AI Studio."
        }
      >
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a
            href="#support-form"
            className="inline-flex h-10 items-center gap-2 rounded-lg btn-primary px-5 text-xs font-semibold"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isKm ? "ផ្ញើសំណើជំនួយ" : "Submit a Request"}</span>
          </a>
          <a
            href="mailto:support@rithratana.com"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[#A855F7]/50 transition"
          >
            <Mail className="h-3.5 w-3.5 text-[#A855F7]" />
            <span>support@rithratana.com</span>
          </a>
        </div>
      </PublicPageHeader>

      {/* Topic Cards */}
      <section className="grid md:grid-cols-3 gap-4">
        {SUPPORT_TOPICS.map((topic) => {
          const Icon = topic.icon;
          const active = category === topic.category;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => {
                setCategory(topic.category);
                document.getElementById("support-form")?.scrollIntoView({ behavior: "smooth" });
              }}
              className={`text-left studio-panel rounded-xl p-5 flex flex-col gap-3 transition ${
                active
                  ? "border-[#A855F7]/60 ring-1 ring-[#A855F7]/20"
                  : "hover:border-[#A855F7]/40"
              }`}
            >
              <span className="h-10 w-10 rounded-lg bg-[#9333EA]/12 border border-[#A855F7]/25 text-[#C084FC] flex items-center justify-center">
                <Icon className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {isKm ? topic.titleKm : topic.titleEn}
                </h2>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {isKm ? topic.descKm : topic.descEn}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Main Split: Support Request Form + Direct Channels & Quick FAQ */}
      <section id="support-form" className="scroll-mt-28 grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 studio-panel rounded-xl p-6 sm:p-7 space-y-5"
        >
          <div className="space-y-1 border-b border-[var(--border-subtle)] pb-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {isKm ? "ផ្ញើសំណើជំនួយផ្ទាល់" : "Send a Support Request"}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {isKm
                ? "បំពេញព័ត៌មានខាងក្រោម ក្រុមការងារយើងនឹងពិនិត្យ និងឆ្លើយតបតាមអ៊ីមែលរបស់អ្នក។"
                : "Fill out the details below and our team will respond directly to your email."}
            </p>
          </div>

          {ticketId && (
            <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 p-4 flex items-center gap-2.5 text-xs text-[#6EE7B7]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {isKm
                  ? `បានផ្ញើសំណើជំនួយជោគជ័យ! លេខសម្គាល់របស់អ្នក៖ ${ticketId}`
                  : `Support request received! Reference ID: ${ticketId}`}
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/12 p-3.5 text-xs text-[#FDA4AF]"
            >
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pub-sup-name" className="block text-xs font-medium text-[var(--text-secondary)]">
                {isKm ? "ឈ្មោះ *" : "Your Name *"}
              </label>
              <input
                id="pub-sup-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isKm ? "ឈ្មោះពេញរបស់អ្នក" : "Enter your name"}
                className="w-full h-10 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[#A855F7]/35 focus:border-[#A855F7]/75 focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pub-sup-email" className="block text-xs font-medium text-[var(--text-secondary)]">
                {isKm ? "អ៊ីមែល *" : "Email Address *"}
              </label>
              <input
                id="pub-sup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[#A855F7]/35 focus:border-[#A855F7]/75 focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5 space-y-1.5">
              <label htmlFor="pub-sup-cat" className="block text-xs font-medium text-[var(--text-secondary)]">
                {isKm ? "ប្រភេទបញ្ហា" : "Category"}
              </label>
              <div className="relative">
                <select
                  id="pub-sup-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 appearance-none rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-3.5 pr-9 text-xs text-[var(--text-primary)] hover:border-[#A855F7]/35 focus:border-[#A855F7]/75 focus:outline-none transition-colors cursor-pointer"
                >
                  <option value="technical">{isKm ? "បច្ចេកទេស និងស្ទូឌីយោ" : "Technical & Studio"}</option>
                  <option value="credits">{isKm ? "គណនី និងក្រេឌីត" : "Account & Credits"}</option>
                  <option value="voice_rights">{isKm ? "សិទ្ធិសំឡេង & សិទ្ធិអ្នកនិពន្ធ" : "Voice Rights & Copyright"}</option>
                  <option value="general">{isKm ? "សំណួរទូទៅ" : "General Inquiry"}</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="sm:col-span-7 space-y-1.5">
              <label htmlFor="pub-sup-subject" className="block text-xs font-medium text-[var(--text-secondary)]">
                {isKm ? "ប្រធានបទ *" : "Subject *"}
              </label>
              <input
                id="pub-sup-subject"
                type="text"
                required
                minLength={3}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={isKm ? "សង្ខេបបញ្ហា ឬសំណួររបស់អ្នក" : "Brief summary of your question"}
                className="w-full h-10 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[#A855F7]/35 focus:border-[#A855F7]/75 focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pub-sup-msg" className="block text-xs font-medium text-[var(--text-secondary)]">
              {isKm ? "ព័ត៌មានលម្អិត *" : "Message *"}
            </label>
            <textarea
              id="pub-sup-msg"
              rows={5}
              required
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                isKm
                  ? "រៀបរាប់ព័ត៌មានលម្អិត ឬលេខ Job ID ដើម្បីឱ្យក្រុមការងារជួយដោះស្រាយបានលឿន..."
                  : "Describe your issue or include a Job ID so we can help you faster..."
              }
              className="w-full min-h-[132px] rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[#A855F7]/35 focus:border-[#A855F7]/75 focus:outline-none transition-colors resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5 text-[#A855F7]" />
              <span>{isKm ? "ឆ្លើយតបក្នុងរយៈពេល ២៤ ម៉ោង" : "Typical reply within 24 hours"}</span>
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-[9px] btn-primary px-5 text-xs font-semibold disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {submitting
                  ? isKm
                    ? "កំពុងផ្ញើ..."
                    : "Sending..."
                  : isKm
                    ? "ផ្ញើសំណើជំនួយ"
                    : "Send Request"}
              </span>
            </button>
          </div>
        </form>

        {/* Right: Quick FAQ + Useful Resources */}
        <div className="lg:col-span-5 space-y-4">
          <div className="studio-panel rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {isKm ? "សំណួរញឹកញាប់ (Quick FAQ)" : "Frequently Asked Questions"}
            </h2>
            <div className="divide-y divide-[var(--border-subtle)]">
              {QUICK_FAQS.map((item) => {
                const isOpen = openFaq === item.id;
                return (
                  <div key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : item.id)}
                      className="w-full flex items-center justify-between gap-3 text-left text-xs font-semibold text-[var(--text-primary)] hover:text-[#C084FC] transition"
                    >
                      <span>{isKm ? item.qKm : item.qEn}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${
                          isOpen ? "rotate-180 text-[#A855F7]" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-xs text-[var(--text-muted)] leading-relaxed">
                        {isKm ? item.aKm : item.aEn}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="studio-panel rounded-xl p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isKm ? "ធនធានបន្ថែម" : "Helpful Resources"}
            </h3>
            <div className="space-y-2">
              <Link
                href={localizeHref("/documentation")}
                className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[#A855F7]/50 transition"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#A855F7]" />
                  <span>{isKm ? "ឯកសារណែនាំស្ទូឌីយោ" : "Studio Documentation"}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </Link>
              <Link
                href={localizeHref("/ai-studio")}
                className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[#A855F7]/50 transition"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#A855F7]" />
                  <span>{isKm ? "ស្វែងយល់ពីឧបករណ៍ AI Studio" : "Explore AI Studio Tools"}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}
