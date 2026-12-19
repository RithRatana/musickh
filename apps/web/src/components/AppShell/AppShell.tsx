"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { usePlayer } from "@/components/AudioPlayer";
import { RouteProgressBar } from "@/components/RouteProgressBar";
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  CreditCard,
  Clock,
  ExternalLink,
  Globe,
  LifeBuoy,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  UserRound,
  Wrench,
  X,
} from "lucide-react";
import { apiFetch, setAccessToken, setCsrfToken } from "@/lib/api";
import {
  fetchWithStudioCache,
  getCachedStudioValue,
  invalidateStudioSessionCache,
} from "@/lib/studio-session-cache";
import { getAppDestination, getStudioDestination } from "@/lib/site-url";
import { useI18n } from "@/i18n/I18nProvider";
import {
  getLocalizedNavLabel,
  getLocalizedStatusLabel,
  resolveStudioNavIcon,
  type RouteAccessCheck,
  type StudioNavigationResponse,
  type StudioNavNode,
} from "@/lib/studio-nav-icons";
import {
  fetchStudioRuntimeConfig,
  getCachedStudioRuntimeConfig,
  type StudioRuntimeConfig,
} from "@/lib/studio-runtime-config";
import { buildApprovedStudioNavigation, getCanonicalStudioPath } from "@/lib/studio-navigation-config";
import { resolveStudioPageTitle } from "@/lib/page-titles";
import styles from "./AppShell.module.css";

export interface CurrentUser {
  id: string;
  email: string;
  role: string;
  approval_status?: string;
  display_name: string;
  avatar_url?: string | null;
  credits_balance: number;
  preferred_language: string;
  preferred_theme: string;
  csrf_token?: string;
}

const SIDEBAR_COLLAPSE_KEY = "musickh_studio_sidebar_collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale, t } = useI18n();
  const { currentTrack } = usePlayer();
  const [currentHash, setCurrentHash] = useState("");
  const [user, setUser] = useState<CurrentUser | null>(() => getCachedStudioValue<CurrentUser>("auth_me"));
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Array<{ id?: string; title?: string; message?: string; body?: string; is_read?: boolean; created_at?: string }>>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [clearingNotifications, setClearingNotifications] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [redirectingAdmin, setRedirectingAdmin] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [publicHomeHref, setPublicHomeHref] = useState("/");
  const [navItems, setNavItems] = useState<StudioNavNode[]>(() => getCachedStudioValue<StudioNavNode[]>("studio_nav_items") || []);
  const [navLoading, setNavLoading] = useState(() => !getCachedStudioValue<StudioNavNode[]>("studio_nav_items"));
  const [navError, setNavError] = useState<string | null>(null);
  const [routeAccess, setRouteAccess] = useState<RouteAccessCheck | null>(null);
  const [runtimeConfig, setRuntimeConfig] = useState<StudioRuntimeConfig | null>(
    () => getCachedStudioRuntimeConfig(),
  );

  const loadNavigation = useCallback(async (forceRefresh = false) => {
    if (!getCachedStudioValue<StudioNavNode[]>("studio_nav_items") || forceRefresh) {
      setNavLoading(true);
    }
    setNavError(null);
    try {
      const [res, runtime] = await Promise.all([
        forceRefresh
          ? apiFetch<StudioNavigationResponse>("/studio/navigation")
          : fetchWithStudioCache("studio_nav_raw", () => apiFetch<StudioNavigationResponse>("/studio/navigation")),
        fetchStudioRuntimeConfig(forceRefresh),
      ]);
      if (runtime?.config) setRuntimeConfig(runtime.config);
      const availability = Object.fromEntries(
        Object.entries(runtime?.config?.tools || {}).map(([key, value]) => [
          key,
          value.maintenance ? "maintenance" : value.availability || (value.enabled ? "enabled" : "disabled"),
        ])
      ) as Record<string, "enabled" | "disabled" | "coming_soon" | "maintenance">;
      const built = buildApprovedStudioNavigation(Array.isArray(res.items) ? res.items : [], availability);
      setNavItems(built);
      if (typeof window !== "undefined") {
        const { setCachedStudioValue } = await import("@/lib/studio-session-cache");
        setCachedStudioValue("studio_nav_items", built);
      }
    } catch (err: any) {
      setNavError(err?.message || "Unable to load navigation");
    } finally {
      setNavLoading(false);
    }
  }, []);

  const avatarMenuRef = useRef<HTMLDivElement | null>(null);
  const notifMenuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const normalizeNavNode = useCallback((node: StudioNavNode): StudioNavNode => {
    const normalizeItem = (item: StudioNavNode): StudioNavNode => {
      const isMusicStudio =
        item.menu_key === "ai_music_generator" ||
        item.route_path === "/ai-music" ||
        item.route_path === "/music-generator" ||
        item.route_path === "/ai-music-generator" ||
        item.route_path === "/music-studio";
      const isConversionStudio =
        item.menu_key === "ai_voice_studio" ||
        item.menu_key === "voice_studio" ||
        item.route_path === "/ai-song-cover" ||
        item.route_path === "/voice-conversion" ||
        item.route_path === "/dashboard/voice-conversion" ||
        item.route_path === "/conversion-studio";
      if (isMusicStudio) {
        return {
          ...item,
          route_path: "/ai-music",
          label_en: "AI Music",
          label_km: "បង្កើតតន្ត្រី AI",
        };
      }
      const isLyricsStudio =
        item.menu_key === "ai_lyrics_generator" ||
        item.menu_key === "lyrics_studio" ||
        item.route_path === "/ai-lyrics" ||
        item.route_path === "/dashboard/lyrics-studio" ||
        item.route_path === "/lyrics-studio" ||
        item.route_path === "/dashboard/ai-lyrics";
      if (isLyricsStudio) {
        return {
          ...item,
          route_path: "/ai-lyrics",
          label_en: "AI Lyrics",
          label_km: "ទំនុកច្រៀង AI",
        };
      }
      const isAiVideo =
        item.menu_key === "ai_video" ||
        item.route_path === "/ai-video" ||
        item.route_path === "/dashboard/ai-video";
      if (isAiVideo) {
        return {
          ...item,
          route_path: "/ai-video",
          label_en: "AI Video",
          label_km: "បង្កើតវីដេអូ AI",
        };
      }
      const isHomeDashboard =
        item.menu_key === "home" || item.route_path === "/dashboard";
      if (isHomeDashboard) {
        return {
          ...item,
          label_en: "Dashboard",
          label_km: "ផ្ទាំងគ្រប់គ្រង",
        };
      }
      const isSettingsGroup =
        item.menu_key === "settings" && (item.children || []).length > 0;
      if (isSettingsGroup) {
        return {
          ...item,
          label_en: "ACCOUNT",
          label_km: "គណនី",
        };
      }
      const isAccountPrefs =
        item.route_path === "/settings" ||
        (item.label_en || "").trim() === "Account & Preferences";
      if (isAccountPrefs) {
        return {
          ...item,
          label_en: "Settings",
          label_km: "ការកំណត់",
        };
      }
      const isSupportLink =
        item.route_path === "/support" ||
        (item.label_en || "").trim() === "Help & Support";
      if (isSupportLink) {
        return {
          ...item,
          label_en: "Support",
          label_km: "ជំនួយ",
        };
      }
      if (isConversionStudio) {
        return {
          ...item,
          route_path: "/ai-song-cover",
          label_en: "AI Song Cover",
          label_km: "បំប្លែងចម្រៀង AI",
        };
      }
      const isAiStudioGroup =
        item.menu_key === "create_music" ||
        item.menu_key === "ai_studio" ||
        (item.label_en || "").trim().toUpperCase() === "AI STUDIO" ||
        item.label_en === "studioNav.approved.groups.aiStudio";
      if (isAiStudioGroup) {
        return {
          ...item,
          label_en: "CREATE",
          label_km: "បង្កើត",
        };
      }
      return item;
    };
    const base = normalizeItem(node);
    const isAudioToolsGroup =
      base.menu_key === "audio_tools" ||
      base.menu_key === "audio-tools" ||
      base.label_en === "studioNav.approved.groups.audioTools" ||
      (base.label_en || "").trim().toUpperCase() === "AUDIO TOOLS" ||
      (node.children || []).some((c) =>
        [
          "/separation",
          "/vocal-separator",
          "/convert-audio",
          "/audio-converter",
          "/stem-splitter",
          "/mix-master",
        ].includes(c.route_path || "")
      );
    const isCreateGroup =
      base.menu_key === "create_music" ||
      base.menu_key === "ai_studio" ||
      (base.label_en || "").trim().toUpperCase() === "CREATE";
    if (isCreateGroup) {
      const normalizedChildren = (node.children || []).map(normalizeItem);
      const hasAiVideo = normalizedChildren.some(
        (c) => c.menu_key === "ai_video" || c.route_path === "/ai-video"
      );
      if (!hasAiVideo) {
        normalizedChildren.push({
          id: "create-tool-ai-video",
          menu_key: "ai_video",
          parent_id: base.id,
          label_en: "AI Video",
          label_km: "បង្កើតវីដេអូ AI",
          description_en: "Generate AI music videos & lyric visuals",
          description_km: "បង្កើតវីដេអូចម្រៀង និងវីដេអូទំនុកច្រៀងដោយ AI",
          icon: "Video",
          route_path: "/ai-video",
          is_external: false,
          display_order: 4,
          is_visible: true,
          visibility_scope: "authenticated",
          status: "ACTIVE",
          clickable: true,
          required_feature_key: null,
          required_permission: null,
          required_plan: null,
          allowed_roles: ["user", "admin"],
        });
      }
      return { ...base, children: normalizedChildren };
    }
    if (isAudioToolsGroup) {
      const fiveAudioTools: StudioNavNode[] = [
        {
          id: "audio-tool-vocal-separator",
          menu_key: "vocal_separator",
          parent_id: base.id,
          label_en: "Stem Splitter",
          label_km: "ឧបករណ៍បំបែកសម្លេង",
          description_en: "Separate vocals, instrumental, and stems",
          description_km: "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធ",
          icon: "AudioWaveform",
          route_path: "/stem-splitter",
          is_external: false,
          display_order: 1,
          is_visible: true,
          visibility_scope: "authenticated",
          status: "ACTIVE",
          clickable: true,
          required_feature_key: null,
          required_permission: null,
          required_plan: null,
          allowed_roles: ["user", "admin"],
        },
        {
          id: "audio-tool-mixing-mastering",
          menu_key: "mixing_mastering",
          parent_id: base.id,
          label_en: "Mix & Master",
          label_km: "លាយ និង សម្រួលសំឡេង",
          description_en: "FL-style dual-bus mixer, EQ, FX & streaming master",
          description_km: "លាយ Vocal + ភ្លេង ជាមួយ EQ, Reverb & Mastering",
          icon: "Sliders",
          route_path: "/mix-master",
          is_external: false,
          display_order: 2,
          is_visible: true,
          visibility_scope: "authenticated",
          status: "ACTIVE",
          clickable: true,
          required_feature_key: null,
          required_permission: null,
          required_plan: null,
          allowed_roles: ["user", "admin"],
        },
        {
          id: "audio-tool-bpm-key",
          menu_key: "bpm_key_finder",
          parent_id: base.id,
          label_en: "BPM & Key",
          label_km: "ចង្វាក់ & តុងភ្លេង",
          description_en: "Instant tempo & musical key detector",
          description_km: "វិភាគរក BPM និង Key ភ្លាមៗ",
          icon: "AudioLines",
          route_path: "/bpm-key",
          is_external: false,
          display_order: 3,
          is_visible: true,
          visibility_scope: "authenticated",
          status: "ACTIVE",
          clickable: true,
          required_feature_key: null,
          required_permission: null,
          required_plan: null,
          allowed_roles: ["user", "admin"],
        },
        {
          id: "audio-tool-pitch-speed",
          menu_key: "pitch_speed_changer",
          parent_id: base.id,
          label_en: "Pitch & Speed",
          label_km: "កម្ពស់សំឡេង និង ល្បឿន",
          description_en: "Shift key, tempo & Slowed + Reverb",
          description_km: "ប្តូរសំឡេងខ្ពស់ទាប និងល្បឿនបទ",
          icon: "Volume2",
          route_path: "/pitch-speed",
          is_external: false,
          display_order: 4,
          is_visible: true,
          visibility_scope: "authenticated",
          status: "ACTIVE",
          clickable: true,
          required_feature_key: null,
          required_permission: null,
          required_plan: null,
          allowed_roles: ["user", "admin"],
        },
        {
          id: "audio-tool-converter",
          menu_key: "audio_converter",
          parent_id: base.id,
          label_en: "Audio Converter",
          label_km: "បម្លែងឯកសារសំឡេង",
          description_en: "Convert MP3, WAV, FLAC, OGG & M4A",
          description_km: "បម្លែងទ្រង់ទ្រាយឯកសារសំឡេង",
          icon: "Repeat",
          route_path: "/audio-converter",
          is_external: false,
          display_order: 5,
          is_visible: true,
          visibility_scope: "authenticated",
          status: "ACTIVE",
          clickable: true,
          required_feature_key: null,
          required_permission: null,
          required_plan: null,
          allowed_roles: ["user", "admin"],
        },
      ];
      return {
        ...base,
        children: fiveAudioTools,
      };
    }
    const isLibraryGroup =
      base.menu_key === "my_library" ||
      base.menu_key === "library" ||
      base.label_en === "studioNav.approved.groups.myLibrary" ||
      (base.label_en || "").trim().toUpperCase() === "MY LIBRARY" ||
      (node.children || []).some((c) =>
        ["/library", "/projects", "/history", "/trash"].includes(c.route_path || "")
      );
    if (isLibraryGroup) {
      return {
        ...base,
        label_en: "LIBRARY",
        label_km: "បណ្ណាល័យ",
        children: [
          {
            id: "library-unified-project-library",
            menu_key: "project_library",
            parent_id: base.id,
            label_en: "My Songs",
            label_km: "បទចម្រៀងរបស់ខ្ញុំ",
            description_en: "Projects, saved songs, queue & trash in one place",
            description_km: "គម្រោង បទចម្រៀង ប្រវត្តិ និងធុងសំរាមក្នុងទំព័រតែមួយ",
            icon: "Folder",
            route_path: "/library",
            is_external: false,
            display_order: 1,
            is_visible: true,
            visibility_scope: "authenticated",
            status: "ACTIVE",
            clickable: true,
            required_feature_key: null,
            required_permission: null,
            required_plan: null,
            allowed_roles: ["user", "admin"],
          },
        ],
      };
    }
    return {
      ...base,
      children: (node.children || []).map(normalizeItem),
    };
  }, []);

  const visibleNavItems = useMemo(
    () =>
      navItems
        .map(normalizeNavNode),
    [navItems, normalizeNavNode]
  );

  const displayNavLabel = useCallback((item: StudioNavNode): string => {
    if (item.label_en.startsWith("studioNav.approved.")) return t(item.label_en);
    if (locale === "km") {
      const kmFallbackByKey: Record<string, string> = {
        ai_music_generator: "បង្កើតតន្ត្រី AI",
        ai_voice_studio: "បំប្លែងចម្រៀង AI",
        voice_studio: "បំប្លែងចម្រៀង AI",
        ai_lyrics_generator: "ទំនុកច្រៀង AI",
        lyrics_studio: "ទំនុកច្រៀង AI",
        audio_tools: "ឧបករណ៍សំឡេង",
        vocal_separator: "បំបែកសំឡេងច្រៀង",
        audio_enhancer: "កែលម្អគុណភាពសំឡេង",
        audio_converter: "បម្លែងឯកសារសំឡេង",
        my_library: "បណ្ណាល័យរបស់ខ្ញុំ",
        library: "បទចម្រៀងរបស់ខ្ញុំ",
        my_songs: "បទចម្រៀងរបស់ខ្ញុំ",
        projects: "គម្រោង",
        queue_history: "ជួរការងារ និងប្រវត្តិ",
        history: "ជួរការងារ និងប្រវត្តិ",
        trash: "ធុងសំរាម",
      };
      const kmFallbackByEn: Record<string, string> = {
        "Lyrics Studio": "ទំនុកច្រៀង AI",
        "AI Lyrics": "ទំនុកច្រៀង AI",
        "AI Video": "បង្កើតវីដេអូ AI",
        "AI Music": "បង្កើតតន្ត្រី AI",
        "AI Song Cover": "ប្តូរសំឡេង AI",
        "Stem Splitter": "បំបែកសំឡេង",
        "Mix & Master": "លាយ & កែសំឡេង",
        "BPM & Key": "ចង្វាក់ & តុង",
        "Dashboard": "ផ្ទាំងគ្រប់គ្រង",
        "Home": "ផ្ទាំងគ្រប់គ្រង",
        "Settings": "ការកំណត់",
        "Support": "ជំនួយ",
        "Help & Support": "ជំនួយ",
        "AUDIO TOOLS": "ឧបករណ៍សំឡេង",
        "Audio Tools": "ឧបករណ៍សំឡេង",
        "Vocal Separator": "បំបែកសំឡេងច្រៀង",
        "Audio Enhancer": "កែលម្អគុណភាពសំឡេង",
        "Audio Converter": "បម្លែងឯកសារសំឡេង",
        "MY LIBRARY": "បណ្ណាល័យរបស់ខ្ញុំ",
        "My Library": "បណ្ណាល័យរបស់ខ្ញុំ",
        "My Songs": "បទចម្រៀងរបស់ខ្ញុំ",
        "Projects": "គម្រោង",
        "Queue & History": "ជួរការងារ និងប្រវត្តិ",
        "Trash": "ធុងសំរាម",
      };
      const km = (item.label_km || "").trim();
      const en = (item.label_en || "").trim();
      if (km && km !== en) return km;
      if (item.menu_key && kmFallbackByKey[item.menu_key]) return kmFallbackByKey[item.menu_key];
      if (en && kmFallbackByEn[en]) return kmFallbackByEn[en];
    }
    return getLocalizedNavLabel(item, locale);
  }, [locale, t]);

  useEffect(() => {
    document.documentElement.classList.add("studio-body-dark");
    try {
      const saved = window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY);
      if (saved === "true") setCollapsed(true);
    } catch {
      // ignore storage errors
    }
    setPublicHomeHref(getAppDestination("/"));
    return () => {
      document.documentElement.classList.remove("studio-body-dark");
    };
  }, []);

  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingNavHref) return;
    const timeout = window.setTimeout(() => setPendingNavHref(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [pendingNavHref]);

  useEffect(() => {
    setPendingNavHref(null);
  }, [pathname]);

  useEffect(() => {
    const syncHash = () => setCurrentHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hostname.startsWith("admin.")) {
      setRedirectingAdmin(true);
      router.replace("/dashboard");
      return;
    }
    fetchWithStudioCache("auth_me", () => apiFetch<CurrentUser>("/auth/me"))
      .then((u) => {
        if (u.csrf_token) setCsrfToken(u.csrf_token);
        if (
          u.role === "user" &&
          u.approval_status &&
          u.approval_status !== "APPROVED" &&
          pathname !== "/support"
        ) {
          router.replace("/pending-approval");
          return;
        }
        setUser(u);
        fetchWithStudioCache(
          "user_notifications",
          () => apiFetch<{ unread_count: number; items?: Array<{ id?: string; title?: string; message?: string; body?: string; is_read?: boolean; created_at?: string }> }>("/users/notifications"),
          60_000,
        )
          .then((n) => {
            setUnreadCount(n.unread_count || 0);
            setNotifications(Array.isArray(n.items) ? n.items.slice(0, 8) : []);
          })
          .catch(() => {});
        loadNavigation();
        fetchWithStudioCache(
          `route_access:${pathname || "/"}`,
          () => apiFetch<RouteAccessCheck>(`/studio/navigation/check-access?route=${encodeURIComponent(pathname || "/")}`),
          180_000,
        )
          .then((chk) => setRouteAccess(chk))
          .catch(() => setRouteAccess(null));
      })
      .catch(() => {
        invalidateStudioSessionCache();
        const currentTarget =
          typeof window !== "undefined"
            ? `${window.location.pathname}${window.location.search}`
            : "/";
        const host = typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";
        const loginUrl =
          host === "studio.localhost"
            ? getStudioDestination(`/login?callbackUrl=${encodeURIComponent(currentTarget)}`)
            : getAppDestination(`/login?callbackUrl=${encodeURIComponent(currentTarget)}`);
        if (loginUrl.startsWith("http")) {
          window.location.replace(loginUrl);
        } else {
          router.replace(loginUrl);
        }
      });
  }, [loadNavigation, pathname, router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setAvatarMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setSearchQuery("");
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!avatarMenuOpen && !notificationsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (avatarMenuOpen && avatarMenuRef.current && !avatarMenuRef.current.contains(e.target as Node)) {
        setAvatarMenuOpen(false);
      }
      if (notificationsOpen && notifMenuRef.current && !notifMenuRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [avatarMenuOpen, notificationsOpen]);

  const handleClearNotifications = async () => {
    if (clearingNotifications || notifications.length === 0) return;
    setClearingNotifications(true);
    try {
      await apiFetch("/users/notifications", { method: "DELETE" });
      setNotifications([]);
      setUnreadCount(0);
      invalidateStudioSessionCache();
    } catch {
      // Keep UI responsive even if offline
    } finally {
      setClearingNotifications(false);
    }
  };

  const isNodeActive = (node: StudioNavNode): boolean => {
    if (!node.route_path || node.is_external || node.clickable === false) return false;
    const [routeWithoutQuery, routeHash] = node.route_path.split("?")[0].split("#");
    const baseHref = getCanonicalStudioPath(routeWithoutQuery);
    const currentPath = getCanonicalStudioPath(pathname || "/");
    if (baseHref === "/dashboard" || baseHref === "/") {
      return currentPath === "/" || currentPath === "/dashboard";
    }
    if (baseHref === "/settings") {
      return currentPath === "/settings";
    }
    if (baseHref === "/general" || baseHref === "/settings/general") {
      return currentPath === "/general" || currentPath.startsWith("/settings/");
    }
    if (node.route_path.includes("?")) {
      return false;
    }
    if (routeHash && currentHash !== `#${routeHash}`) {
      return false;
    }
    return currentPath === baseHref || currentPath.startsWith(`${baseHref}/`);
  };

  const activeBreadcrumb = useMemo(() => {
    const studioSection = locale === "km" ? "ស្ទូឌីយោ" : "Studio";
    for (const root of visibleNavItems) {
      const rootLabel = displayNavLabel(root);
      if (isNodeActive(root)) {
        return { section: studioSection, page: rootLabel };
      }
      for (const child of root.children || []) {
        if (isNodeActive(child)) {
          return {
            section: rootLabel,
            page: displayNavLabel(child),
          };
        }
      }
    }
    return {
      section: studioSection,
      page: locale === "km" ? "ទំព័រដើម" : "Home",
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentHash, displayNavLabel, locale, navItems, pathname]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.title = resolveStudioPageTitle(pathname || "/", locale, activeBreadcrumb.page);
    }
  }, [activeBreadcrumb.page, locale, pathname]);

  const searchableTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const operational: Array<{
      id: string;
      href: string;
      label: string;
      section: string;
      icon: React.ComponentType<{ className?: string }>;
      external: boolean;
    }> = [];

    for (const root of navItems) {
      const rootLabel = displayNavLabel(root);
      const children = root.children || [];
      if (children.length > 0) {
        for (const child of children) {
          if (child.clickable !== false && child.route_path) {
            operational.push({
              id: child.id,
              href: child.route_path,
              label: displayNavLabel(child),
              section: rootLabel,
              icon: resolveStudioNavIcon(child.icon),
              external: child.is_external,
            });
          }
        }
      } else if (root.clickable !== false && root.route_path) {
        operational.push({
          id: root.id,
          href: root.route_path,
          label: rootLabel,
          section: "Studio",
          icon: resolveStudioNavIcon(root.icon),
          external: root.is_external,
        });
      }
    }

    if (!q) return operational;
    return operational.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q)
    );
  }, [displayNavLabel, navItems, searchQuery]);

  const handleLogout = async () => {
    setAvatarMenuOpen(false);
    try {
      await apiFetch("/auth/logout", { method: "POST" });
      setAccessToken("");
      setCsrfToken("");
    } catch {
      // ignore
    }
    setUser(null);
    const publicHome = getAppDestination("/");
    if (publicHome.startsWith("http")) {
      window.location.replace(publicHome);
    } else {
      window.location.replace("/");
    }
  };

  if (redirectingAdmin) {
    return <div className="min-h-screen bg-[#080B1A]" />;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#080B1A] text-[#B8B3D1] flex items-center justify-center text-sm">
        {t("common.loading")}
      </div>
    );
  }

  const isSplitPaneWorkspace =
    pathname === "/ai-music" ||
    pathname === "/ai-song-cover" ||
    pathname === "/ai-lyrics" ||
    pathname === "/stem-splitter" ||
    pathname === "/mix-master" ||
    pathname === "/audio-converter" ||
    pathname === "/music-studio" ||
    pathname === "/ai-music-generator" ||
    pathname === "/create" ||
    pathname === "/conversion-studio" ||
    pathname === "/voice-conversion" ||
    pathname === "/dashboard/voice-conversion" ||
    pathname === "/studio/voice-studio" ||
    pathname === "/studio/song-conversion" ||
    pathname === "/lyrics-studio" ||
    pathname === "/studio/lyrics" ||
    pathname === "/dashboard/lyrics-studio" ||
    pathname === "/cover-art-studio" ||
    pathname === "/studio/cover" ||
    pathname === "/dashboard/cover-art-studio" ||
    pathname === "/studio/audio-tools" ||
    pathname === "/separation" ||
    pathname === "/dashboard/audio-enhancement" ||
    pathname === "/convert-audio" ||
    pathname === "/batch";

  const renderSidebarContent = (isCompact: boolean, onNavigate?: () => void) => (
    <>
      <div className={`pt-0.5 pb-3 border-b border-[#252D5C] ${isCompact ? "px-1 flex justify-center" : "px-2"}`}>
        <Link
          href="/dashboard"
          prefetch={false}
          onClick={onNavigate}
          className={`relative flex items-center gap-2 group ${isCompact ? "justify-center" : "justify-between"}`}
          title={t("brand")}
        >
          {isCompact ? (
            <span className={`h-9 w-9 rounded-xl flex items-center justify-center font-bold text-sm ${styles.brandMark}`}>
              M
            </span>
          ) : (
            <>
              <img
                src="/logo-brand.png"
                alt={t("brand")}
                width={212}
                height={132}
                className="h-10 w-auto max-w-[160px] object-contain select-none shrink-0 mix-blend-screen group-hover:opacity-90 transition-opacity duration-150 ease-out"
              />
              <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider select-none shrink-0 ${styles.studioPill}`}>
                {t("studioNav.badge")}
              </span>
            </>
          )}
        </Link>
      </div>

      <nav
        aria-label="Studio workspace navigation"
        className={`flex-1 min-h-0 overflow-y-auto studio-scroll py-3 space-y-1 ${isCompact ? "px-0.5" : "pr-1"}`}
      >
        {navLoading ? (
          <div className="space-y-2 px-1.5 py-1">
            {Array.from({ length: 7 }).map((_, idx) => (
              <div
                key={`nav-skel-${idx}`}
                className="h-8 rounded-lg bg-[#121733] animate-pulse"
              />
            ))}
          </div>
        ) : navError ? (
          <div className="mx-1 rounded-xl border border-[#252D5C] bg-[#121733] p-3 text-xs text-[#B8B3D1] space-y-2">
            {!isCompact && (
              <div className="flex items-center gap-1.5 text-[#FF8CE8] font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{locale === "km" ? "មិនអាចទាញម៉ឺនុយបាន" : "Navigation unavailable"}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => void loadNavigation(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#252D5C] bg-[#192044] hover:bg-[#272733] px-2 py-1.5 text-[11px] font-semibold text-[#F5F3FF] transition"
            >
              <RefreshCw className="h-3 w-3" />
              {!isCompact && <span>{locale === "km" ? "ព្យាយាមម្តងទៀត" : "Retry"}</span>}
            </button>
          </div>
        ) : visibleNavItems.length === 0 ? (
          !isCompact && (
            <div className="px-3 py-6 text-center text-xs text-[#71717A]">
              {locale === "km" ? "មិនមានម៉ឺនុយដែលបានបើកដំណើរការទេ។" : "No navigation items published."}
            </div>
          )
        ) : (
          visibleNavItems.map((root) => {
            const rootLabel = displayNavLabel(root);
            const children = root.children || [];
            const hasChildren = children.length > 0;

            const renderLeafNode = (node: StudioNavNode) => {
              const Icon = resolveStudioNavIcon(node.icon);
              const label = displayNavLabel(node);
              const targetHref = node.route_path || "/dashboard";
              const isPendingTarget = Boolean(pendingNavHref && pendingNavHref === targetHref);
              const active = pendingNavHref ? isPendingTarget : isNodeActive(node);
              const clickable = node.clickable !== false && Boolean(node.route_path);
              const statusLabel = getLocalizedStatusLabel(node.status, locale, node);

              if (!clickable) {
                return (
                  <div
                    key={node.id}
                    aria-disabled="true"
                    title={`${label} — ${statusLabel}`}
                    className={`flex items-center h-8 rounded-lg text-[13px] text-[#564F7A] cursor-not-allowed select-none ${
                      isCompact ? "justify-center px-0" : "justify-between gap-2 px-2.5"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-[18px] w-[18px] shrink-0 text-[#564F7A]" strokeWidth={1.9} />
                      {!isCompact && <span className="truncate">{label}</span>}
                    </span>
                    {!isCompact && node.status !== "ACTIVE" && (
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide shrink-0 ${
                          node.status === "MAINTENANCE"
                            ? "border-[#FF2BD6]/35 bg-[#FF2BD6]/10 text-[#FF8CE8]"
                            : "border-[#252D5C] bg-[#121733] text-[#71717A]"
                        }`}
                      >
                        {statusLabel}
                      </span>
                    )}
                  </div>
                );
              }

              const itemClass = `relative flex items-center h-8.5 rounded-lg text-[13px] whitespace-nowrap shrink-0 transition-colors duration-150 ${
                isCompact ? "justify-center px-0" : "gap-2.5 px-2.5"
              } ${
                active
                  ? "bg-[#B026FF]/15 text-[#D896FF] font-semibold"
                  : "text-[#B8B3D1] hover:text-[#F5F3FF] hover:bg-white/[0.04] font-medium"
              }`;

              if (node.is_external) {
                return (
                  <a
                    key={node.id}
                    href={node.route_path || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onNavigate}
                    title={label}
                    className={itemClass}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0 text-[#B8B3D1]" strokeWidth={1.9} />
                    {!isCompact && (
                      <>
                        <span className="truncate flex-1">{label}</span>
                        <ExternalLink className="h-3 w-3 text-[#71717A] shrink-0" />
                      </>
                    )}
                  </a>
                );
              }

              return (
                <Link
                  key={node.id}
                  href={targetHref}
                  prefetch={false}
                  onPointerDown={() => {
                    if (targetHref !== pathname) setPendingNavHref(targetHref);
                  }}
                  onClick={() => {
                    if (targetHref !== pathname) setPendingNavHref(targetHref);
                    onNavigate?.();
                  }}
                  title={label}
                  className={itemClass}
                >

                  <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-[#D896FF]" : "text-[#71717A]"}`} strokeWidth={1.9} />
                  {!isCompact && (
                    <span className="truncate flex-1">{label}</span>
                  )}
                  {!isCompact && isPendingTarget && (
                    <span
                      className="inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-[#D896FF] border-t-transparent"
                      aria-hidden="true"
                    />
                  )}
                  {!isCompact && node.status === "BETA" && (
                    <span className="rounded-md border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#FF2BD6] shrink-0">
                      {statusLabel}
                    </span>
                  )}
                </Link>
              );
            };

            if (!hasChildren) {
              return <div key={root.id}>{renderLeafNode(root)}</div>;
            }

            return (
              <div key={root.id} className="pt-3 first:pt-0 space-y-0.5">
                {isCompact ? (
                  <div className="my-1.5 mx-2 border-t border-[#252D5C]/70" />
                ) : (
                  <div className={`px-2.5 pb-1 text-[10px] font-bold text-[#7D76A3] select-none uppercase tracking-[0.12em]`}>
                    {rootLabel}
                  </div>
                )}
                {children.map((child) => renderLeafNode(child))}
              </div>
            );
          })
        )}
      </nav>
    </>
  );

  return (
    <div className={`studio-workspace-dark app-shell-layout min-h-screen lg:h-screen lg:overflow-hidden flex ${styles.shell}`}>
      {/* Desktop Collapsible Studio Sidebar */}
      <aside
        className={`hidden lg:flex h-full flex-col p-3 shrink-0 transition-[width] duration-200 ease-out ${styles.sidebar} ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] bg-[#0D1126] border-r border-[#252D5C] p-4 flex flex-col shadow-2xl">
            <div className="flex items-center justify-end mb-1">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#B8B3D1] hover:text-[#F5F3FF] hover:bg-[#121733] shrink-0 transition-colors"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarContent(false, () => setMobileOpen(false))}
          </div>
          <div className="flex-1 bg-black/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Studio Viewport */}
      <RouteProgressBar active={Boolean(pendingNavHref)} variant="studio" />
      <div className={`flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden studio-ambient-glow ${styles.workspace}`}>
        {/* Top Production Workspace Bar */}
        <header className={`h-14 shrink-0 px-3 sm:px-4 lg:px-5 flex items-center justify-between gap-2 sticky top-0 z-30 ${styles.header}`}>
          {/* Left: Collapse/Drawer + Breadcrumb */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#252D5C] bg-[#121733] text-[#F5F3FF] hover:bg-[#192044] shrink-0 transition-colors"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleCollapsed}
              className="hidden lg:inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-[#252D5C] bg-[#121733] text-[#B8B3D1] hover:text-[#F5F3FF] hover:bg-[#192044] shrink-0 transition-colors"
              aria-label={collapsed ? t("studioNav.topbar.expandSidebar") : t("studioNav.topbar.collapseSidebar")}
              title={collapsed ? t("studioNav.topbar.expandSidebar") : t("studioNav.topbar.collapseSidebar")}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm">
              <span className="hidden md:inline text-[11px] font-semibold uppercase tracking-wider text-[#71717A] truncate">
                {activeBreadcrumb.section}
              </span>
              <ChevronRight className="hidden md:inline h-3.5 w-3.5 text-[#564F7A] shrink-0" aria-hidden="true" />
              <span className="font-bold text-[#F5F3FF] truncate whitespace-nowrap">
                {activeBreadcrumb.page}
              </span>
            </nav>
          </div>

          {/* Right: Search, Credits, Language, Notifications, User Avatar Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Search Trigger (honors Admin feature_flags.studio_quick_search) */}
            {runtimeConfig?.feature_flags?.studio_quick_search !== false && (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-[#252D5C] bg-[#121733] text-[#B8B3D1] hover:border-[#B026FF]/40 hover:text-[#F5F3FF] hover:bg-[#192044] transition-colors shrink-0"
                aria-label={t("studioNav.topbar.searchTrigger")}
                title={`${t("studioNav.topbar.searchTrigger")} (⌘K)`}
              >
                <Search className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}



            {/* EN / KH Flag Switcher */}
            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "km" : "en")}
              className="inline-flex h-8.5 w-10 items-center justify-center rounded-lg border border-[#252D5C] bg-[#121733] hover:bg-[#192044] shrink-0 transition-colors"
              aria-label={locale === "km" ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
              title={locale === "km" ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
            >
              {locale === "km" ? (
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

            {/* Notifications */}
            <div ref={notifMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((value) => !value)}
                className="relative inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-[#252D5C] bg-[#121733] text-[#B8B3D1] hover:text-[#F5F3FF] hover:bg-[#192044] shrink-0 transition-colors"
                aria-label={t("studioNav.topbar.notifications")}
                aria-expanded={notificationsOpen}
                aria-haspopup="menu"
                title={t("studioNav.topbar.notifications")}
              >
                <Bell className="h-3.5 w-3.5" />
                {unreadCount > 0 && <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#B026FF] text-[10px] font-bold text-white flex items-center justify-center tabular-nums">{unreadCount}</span>}
              </button>
              {notificationsOpen && (
                <div role="menu" className="popover-enter absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#252D5C] bg-[#121733] p-2 shadow-2xl z-50">
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 border-b border-[#252D5C] mb-1">
                    <span className="text-xs font-semibold text-[#F5F3FF]">{t("studioNav.topbar.notifications")}</span>
                    <div className="flex items-center gap-2.5">
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          disabled={clearingNotifications}
                          onClick={() => void handleClearNotifications()}
                          className="text-[11px] font-medium text-[#FF8CE8] hover:text-white disabled:opacity-50 transition"
                        >
                          {clearingNotifications
                            ? locale === "km" ? "កំពុងសម្អាត..." : "Clearing..."
                            : locale === "km" ? "សម្អាត" : "Clear"}
                        </button>
                      )}
                      <Link href="/profile" prefetch={false} onClick={() => setNotificationsOpen(false)} className="text-[11px] text-[#D896FF] hover:underline">{t("common.viewAll")}</Link>
                    </div>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="px-2.5 py-6 text-center text-xs text-[#B8B3D1]">{t("common.noNotifications")}</div>
                  ) : notifications.map((notification, index) => (
                    <div key={notification.id || `notification-${index}`} role="menuitem" className="rounded-lg px-2.5 py-2 hover:bg-[#192044]">
                      <div className="text-xs font-medium text-[#F5F3FF]">{notification.title || notification.message || t("studioNav.topbar.notifications")}</div>
                      {notification.body && <div className="mt-0.5 text-[11px] text-[#B8B3D1] line-clamp-2">{notification.body}</div>}
                      {notification.created_at && <div className="mt-1 text-[10px] text-[#71717A]">{new Date(notification.created_at).toLocaleString(locale === "km" ? "km-KH" : "en-US")}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* User Avatar & Dropdown */}
            <div ref={avatarMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAvatarMenuOpen((prev) => !prev)}
                aria-expanded={avatarMenuOpen}
                aria-haspopup="menu"
                aria-label={t("studioNav.topbar.accountMenu")}
                title={user.display_name || user.email}
                className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full bg-gradient-to-br from-[#B026FF] to-[#8A12D6] text-xs font-bold text-white ring-1 ring-white/20 shadow-sm hover:ring-[#D896FF] hover:brightness-110 transition-all shrink-0 overflow-hidden"
              >
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.display_name || "User"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>
                    {(user.display_name || user.email || "U")
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() || "")
                      .join("") || "U"}
                  </span>
                )}
              </button>

              {avatarMenuOpen && (
                <div
                  role="menu"
                  className="popover-enter absolute right-0 mt-2 w-56 rounded-xl border border-[#252D5C] bg-[#121733] p-1.5 shadow-2xl z-50"
                >
                  <div className="px-2.5 py-2 border-b border-[#252D5C] mb-1">
                    <div className="text-xs font-semibold text-[#F5F3FF] truncate">{user.display_name}</div>
                    <div className="text-[11px] text-[#B8B3D1] truncate">{user.email}</div>
                  </div>
                  <Link
                    href="/credits"
                    prefetch={false}
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#D4D4D8] hover:bg-[#192044] hover:text-[#F5F3FF]"
                  >
                    <CreditCard className="h-3.5 w-3.5 text-[#C084FC]" />
                    <span>{locale === "km" ? "ក្រេឌីត & ការទូទាត់" : "Credits & Billing"}</span>
                  </Link>
                  <Link
                    href="/profile"
                    prefetch={false}
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#D4D4D8] hover:bg-[#192044] hover:text-[#F5F3FF]"
                  >
                    <UserRound className="h-3.5 w-3.5 text-[#B8B3D1]" />
                    <span>{locale === "km" ? "គណនី Profile" : "Profile"}</span>
                  </Link>
                  <Link
                    href="/settings"
                    prefetch={false}
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#D4D4D8] hover:bg-[#192044] hover:text-[#F5F3FF]"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#B8B3D1]" />
                    <span>{t("studioNav.items.settings")}</span>
                  </Link>
                  <Link
                    href="/support"
                    prefetch={false}
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#D4D4D8] hover:bg-[#192044] hover:text-[#F5F3FF]"
                  >
                    <LifeBuoy className="h-3.5 w-3.5 text-[#B8B3D1]" />
                    <span>{locale === "km" ? "ជំនួយ" : "Support"}</span>
                  </Link>
                  <a
                    href={publicHomeHref}
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#D4D4D8] hover:bg-[#192044] hover:text-[#F5F3FF]"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#B8B3D1]" />
                    <span className="flex-1">{t("studioNav.topbar.publicWebsite")}</span>
                    <ExternalLink className="h-3 w-3 text-[#71717A]" />
                  </a>
                  <div className="my-1 border-t border-[#252D5C]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#FF8CE8] hover:bg-[#FF2BD6]/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{t("nav.logout")}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Admin-Controlled Global Maintenance Banner */}
        {runtimeConfig?.maintenance_mode && (
          <div className="shrink-0 border-b border-[#FF2BD6]/35 bg-[#FF2BD6]/15 px-4 py-2 text-xs text-[#FF8CE8] flex items-center justify-center gap-2">
            <Wrench className="h-3.5 w-3.5 text-[#FF8CE8] shrink-0" />
            <span className="font-medium">
              {runtimeConfig.maintenance_message?.trim() ||
                (locale === "km"
                  ? "ស្ទូឌីយោកំពុងស្ថិតក្រោមការថែទាំប្រព័ន្ធ។ មុខងារបង្កើតថ្មីអាចត្រូវបានផ្អាកបណ្តោះអាសន្ន។"
                  : "MusicKH AI Studio is currently in scheduled maintenance mode. New generations may be temporarily paused.")}
            </span>
          </div>
        )}

        <main
          key={pathname}
          className={`page-enter flex-1 min-h-0 w-full ${
            isSplitPaneWorkspace
              ? `flex flex-col overflow-y-auto lg:overflow-hidden p-3 sm:p-4 lg:p-4 ${
                  currentTrack ? "pb-24 lg:pb-20" : "pb-8 lg:pb-4"
                }`
              : `overflow-y-auto studio-scroll p-4 sm:p-6 lg:p-7 ${
                  currentTrack ? "pb-28" : "pb-12"
                }`
          }`}
        >
          {routeAccess && !routeAccess.allowed ? (
            <div className="max-w-lg mx-auto my-12 rounded-xl border border-[#252D5C] bg-[#121733] p-8 text-center space-y-4">
              <div className="mx-auto h-12 w-12 rounded-xl bg-[#B026FF]/15 border border-[#B026FF]/30 flex items-center justify-center">
                {routeAccess.status === "MAINTENANCE" ? (
                  <Wrench className="h-5 w-5 text-[#FF8CE8]" />
                ) : routeAccess.status === "COMING_SOON" ? (
                  <Clock className="h-5 w-5 text-[#D896FF]" />
                ) : (
                  <Lock className="h-5 w-5 text-[#FF8CE8]" />
                )}
              </div>
              <div className="inline-flex items-center rounded-md border border-[#252D5C] bg-[#121733] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#D896FF]">
                {getLocalizedStatusLabel(routeAccess.status, locale)}
              </div>
              <h2 className="text-lg font-bold text-[#F5F3FF]">
                {locale === "km"
                  ? routeAccess.label_km || routeAccess.label_en || "មុខងារមិនទាន់អាចប្រើបាន"
                  : routeAccess.label_en || "Feature Unavailable"}
              </h2>
              <p className="text-sm text-[#B8B3D1]">
                {routeAccess.status === "COMING_SOON"
                  ? locale === "km"
                      ? "មុខងារនេះត្រូវបានកំណត់ជា ឆាប់ៗនេះ ហើយមិនទាន់បើកឱ្យប្រើប្រាស់ទេ។"
                    : "This feature is marked Coming Soon by platform administrators and is not yet available."
                  : routeAccess.status === "MAINTENANCE"
                    ? routeAccess.reason || (locale === "km"
                      ? "មុខងារនេះកំពុងស្ថិតក្រោមការថែទាំបណ្តោះអាសន្ន។ សូមព្យាយាមម្តងទៀតពេលក្រោយ។"
                      : "This feature is currently undergoing scheduled maintenance. Please check back shortly.")
                    : locale === "km"
                      ? "មុខងារនេះត្រូវបានបិទដោយអ្នកគ្រប់គ្រងប្រព័ន្ធ។"
                      : "This feature is currently disabled by platform administrators."}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                {pathname !== "/ai-song-cover" && (
                  <Link
                    href="/ai-song-cover"
                    prefetch={false}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B026FF] hover:bg-[#D896FF] px-4 py-2 text-xs font-semibold text-[#080B1A] transition"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{locale === "km" ? "សាកល្បងបម្លែងសំឡេងឥឡូវនេះ" : "Try Voice Conversion"}</span>
                  </Link>
                )}
                <Link
                  href="/dashboard"
                  prefetch={false}
                  className="inline-flex items-center justify-center rounded-xl border border-[#252D5C] bg-[#121733] hover:border-[#252D5C] px-4 py-2 text-xs font-semibold text-[#DDD6F3] transition"
                >
                  {locale === "km" ? "ត្រឡប់ទៅទំព័រដើម" : "Back to Studio Home"}
                </Link>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Studio Quick Search Modal */}
      {searchOpen && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/65 backdrop-blur-xs p-4 pt-16 sm:pt-24"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("studioNav.topbar.searchTrigger")}
            className="modal-panel w-full max-w-lg rounded-xl border border-[#252D5C] bg-[#121733] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-[#252D5C] px-4 py-3">
              <Search className="h-4 w-4 text-[#D896FF] shrink-0" />
              <input
                ref={searchInputRef}
                data-bare-input="true"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("studioNav.topbar.searchPlaceholder")}
                className="!bg-transparent !border-0 !shadow-none !ring-0 flex-1 text-sm text-[#F5F3FF] placeholder:text-[#71717A] outline-none focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#B8B3D1] hover:bg-[#192044]"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
              {searchableTools.length === 0 ? (
                <div className="px-3 py-8 text-center text-xs text-[#B8B3D1]">
                  {t("studioNav.topbar.noSearchResults")}
                </div>
              ) : (
                searchableTools.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={`search-${item.id}`}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        if (item.external && item.href && /^https?:\/\//i.test(item.href)) {
                          window.location.assign(item.href);
                        } else if (item.href) {
                          router.push(item.href);
                        }
                      }}
                      className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-[#192044] transition-colors group"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 text-[#D896FF] shrink-0" />
                        <span className="text-xs font-semibold text-[#F5F3FF] truncate">{item.label}</span>
                      </span>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[#71717A] shrink-0">
                        {item.section}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
