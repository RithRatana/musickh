"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  AudioWaveform,
  BookOpen,
  ChevronDown,
  Disc3,
  FileText,
  HelpCircle,
  Menu,
  Mic2,
  Moon,
  Music2,
  Scissors,
  Search,
  Sparkles,
  Sun,
  Users,
  Wand2,
  X,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { useStudioHref } from "@/lib/use-site-urls";
import { usePublicPricingEnabled } from "@/lib/use-public-pricing";
import { useI18n } from "@/i18n/I18nProvider";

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

interface DropdownNavGroup {
  id: "ai-music" | "voice-studio" | "audio-tools" | "discover" | "resources";
  basePath: string;
  labelKey?: string;
  labelKm: string;
  labelEn: string;
  items: DropdownItem[];
}

const DROPDOWN_GROUPS: Record<DropdownNavGroup["id"], DropdownNavGroup> = {
  "ai-music": {
    id: "ai-music",
    basePath: "/ai-music-generator",
    labelKey: "nav.create",
    labelKm: "បង្កើត",
    labelEn: "Create",
    items: [
      {
        id: "ai-music-generator",
        labelKey: "navDropdown.create.aiMusicGenerator.label",
        labelKm: "បង្កើតតន្ត្រី AI",
        labelEn: "AI Music Generator",
        descKm: "បង្កើតបទចម្រៀងពេញលេញដោយម៉ាស៊ីន ACE-Step",
        descEn: "Full-song AI music synthesis with ACE-Step",
        href: "/ai-music-generator",
        icon: Sparkles,
      },
      {
        id: "text-to-music",
        labelKey: "navDropdown.create.lyricsGenerator.label",
        labelKm: "បង្កើតទំនុកច្រៀង",
        labelEn: "Lyrics Generator",
        descKm: "សរសេរការពណ៌នាខ្លីៗ ដើម្បីផលិតបទចម្រៀង",
        descEn: "Turn sonic style prompts into original tracks",
        href: "/lyrics-generator",
        icon: FileText,
      },
      {
        id: "lyrics-to-song",
        labelKey: "navDropdown.create.instrumentalGenerator.label",
        labelKm: "បង្កើតតន្ត្រីឥតសំឡេងច្រៀង",
        labelEn: "Instrumental Generator",
        descKm: "បង្កើតភ្លេងសុទ្ធសម្រាប់ចម្រៀង និងមាតិកាសំឡេង",
        descEn: "Generate backing music without lead vocals",
        href: "/instrumental-generator",
        icon: Disc3,
      },
      {
        id: "instrumental-generator",
        labelKey: "navDropdown.create.songExtension.label",
        labelKm: "បន្តបទចម្រៀង",
        labelEn: "Song Extension",
        descKm: "បន្ត និងពង្រីកគំនិតបទចម្រៀងក្នុង Music Studio",
        descEn: "Continue and extend a song idea in Music Studio",
        href: "/song-extension",
        icon: Music2,
      },
      {
        id: "music-remix",
        labelKey: "navDropdown.create.musicRemix.label",
        labelKm: "កែច្នៃបទចម្រៀងឡើងវិញ",
        labelEn: "Music Remix",
        descKm: "បើក Music Studio ដើម្បីកែច្នៃ និងបង្កើតកំណែថ្មី",
        descEn: "Open Music Studio to create a new arrangement",
        href: "/music-remix",
        icon: Wand2,
      },
      {
        id: "music-cover-generator",
        labelKey: "navDropdown.create.musicCoverGenerator.label",
        labelKm: "បង្កើតបទចម្រៀង Cover",
        labelEn: "Music Cover Generator",
        descKm: "បើកស្ទូឌីយោសំឡេងសម្រាប់ដំណើរការ Cover ដែលមានការអនុញ្ញាត",
        descEn: "Open the authorized voice studio cover workflow",
        href: "/music-cover-generator",
        icon: Mic2,
      },
    ],
  },
  "voice-studio": {
    id: "voice-studio",
    basePath: "/voice-cloning",
    labelKey: "nav.voiceAudio",
    labelKm: "សំឡេង និងអូឌីយ៉ូ",
    labelEn: "Voice & Audio",
    items: [
      {
        id: "song-voice-converter",
        labelKey: "navDropdown.voiceAudio.voiceCloning.label",
        labelKm: "ក្លូនសំឡេង",
        labelEn: "Voice Cloning (TTS)",
        descKm: "បើក Voice Studio សម្រាប់ដំណើរការសំឡេងដែលមានការអនុញ្ញាត",
        descEn: "Open Voice Studio for authorized voice workflows",
        href: "/voice-cloning",
        icon: Wand2,
      },
      {
        id: "voice-models",
        labelKey: "navDropdown.voiceAudio.voiceConversion.label",
        labelKm: "បម្លែងសំឡេង",
        labelEn: "Voice Conversion (RVC)",
        descKm: "បម្លែងសំឡេងច្រៀងដោយប្រើគំរូ RVC ដែលមានការអនុញ្ញាត",
        descEn: "Convert singing voices with authorized RVC models",
        href: "/voice-conversion",
        icon: Mic2,
      },
      {
        id: "voice-conversion-guide",
        labelKey: "navDropdown.voiceAudio.textToSpeech.label",
        labelKm: "បម្លែងអត្ថបទទៅជាសំឡេង",
        labelEn: "Text to Speech",
        descKm: "បើក Voice Studio សម្រាប់ដំណើរការអត្ថបទទៅជាសំឡេង",
        descEn: "Open Voice Studio for text-to-speech workflows",
        href: "/text-to-speech",
        icon: FileText,
      },
      {
        id: "voice-library",
        labelKey: "navDropdown.voiceAudio.voiceLibrary.label",
        labelKm: "បណ្ណាល័យសំឡេង",
        labelEn: "Voice Library",
        descKm: "មើលគំរូសំឡេងដែលមានការអនុញ្ញាត",
        descEn: "Browse authorized studio voice models",
        href: "/voice-library",
        icon: Users,
      },
    ],
  },
  "audio-tools": {
    id: "audio-tools",
    basePath: "/vocal-separation",
    labelKey: "nav.audioTools",
    labelKm: "ឧបករណ៍សំឡេង",
    labelEn: "Audio Tools",
    items: [
      {
        id: "vocal-separator",
        labelKey: "navDropdown.voiceAudio.vocalSeparation.label",
        labelKm: "បំបែកសំឡេងច្រៀង",
        labelEn: "Vocal Separation",
        descKm: "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធដោយ Demucs",
        descEn: "Extract clean vocals & instrumentals with Demucs",
        href: "/vocal-separation",
        icon: AudioWaveform,
      },
      {
        id: "audio-enhancer",
        labelKey: "navDropdown.voiceAudio.stemSeparation.label",
        labelKm: "បំបែកសំឡេងជាផ្នែកៗ",
        labelEn: "Stem Separation",
        descKm: "បំបែកសំឡេងចម្រៀងទៅជា Vocals, Drums, Bass និង Other",
        descEn: "Split songs into vocals, drums, bass, and other stems",
        href: "/stem-separation",
        icon: AudioWaveform,
      },
      {
        id: "audio-editor",
        labelKey: "navDropdown.voiceAudio.audioEnhancer.label",
        labelKm: "បង្កើនគុណភាពសំឡេង",
        labelEn: "Audio Enhancer",
        descKm: "កាត់សំឡេងរំខាន សម្អាតសំឡេង និងធ្វើ Normalization",
        descEn: "Noise reduction, vocal cleanup, and loudness normalization",
        href: "/audio-enhancer",
        icon: Wand2,
      },
      {
        id: "lyrics-studio",
        labelKey: "navDropdown.voiceAudio.audioConverter.label",
        labelKm: "បម្លែងទម្រង់ឯកសារសំឡេង",
        labelEn: "Audio Converter",
        descKm: "បម្លែងឯកសារសំឡេងរវាង MP3, WAV, FLAC និង OGG",
        descEn: "Convert audio files between MP3, WAV, FLAC, and OGG",
        href: "/audio-converter",
        icon: Music2,
      },
      {
        id: "cover-art-studio",
        labelKey: "navDropdown.voiceAudio.audioTrimmer.label",
        labelKm: "កាត់តសំឡេង",
        labelEn: "Audio Trimmer",
        descKm: "កាត់ និងរៀបចំផ្នែកសំឡេងសម្រាប់ការកែត",
        descEn: "Trim and prepare audio sections for editing",
        href: "/audio-trimmer",
        icon: Scissors,
      },
    ],
  },
  discover: {
    id: "discover",
    basePath: "/discover",
    labelKey: "nav.discover",
    labelKm: "ស្វែងយល់",
    labelEn: "Discover",
    items: [
      {
        id: "discover-music",
        labelKey: "navDropdown.discover.exploreMusic.label",
        labelKm: "ស្វែងរកតន្ត្រី",
        labelEn: "Explore Music",
        descKm: "ស្វែងរកស្នាដៃ និងរចនាប័ទ្មតន្ត្រី",
        descEn: "Explore music and styles",
        href: "/discover",
        icon: Music2,
      },
      {
        id: "discover-trending",
        labelKey: "navDropdown.discover.trending.label",
        labelKm: "តន្ត្រីកំពុងពេញនិយម",
        labelEn: "Trending Creations",
        descKm: "មើលស្នាដៃដែលកំពុងពេញនិយម",
        descEn: "See what is trending",
        href: "/discover/trending",
        icon: Sparkles,
      },
      {
        id: "discover-featured",
        labelKey: "navDropdown.discover.featured.label",
        labelKm: "តន្ត្រីពិសេស",
        labelEn: "Featured Music",
        descKm: "ស្នាដៃដែលបានជ្រើសរើស",
        descEn: "Curated featured music",
        href: "/discover/featured",
        icon: Disc3,
      },
      {
        id: "community",
        labelKey: "navDropdown.discover.community.label",
        labelKm: "សហគមន៍",
        labelEn: "Community",
        descKm: "ស្វែងយល់អំពីសហគមន៍ MusicKH AI",
        descEn: "Explore the MusicKH AI community",
        href: "/community",
        icon: Users,
      },
    ],
  },
  resources: {
    id: "resources",
    basePath: "/help",
    labelKey: "nav.resources",
    labelKm: "ធនធាន",
    labelEn: "Resources",
    items: [
      { id: "help", labelKey: "navDropdown.resources.help.label", labelKm: "មជ្ឈមណ្ឌលជំនួយ", labelEn: "Help Center", descKm: "ទទួលជំនួយពី MusicKH AI", descEn: "Get help with MusicKH AI", href: "/help", icon: HelpCircle },
      { id: "tutorials", labelKey: "navDropdown.resources.tutorials.label", labelKm: "មេរៀន និងការណែនាំ", labelEn: "Tutorials & Guides", descKm: "រៀនប្រើឧបករណ៍ MusicKH AI", descEn: "Learn how to use MusicKH AI", href: "/tutorials", icon: BookOpen },
      { id: "faq", labelKey: "navDropdown.resources.faq.label", labelKm: "សំណួរញឹកញាប់", labelEn: "FAQ", descKm: "ចម្លើយសម្រាប់សំណួរទូទៅ", descEn: "Answers to common questions", href: "/faq", icon: HelpCircle },
      { id: "documentation", labelKey: "navDropdown.resources.documentation.label", labelKm: "ឯកសារណែនាំ", labelEn: "Documentation", descKm: "ឯកសារណែនាំលម្អិត", descEn: "Detailed product documentation", href: "/documentation", icon: FileText },
    ],
  },
};

export function LandingNavbar() {
  const { locale, setLocale, t } = useI18n();
  const { theme, setTheme } = useTheme();
  const [themeMounted, setThemeMounted] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const isKm = locale === "km";
  const studioLoginHref = useStudioHref("/login");
  const studioHomeHref = useStudioHref("/");
  const isDark = themeMounted && theme === "dark";

  useEffect(() => {
    setThemeMounted(true);
  }, []);

  const [openDropdown, setOpenDropdown] = useState<DropdownNavGroup["id"] | null>(null);
  const publicPricingEnabled = usePublicPricingEnabled();
  const normalizedPathname = pathname === "/kh" ? "/" : pathname.replace(/^\/kh(?=\/)/, "") || "/";
  const localizeHref = (href: string) => {
    if (!isKm || !href.startsWith("/")) return href;
    if (href === "/kh" || href.startsWith("/kh/")) return href;
    return href === "/" ? "/kh" : `/kh${href}`;
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<DropdownNavGroup["id"] | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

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
      setTimeout(() => searchInputRef.current?.focus(), 20);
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
        descKm: "MusicKH AI ទំព័រដើម",
        descEn: "MusicKH AI Homepage",
        href: "/",
        icon: Sparkles,
        groupEn: "Page",
        groupKm: "ទំព័រ",
      },
      {
        id: "page-explore",
        labelKm: "រុករកតន្ត្រី",
        labelEn: "Explore",
        descKm: "ស្វែងរកស្ទីលភ្លេងខ្មែរ និងគំរូស្ទូឌីយោ",
        descEn: "Discover Khmer AI music & studio demos",
        href: "/explore",
        icon: Music2,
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
    const isActive = normalizedPathname === group.basePath || normalizedPathname.startsWith(`${group.basePath}/`);
    const menuId = `nav-menu-${group.id}`;
    const groupLabel = group.labelKey ? t(group.labelKey) : isKm ? group.labelKm : group.labelEn;

    return (
      <div
        key={group.id}
        className="relative flex h-10 items-center"
        onMouseEnter={() => openMenu(group.id)}
        onMouseLeave={scheduleCloseMenu}
      >
        <button
          type="button"
          onClick={() => setOpenDropdown((prev) => (prev === group.id ? null : group.id))}
          onFocus={() => openMenu(group.id)}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          aria-controls={menuId}
          className={`relative inline-flex h-10 items-center gap-1.5 text-[13.5px] leading-none font-medium whitespace-nowrap transition-colors duration-150 ${
            isActive || isOpen
              ? "text-[#171717]"
              : "text-[#737373] hover:text-[#171717]"
          }`}
        >
          <span className="leading-none">{groupLabel}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ease-out ${
              isOpen ? "rotate-180 text-[#EC168C]" : "text-[#A1A1AA]"
            }`}
          />
          {isActive && (
            <span className="absolute bottom-0.5 left-0 right-0 h-[2px] rounded-full bg-[#EC168C]" />
          )}
        </button>

        {isOpen && (
          <div className="absolute left-0 top-full pt-2 z-50">
            <div
              id={menuId}
              role="menu"
              aria-label={groupLabel}
              data-open="true"
              className="popover-enter nav-dropdown w-72 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.08)] space-y-0.5"
            >
              {group.items.map((item, index) => {
                const Icon = item.icon;
                const itemLabel = item.labelKey ? t(item.labelKey) : isKm ? item.labelKm : item.labelEn;
                return (
                  <React.Fragment key={item.id}>
                    {group.id === "voice-studio" && index === 4 && (
                      <div className="border-t border-[#E5E7EB] px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                        {isKm ? "ដំណើរការអូឌីយ៉ូ" : "Audio Processing"}
                      </div>
                    )}
                    <Link
                      href={localizeHref(item.href)}
                      role="menuitem"
                      onClick={() => setOpenDropdown(null)}
                      className="group/item flex items-start gap-3 rounded-lg px-2.5 py-2 hover:bg-[#F5F5F5] focus-visible:bg-[#F5F5F5] focus-visible:outline-none transition-colors duration-150"
                    >
                      <span className="mt-0.5 h-8 w-8 rounded-lg bg-[#FAFAFA] border border-[#E5E7EB] text-[#171717] flex items-center justify-center shrink-0 group-hover/item:border-[#EC168C]/35 group-hover/item:text-[#EC168C] transition-colors duration-150">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[#171717] group-hover/item:text-[#EC168C] transition-colors duration-150">
                          {itemLabel}
                        </span>
                        <span className="block text-xs text-[#737373] leading-snug mt-0.5">
                          {isKm ? item.descKm : item.descEn}
                        </span>
                      </span>
                    </Link>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <header
        ref={headerRef}
        className="public-nav-drop fixed top-0 inset-x-0 z-40 border-b border-[#E5E7EB] bg-white/90 backdrop-blur-md shadow-[0_4px_16px_-10px_rgba(236,22,140,0.08)]"
      >
        <div className="site-container h-[72px] flex items-center justify-between gap-3">
          {/* Official MusicKH AI Logo */}
          <Link
            href={localizeHref("/")}
            onClick={() => setOpenDropdown(null)}
            className="flex items-center h-full py-1.5 shrink-0"
            aria-label="MusicKH AI"
          >
            <Image
              src="/logo.png"
              alt="MusicKH AI"
              width={240}
              height={120}
              className="h-10 sm:h-12 lg:h-[50px] w-auto max-w-[120px] sm:max-w-[165px] lg:max-w-[190px] object-contain select-none shrink-0"
              priority
            />
          </Link>

          {/* MAIN NAVIGATION ITEMS — centered flex-1 so switching KH/EN never shifts side buttons */}
          <nav className="hidden xl:flex flex-1 items-center justify-center gap-6 min-w-0" aria-label="Main navigation">
            <Link
              href={localizeHref("/")}
              onClick={() => setOpenDropdown(null)}
              className={`relative inline-flex h-10 items-center text-[13.5px] leading-none font-medium whitespace-nowrap transition-colors ${
                normalizedPathname === "/"
                  ? "text-[#171717]"
                  : "text-[#737373] hover:text-[#171717]"
              }`}
            >
              <span className="leading-none">{t("nav.home")}</span>
              {normalizedPathname === "/" && (
                <span className="absolute bottom-0.5 left-0 right-0 h-[2px] rounded-full bg-[#EC168C]" />
              )}
            </Link>

            {renderDesktopDropdown(DROPDOWN_GROUPS["ai-music"])}
            {renderDesktopDropdown(DROPDOWN_GROUPS["voice-studio"])}
            {renderDesktopDropdown(DROPDOWN_GROUPS["audio-tools"])}
            {renderDesktopDropdown(DROPDOWN_GROUPS["discover"])}
            {renderDesktopDropdown(DROPDOWN_GROUPS["resources"])}

            {publicPricingEnabled && (
              <Link
                href={localizeHref("/pricing")}
                onClick={() => setOpenDropdown(null)}
                className={`relative inline-flex h-10 items-center text-[13.5px] leading-none font-medium whitespace-nowrap transition-colors ${
                  normalizedPathname === "/pricing"
                    ? "text-[#171717]"
                    : "text-[#737373] hover:text-[#171717]"
                }`}
              >
                <span className="leading-none">{isKm ? "តម្លៃ" : "Pricing"}</span>
                {normalizedPathname === "/pricing" && (
                  <span className="absolute bottom-0.5 left-0 right-0 h-[2px] rounded-full bg-[#EC168C]" />
                )}
              </Link>
            )}

          </nav>

          {/* RIGHT SIDE: Search | Language | Log In | Get Started */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                setSearchOpen(true);
              }}
              aria-label={isKm ? "ស្វែងរក" : "Search"}
              title={isKm ? "ស្វែងរក (⌘K)" : "Search (⌘K)"}
              className="inline-flex h-10 w-10 xl:h-9 xl:w-44 2xl:w-52 xl:px-3 items-center justify-center xl:justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:bg-[#F5F5F5] hover:border-[#D4D4D8] hover:text-[#171717] transition shrink-0"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Search className="h-4 w-4 shrink-0" />
                <span className="hidden xl:inline text-sm font-medium truncate">
                  {isKm ? "ស្វែងរក..." : "Search..."}
                </span>
              </span>
              <kbd className="hidden xl:inline-flex items-center rounded-md border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#A1A1AA] leading-none shrink-0">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              title={
                isDark
                  ? isKm
                    ? "ប្ដូរទៅ Light Mode"
                    : "Switch to Light Mode"
                  : isKm
                  ? "ប្ដូរទៅ Dark Mode"
                  : "Switch to Dark Mode"
              }
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex h-10 xl:h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#525252] hover:text-[#171717] hover:bg-[#F5F5F5] transition-colors duration-150 shrink-0"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                const nextLocale = isKm ? "en" : "km";
                setLocale(nextLocale);
                const normalized = pathname === "/kh" ? "/" : pathname.replace(/^\/kh(?=\/)/, "") || "/";
                const targetPath =
                  nextLocale === "km"
                    ? normalized === "/"
                      ? "/kh"
                      : `/kh${normalized}`
                    : normalized;
                router.push(targetPath);
              }}
              title={isKm ? "Switch to English (/)" : "ប្ដូរទៅ ភាសាខ្មែរ (/kh)"}
              aria-label={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
              className="inline-flex h-10 xl:h-9 w-10 xl:w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F5F5F5] transition-colors duration-150 shrink-0"
            >
              {isKm ? (
                <svg className="h-4 w-6 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                  <rect width="24" height="16" fill="#032EA1" />
                  <rect y="4" width="24" height="8" fill="#E00025" />
                  <path
                    fill="#FFFFFF"
                    d="M7.6 10.8H16.4V10.0H15.6V9.1H14.5V7.4L13.9 6.3L13.3 7.4V8.8H12.8V6.5L12 5.1L11.2 6.5V8.8H10.7V7.4L10.1 6.3L9.5 7.4V9.1H8.4V10.0H7.6Z"
                  />
                </svg>
              ) : (
                <svg className="h-4 w-6 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                  <rect width="24" height="16" fill="#012169" />
                  <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
                  <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
                  <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
                  <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
                </svg>
              )}
            </button>

            <Link
              href={studioLoginHref}
              className="hidden md:inline-flex h-9 w-[92px] items-center justify-center px-3 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#171717] hover:bg-[#F5F5F5] transition whitespace-nowrap shrink-0"
            >
              {t("nav.login")}
            </Link>

            <Link
              href={studioHomeHref}
              className="hidden md:inline-flex h-9 w-[126px] items-center justify-center px-3 rounded-lg btn-primary text-sm font-semibold transition whitespace-nowrap shrink-0"
            >
              {t("nav.register")}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
              className="xl:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#171717] hover:bg-[#F5F5F5] transition shrink-0"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Accessible Accordion Drawer */}
        <div
          aria-hidden={!mobileOpen}
          data-open={mobileOpen ? "true" : "false"}
          className="xl:hidden accordion-grid border-t border-[#E5E7EB] bg-white"
        >
          <div className="max-h-[calc(100dvh-72px)] overflow-y-auto studio-scroll">
            <div className="site-container py-4 space-y-1.5">
              <Link
                href="/"
                tabIndex={mobileOpen ? 0 : -1}
                onClick={() => setMobileOpen(false)}
                className={`block px-2 py-2.5 text-sm font-semibold ${
                  pathname === "/" ? "text-[#EC168C]" : "text-[#171717]"
                }`}
              >
                {t("nav.home")}
              </Link>

              {publicPricingEnabled && (
                <Link
                  href="/pricing"
                  tabIndex={mobileOpen ? 0 : -1}
                  onClick={() => setMobileOpen(false)}
                  className={`block border-t border-[#E5E7EB] px-2 py-2.5 text-sm font-semibold ${
                    pathname === "/pricing" ? "text-[#EC168C]" : "text-[#171717]"
                  }`}
                >
                  {isKm ? "តម្លៃ និងកញ្ចប់សេវាកម្ម" : "Pricing"}
                </Link>
              )}

              {(["ai-music", "voice-studio", "audio-tools", "discover", "resources"] as const).map((groupId) => {
                const group = DROPDOWN_GROUPS[groupId];
                const expanded = mobileExpanded === groupId;
                return (
                  <div key={groupId} className="border-t border-[#E5E7EB] pt-1.5">
                    <button
                      type="button"
                      tabIndex={mobileOpen ? 0 : -1}
                      onClick={() => setMobileExpanded(expanded ? null : groupId)}
                      aria-expanded={expanded}
                      className="w-full flex items-center justify-between px-2 py-2.5 text-sm font-semibold text-[#171717]"
                    >
                      <span>{group.labelKey ? t(group.labelKey) : isKm ? group.labelKm : group.labelEn}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#737373] transition-transform duration-150 ease-out ${
                          expanded ? "rotate-180 text-[#EC168C]" : ""
                        }`}
                      />
                    </button>
                    <div
                      data-open={expanded ? "true" : "false"}
                      aria-hidden={!expanded}
                      className="accordion-grid"
                    >
                      <div className="pl-2 pb-1 space-y-1">
                        {group.items.map((item, index) => {
                          const Icon = item.icon;
                          return (
                            <React.Fragment key={`mob-${item.id}`}>
                              {group.id === "voice-studio" && index === 4 && (
                                <div className="border-t border-[#E5E7EB] px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                                  {isKm ? "ដំណើរការអូឌីយ៉ូ" : "Audio Processing"}
                                </div>
                              )}
                              <Link
                                href={item.href}
                                tabIndex={mobileOpen && expanded ? 0 : -1}
                                onClick={() => setMobileOpen(false)}
                                className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs text-[#737373] hover:bg-[#F5F5F5] hover:text-[#171717] transition-colors duration-150"
                              >
                                <Icon className="h-4 w-4 text-[#EC168C] shrink-0" />
                                <span>{item.labelKey ? t(item.labelKey) : isKm ? item.labelKm : item.labelEn}</span>
                              </Link>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="pt-3 flex flex-col sm:flex-row gap-2 border-t border-[#E5E7EB]">
                <Link
                  href={studioLoginHref}
                  tabIndex={mobileOpen ? 0 : -1}
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 inline-flex min-h-[44px] items-center justify-center rounded-lg btn-secondary text-sm font-medium"
                >
                  {t("nav.login")}
                </Link>
                <Link
                  href={studioHomeHref}
                  tabIndex={mobileOpen ? 0 : -1}
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 inline-flex min-h-[44px] items-center justify-center rounded-lg btn-primary text-sm font-semibold"
                >
                  {t("nav.register")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Quick Search Modal (scroll-locked background + proportional sizing) */}
      {searchOpen && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm px-4 pt-[11vh] pb-6 overscroll-contain overflow-hidden"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick search"
            className="modal-panel w-full max-w-xl rounded-xl border border-[#E5E7EB] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.22)] overflow-hidden flex flex-col max-h-[78vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 h-13 border-b border-[#E5E7EB] shrink-0">
              <Search className="h-4.5 w-4.5 text-[#737373] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isKm
                    ? "ស្វែងរក AI Music, Voice Studio, Audio Tools, Help..."
                    : "Search AI Music, Voice Studio, Audio Tools, Help..."
                }
                className="flex-1 bg-transparent text-sm text-[#171717] placeholder:text-[#A1A1AA] outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-lg p-1.5 text-[#737373] hover:text-[#171717] hover:bg-[#F5F5F5] transition"
                aria-label="Close search"
              >
                <X className="h-4.5 w-4.5" />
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
                        router.push(item.href);
                      }}
                      className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[#F5F5F5] transition-colors group"
                    >
                      <span className="h-9 w-9 rounded-lg bg-[#FAFAFA] border border-[#E5E7EB] text-[#171717] group-hover:text-[#EC168C] group-hover:border-[#EC168C]/30 flex items-center justify-center shrink-0 transition-colors">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[#171717] group-hover:text-[#EC168C] truncate transition-colors">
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
    </>
  );
}
