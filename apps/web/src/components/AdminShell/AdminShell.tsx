"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RouteProgressBar } from "@/components/RouteProgressBar";
import {
  Activity,
  AlertTriangle,
  AudioLines,
  AudioWaveform,
  BarChart3,
  Bell,
  BellRing,
  Bot,
  Boxes,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  Code2,
  Coins,
  Cpu,
  CreditCard,
  Database,
  DatabaseBackup,
  Disc3,
  ExternalLink,
  FileText,
  FlaskConical,
  Gauge,
  Globe,
  HardDrive,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Library,
  Languages,
  LifeBuoy,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  Mic2,
  Monitor,
  Moon,
  Music2,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Receipt,
  Repeat,
  Scale,
  Search,
  Server,
  Settings,
  ShieldAlert,
  Shield,
  ShieldCheck,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Upload,
  User,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  UserX,
  Wand2,
  Wrench,
  X,
} from "lucide-react";
import { adminApiFetch, apiFetch, setAccessToken, setCsrfToken } from "@/lib/api";
import { useI18n } from "@/i18n/I18nProvider";
import { OFFICIAL_DOMAINS, getAppDestination, getStudioDestination } from "@/lib/site-url";
import {
  ADMIN_NAV_DOMAINS,
  ADMIN_SIDEBAR_GROUPS,
  findAdminNavByPath,
  getAdminGroupLabel,
  getAdminItemLabel,
  type AdminGroupIconKey,
} from "@/lib/admin-navigation";
import { canAccessAdminGroup, isAdminProfile, normalizeAdminProfile } from "@/lib/admin-permissions";
import { resolveAdminPageTitle } from "@/lib/page-titles";
import {
  buildGpuPillFromProbe,
  deriveGpuWorkerState,
  formatGpuProviderName,
  GPU_STATUS_SYNC_EVENT,
  type GpuWorkerProbeInput,
} from "@/components/AdminSystemOverview/types";
import styles from "./AdminShell.module.css";

const GROUP_ICONS: Record<AdminGroupIconKey, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  "executive-dashboard": LayoutDashboard,
  "user-management": Users,
  "admin-rbac": ShieldCheck,
  "ai-governance": Scale,
  "ai-model-registry": Boxes,
  "ai-providers": Plug,
  "music-generation": Wand2,
  "voice-conversion": Mic2,
  "vocal-separation": AudioLines,
  "instrumental-generation": Music2,
  "remix-extension": Repeat,
  "mixing-mastering": SlidersHorizontal,
  "audio-processing": AudioWaveform,
  "audio-quality": Gauge,
  "music-ops": Activity,
  "studio-features": SlidersHorizontal,
  "music-library": Library,
  "copyright-licensing": Scale,
  "credits-usage": Coins,
  "plans-subscriptions": CreditCard,
  "analytics-bi": BarChart3,
  "support-feedback": LifeBuoy,
  "website-content": Globe,
  "developer-api": Code2,
  infrastructure: Server,
  "gpu-compute": Cpu,
  "database-storage": Database,
  "security-compliance": Shield,
  "monitoring-incidents": BellRing,
  "system-config-dr": KeyRound,
};

function getAdminItemIcon(id: string, href: string): React.ComponentType<{ className?: string; strokeWidth?: number }> {
  const key = `${id} ${href}`.toLowerCase();
  if (id === "website-general") return Settings;
  if (id === "website-homepage") return LayoutTemplate;
  if (id === "website-seo") return Search;
  if (id === "website-localization") return Languages;
  if (id === "social-login-providers") return LogIn;
  if (id === "announcements") return Megaphone;
  if (id === "website-maintenance") return ShieldAlert;
  if (id === "voice-models") return AudioLines;
  if (id === "model-registry") return Boxes;
  if (id === "register-model") return Upload;
  if (id === "voice-testing") return FlaskConical;
  if (id === "consent-licensing") return ShieldCheck;
  if (id === "studio-overview") return LayoutDashboard;
  if (id === "studio-tools") return Wrench;
  if (id === "studio-navigation") return PanelLeft;
  if (id === "studio-ai-routing") return Cpu;
  if (id === "studio-presets") return Sparkles;
  if (id === "studio-banners") return Megaphone;
  if (id === "all-users" || key.includes("directory")) return Users;
  if (id === "user-profiles") return UserCog;
  if (key.includes("pending") || key.includes("approval")) return Clock;
  if (key.includes("verified")) return UserCheck;
  if (key.includes("suspended") || key.includes("deleted") || key.includes("restrict")) return UserX;
  if (key.includes("invite") || key.includes("create") || key.includes("add") || key.includes("register")) return UserPlus;
  if (key.includes("role") || key.includes("permission") || key.includes("rbac") || key.includes("team")) return ShieldCheck;
  if (key.includes("mfa") || key.includes("secret") || key.includes("token") || key.includes("key")) return KeyRound;
  if (key.includes("security") || key.includes("password") || key.includes("access") || key.includes("auth")) return Lock;
  if (key.includes("session") || key.includes("device")) return Monitor;
  if (key.includes("history") || key.includes("audit") || key.includes("log")) return History;
  if (key.includes("notification") || key.includes("alert") || key.includes("announcement")) return Bell;
  if (key.includes("database") || key.includes("backup") || key.includes("recovery")) return DatabaseBackup;
  if (key.includes("gpu") || key.includes("worker") || key.includes("compute")) return Cpu;
  if (key.includes("cloud") || key.includes("integration") || key.includes("provider")) return Cloud;
  if (key.includes("storage") || key.includes("disk")) return HardDrive;
  if (key.includes("server") || key.includes("resource") || key.includes("infra")) return Server;
  if (key.includes("queue") || key.includes("job") || key.includes("activity") || key.includes("health") || key.includes("status") || key.includes("monitor")) return Activity;
  if (key.includes("voice") || key.includes("vocal")) return Mic2;
  if (key.includes("music") || key.includes("song") || key.includes("audio") || key.includes("library")) return Music2;
  if (key.includes("credit") || key.includes("coin") || key.includes("usage")) return Coins;
  if (key.includes("invoice") || key.includes("transaction") || key.includes("refund") || key.includes("revenue")) return Receipt;
  if (key.includes("plan") || key.includes("subscription") || key.includes("billing") || key.includes("promo")) return CreditCard;
  if (key.includes("analytic") || key.includes("stat") || key.includes("metric") || key.includes("performance") || key.includes("report")) return BarChart3;
  if (key.includes("model") || key.includes("version") || key.includes("engine")) return Boxes;
  if (key.includes("agent") || key.includes("ai") || key.includes("governance") || key.includes("policy") || key.includes("eval")) return Bot;
  if (key.includes("copyright") || key.includes("licens") || key.includes("moderation")) return Scale;
  if (key.includes("support") || key.includes("ticket") || key.includes("help")) return LifeBuoy;
  if (key.includes("setting") || key.includes("config") || key.includes("flag") || key.includes("maintenance")) return Wrench;
  if (key.includes("navigation") || key.includes("feature") || key.includes("studio") || key.includes("tool")) return Layers;
  if (key.includes("user") || key.includes("profile") || key.includes("account")) return User;
  if (key.includes("risk") || key.includes("failed") || key.includes("incident")) return AlertTriangle;
  return FileText;
}

const ADMIN_CLIENT_CACHE_TTL_MS = 300_000;
let cachedAdminProfile: any = null;
let cachedAdminCheckedAt = 0;
let cachedAdminAlerts: any[] = [];
let cachedAdminGpuPill: { online: boolean; label: string } | null = null;
let cachedAdminChromeAt = 0;
let hasAnimatedAdminShell = false;

function AdminShellInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || "/dashboard";
  const { locale, setLocale } = useI18n();
  const isKm = locale === "km";

  const [admin, setAdmin] = useState<any>(() => cachedAdminProfile);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [shellSettled] = useState<boolean>(() => hasAnimatedAdminShell);
  const [darkMode, setDarkMode] = useState(true);
  const [redirectingHost, setRedirectingHost] = useState(false);
  const [websiteUrl, setWebsiteUrl] = useState<string>(OFFICIAL_DOMAINS.app);
  const [studioUrl, setStudioUrl] = useState<string>(OFFICIAL_DOMAINS.studio);
  const [menuSearch, setMenuSearch] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => ({
    [findAdminNavByPath(pathname)?.groupId || "executive-dashboard"]: true,
  }));

  // Command Center: Global Search & Notifications
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<any>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [alerts, setAlerts] = useState<any[]>(() => cachedAdminAlerts);
  const [gpuPill, setGpuPill] = useState<{ online: boolean; label: string } | null>(() => cachedAdminGpuPill);
  const [clearingAlerts, setClearingAlerts] = useState(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const cascadeRootRef = useRef<HTMLDivElement>(null);

  const replayCascadeAnimations = useCallback(() => {
    const el = cascadeRootRef.current;
    if (!el) return;
    el.classList.add("admin-anim-reset");
    void el.offsetWidth;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        el.classList.remove("admin-anim-reset");
      });
    });
  }, []);

  const handleMainClickCapture = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      const target = event.target as HTMLElement | null;
      const btn = target?.closest("button");
      if (!btn || btn.hasAttribute("disabled")) return;
      const text = `${btn.textContent || ""} ${btn.getAttribute("aria-label") || ""} ${btn.getAttribute("title") || ""}`.toLowerCase();
      if (
        text.includes("ផ្ទុកឡើងវិញ") ||
        text.includes("refresh") ||
        text.includes("ពិនិត្យឥឡូវ") ||
        text.includes("reload")
      ) {
        replayCascadeAnimations();
      }
    },
    [replayCascadeAnimations]
  );

  const activeNavItem = useMemo(() => findAdminNavByPath(pathname), [pathname]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      const label = activeNavItem
        ? getAdminItemLabel(activeNavItem.id, activeNavItem.label, isKm, activeNavItem.labelKm)
        : undefined;
      document.title = resolveAdminPageTitle(pathname, locale, label);
    }
  }, [activeNavItem, isKm, locale, pathname]);

  useEffect(() => {
    hasAnimatedAdminShell = true;
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [accountMenuOpen]);

  useEffect(() => {
    const onSearchShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      } else if (searchOpen && event.key === "Escape") {
        setSearchOpen(false);
        setSearchTerm("");
        setSearchResults(null);
      }
    };
    window.addEventListener("keydown", onSearchShortcut);
    return () => window.removeEventListener("keydown", onSearchShortcut);
  }, [searchOpen]);

  // Restore theme & expanded sidebar groups on client (zero hydration mismatch)
  useEffect(() => {
    const pref = document.documentElement.dataset.adminThemePref;
    try {
      const saved = window.localStorage.getItem("musickh_admin_theme");
      const resolved = pref === "light" || saved === "light" ? "light" : "dark";
      setDarkMode(resolved === "dark");
      if (resolved === "dark" && pref !== "dark") {
        document.cookie = "kh_admin_theme=dark; path=/; max-age=31536000; samesite=lax";
        document.documentElement.dataset.adminThemePref = "dark";
      }
    } catch {
      setDarkMode(pref !== "light");
    }

    try {
      const raw = window.localStorage.getItem("musickh_admin_expanded_groups");
      const parsed = raw ? (JSON.parse(raw) as Record<string, boolean>) : { dashboard: true };
      const previouslyOpen = Object.keys(parsed).find((groupId) => parsed[groupId]);
      const groupToOpen = activeNavItem?.groupId || previouslyOpen || "dashboard";
      const next = { [groupToOpen]: true };
      setExpandedGroups(next);
      window.localStorage.setItem("musickh_admin_expanded_groups", JSON.stringify(next));
    } catch {
      if (activeNavItem) {
        const next = { [activeNavItem.groupId]: true };
        setExpandedGroups(next);
        try {
          window.localStorage.setItem("musickh_admin_expanded_groups", JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
      }
    }
  }, [activeNavItem]);

  useEffect(() => {
    setWebsiteUrl(getAppDestination("/"));
    setStudioUrl(getStudioDestination("/"));
    if (typeof window !== "undefined" && !window.location.hostname.startsWith("admin.")) {
      if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
        setRedirectingHost(true);
        const port = window.location.port ? `:${window.location.port}` : "";
        window.location.replace(
          `http://admin.localhost${port}${window.location.pathname}${window.location.search}`
        );
        return;
      }
    }

    const cacheFresh = Boolean(cachedAdminProfile) && Date.now() - cachedAdminCheckedAt < ADMIN_CLIENT_CACHE_TTL_MS;
    if (cacheFresh) {
      setAdmin(cachedAdminProfile);
      return;
    }

    let cancelled = false;
    const verifyAdminClientSession = async (attempt = 0): Promise<void> => {
      try {
        const u = await adminApiFetch<any>("/admin/auth/me");
        if (cancelled) return;
        if (u.csrf_token) setCsrfToken(u.csrf_token);
        const profile = normalizeAdminProfile(u);
        if (!isAdminProfile(profile)) {
          cachedAdminProfile = null;
          cachedAdminCheckedAt = 0;
          cachedAdminAlerts = [];
          cachedAdminGpuPill = null;
          cachedAdminChromeAt = 0;
          router.replace("/login");
          return;
        }
        cachedAdminProfile = profile;
        cachedAdminCheckedAt = Date.now();
        setAdmin(profile);
        if (Date.now() - cachedAdminChromeAt > ADMIN_CLIENT_CACHE_TTL_MS) {
          cachedAdminChromeAt = Date.now();
          apiFetch<{ alerts: any[] }>("/admin/notifications")
            .then((n) => {
              const nextAlerts = n.alerts || [];
              cachedAdminAlerts = nextAlerts;
              if (!cancelled) setAlerts(nextAlerts);
            })
            .catch(() => {});
          fetch("/api/admin/system-probes", {
            method: "GET",
            credentials: "include",
            cache: "no-store",
            headers: { Accept: "application/json" },
          })
            .then((res) => (res.ok ? res.json() : null))
            .then((probes: { services?: { apiReadiness?: { details?: { gpuWorker?: GpuWorkerProbeInput } } } } | null) => {
              const pill = buildGpuPillFromProbe(probes?.services?.apiReadiness?.details?.gpuWorker);
              if (pill) {
                cachedAdminGpuPill = pill;
                if (!cancelled) setGpuPill(cachedAdminGpuPill);
                return;
              }
              return apiFetch<any>("/admin/overview").then((ov) => {
                if (!ov) return;
                const gpu = ov?.infrastructure?.gpu_worker as GpuWorkerProbeInput | undefined;
                const isMock = Boolean(ov?.infrastructure?.is_mock_mode);
                const fallbackState = isMock ? "STANDBY" : deriveGpuWorkerState(gpu);
                const online = fallbackState === "LIVE";
                const label = isMock
                  ? "Mock"
                  : online
                    ? formatGpuProviderName(gpu?.provider)
                    : fallbackState === "DOWN"
                      ? "Offline"
                      : "Standby";
                cachedAdminGpuPill = { online, label };
                if (!cancelled) setGpuPill(cachedAdminGpuPill);
              });
            })
            .catch(() => {});
        }
      } catch (err: any) {
        if (cancelled) return;
        const status = typeof err?.status === "number" ? err.status : 0;
        if (status === 401 || status === 403) {
          cachedAdminProfile = null;
          cachedAdminCheckedAt = 0;
          cachedAdminAlerts = [];
          cachedAdminGpuPill = null;
          cachedAdminChromeAt = 0;
          router.replace("/login");
          return;
        }
        if (attempt < 1) {
          setTimeout(() => {
            if (!cancelled) void verifyAdminClientSession(attempt + 1);
          }, 800);
        }
      }
    };

    void verifyAdminClientSession();
    return () => {
      cancelled = true;
    };
  }, [router]);

  // Keep global Admin header GPU pill synchronized with SystemFlowMap on the exact same 15s poll cycle
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    let lastSyncedAt = 0;

    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<{ online: boolean; label: string } | null>).detail;
      if (!detail) return;
      lastSyncedAt = Date.now();
      cachedAdminGpuPill = detail;
      setGpuPill(detail);
    };

    const pollGpuPill = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (Date.now() - lastSyncedAt < 12_000) return;
      fetch("/api/admin/system-probes", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((probes: { services?: { apiReadiness?: { details?: { gpuWorker?: GpuWorkerProbeInput } } } } | null) => {
          if (cancelled) return;
          const pill = buildGpuPillFromProbe(probes?.services?.apiReadiness?.details?.gpuWorker);
          if (pill) {
            lastSyncedAt = Date.now();
            cachedAdminGpuPill = pill;
            setGpuPill(pill);
          }
        })
        .catch(() => {});
    };

    window.addEventListener(GPU_STATUS_SYNC_EVENT, handleSync);
    const interval = window.setInterval(pollGpuPill, 15_000);
    return () => {
      cancelled = true;
      window.removeEventListener(GPU_STATUS_SYNC_EVENT, handleSync);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (!pendingHref) return;
    const timeout = window.setTimeout(() => setPendingHref(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [pendingHref]);

  const toggleGroup = (groupId: string) => {
    if (collapsed) {
      setCollapsed(false);
    }
    setExpandedGroups((prev) => {
      const next = prev[groupId] ? {} : { [groupId]: true };
      try {
        window.localStorage.setItem("musickh_admin_expanded_groups", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const clearNotifications = async () => {
    if (alerts.length === 0 || clearingAlerts) return;
    setClearingAlerts(true);
    setNotificationError(null);
    try {
      await apiFetch("/admin/notifications", { method: "DELETE" });
      setAlerts([]);
    } catch (err) {
      setNotificationError(
        err instanceof Error
          ? err.message
          : isKm
            ? "មិនអាចសម្អាតការជូនដំណឹងបានទេ។"
            : "Could not clear notifications."
      );
    } finally {
      setClearingAlerts(false);
    }
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      const mode = next ? "dark" : "light";
      try {
        window.localStorage.setItem("musickh_admin_theme", mode);
        document.cookie = `kh_admin_theme=${mode}; path=/; max-age=31536000; samesite=lax`;
        document.documentElement.dataset.adminThemePref = mode;
      } catch {
        // ignore
      }
      return next;
    });
  };

  const runGlobalSearch = async (q: string) => {
    setSearchTerm(q);
    if (q.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    try {
      const res = await apiFetch<any>(`/admin/search?q=${encodeURIComponent(q.trim())}`);
      setSearchResults(res);
    } catch {
      setSearchResults(null);
    }
  };

  const handleLogout = async () => {
    try {
      await adminApiFetch("/admin/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    cachedAdminProfile = null;
    cachedAdminCheckedAt = 0;
    cachedAdminAlerts = [];
    cachedAdminGpuPill = null;
    cachedAdminChromeAt = 0;
    setAccessToken("");
    window.location.replace("/login");
  };

  const isSuperAdmin = admin?.rbac_role === "super_admin";

  const visibleDomains = useMemo(
    () => ADMIN_NAV_DOMAINS.filter((d) => !d.superAdminOnly || isSuperAdmin),
    [isSuperAdmin],
  );

  const visibleGroups = useMemo(() => {
    return ADMIN_SIDEBAR_GROUPS
      .filter((group) => (!group.superAdminOnly || isSuperAdmin) && canAccessAdminGroup(admin, group.id))
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => !item.superAdminOnly || isSuperAdmin),
      }))
      .filter((group) => group.items.length > 0);
  }, [admin, isSuperAdmin]);

  const filteredGroups = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return visibleGroups;
    return visibleGroups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (i) =>
            i.label.toLowerCase().includes(q) ||
            getAdminItemLabel(i.id, i.label, true).toLowerCase().includes(q) ||
            g.label.toLowerCase().includes(q) ||
            getAdminGroupLabel(g.id, g.label, true).toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [menuSearch, visibleGroups]);

  const groupedByDomain = useMemo(() => {
    return visibleDomains
      .map((domain) => ({
        domain,
        groups: filteredGroups.filter((g) => (g.domain || "admin-console") === domain.id),
      }))
      .filter((section) => section.groups.length > 0);
  }, [filteredGroups, visibleDomains]);

  const menuMatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{ id: string; label: string; groupLabel: string; href: string }> = [];
    for (const grp of visibleGroups) {
      const grpLabel = getAdminGroupLabel(grp.id, grp.label, isKm, grp.labelKm);
      for (const item of grp.items) {
        const itemLabel = getAdminItemLabel(item.id, item.label, isKm, item.labelKm);
        if (
          item.label.toLowerCase().includes(q) ||
          itemLabel.toLowerCase().includes(q) ||
          grp.label.toLowerCase().includes(q) ||
          grpLabel.toLowerCase().includes(q)
        ) {
          results.push({ id: `${grp.id}:${item.id}`, label: itemLabel, groupLabel: grpLabel, href: item.href });
        }
      }
    }
    return results.slice(0, 8);
  }, [isKm, searchTerm, visibleGroups]);

  const ownerRestrictedRoute = useMemo(() => {
    if (!admin || isSuperAdmin) return false;
    if (activeNavItem?.superAdminOnly) return true;
    if (activeNavItem?.groupId && !canAccessAdminGroup(admin, activeNavItem.groupId)) return true;
    return false;
  }, [activeNavItem, admin, isSuperAdmin]);

  const accountName = String(admin?.display_name || admin?.email || "Admin").trim();

  if (redirectingHost) {
    return <div className="min-h-screen bg-black" />;
  }

  const renderSidebar = (onNavigate?: () => void) => (
    <>
      <div
        className={`h-[50px] pb-3 border-b border-[#E5E7EB] flex items-center shrink-0 ${
          collapsed ? "justify-center px-0" : "justify-between gap-2.5 px-1"
        }`}
      >
        {!collapsed && (
          <Link
            href="/dashboard"
            prefetch={false}
            data-admin-brand="true"
            onClick={onNavigate}
            className="group flex min-w-0 items-center gap-2.5 py-0.5 rounded-lg focus:outline-none active:!transform-none"
          >
            <span
              className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                darkMode
                  ? "border-white/15 bg-[#EDEDED] text-[#0A0A0A]"
                  : "border-[#E5E7EB] bg-[#171717] text-white"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex flex-col">
              <div
                className="flex items-center gap-1.5 text-[14px]"
                style={{
                  fontFamily: "var(--font-family-en)",
                  letterSpacing: "-0.015em",
                  lineHeight: "18px",
                }}
              >
                <span className={`font-semibold ${darkMode ? "text-[#EDEDED]" : "text-[#171717]"}`}>
                  Admin
                </span>
                <span className={`font-medium ${darkMode ? "text-white" : "text-[#525252]"}`}>
                  Console
                </span>
              </div>
              <span
                className={`mt-0.5 truncate text-[9.5px] font-semibold uppercase ${
                  darkMode ? "text-[#71717A]" : "text-[#737373]"
                }`}
                style={{
                  fontFamily: "var(--font-family-en)",
                  letterSpacing: "0.16em",
                  lineHeight: "12px",
                }}
              >
                MusicKH AI · Admin
              </span>
            </div>
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden lg:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-muted)] hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text)] transition-colors"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
        </button>
      </div>

      {!collapsed && (
        <div className="pt-2.5 pb-1">
          <div className="relative">
            <Search className="h-4 w-4 text-[#B8B3D1] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              placeholder={isKm ? "ស្វែងរកម៉ឺនុយ..." : "Search menu..."}
              aria-label={isKm ? "ស្វែងរកម៉ឺនុយ" : "Search sidebar menu"}
              className="admin-input w-full h-9 rounded-lg pl-9 pr-3 text-xs"
            />
          </div>
        </div>
      )}

      <nav
        aria-label="Admin Console Navigation"
        className={`flex-1 min-h-0 overflow-y-auto studio-scroll py-2 space-y-0.5 ${collapsed ? "px-0" : "px-1"}`}
      >
        {groupedByDomain.map(({ domain, groups }, domainIdx) => (
          <div key={domain.id} className={`space-y-0.5 ${domainIdx > 0 && !collapsed ? (darkMode ? "pt-2.5 mt-2 border-t border-[#1F1F23]" : "pt-2.5 mt-2 border-t border-[#E5E7EB]") : ""}`}>
            {!collapsed && (
              <div className="px-2.5 pt-0.5 pb-1 flex items-center justify-between gap-2">
                <span className={`text-[10px] font-bold uppercase tracking-[0.14em] truncate ${darkMode ? "text-[#7E82A8]" : "text-[#737373]"}`}>
                  {isKm ? domain.labelKm : domain.label}
                </span>
                <span className={`text-[10px] font-semibold tabular-nums ${darkMode ? "text-[#5F648A]" : "text-[#A3A3A3]"}`}>
                  {groups.length}
                </span>
              </div>
            )}
            {groups.map((grp) => {
              const GroupIcon = GROUP_ICONS[grp.icon] || Cpu;
              const hasActiveChild = activeNavItem?.groupId === grp.id;
              const isOpen = Boolean(menuSearch.trim()) || Boolean(expandedGroups[grp.id]);

              if (collapsed) {
                return (
                  <button
                    key={grp.id}
                    type="button"
                    title={getAdminGroupLabel(grp.id, grp.label, isKm)}
                    onClick={() => {
                      setCollapsed(false);
                      setExpandedGroups({ [grp.id]: true });
                    }}
                    className={`flex h-9 w-9 mx-auto items-center justify-center rounded-lg transition-colors ${
                      hasActiveChild
                        ? "bg-[var(--vc-subcard)] text-[#8A12D6]"
                        : "text-[#737373] hover:text-[#171717] hover:bg-[#F5F5F5]"
                    }`}
                  >
                    <GroupIcon strokeWidth={1.75} className="h-4 w-4 shrink-0" />
                  </button>
                );
              }

              return (
                <div key={grp.id}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(grp.id)}
                    aria-expanded={isOpen}
                    aria-controls={`nav-group-${grp.id}`}
                    className={`${styles.sidebarGroupBtn} w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors duration-150 active:!transform-none ${
                      hasActiveChild
                        ? darkMode
                          ? `${styles.sidebarGroupBtnActive} bg-white/[0.08] text-white`
                          : `${styles.sidebarGroupBtnActive} bg-black/[0.06] text-[#171717]`
                        : darkMode
                          ? "text-[#EDEDED] hover:text-white hover:bg-white/[0.04]"
                          : "text-[#525252] hover:text-[#171717] hover:bg-[#F5F5F5]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <GroupIcon
                        strokeWidth={1.75}
                        className={`h-4 w-4 shrink-0 ${
                          hasActiveChild || isOpen
                            ? darkMode
                              ? "text-[#EDEDED]"
                              : "text-[#171717]"
                            : darkMode
                              ? "text-[#D4D4D8]"
                              : "text-[#666666]"
                        }`}
                      />
                      <span className="truncate">{getAdminGroupLabel(grp.id, grp.label, isKm, grp.labelKm)}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`${styles.sidebarCountBadge} inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1 tabular-nums ${
                          hasActiveChild || isOpen
                            ? darkMode
                              ? "bg-white/[0.1] text-[#EDEDED]"
                              : "bg-black/[0.08] text-[#171717]"
                            : darkMode
                              ? "bg-white/[0.05] text-[#71717A]"
                              : "bg-[#F4F4F5] text-[#71717A]"
                        }`}
                      >
                        {grp.items.length}
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                          isOpen
                            ? darkMode
                              ? "rotate-180 text-[#EDEDED]"
                              : "rotate-180 text-[#171717]"
                            : "text-[#71717A]"
                        }`}
                      />
                    </span>
                  </button>

                  <div
                    id={`nav-group-${grp.id}`}
                    className="accordion-grid"
                    data-open={isOpen ? "true" : "false"}
                  >
                    <div>
                      <div
                        className={`ml-4 pl-3 pr-0.5 border-l py-1.5 space-y-1 ${
                          darkMode ? "border-[#1F1F23]" : "border-[#E5E7EB]"
                        }`}
                      >
                        {grp.items.map((item) => {
                          const isActive = pendingHref ? pendingHref === item.href : pathname === item.href;
                          const ItemIcon = getAdminItemIcon(item.id, item.href);
                          return (
                            <Link
                              key={item.id}
                              href={item.href}
                              prefetch={false}
                              onPointerDown={() => {
                                if (item.href !== pathname) setPendingHref(item.href);
                              }}
                              onClick={() => {
                                if (item.href !== pathname) setPendingHref(item.href);
                                onNavigate?.();
                              }}
                              className={`${styles.sidebarItemLink} group/item flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 ${
                                isActive
                                  ? darkMode
                                    ? `${styles.sidebarItemLinkActive} bg-[#1A1A1A] text-[#FFFFFF] font-semibold`
                                    : `${styles.sidebarItemLinkActive} bg-[#F4F4F5] text-[#000000] font-semibold`
                                  : darkMode
                                    ? "text-[#EDEDED] hover:text-white hover:bg-[#1A1A1A]"
                                    : "text-[#666666] hover:text-[#171717] hover:bg-[#F4F4F5]"
                              }`}
                            >
                              <ItemIcon
                                strokeWidth={1.75}
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  isActive
                                    ? darkMode
                                      ? "text-white"
                                      : "text-[#171717]"
                                    : darkMode
                                      ? "text-[#D4D4D8] group-hover/item:text-white"
                                      : "text-[#666666] group-hover/item:text-[#171717]"
                                }`}
                              />
                              <span className="truncate">
                                {getAdminItemLabel(item.id, item.label, isKm, item.labelKm)}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="space-y-1.5 pt-2.5 border-t border-[#E5E7EB] shrink-0">
        <a
          href={websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open Website"
          className={`!hidden flex items-center rounded-lg border border-[#E5E7EB] bg-white text-xs font-semibold text-[#525252] hover:text-[#171717] hover:bg-[#F5F5F5] transition ${
            collapsed ? "h-9 w-9 mx-auto justify-center px-0" : "h-8 justify-between px-2.5"
          }`}
        >
          {collapsed ? (
            <Globe className="h-4 w-4 text-[#737373] shrink-0" />
          ) : (
            <>
              <span className="inline-flex items-center gap-2 truncate">
                <Globe className="h-3.5 w-3.5 text-[#737373] shrink-0" />
                <span>Open Website</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-[#737373] shrink-0" />
            </>
          )}
        </a>
        <a
          href={studioUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open Studio"
          className={`!hidden flex items-center rounded-lg btn-secondary text-xs font-semibold ${
            collapsed ? "h-9 w-9 mx-auto justify-center px-0" : "h-8 justify-between px-2.5"
          }`}
        >
          {collapsed ? (
            <ExternalLink className="h-4 w-4 text-[var(--vc-muted)] shrink-0" />
          ) : (
            <>
              <span>Open Studio</span>
              <ExternalLink className="h-3.5 w-3.5 text-[var(--vc-muted)] shrink-0" />
            </>
          )}
        </a>
      </div>
    </>
  );

  return (
    <div
      data-admin-shell="true"
      data-admin-ready="true"
      data-admin-shell-settled={shellSettled ? "true" : "false"}
      data-admin-theme={darkMode ? "dark" : "light"}
      className={`min-h-screen lg:h-screen lg:overflow-hidden flex ${
        darkMode ? styles.shellDark : styles.shellLight
      }`}
    >
      <RouteProgressBar active={Boolean(pendingHref)} variant="admin" />
      <aside
        className={`hidden lg:flex h-full flex-col border-r p-3 shrink-0 transition-[width,background-color,border-color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          darkMode ? styles.sidebarDark : styles.sidebarLight
        } ${collapsed ? "w-[68px]" : "w-72"}`}
      >
        {renderSidebar()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className={`drawer-enter w-72 border-r p-4 flex flex-col shadow-xl ${
              darkMode ? "bg-[#09090B] border-[#1F1F23]" : "bg-white border-[#E5E7EB]"
            }`}
          >
            <div className="flex items-center justify-end mb-1">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-[#737373] hover:text-[#171717] hover:bg-[#F5F5F5]"
                aria-label="Close admin menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebar(() => setMobileOpen(false))}
          </div>
          <div className="flex-1 bg-black/40 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <header
          className={`h-14 shrink-0 border-b px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30 ${
            darkMode ? "border-[#262626] bg-[#000000]" : "border-[#EAEAEA] bg-[#FFFFFF]"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#262626] bg-[#111111] text-[#EDEDED]"
              aria-label="Open admin menu"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs shrink-0">
            <Link
              href="/infrastructure/gpu-workers"
              prefetch={false}
              className={`hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[11px] font-medium transition-colors ${
                darkMode
                  ? "border-[#262626] bg-[#111111] text-[#EDEDED] hover:border-[#404040]"
                  : "border-[#E5E7EB] bg-white text-[#171717] hover:border-[#D4D4D8]"
              }`}
              title={isKm ? "ស្ថានភាព GPU Worker" : "GPU Worker Status"}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  gpuPill?.online ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
              <span>GPU:</span>
              <span className="tabular-nums">
                {gpuPill
                  ? gpuPill.online
                    ? isKm
                      ? "សកម្ម"
                      : "Live"
                    : gpuPill.label === "Offline"
                      ? isKm
                        ? "ដាច់ការភ្ជាប់"
                        : "Offline"
                      : isKm
                        ? "រង់ចាំ"
                        : "Standby"
                  : "..."}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title={isKm ? "ស្វែងរកក្នុង Admin (⌘K)" : "Search Admin (⌘K)"}
              aria-label={isKm ? "ស្វែងរកក្នុង Admin" : "Search Admin"}
              className={`inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 transition-colors ${
                darkMode
                  ? "border-[#262626] bg-[#111111] text-[#A1A1AA] hover:border-[#404040] hover:text-[#EDEDED]"
                  : "border-[#E5E7EB] bg-white text-[#525252] hover:text-[#171717]"
              }`}
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <kbd className="hidden md:inline font-mono text-[10px] text-[#71717A]">⌘K</kbd>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-muted)] hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text)] transition-colors"
                aria-label="Admin notifications"
              >
                <Bell className="h-3.5 w-3.5" />
                {alerts.length > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-md bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center">
                    {alerts.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="popover-enter absolute right-0 mt-2 w-80 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] shadow-xl p-3 space-y-2 z-50">
                  <div className="flex items-center justify-between gap-3 text-xs font-bold text-[#171717]">
                    <span>{isKm ? "ការព្រមានប្រតិបត្តិការ" : "Operational Alerts"}</span>
                    <div className="flex items-center gap-2">
                      {alerts.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void clearNotifications()}
                          disabled={clearingAlerts}
                          className="text-[10px] font-semibold text-[var(--vc-muted)] hover:underline disabled:opacity-50"
                        >
                          {clearingAlerts ? (isKm ? "កំពុងសម្អាត..." : "Clearing...") : isKm ? "សម្អាតទាំងអស់" : "Clear all"}
                        </button>
                      )}
                      <button type="button" onClick={() => setNotifOpen(false)} aria-label={isKm ? "បិទ" : "Close"} className="text-[#737373]">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {notificationError && (
                    <p role="alert" className="text-[10px] text-rose-500">{notificationError}</p>
                  )}
                  {alerts.length === 0 ? (
                    <p className="text-xs text-[#737373] py-2">
                      {isKm ? "ប្រព័ន្ធទាំងអស់ដំណើរការធម្មតា។" : "All systems nominal."}
                    </p>
                  ) : (
                    alerts.map((a) => (
                      <Link
                        key={a.id}
                        href="/dashboard/notifications"
                        prefetch={false}
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-lg border border-[#E5E7EB] bg-[#F5F3FF] p-2.5"
                      >
                        <div className="text-[10px] font-bold uppercase text-[var(--vc-muted)]">{a.severity} • {a.source}</div>
                        <div className="text-xs text-[#171717] mt-0.5">{a.message}</div>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLocale(isKm ? "en" : "km")}
              title={isKm ? "Switch to English" : "ប្តូរទៅភាសាខ្មែរ"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-hover)] transition-colors active:!transform-none"
              aria-label={isKm ? "Switch to English" : "ប្តូរទៅភាសាខ្មែរ"}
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

            <button
              type="button"
              onClick={toggleDarkMode}
              title={
                darkMode
                  ? isKm
                    ? "ប្តូរទៅរបៀបភ្លឺ"
                    : "Switch to Light Mode"
                  : isKm
                    ? "ប្តូរទៅរបៀបងងឹត"
                    : "Switch to Dark Mode"
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-muted)] hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text)] transition-colors"
              aria-label="Toggle admin canvas theme"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5 text-rose-500" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <div className="relative" ref={accountMenuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                aria-label={isKm ? "បើកម៉ឺនុយគណនីអ្នកគ្រប់គ្រង" : "Open administrator account menu"}
                title={accountName}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-muted)] hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text)] transition-colors cursor-pointer"
              >
                <User className="h-3.5 w-3.5 shrink-0" />
              </button>
              {accountMenuOpen && (
                <div role="menu" className={`popover-enter absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border p-1.5 shadow-2xl ${darkMode ? "border-[#27272A] bg-[#0A0A0A]" : "border-[#E5E7EB] bg-white"}`}>
                  <div className={`mb-1 border-b px-2.5 py-2 ${darkMode ? "border-[#222226]" : "border-[#E5E7EB]"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-[#F5F3FF]">{accountName}</p>
                      <span className="rounded-md bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--vc-muted)] shrink-0">
                        {isSuperAdmin ? "Super Admin" : "Admin"}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-[#9498B8] mt-0.5">{admin?.email || ""}</p>
                  </div>

                  {/* Account Sub-Menu */}
                  <div className="px-2 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                    {isKm ? "គណនីផ្ទាល់ខ្លួន" : "Account"}
                  </div>
                  {[
                    { href: "/account", labelEn: "Profile Overview", labelKm: "ព័ត៌មានគណនី", Icon: User },
                    { href: "/account/edit", labelEn: "Edit Profile", labelKm: "កែសម្រួលប្រវត្តិរូប", Icon: UserCog },
                    { href: "/account/preferences", labelEn: "Preferences", labelKm: "ការកំណត់ផ្ទាល់ខ្លួន", Icon: Settings },
                    { href: "/account/notifications", labelEn: "Notifications", labelKm: "ការជូនដំណឹង", Icon: Bell },
                  ].map(({ href, labelEn, labelKm, Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      prefetch={false}
                      role="menuitem"
                      onClick={() => setAccountMenuOpen(false)}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition ${
                        pathname === href
                          ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)] font-semibold"
                          : "text-[var(--vc-text)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text-strong)]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 text-[#9498B8]" />
                      <span>{isKm ? labelKm : labelEn}</span>
                    </Link>
                  ))}

                  {/* Security Sub-Menu */}
                  <div className="mt-1 border-t border-[var(--vc-border)] px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                    {isKm ? "សុវត្ថិភាព និងសម័យប្រើប្រាស់" : "Security & Access"}
                  </div>
                  {[
                    { href: "/account/security", labelEn: "Security Center", labelKm: "មជ្ឈមណ្ឌលសុវត្ថិភាព", Icon: Shield },
                    { href: "/account/password", labelEn: "Change Password", labelKm: "ប្ដូរពាក្យសម្ងាត់", Icon: Lock },
                    { href: "/account/mfa", labelEn: "Two-Factor (MFA)", labelKm: "សុវត្ថិភាព ២ ជាន់ (MFA)", Icon: KeyRound },
                    { href: "/account/sessions", labelEn: "Active Sessions", labelKm: "សម័យប្រើប្រាស់សកម្ម", Icon: Monitor },
                    { href: "/account/login-history", labelEn: "Login History", labelKm: "ប្រវត្តិការចូលគណនី", Icon: History },
                    { href: "/account/tokens", labelEn: "API Tokens", labelKm: "API Tokens", Icon: Code2 },
                  ].map(({ href, labelEn, labelKm, Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      prefetch={false}
                      role="menuitem"
                      onClick={() => setAccountMenuOpen(false)}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition ${
                        pathname === href
                          ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)] font-semibold"
                          : "text-[var(--vc-text)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text-strong)]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 text-[#9498B8]" />
                      <span>{isKm ? labelKm : labelEn}</span>
                    </Link>
                  ))}

                  {/* Platform Links */}
                  <div className="my-1 border-t border-[var(--vc-border)]" />
                  <a
                    href={websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--vc-text)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text-strong)]"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#9498B8]" />
                    <span className="flex-1">{isKm ? "ចូលមើលវេបសាយ" : "Visit Website"}</span>
                    <ExternalLink className="h-3 w-3 text-[#71717A]" />
                  </a>
                  <a
                    href={studioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--vc-text)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text-strong)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#9498B8]" />
                    <span className="flex-1">{isKm ? "ចូលមើល Studio" : "Visit Studio"}</span>
                    <ExternalLink className="h-3 w-3 text-[#71717A]" />
                  </a>
                  <div className="my-1 border-t border-[var(--vc-border)]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-500 hover:bg-[var(--vc-subcard)] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {isKm ? "ចាកចេញ" : "Log out"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main
          key={pathname}
          onClickCapture={handleMainClickCapture}
          className="flex-1 overflow-y-auto studio-scroll p-5 lg:p-7"
        >
          <div ref={cascadeRootRef} className="w-full admin-cascade-root">
            {ownerRestrictedRoute ? (
              <div className="admin-panel rounded-xl p-8 text-center space-y-3 max-w-lg mx-auto mt-10">
                <Shield className="h-10 w-10 text-rose-500 mx-auto" />
                <h2 className="text-lg font-bold text-white">
                  {isKm ? "គ្មានសិទ្ធិចូលប្រើផ្នែកនេះ" : "Restricted Access"}
                </h2>
                <p className="text-xs text-[#B8B3D1]">
                  {isKm
                    ? "គណនីរបស់អ្នកមិនមានសិទ្ធិចូលកំណត់ផ្នែកនេះទេ។ សូមទាក់ទងអ្នកគ្រប់គ្រងប្រព័ន្ធប្រសិនបើត្រូវការការកែប្រែ។"
                    : "Your account does not have permission to access this section. Contact the system administrator for changes."}
                </p>
                <div className="pt-2">
                  <Link href="/dashboard" prefetch={false} className="btn-primary inline-flex items-center rounded-lg px-4 py-2 text-xs font-semibold">
                    {isKm ? "ត្រឡប់ទៅផ្ទាំងគ្រប់គ្រង" : "Back to Dashboard"}
                  </Link>
                </div>
              </div>
            ) : (
              children
            )}
          </div>
        </main>
      </div>

      {searchOpen && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/65 p-4 pt-16 backdrop-blur-xs sm:pt-24"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSearchOpen(false);
          }}
        >
          <div role="dialog" aria-modal="true" aria-label={isKm ? "ស្វែងរកក្នុង Admin" : "Search Admin"} className={`modal-panel w-full max-w-lg overflow-hidden rounded-xl border shadow-2xl ${darkMode ? "border-[#27272A] bg-[#0A0A0A] text-[#EDEDED]" : "border-[#E5E7EB] bg-white text-[#171717]"}`}>
            <div className={`flex items-center gap-2.5 border-b px-4 py-3 ${darkMode ? "border-[#222226]" : "border-[#E5E7EB]"}`}>
              <Search className="h-4 w-4 shrink-0 text-[#A1A1AA]" />
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => runGlobalSearch(e.target.value)}
                placeholder={
                  isKm
                    ? "ស្វែងរកអ្នកប្រើប្រាស់ ការងារ ម៉ូដែលសំឡេង ឯកសារ កំណត់ហេតុសវនកម្ម..."
                    : "Search users, jobs, voice models, files, audit logs..."
                }
                className={`!border-0 !bg-transparent flex-1 text-sm !outline-none !ring-0 placeholder:text-[#71717A] focus:!border-0 focus:!outline-none focus:!ring-0 ${darkMode ? "text-[#EDEDED]" : "text-[#171717]"}`}
              />
              <button type="button" onClick={() => { setSearchOpen(false); setSearchTerm(""); setSearchResults(null); }} aria-label={isKm ? "បិទការស្វែងរក" : "Close search"} className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${darkMode ? "text-[#A1A1AA] hover:bg-white/[0.06]" : "text-[#737373] hover:bg-[#F5F5F5]"}`}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 text-sm">
              {searchTerm.trim().length < 2 ? (
                <p className="px-3 py-8 text-center text-xs text-[#B8B3D1]">
                  {isKm
                    ? "វាយយ៉ាងតិច ២ តួអក្សរ ដើម្បីស្វែងរកម៉ឺនុយ និងទិន្នន័យទូទាំងប្រព័ន្ធ។"
                    : "Type at least 2 characters to search menus and control plane records."}
                </p>
              ) : menuMatches.length === 0 && (!searchResults || !(["users", "jobs", "voice_models", "files", "audit_logs"] as const).some((key) => (searchResults[key] || []).length > 0)) ? (
                <p className="px-3 py-8 text-center text-xs text-[#B8B3D1]">{isKm ? "រកមិនឃើញលទ្ធផលទេ។ សូមសាកល្បងពាក្យផ្សេង។" : "No results found. Try another search."}</p>
              ) : (
                <>
                  {menuMatches.length > 0 && (
                    <div className="space-y-0.5">
                      <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                        {isKm ? "ម៉ឺនុយរហ័ស" : "Quick Navigation"}
                      </div>
                      {menuMatches.map((m) => (
                        <Link
                          key={m.id}
                          href={m.href}
                          prefetch={false}
                          onClick={() => { setSearchOpen(false); setSearchTerm(""); setSearchResults(null); }}
                          className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${darkMode ? "text-[#F5F3FF] hover:bg-[#262626]/60" : "text-[#0A0A0A] hover:bg-[#EFE8D8]"}`}
                        >
                          <span className="min-w-0 truncate text-xs font-semibold">{m.label}</span>
                          <span className="shrink-0 max-w-[160px] truncate text-[10px] font-medium text-[#71717A]">{m.groupLabel}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                  {searchResults && (["users", "jobs", "voice_models", "files", "audit_logs"] as const).map((groupKey) => {
                    const list = searchResults[groupKey] || [];
                    if (!list.length) return null;
                    return (
                      <div key={groupKey} className="space-y-0.5">
                        <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">{groupKey.replaceAll("_", " ")}</div>
                        {list.map((item: any) => (
                          <Link
                            key={item.id}
                            href={item.href || "/dashboard"}
                            prefetch={false}
                            onClick={() => { setSearchOpen(false); setSearchTerm(""); setSearchResults(null); }}
                            className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${darkMode ? "text-[#F5F3FF] hover:bg-[#262626]/60" : "text-[#0A0A0A] hover:bg-[#EFE8D8]"}`}
                          >
                            <span className="min-w-0 truncate text-xs font-semibold">{item.label}</span>
                            <span className="shrink-0 text-[10px] font-medium uppercase tracking-wider text-[#71717A]">{groupKey.replaceAll("_", " ")}</span>
                          </Link>
                        ))}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="admin-loading-shell min-h-screen flex">
          <aside className="admin-loading-sidebar hidden lg:flex w-72 flex-col border-r p-3 gap-3 shrink-0">
            <div className="admin-loading-divider h-[50px] flex items-center justify-between pb-3 border-b px-1">
              <div className="h-8 w-36 rounded-lg skeleton-shimmer" />
              <div className="h-9 w-9 rounded-lg skeleton-shimmer" />
            </div>
            <div className="h-9 w-full rounded-lg skeleton-shimmer" />
            <div className="space-y-2 pt-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-8 w-full rounded-lg skeleton-shimmer" />
              ))}
            </div>
          </aside>
          <div className="flex-1 flex flex-col min-w-0">
            <div className="admin-loading-header h-14 border-b px-6 flex items-center justify-between">
              <div className="h-4 w-44 rounded skeleton-shimmer" />
              <div className="h-8 w-36 rounded-lg skeleton-shimmer" />
            </div>
            <div className="p-6 w-full space-y-4">
              <div className="h-8 w-56 rounded-lg skeleton-shimmer" />
              <div className="h-48 w-full rounded-lg skeleton-shimmer" />
            </div>
          </div>
        </div>
      }
    >
      <AdminShellInner>{children}</AdminShellInner>
    </Suspense>
  );
}
