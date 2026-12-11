"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Headphones,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  Send,
  Wrench,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

type InquiryType =
  | "general_support"
  | "technical_support"
  | "account_login"
  | "ai_music_generation"
  | "voice_conversion"
  | "billing_payments"
  | "feedback_suggestions"
  | "business_inquiries"
  | "other";

interface FieldErrors {
  fullName?: string;
  email?: string;
  subject?: string;
  message?: string;
  privacyConsent?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactSupportView() {
  const { locale, t } = useI18n();
  const formSectionRef = useRef<HTMLElement | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [inquiryType, setInquiryType] = useState<InquiryType>("general_support");
  const [message, setMessage] = useState("");
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const supportCards: {
    id: InquiryType;
    titleKey: string;
    descKey: string;
    icon: React.ComponentType<{ className?: string }>;
    accent?: "pink" | "cyan";
  }[] = [
    {
      id: "general_support",
      titleKey: "contact.cardGeneralTitle",
      descKey: "contact.cardGeneralDesc",
      icon: Headphones,
      accent: "pink",
    },
    {
      id: "technical_support",
      titleKey: "contact.cardTechnicalTitle",
      descKey: "contact.cardTechnicalDesc",
      icon: Wrench,
      accent: "cyan",
    },
    {
      id: "feedback_suggestions",
      titleKey: "contact.cardFeedbackTitle",
      descKey: "contact.cardFeedbackDesc",
      icon: MessageSquarePlus,
      accent: "pink",
    },
    {
      id: "business_inquiries",
      titleKey: "contact.cardBusinessTitle",
      descKey: "contact.cardBusinessDesc",
      icon: Briefcase,
      accent: "pink",
    },
  ];

  const inquiryOptions: { value: InquiryType; labelKey: string }[] = [
    { value: "general_support", labelKey: "contact.inquiryGeneral" },
    { value: "technical_support", labelKey: "contact.inquiryTechnical" },
    { value: "account_login", labelKey: "contact.inquiryAccount" },
    { value: "ai_music_generation", labelKey: "contact.inquiryAiMusic" },
    { value: "voice_conversion", labelKey: "contact.inquiryVoice" },
    { value: "billing_payments", labelKey: "contact.inquiryBilling" },
    { value: "feedback_suggestions", labelKey: "contact.inquiryFeedback" },
    { value: "business_inquiries", labelKey: "contact.inquiryBusiness" },
    { value: "other", labelKey: "contact.inquiryOther" },
  ];

  const faqItems = [
    {
      q: t("contact.faq1Q"),
      a: t("contact.faq1A"),
      href: "/ai-music/create",
      linkLabel: t("contact.faq1Link"),
    },
    {
      q: t("contact.faq2Q"),
      a: t("contact.faq2A"),
      href: "/voice-studio/convert",
      linkLabel: t("contact.faq2Link"),
    },
    {
      q: t("contact.faq3Q"),
      a: t("contact.faq3A"),
      href: "/help/documentation",
      linkLabel: t("contact.faq3Link"),
    },
    {
      q: t("contact.faq4Q"),
      a: t("contact.faq4A"),
      href: "/library",
      linkLabel: t("contact.faq4Link"),
    },
    {
      q: t("contact.faq5Q"),
      a: t("contact.faq5A"),
      href: "/copyright",
      linkLabel: t("contact.faq5Link"),
    },
  ];

  const selectTopicAndScroll = (topic: InquiryType) => {
    setInquiryType(topic);
    setTicketId(null);
    setSubmitError(null);
    formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const validateForm = (): FieldErrors => {
    const next: FieldErrors = {};
    if (fullName.trim().length < 2) next.fullName = t("contact.errFullName");
    if (!EMAIL_RE.test(email.trim())) next.email = t("contact.errEmail");
    if (subject.trim().length < 3) next.subject = t("contact.errSubject");
    if (message.trim().length < 10) next.message = t("contact.errMessage");
    if (!privacyConsent) next.privacyConsent = t("contact.errConsent");
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const validationErrors = validateForm();
    setErrors(validationErrors);
    setSubmitError(null);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await apiFetch<{ ticket_id: string; status: string }>("/support/contact", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          subject: subject.trim(),
          inquiry_type: inquiryType,
          message: message.trim(),
          privacy_consent: privacyConsent,
          locale,
          website: websiteHoneypot,
        }),
      });
      setTicketId(res.ticket_id);
      setFullName("");
      setEmail("");
      setSubject("");
      setMessage("");
      setPrivacyConsent(false);
      setErrors({});
    } catch (err: unknown) {
      // Preserve form data on failure; never display a fake success message
      const msg = err instanceof Error ? err.message : "";
      setSubmitError(msg && !msg.startsWith("Failed to fetch") ? msg : t("contact.errSubmit"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "ជំនួយ", labelEn: "Help", href: "/help" },
        { labelKm: "ទាក់ទងជំនួយ", labelEn: "Contact Support" },
      ]}
    >
      {/* Subtle Ambient Pink Lighting */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[480px] hero-ambient-glow -z-10" />

      {/* SECTION 1: HERO */}
      <section className="max-w-3xl mx-auto text-center space-y-4 pt-2">
        <div className="inline-flex items-center gap-2 rounded-md border border-[#B026FF]/20 bg-[#B026FF]/12 px-3.5 py-1.5 text-xs font-semibold text-[#B026FF]">
          <span className="h-2 w-2 rounded-full bg-[#B026FF]" />
          <span>{t("contact.badge")}</span>
        </div>
        <h1 className="fluid-hero-title font-extrabold text-[#171717]">
          {t("contact.heroTitle")}
        </h1>
        <p className="fluid-body text-[#737373] max-w-2xl mx-auto">
          {t("contact.heroDescription")}
        </p>
      </section>

      {/* SECTION 2: CONTACT CATEGORY CARDS */}
      <section aria-labelledby="support-topics-heading" className="space-y-4">
        <h2
          id="support-topics-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[#737373] text-center"
        >
          {t("contact.cardsTitle")}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {supportCards.map((card) => {
            const Icon = card.icon;
            const selected = inquiryType === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => selectTopicAndScroll(card.id)}
                className={`card-hover text-left rounded-xl p-5 flex flex-col justify-between gap-4 border transition ${
                  selected
                    ? "glossy-surface border-[#B026FF]/40 ring-1 ring-[#B026FF]/20"
                    : "studio-panel"
                }`}
              >
                <div className="space-y-3">
                  <span
                    className={`h-10 w-10 rounded-xl border inline-flex items-center justify-center ${
                      card.accent === "cyan"
                        ? "bg-[#B026FF]/10 border-[#B026FF]/25 text-[#B026FF]"
                        : "bg-[#B026FF]/12 border-[#B026FF]/20 text-[#B026FF]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-sm sm:text-base text-[#171717]">
                      {t(card.titleKey)}
                    </h3>
                    <p className="text-xs text-[#737373] mt-1.5 leading-relaxed">
                      {t(card.descKey)}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B026FF]">
                  <span>{t("contact.cardAction")}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: CONTACT FORM */}
      <section
        id="contact-form"
        ref={formSectionRef}
        aria-labelledby="contact-form-heading"
        className="scroll-mt-24 max-w-3xl mx-auto w-full"
      >
        <div className="glossy-surface rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5 border-b border-[#E5E7EB] pb-5">
            <h2 id="contact-form-heading" className="text-xl sm:text-2xl font-bold text-[#171717]">
              {t("contact.formTitle")}
            </h2>
            <p className="text-sm text-[#737373]">{t("contact.formSubtitle")}</p>
          </div>

          {ticketId ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[#B026FF]/35 bg-[#B026FF]/12/70 p-6 text-center space-y-4"
            >
              <span className="h-12 w-12 rounded-full bg-[#B026FF]/12 text-[#B026FF] inline-flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-bold text-[#171717]">
                  {t("contact.successTitle")}
                </h3>
                <p className="text-sm text-[#737373]">{t("contact.successBody")}</p>
                <div className="inline-flex items-center rounded-lg border border-[#B026FF]/35 bg-white px-3.5 py-1.5 text-sm font-bold text-[#171717] tabular-nums">
                  {ticketId}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTicketId(null)}
                className="inline-flex h-10 items-center justify-center rounded-lg btn-secondary px-5 text-xs font-semibold"
              >
                {t("contact.successResetBtn")}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Honeypot anti-spam field */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteHoneypot}
                  onChange={(e) => setWebsiteHoneypot(e.target.value)}
                />
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-4 py-3 text-xs sm:text-sm text-[#FF2BD6] flex items-start gap-2.5"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-full-name"
                    className="block text-xs font-semibold text-[#171717] mb-1.5"
                  >
                    {t("contact.fullNameLabel")} <span className="text-[#B026FF]">*</span>
                  </label>
                  <input
                    id="contact-full-name"
                    name="full_name"
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (errors.fullName) setErrors((p) => ({ ...p, fullName: undefined }));
                    }}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? "err-full-name" : undefined}
                    placeholder={t("contact.fullNamePlaceholder")}
                    className="w-full h-11 rounded-lg studio-input px-3.5 text-sm"
                  />
                  {errors.fullName && (
                    <p id="err-full-name" className="mt-1 text-xs text-[#FF2BD6]">
                      {errors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-semibold text-[#171717] mb-1.5"
                  >
                    {t("contact.emailLabel")} <span className="text-[#B026FF]">*</span>
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                    }}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "err-email" : undefined}
                    placeholder={t("contact.emailPlaceholder")}
                    className="w-full h-11 rounded-lg studio-input px-3.5 text-sm"
                  />
                  {errors.email && (
                    <p id="err-email" className="mt-1 text-xs text-[#FF2BD6]">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-inquiry-type"
                    className="block text-xs font-semibold text-[#171717] mb-1.5"
                  >
                    {t("contact.inquiryTypeLabel")} <span className="text-[#B026FF]">*</span>
                  </label>
                  <select
                    id="contact-inquiry-type"
                    name="inquiry_type"
                    value={inquiryType}
                    onChange={(e) => setInquiryType(e.target.value as InquiryType)}
                    className="w-full h-11 rounded-lg studio-input px-3.5 text-sm"
                  >
                    {inquiryOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {t(opt.labelKey)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="contact-subject"
                    className="block text-xs font-semibold text-[#171717] mb-1.5"
                  >
                    {t("contact.subjectLabel")} <span className="text-[#B026FF]">*</span>
                  </label>
                  <input
                    id="contact-subject"
                    name="subject"
                    type="text"
                    required
                    maxLength={160}
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      if (errors.subject) setErrors((p) => ({ ...p, subject: undefined }));
                    }}
                    aria-invalid={Boolean(errors.subject)}
                    aria-describedby={errors.subject ? "err-subject" : undefined}
                    placeholder={t("contact.subjectPlaceholder")}
                    className="w-full h-11 rounded-lg studio-input px-3.5 text-sm"
                  />
                  {errors.subject && (
                    <p id="err-subject" className="mt-1 text-xs text-[#FF2BD6]">
                      {errors.subject}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-semibold text-[#171717]"
                  >
                    {t("contact.messageLabel")} <span className="text-[#B026FF]">*</span>
                  </label>
                  <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                    {message.length} / 3000
                  </span>
                </div>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  required
                  maxLength={3000}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (errors.message) setErrors((p) => ({ ...p, message: undefined }));
                  }}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? "err-message" : undefined}
                  placeholder={t("contact.messagePlaceholder")}
                  className="w-full rounded-lg studio-input px-3.5 py-3 text-sm leading-relaxed"
                />
                {errors.message && (
                  <p id="err-message" className="mt-1 text-xs text-[#FF2BD6]">
                    {errors.message}
                  </p>
                )}
              </div>

              <div>
                <label className="flex items-start gap-2.5 text-xs text-[#737373] cursor-pointer">
                  <input
                    id="contact-privacy-consent"
                    type="checkbox"
                    checked={privacyConsent}
                    onChange={(e) => {
                      setPrivacyConsent(e.target.checked);
                      if (errors.privacyConsent) {
                        setErrors((p) => ({ ...p, privacyConsent: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(errors.privacyConsent)}
                    aria-describedby={errors.privacyConsent ? "err-consent" : undefined}
                    className="mt-0.5 accent-[#B026FF]"
                  />
                  <span>
                    {t("contact.privacyPrefix")}{" "}
                    <Link href="/privacy" className="font-semibold text-[#B026FF] hover:underline">
                      {t("contact.privacyLink")}
                    </Link>{" "}
                    {t("contact.privacySuffix")}
                  </span>
                </label>
                {errors.privacyConsent && (
                  <p id="err-consent" className="mt-1 text-xs text-[#FF2BD6]">
                    {errors.privacyConsent}
                  </p>
                )}
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto min-w-[200px] h-11 rounded-lg btn-primary px-6 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-55"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{t("contact.submittingBtn")}</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>{t("contact.submitBtn")}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* SECTION 4: QUICK FAQ WITH VERIFIED HELP LINKS */}
      <section aria-labelledby="contact-faq-heading" className="max-w-3xl mx-auto w-full space-y-5">
        <div className="text-center space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#B026FF]">
            {t("contact.faqEyebrow")}
          </span>
          <h2 id="contact-faq-heading" className="fluid-h2 font-bold text-[#171717]">
            {t("contact.faqTitle")}
          </h2>
        </div>

        <div className="space-y-2.5">
          {faqItems.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={item.href + idx}
                className={`studio-panel rounded-xl transition ${
                  isOpen ? "border-[#B026FF]/40" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-semibold text-sm sm:text-base text-[#171717]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#737373] shrink-0 transition-transform duration-150 ${
                      isOpen ? "rotate-180 text-[#B026FF]" : ""
                    }`}
                  />
                </button>
                <div
                  data-open={isOpen ? "true" : "false"}
                  aria-hidden={!isOpen}
                  className="accordion-grid"
                >
                  <div>
                    <div className="px-5 pb-5 pt-3 border-t border-[#E5E7EB] space-y-3 text-sm text-[#737373] leading-relaxed">
                      <p>{item.a}</p>
                      <Link
                        href={item.href}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B026FF] hover:underline"
                      >
                        <span>{item.linkLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/help/documentation"
            className="inline-flex h-10 items-center gap-2 rounded-lg btn-secondary px-4 text-xs font-semibold"
          >
            <BookOpen className="h-4 w-4 text-[#B026FF]" />
            <span>{t("contact.faqDocsLink")}</span>
          </Link>
          <Link
            href="/help/faq"
            className="inline-flex h-10 items-center gap-2 rounded-lg btn-secondary px-4 text-xs font-semibold"
          >
            <HelpCircle className="h-4 w-4 text-[#B026FF]" />
            <span>{t("contact.faqAllLink")}</span>
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
}
