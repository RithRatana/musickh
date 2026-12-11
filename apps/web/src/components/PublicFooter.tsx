"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUp, ChevronDown, Mail } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { usePublicPricingEnabled } from "@/lib/use-public-pricing";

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

const PRODUCT_LINKS: FooterLinkItem[] = [
  { id: "ai-music-generator", labelKey: "navDropdown.create.aiMusicGenerator.label", href: "/ai-music-generator" },
  { id: "voice-conversion", labelKey: "navDropdown.voiceAudio.voiceConversion.label", href: "/voice-conversion" },
  { id: "vocal-separation", labelKey: "navDropdown.voiceAudio.vocalSeparation.label", href: "/vocal-separation" },
  { id: "audio-enhancer", labelKey: "navDropdown.voiceAudio.audioEnhancer.label", href: "/audio-enhancer" },
  { id: "voice-library", labelKey: "navDropdown.voiceAudio.voiceLibrary.label", href: "/voice-library" },
];

const DISCOVER_LINKS: FooterLinkItem[] = [
  { id: "explore-music", labelKey: "navDropdown.discover.exploreMusic.label", href: "/discover" },
  { id: "trending-creations", labelKey: "navDropdown.discover.trending.label", href: "/discover/trending" },
  { id: "featured-music", labelKey: "navDropdown.discover.featured.label", href: "/discover/featured" },
  { id: "community", labelKey: "navDropdown.discover.community.label", href: "/community" },
];

const RESOURCES_LINKS: FooterLinkItem[] = [
  { id: "pricing", labelKey: "footer.links.pricing", href: "/pricing" },
  { id: "documentation", labelKey: "navDropdown.resources.documentation.label", href: "/documentation" },
  { id: "tutorials", labelKey: "navDropdown.resources.tutorials.label", href: "/tutorials" },
  { id: "faq", labelKey: "navDropdown.resources.faq.label", href: "/faq" },
  { id: "contact", labelKm: "ទាក់ទងជំនួយ", labelEn: "Contact Support", href: "/help/contact" },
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

  const visibleResources = publicPricingEnabled
    ? RESOURCES_LINKS
    : RESOURCES_LINKS.filter((item) => item.id !== "pricing");

  const columns: FooterColumn[] = [
    { id: "product", titleKm: "ផលិតផល", titleEn: "Product", items: PRODUCT_LINKS },
    { id: "discover", titleKm: "ស្វែងយល់", titleEn: "Discover", items: DISCOVER_LINKS },
    { id: "resources", titleKm: "ធនធាន", titleEn: "Resources", items: visibleResources },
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
    <footer
      aria-label="MusicKH AI Footer"
      className="mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <div className="site-container">
        {/* Top Section: 4 cols Brand + 4 x 2 cols Links */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 py-14 sm:py-16">
          {/* Brand Info */}
          <div className="lg:col-span-4 space-y-4 lg:pr-8">
            <Link
              href={localizeHref("/")}
              className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC168C]/40"
              aria-label="MusicKH AI"
            >
              <Image
                src="/logo.png"
                alt="MusicKH AI"
                width={180}
                height={90}
                className="h-9 w-auto object-contain select-none"
              />
            </Link>

            <p className="text-sm leading-6 text-[var(--text-secondary)] max-w-xs">
              {t("footer.description")}
            </p>

            <a
              href="mailto:support@rithratana.com"
              className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[#EC168C] transition-colors"
            >
              <Mail className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              <span>support@rithratana.com</span>
            </a>
          </div>

          {/* Desktop 4 Equal Columns */}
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

          {/* Mobile Accordion Navigation */}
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
                        expanded ? "rotate-180 text-[#EC168C]" : ""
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

        {/* Clean Bottom Bar */}
        <div className="border-t border-[var(--border-subtle)] py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()} {t("footer.brandName")}. {t("footer.rightsReserved")}
          </p>

          {/* Scroll to Top Button */}
          <button
            type="button"
            onClick={handleScrollTop}
            aria-label={t("footer.backToTop")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[#EC168C]/40 hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC168C]/40 transition-colors"
          >
            <ArrowUp className="h-3.5 w-3.5 text-[#EC168C] shrink-0" aria-hidden="true" />
            <span>{t("footer.backToTop")}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
