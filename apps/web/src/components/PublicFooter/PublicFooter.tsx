"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUp, ChevronDown, Mail } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { usePublicPricingEnabled } from "@/lib/use-public-pricing";
import styles from "./PublicFooter.module.css";

interface FooterLinkItem {
  id: string;
  labelKey?: string;
  labelKm?: string;
  labelEn?: string;
  href: string;
}

interface FooterColumn {
  id: string;
  titleKm: string;
  titleEn: string;
  items: FooterLinkItem[];
}

const STUDIO_LINKS: FooterLinkItem[] = [
  { id: "ai-music-generator", labelKm: "បង្កើតបទចម្រៀង AI", labelEn: "AI Music Generator", href: "/ai-music-generator" },
  { id: "voice-conversion", labelKm: "បម្លែងសំឡេង", labelEn: "Voice Conversion", href: "/voice-conversion" },
  { id: "vocal-separation", labelKm: "បំបែកសំឡេងច្រៀង", labelEn: "Vocal Separation", href: "/vocal-separation" },
  { id: "audio-enhancer", labelKm: "កែលម្អគុណភាពសំឡេង", labelEn: "Audio Enhancer", href: "/audio-enhancer" },
  { id: "instrumental-generator", labelKm: "បង្កើតភ្លេងសុទ្ធ", labelEn: "Instrumental Generator", href: "/instrumental-generator" },
];

const PLATFORM_LINKS: FooterLinkItem[] = [
  { id: "ai-studio", labelKm: "ស្ទូឌីយោទាំងអស់", labelEn: "AI Studio Overview", href: "/ai-studio" },
  { id: "features", labelKm: "មុខងារពិសេស", labelEn: "Features", href: "/features" },
  { id: "explore", labelKm: "ស្វែងរកស្ទីលតន្ត្រី", labelEn: "Explore Music", href: "/explore" },
  { id: "how-it-works", labelKm: "របៀបប្រើប្រាស់", labelEn: "How It Works", href: "/how-it-works" },
];

const SUPPORT_LINKS: FooterLinkItem[] = [
  { id: "pricing", labelKey: "footer.links.pricing", href: "/pricing" },
  { id: "support", labelKm: "មជ្ឈមណ្ឌលការគាំទ្រ", labelEn: "Support Center", href: "/support" },
  { id: "documentation", labelKm: "ឯកសារណែនាំ", labelEn: "Documentation", href: "/documentation" },
  { id: "faq", labelKm: "សំណួរញឹកញាប់ (FAQ)", labelEn: "FAQ", href: "/faq" },
];

const COMPANY_LEGAL_LINKS: FooterLinkItem[] = [
  { id: "about", labelKm: "អំពីពួកយើង", labelEn: "About Us", href: "/about" },
  { id: "privacy-policy", labelKey: "footer.links.privacyPolicy", href: "/privacy" },
  { id: "terms-of-service", labelKey: "footer.links.termsOfService", href: "/terms" },
  { id: "copyright-policy", labelKey: "footer.links.copyrightPolicy", href: "/copyright" },
];

export function PublicFooter() {
  const { locale, t } = useI18n();
  const isKm = locale === "km";
  const publicPricingEnabled = usePublicPricingEnabled();
  const [openMobileSection, setOpenMobileSection] = useState<string | null>(null);

  const visibleSupport = publicPricingEnabled
    ? SUPPORT_LINKS
    : SUPPORT_LINKS.filter((item) => item.id !== "pricing");

  const columns: FooterColumn[] = [
    { id: "studio", titleKm: "ស្ទូឌីយោ AI", titleEn: "AI Studio", items: STUDIO_LINKS },
    { id: "platform", titleKm: "វេទិកា", titleEn: "Platform", items: PLATFORM_LINKS },
    { id: "support", titleKm: "ជំនួយ និងការគាំទ្រ", titleEn: "Support", items: visibleSupport },
    { id: "company", titleKm: "ក្រុមហ៊ុន & ច្បាប់", titleEn: "Company", items: COMPANY_LEGAL_LINKS },
  ];

  const getItemLabel = (item: FooterLinkItem) => {
    if (item.labelKey) return t(item.labelKey);
    return isKm ? item.labelKm || "" : item.labelEn || "";
  };

  const toggleSection = (id: string) => {
    setOpenMobileSection((prev) => (prev === id ? null : id));
  };

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const localizeHref = (href: string) => {
    if (!isKm || !href.startsWith("/")) return href;
    if (href === "/kh" || href.startsWith("/kh/")) return href;
    return href === "/" ? "/kh" : `/kh${href}`;
  };

  return (
    <footer aria-label="MusicKH AI Footer" className={styles.footer}>
      <div className="site-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 py-14 sm:py-16">
          <div className="lg:col-span-4 space-y-4 lg:pr-8">
            <Link href={localizeHref("/")} className={styles.brandLink} aria-label="MusicKH AI">
              <Image
                src="/logo.png?v=3"
                alt="MusicKH AI"
                width={180}
                height={90}
                className="h-9 w-auto object-contain select-none dark:mix-blend-screen"
              />
            </Link>

            <p className="text-sm leading-6 text-[var(--text-secondary)] whitespace-pre-line">
              {t("footer.description")}
            </p>

            <a href="mailto:support@rithratana.com" className={styles.supportLink}>
              <Mail className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              <span>support@rithratana.com</span>
            </a>
          </div>

          <nav
            aria-label="Footer navigation"
            className="hidden lg:grid lg:col-span-8 lg:grid-cols-4 gap-8"
          >
            {columns.map((col) => (
              <div key={col.id} className="space-y-4">
                <h2
                  className={
                    isKm
                      ? "text-sm font-semibold text-[var(--text-primary)]"
                      : "text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]"
                  }
                >
                  {isKm ? col.titleKm : col.titleEn}
                </h2>
                <ul className="space-y-2.5">
                  {col.items.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={localizeHref(item.href)}
                        className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                      >
                        {getItemLabel(item)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <nav
            aria-label="Footer mobile navigation"
            className="lg:hidden divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]"
          >
            {columns.map((col) => {
              const expanded = openMobileSection === col.id;
              return (
                <div key={`mob-${col.id}`}>
                  <button
                    type="button"
                    onClick={() => toggleSection(col.id)}
                    aria-expanded={expanded}
                    aria-controls={`footer-panel-${col.id}`}
                    className="flex w-full min-h-[46px] items-center justify-between py-3 text-left text-sm font-semibold text-[var(--text-primary)]"
                  >
                    <span>{isKm ? col.titleKm : col.titleEn}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[var(--text-muted)] transition-transform duration-150 ${
                        expanded ? `rotate-180 ${styles.goldAccent}` : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {expanded && (
                    <ul id={`footer-panel-${col.id}`} className="pb-4 space-y-2">
                      {col.items.map((item) => (
                        <li key={`mob-${item.id}`}>
                          <Link
                            href={localizeHref(item.href)}
                            className="block py-1 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            {getItemLabel(item)}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[var(--border-subtle)] py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()} {t("footer.brandName")}. {t("footer.rightsReserved")}
          </p>

          <button
            type="button"
            onClick={handleScrollTop}
            aria-label={t("footer.backToTop")}
            className={styles.backToTopBtn}
          >
            <ArrowUp className={`h-3.5 w-3.5 shrink-0 ${styles.goldAccent}`} aria-hidden="true" />
            <span>{t("footer.backToTop")}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
