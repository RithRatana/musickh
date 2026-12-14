"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  AudioWaveform,
  ChevronDown,
  Disc3,
  Menu,
  Mic2,
  Moon,
  Search,
  Sliders,
  Sparkles,
  Sun,
  Wand2,
  X,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { AuthModal, type AuthModalMode } from "@/components/auth/AuthModal/AuthModal";
import styles from "./LandingNavbar.module.css";

interface DropdownItem {
  id: string;
  labelKey?: string;
  labelKm: string;
  labelEn: string;
  descKm: string;
  descEn: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DropdownSection {
  id: string;
  titleKm: string;
  titleEn: string;
  items: DropdownItem[];
}

interface DropdownNavGroup {
  id: "ai-studio";
  basePath: string;
  labelKey?: string;
  labelKm: string;
  labelEn: string;
  sections: DropdownSection[];
  items: DropdownItem[];
}

interface DirectNavLink {
  id: string;
  labelKm: string;
  labelEn: string;
  href: string;
}

const DIRECT_NAV_LINKS: DirectNavLink[] = [
  { id: "features", labelKm: "មុខងារពិសេស", labelEn: "Features", href: "/features" },
  { id: "how-it-works", labelKm: "របៀបប្រើប្រាស់", labelEn: "How It Works", href: "/how-it-works" },
  { id: "support", labelKm: "ជំនួយ និងការគាំទ្រ", labelEn: "Support", href: "/support" },
];

const AI_STUDIO_SECTIONS: DropdownSection[] = [
  {
    id: "music-creation",
    titleKm: "បង្កើតតន្ត្រី AI",
    titleEn: "AI Music Creation",
    items: [
      {
        id: "song-generator",
        labelKm: "បង្កើតបទចម្រៀង",
        labelEn: "Song Generator",
        descKm: "បង្កើតបទចម្រៀងពេញលេញដោយម៉ាស៊ីន AI",
        descEn: "Full-song AI music synthesis with ACE-Step",
        href: "/ai-music-generator",
        icon: Sparkles,
      },
      {
        id: "instrumental-generator",
        labelKm: "បង្កើតភ្លេង",
        labelEn: "Instrumental Generator",
        descKm: "បង្កើតភ្លេងសុទ្ធសម្រាប់ចម្រៀង និងមាតិកាសំឡេង",
        descEn: "Generate backing music without lead vocals",
        href: "/instrumental-generator",
        icon: Disc3,
      },
      {
        id: "remix-extend",
        labelKm: "Remix និងបន្តបទចម្រៀង",
        labelEn: "Remix & Extend",
        descKm: "កែច្នៃ និងពង្រីកបទចម្រៀងក្នុង Music Studio",
        descEn: "Remix arrangements and extend songs in Music Studio",
        href: "/music-remix",
        icon: Wand2,
      },
    ],
  },
  {
    id: "voice-audio",
    titleKm: "សំឡេង និងអូឌីយ៉ូ",
    titleEn: "Voice & Audio",
    items: [
      {
        id: "voice-conversion",
        labelKm: "បម្លែងសំឡេង",
        labelEn: "Voice Conversion",
        descKm: "បម្លែងសំឡេងច្រៀងដោយប្រើគំរូសំឡេង AI",
        descEn: "Convert singing voices with authorized AI models",
        href: "/voice-conversion",
        icon: Mic2,
      },
      {
        id: "vocal-separation",
        labelKm: "បំបែកសំឡេងច្រៀង",
        labelEn: "Vocal Separation",
        descKm: "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធដោយ Demucs",
        descEn: "Extract clean vocals & instrumentals with Demucs",
        href: "/vocal-separation",
        icon: AudioWaveform,
      },
      {
        id: "ai-mixing-mastering",
        labelKm: "លាយ និង Mastering សំឡេង AI",
        labelEn: "AI Mixing & Mastering",
        descKm: "បង្កើនគុណភាពសំឡេង សម្អាត និងធ្វើ Normalization",
        descEn: "Noise reduction, vocal cleanup, and loudness mastering",
        href: "/audio-enhancer",
        icon: Sliders,
      },
    ],
  },
];

const DROPDOWN_GROUPS: Record<DropdownNavGroup["id"], DropdownNavGroup> = {
  "ai-studio": {
    id: "ai-studio",
    basePath: "/ai-studio",
    labelKm: "ស្ទូឌីយូ",
    labelEn: "Studio",
    sections: AI_STUDIO_SECTIONS,
    items: AI_STUDIO_SECTIONS.flatMap((section) => section.items),
  },
};

export function LandingNavbar() {
  const { locale, setLocale, t } = useI18n();
  const { theme, setTheme } = useTheme();
  const [themeMounted, setThemeMounted] = useState(false);
  const pathname = usePathname() || "/";
  const router = useRouter();
  const isKm = locale === "km";
  const isDark = themeMounted && theme === "dark";

  useEffect(() => {
    setThemeMounted(true);
  }, []);

  const [openDropdown, setOpenDropdown] = useState<DropdownNavGroup["id"] | null>(null);
  const normalizedPathname = pathname === "/kh" ? "/" : pathname.replace(/^\/kh(?=\/)/, "") || "/";
  const localizeHref = (href: string) => {
    if (!isKm || !href.startsWith("/")) return href;
    if (href === "/kh" || href.startsWith("/kh/") || href.startsWith("/kh#")) return href;
    if (href.startsWith("/#")) return `/kh${href.slice(1)}`;
    return href === "/" ? "/kh" : `/kh${href}`;
  };

  const handleToggleLocale = () => {
    setOpenDropdown(null);
    const nextLocale = isKm ? "en" : "km";
    setLocale(nextLocale);
    if (typeof window !== "undefined") {
      const normalized = pathname === "/kh" ? "/" : pathname.replace(/^\/kh(?=\/)/, "") || "/";
      const targetPath =
        nextLocale === "km"
          ? normalized === "/"
            ? "/kh"
            : `/kh${normalized}`
          : normalized;
      const suffix = `${window.location.search}${window.location.hash}`;
      window.history.replaceState(null, "", `${targetPath}${suffix}`);
    }
  };

  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<DropdownNavGroup["id"] | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>(null);

  const headerRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dropdownTimerRef = useRef<number | null>(null);

  const openMenu = (id: DropdownNavGroup["id"]) => {
    if (dropdownTimerRef.current !== null) {
      window.clearTimeout(dropdownTimerRef.current);
      dropdownTimerRef.current = null;
    }
    setOpenDropdown(id);
  };

  const scheduleCloseMenu = () => {
    if (dropdownTimerRef.current !== null) {
      window.clearTimeout(dropdownTimerRef.current);
    }
    dropdownTimerRef.current = window.setTimeout(() => {
      setOpenDropdown(null);
      dropdownTimerRef.current = null;
    }, 120);
  };

  useEffect(() => {
    if (!searchOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPadding = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.paddingRight = prevBodyPadding;
    };
  }, [searchOpen]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdown(null);
        setSearchOpen(false);
        setMobileOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpenDropdown(null);
        setSearchOpen((prev) => !prev);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 10);
    } else {
      setSearchQuery("");
    }
  }, [searchOpen]);

  const searchableItems = useMemo(() => {
    const directPages = [
      {
        id: "page-home",
        labelKm: "ទំព័រដើម",
        labelEn: "Home",
        descKm: "ទំព័រដើម MusicKH AI",
        descEn: "MusicKH AI Homepage",
        href: "/",
        icon: Sparkles,
        groupEn: "Page",
        groupKm: "ទំព័រ",
      },
      {
        id: "page-features",
        labelKm: "មុខងារ",
        labelEn: "Features",
        descKm: "មុខងារទាំងអស់របស់ MusicKH AI",
        descEn: "All MusicKH AI platform capabilities",
        href: "/features",
        icon: Disc3,
        groupEn: "Page",
        groupKm: "ទំព័រ",
      },
    ];
    const groupItems = Object.values(DROPDOWN_GROUPS).flatMap((group) =>
      group.items.map((item) => ({
        ...item,
        groupEn: group.labelEn,
        groupKm: group.labelKm,
      }))
    );
    return [...directPages, ...groupItems];
  }, []);

  const filteredSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchableItems.slice(0, 8);
    return searchableItems.filter(
      (item) =>
        item.labelEn.toLowerCase().includes(q) ||
        item.labelKm.toLowerCase().includes(q) ||
        item.descEn.toLowerCase().includes(q) ||
        item.descKm.toLowerCase().includes(q) ||
        item.groupEn.toLowerCase().includes(q) ||
        item.groupKm.toLowerCase().includes(q)
    );
  }, [searchQuery, searchableItems]);

  const renderDesktopDropdown = (group: DropdownNavGroup) => {
    const isOpen = openDropdown === group.id;
    const isActive =
      normalizedPathname === "/ai-studio" ||
      normalizedPathname === group.basePath ||
      normalizedPathname.startsWith(`${group.basePath}/`) ||
      group.items.some(
        (item) => normalizedPathname === item.href || normalizedPathname.startsWith(`${item.href}/`)
      );
    const menuId = `nav-menu-${group.id}`;
    const groupLabel = group.labelKey ? t(group.labelKey) : isKm ? group.labelKm : group.labelEn;

    return (
      <div
        key={group.id}
        className="relative flex h-full items-center"
        onMouseEnter={() => openMenu(group.id)}
        onMouseLeave={scheduleCloseMenu}
      >
        <button
          type="button"
          onClick={() => setOpenDropdown(isOpen ? null : group.id)}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          aria-controls={menuId}
          className={`${styles.navLink} ${isOpen || isActive ? styles.navLinkActive : ""}`}
        >
          <span>{groupLabel}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 opacity-70 transition-transform duration-150 ${
              isOpen ? "rotate-180 opacity-100" : ""
            }`}
          />
          {isActive && <span className={styles.activeIndicator} />}
        </button>

        {isOpen && (
          <div className="absolute left-0 top-full pt-2 z-50">
            <div
              id={menuId}
              role="menu"
              aria-label={groupLabel}
              data-open="true"
              className={`${styles.linearDropdown} w-[640px] max-w-[calc(100vw-2rem)]`}
            >
              <div className={styles.linearGrid}>
                {group.sections.map((section) => (
                  <div key={section.id} className={styles.linearCol}>
                    <div className={styles.linearSectionTitle}>
                      {isKm ? section.titleKm : section.titleEn}
                    </div>
                    <div className="space-y-0.5">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const itemLabel = item.labelKey
                          ? t(item.labelKey)
                          : isKm
                          ? item.labelKm
                          : item.labelEn;
                        const itemDesc = isKm ? item.descKm : item.descEn;
                        return (
                          <Link
                            key={item.id}
                            href={localizeHref(item.href)}
                            role="menuitem"
                            title={`${itemLabel} — ${itemDesc}`}
                            onClick={() => setOpenDropdown(null)}
                            className={styles.linearItem}
                          >
                            <span className={styles.linearIconBox}>
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className={styles.linearItemTitle}>{itemLabel}</span>
                              <span className={styles.linearItemDesc}>{itemDesc}</span>
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className={styles.linearFooter}>
                <span className={styles.linearFooterCaption}>
                  {isKm
                    ? "MusicKH AI Studio — ឧបករណ៍ផលិតតន្ត្រី និងសំឡេង AI ផ្លូវការ"
                    : "MusicKH AI Studio — Official AI music & voice tools"}
                </span>
                <Link
                  href={localizeHref("/ai-studio")}
                  onClick={() => setOpenDropdown(null)}
                  className={`${styles.linearFooterLink} group`}
                >
                  <span>{isKm ? "មើលស្ទូឌីយោទាំងអស់" : "Explore Studio"}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <header ref={headerRef} className={`fixed top-0 inset-x-0 z-40 ${styles.navRoot}`}>
        <div className={`site-container ${styles.navInner}`}>
          {/* LEFT: Official Logo + Primary Navigation */}
          <div className={styles.leftGroup}>
            <Link
              href={localizeHref("/")}
              onClick={() => setOpenDropdown(null)}
              className="flex items-center shrink-0 translate-y-[3px]"
              aria-label="MusicKH AI"
            >
              <Image
                src="/logo-brand.png"
                alt="MusicKH AI"
                width={212}
                height={132}
                className="h-10 sm:h-11 w-auto object-contain select-none shrink-0 dark:mix-blend-screen"
                priority
              />
            </Link>

            <nav className={styles.desktopNav} aria-label="Main navigation">
              <Link
                href={localizeHref("/")}
                onClick={() => setOpenDropdown(null)}
                className={`${styles.navLink} ${normalizedPathname === "/" ? styles.navLinkActive : ""}`}
              >
                <span>{isKm ? "ទំព័រដើម" : "Home"}</span>
                {normalizedPathname === "/" && <span className={styles.activeIndicator} />}
              </Link>

              {renderDesktopDropdown(DROPDOWN_GROUPS["ai-studio"])}

              {DIRECT_NAV_LINKS.map((item) => {
                const isActive =
                  normalizedPathname === item.href || normalizedPathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.id}
                    href={localizeHref(item.href)}
                    onClick={() => setOpenDropdown(null)}
                    className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
                  >
                    <span>{isKm ? item.labelKm : item.labelEn}</span>
                    {isActive && <span className={styles.activeIndicator} />}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* RIGHT: Clean minimal controls — Search | Theme | Language | Log In | Get Started */}
          <div className={styles.rightGroup}>
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                setSearchOpen(true);
              }}
              aria-label={isKm ? "ស្វែងរក" : "Search"}
              title={isKm ? "ស្វែងរក (⌘K)" : "Search (⌘K)"}
              className={styles.ghostIconBtn}
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              title={
                isDark
                  ? isKm
                    ? "ប្ដូរទៅផ្ទៃភ្លឺ"
                    : "Switch to Light Mode"
                  : isKm
                  ? "ប្ដូរទៅផ្ទៃងងឹត"
                  : "Switch to Dark Mode"
              }
              aria-label={isDark ? (isKm ? "ប្ដូរទៅផ្ទៃភ្លឺ" : "Switch to light mode") : (isKm ? "ប្ដូរទៅផ្ទៃងងឹត" : "Switch to dark mode")}
              className={styles.ghostIconBtn}
            >
              {isDark ? <Sun className="h-4 w-4 text-[#C4B5FD]" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={handleToggleLocale}
              title={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
              aria-label={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
              className={`${styles.localeBtn} active:!transform-none`}
            >
              {isKm ? (
                <svg className="h-3.5 w-5 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                  <rect width="24" height="16" fill="#032EA1" />
                  <rect y="4" width="24" height="8" fill="#E00025" />
                  <path
                    fill="#FFFFFF"
                    d="M7.6 10.8H16.4V10.0H15.6V9.1H14.5V7.4L13.9 6.3L13.3 7.4V8.8H12.8V6.5L12 5.1L11.2 6.5V8.8H10.7V7.4L10.1 6.3L9.5 7.4V9.1H8.4V10.0H7.6Z"
                  />
                </svg>
              ) : (
                <svg className="h-3.5 w-5 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                  <rect width="24" height="16" fill="#012169" />
                  <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
                  <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
                  <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
                  <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
                </svg>
              )}
            </button>

            <span className={styles.divider} aria-hidden="true" />

            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                setAuthModalMode("login");
              }}
              className={styles.loginBtn}
            >
              {t("nav.login")}
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                setAuthModalMode("register");
              }}
              className={styles.ctaBtn}
            >
              {t("nav.register")}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={isKm ? "បើកម៉ឺនុយ" : "Open menu"}
              aria-expanded={mobileOpen}
              className={styles.mobileMenuBtn}
            >
              {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Accessible Accordion Drawer */}
        <div className="lg:hidden">
          <div
            aria-hidden={!mobileOpen}
            data-open={mobileOpen ? "true" : "false"}
            className={`accordion-grid bg-white ${
              mobileOpen ? "border-t border-[#E5E7EB]" : "pointer-events-none"
            }`}
          >
            <div>
              <div className="max-h-[calc(100dvh-64px)] overflow-y-auto studio-scroll">
                <div className="site-container py-3 space-y-1">
                  <Link
                    href={localizeHref("/")}
                    tabIndex={mobileOpen ? 0 : -1}
                    onClick={() => setMobileOpen(false)}
                    className={`block px-2 py-2 text-sm font-semibold ${
                      normalizedPathname === "/" ? "text-[#A855F7]" : "text-[#171717]"
                    }`}
                  >
                    {t("nav.home")}
                  </Link>

                  {(["ai-studio"] as const).map((groupId) => {
                    const group = DROPDOWN_GROUPS[groupId];
                    const expanded = mobileExpanded === groupId;
                    return (
                      <div key={groupId} className="border-t border-[#E5E7EB] pt-1">
                        <button
                          type="button"
                          tabIndex={mobileOpen ? 0 : -1}
                          onClick={() => setMobileExpanded(expanded ? null : groupId)}
                          aria-expanded={expanded}
                          className="w-full flex items-center justify-between px-2 py-2 text-sm font-semibold text-[#171717]"
                        >
                          <span>{group.labelKey ? t(group.labelKey) : isKm ? group.labelKm : group.labelEn}</span>
                          <ChevronDown
                            className={`h-4 w-4 text-[#737373] transition-transform duration-150 ease-out ${
                              expanded ? "rotate-180 text-[#A855F7]" : ""
                            }`}
                          />
                        </button>
                        <div
                          data-open={expanded ? "true" : "false"}
                          aria-hidden={!expanded}
                          className="accordion-grid"
                        >
                          <div className="pl-1 pb-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1">
                            {group.items.map((item) => {
                              const Icon = item.icon;
                              return (
                                <Link
                                  key={`mob-${item.id}`}
                                  href={localizeHref(item.href)}
                                  tabIndex={mobileOpen && expanded ? 0 : -1}
                                  onClick={() => setMobileOpen(false)}
                                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-[#737373] hover:bg-[#F5F5F5] hover:text-[#171717] transition-colors duration-150"
                                >
                                  <Icon className="h-4 w-4 text-[#A855F7] shrink-0" />
                                  <span className="truncate">
                                    {item.labelKey ? t(item.labelKey) : isKm ? item.labelKm : item.labelEn}
                                  </span>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {DIRECT_NAV_LINKS.map((item) => (
                    <Link
                      key={`mob-${item.id}`}
                      href={localizeHref(item.href)}
                      tabIndex={mobileOpen ? 0 : -1}
                      onClick={() => setMobileOpen(false)}
                      className={`block border-t border-[#E5E7EB] px-2 py-2 text-sm font-semibold ${
                        normalizedPathname === item.href ? "text-[#A855F7]" : "text-[#171717]"
                      }`}
                    >
                      {isKm ? item.labelKm : item.labelEn}
                    </Link>
                  ))}

                  <div className="pt-2.5 flex items-center gap-2 border-t border-[#E5E7EB]">
                    <button
                      type="button"
                      tabIndex={mobileOpen ? 0 : -1}
                      onClick={() => {
                        setMobileOpen(false);
                        handleToggleLocale();
                      }}
                      className="flex-1 inline-flex min-h-[38px] items-center justify-center gap-2 rounded-[8px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#171717] hover:bg-[#F5F5F5] transition"
                    >
                      {isKm ? (
                        <svg className="h-3.5 w-5 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                          <rect width="24" height="16" fill="#032EA1" />
                          <rect y="4" width="24" height="8" fill="#E00025" />
                          <path
                            fill="#FFFFFF"
                            d="M7.6 10.8H16.4V10.0H15.6V9.1H14.5V7.4L13.9 6.3L13.3 7.4V8.8H12.8V6.5L12 5.1L11.2 6.5V8.8H10.7V7.4L10.1 6.3L9.5 7.4V9.1H8.4V10.0H7.6Z"
                          />
                        </svg>
                      ) : (
                        <svg className="h-3.5 w-5 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                          <rect width="24" height="16" fill="#012169" />
                          <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
                          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
                          <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
                          <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
                        </svg>
                      )}
                      <span>{isKm ? "ភាសាខ្មែរ" : "English"}</span>
                    </button>
                    <button
                      type="button"
                      tabIndex={mobileOpen ? 0 : -1}
                      onClick={() => setTheme(isDark ? "light" : "dark")}
                      className="inline-flex min-h-[38px] w-10 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-white text-[#525252] hover:bg-[#F5F5F5] transition"
                      aria-label={isDark ? (isKm ? "ប្ដូរទៅផ្ទៃភ្លឺ" : "Switch to light mode") : (isKm ? "ប្ដូរទៅផ្ទៃងងឹត" : "Switch to dark mode")}
                    >
                      {isDark ? <Sun className="h-4 w-4 text-[#C4B5FD]" /> : <Moon className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="pt-2.5 flex flex-col sm:flex-row gap-2 border-t border-[#E5E7EB]">
                    <button
                      type="button"
                      tabIndex={mobileOpen ? 0 : -1}
                      onClick={() => {
                        setMobileOpen(false);
                        setAuthModalMode("login");
                      }}
                      className="flex-1 inline-flex min-h-[40px] items-center justify-center rounded-[8px] btn-secondary text-sm font-medium"
                    >
                      {t("nav.login")}
                    </button>
                    <button
                      type="button"
                      tabIndex={mobileOpen ? 0 : -1}
                      onClick={() => {
                        setMobileOpen(false);
                        setAuthModalMode("register");
                      }}
                      className="flex-1 inline-flex min-h-[40px] items-center justify-center rounded-[8px] btn-primary text-sm font-semibold"
                    >
                      {t("nav.register")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Quick Search Modal */}
      {searchOpen && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm px-4 pt-[11vh] pb-6 overscroll-contain overflow-hidden"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isKm ? "ស្វែងរករហ័ស" : "Quick search"}
            className="modal-panel w-full max-w-xl rounded-xl border border-[#E5E7EB] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.22)] overflow-hidden flex flex-col max-h-[78vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 h-12 border-b border-[#E5E7EB] shrink-0">
              <Search className="h-4 w-4 text-[#737373] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isKm
                    ? "ស្វែងរកតន្ត្រី AI, ស្ទូឌីយោសំឡេង, ឧបករណ៍សំឡេង, ជំនួយ..."
                    : "Search AI Music, Voice Studio, Audio Tools, Help..."
                }
                className="flex-1 bg-transparent text-sm text-[#171717] placeholder:text-[#A1A1AA] outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-lg p-1.5 text-[#737373] hover:text-[#171717] hover:bg-[#F5F5F5] transition"
                aria-label={isKm ? "បិទការស្វែងរក" : "Close search"}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 max-h-[min(60vh,390px)] overflow-y-auto overscroll-contain studio-scroll p-2 space-y-0.5">
              {filteredSearch.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#737373]">
                  {isKm ? "រកមិនឃើញលទ្ធផលដែលត្រូវគ្នាទេ" : "No matching pages found"}
                </div>
              ) : (
                filteredSearch.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={`search-${item.id}`}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        router.push(localizeHref(item.href));
                      }}
                      className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-[#F5F5F5] transition-colors group"
                    >
                      <span className="h-9 w-9 rounded-lg bg-[#FAFAFA] border border-[#E5E7EB] text-[#171717] group-hover:text-[#9333EA] group-hover:border-[#9333EA]/30 flex items-center justify-center shrink-0 transition-colors">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[#171717] group-hover:text-[#9333EA] truncate transition-colors">
                          {isKm ? item.labelKm : item.labelEn}
                        </span>
                        <span className="block text-xs text-[#737373] truncate mt-0.5">
                          {isKm ? item.descKm : item.descEn}
                        </span>
                      </span>
                      <span className="rounded-md bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 text-xs font-medium text-[#737373] shrink-0">
                        {isKm ? item.groupKm : item.groupEn}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <AuthModal
        mode={authModalMode}
        onClose={() => setAuthModalMode(null)}
        onSwitchMode={(nextMode) => setAuthModalMode(nextMode)}
      />
    </>
  );
}
