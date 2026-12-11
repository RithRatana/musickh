"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { usePlayer } from "@/components/AudioPlayer";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  ChevronRight,
  Clock,
  Coins,
  CreditCard,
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
  type StudioRuntimeConfig,
} from "@/lib/studio-runtime-config";
import { buildApprovedStudioNavigation, getCanonicalStudioPath } from "@/lib/studio-navigation-config";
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
const SIDEBAR_EXPANDED_KEY = "musickh_studio_nav_expanded";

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
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    create_music: true,
  });
  const [routeAccess, setRouteAccess] = useState<RouteAccessCheck | null>(null);
  const [runtimeConfig, setRuntimeConfig] = useState<StudioRuntimeConfig | null>(null);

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

  const toggleGroup = (menuKey: string) => {
    setExpandedGroups((prev) => {
      const next: Record<string, boolean> = prev[menuKey] ? {} : { [menuKey]: true };
      try {
        window.localStorage.setItem(SIDEBAR_EXPANDED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const avatarMenuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const displayNavLabel = useCallback((item: StudioNavNode): string => {
    if (item.label_en.startsWith("studioNav.approved.")) return t(item.label_en);
    return getLocalizedNavLabel(item, locale);
  }, [locale, t]);

  useEffect(() => {
    document.documentElement.classList.add("studio-body-dark");
    try {
      const saved = window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY);
      if (saved === "true") setCollapsed(true);
      const savedGroups = window.localStorage.getItem(SIDEBAR_EXPANDED_KEY);
      if (savedGroups) {
        const parsed = JSON.parse(savedGroups);
        if (parsed && typeof parsed === "object") {
          const firstOpen = Object.keys(parsed).find((k) => Boolean((parsed as Record<string, unknown>)[k]));
          const next = firstOpen ? { [firstOpen]: true } : {};
          setExpandedGroups(next);
          window.localStorage.setItem(SIDEBAR_EXPANDED_KEY, JSON.stringify(next));
        }
      }
    } catch {
      // ignore storage errors
    }
    setPublicHomeHref(getAppDestination("/"));
    return () => {
      document.documentElement.classList.remove("studio-body-dark");
    };
  }, []);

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
          30_000,
        )
          .then((n) => {
            setUnreadCount(n.unread_count || 0);
            setNotifications(Array.isArray(n.items) ? n.items.slice(0, 8) : []);
          })
          .catch(() => {});
        loadNavigation();
        fetchStudioRuntimeConfig().then((res) => {
          if (res?.config) setRuntimeConfig(res.config);
        });
        fetchWithStudioCache(
          `route_access:${pathname || "/"}`,
          () => apiFetch<RouteAccessCheck>(`/studio/navigation/check-access?route=${encodeURIComponent(pathname || "/")}`),
          60_000,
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
    if (!avatarMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (avatarMenuRef.current && !avatarMenuRef.current.contains(e.target as Node)) {
        setAvatarMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [avatarMenuOpen]);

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
    for (const root of navItems) {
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

  const isSplitPaneWorkspace = pathname === "/create";
  const musicTool = runtimeConfig?.tools?.music_generator;
  const isMusicGenActive = Boolean(
    musicTool &&
      musicTool.enabled &&
      !musicTool.maintenance &&
      (musicTool.availability || "enabled") === "enabled",
  );
  const primaryCtaHref = isMusicGenActive ? "/create" : "/dashboard/voice-conversion";
  const primaryCtaLabel = isMusicGenActive
    ? locale === "km"
      ? "បង្កើតតន្ត្រីថ្មី"
      : "Create Music"
    : locale === "km"
    ? "បម្លែងសំឡេងថ្មី"
    : "Convert Voice";

  const renderSidebarContent = (isCompact: boolean, onNavigate?: () => void) => (
    <>
      <div className={`pt-0.5 pb-3 border-b border-[#252D5C] ${isCompact ? "px-1 flex justify-center" : "px-2"}`}>
        <Link
          href="/"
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
                src="/logo.png?v=2"
                alt={t("brand")}
                width={240}
                height={120}
                className="h-9 w-auto max-w-[140px] object-contain select-none shrink-0 group-hover:opacity-90 transition-opacity duration-200 ease-out"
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
        ) : navItems.length === 0 ? (
          !isCompact && (
            <div className="px-3 py-6 text-center text-xs text-[#71717A]">
              {locale === "km" ? "មិនមានម៉ឺនុយដែលបានបើកដំណើរការទេ។" : "No navigation items published."}
            </div>
          )
        ) : (
          navItems.map((root) => {
            const RootIcon = resolveStudioNavIcon(root.icon);
            const rootLabel = displayNavLabel(root);
            const children = root.children || [];
            const hasChildren = children.length > 0;
            const isExpanded = Boolean(expandedGroups[root.menu_key]);
            const anyChildActive = children.some((c) => isNodeActive(c));
            const rootActive = isNodeActive(root);

            const renderLeafNode = (node: StudioNavNode, indented: boolean) => {
              const Icon = resolveStudioNavIcon(node.icon);
              const label = displayNavLabel(node);
              const active = isNodeActive(node);
              const clickable = node.clickable !== false && Boolean(node.route_path);
              const statusLabel = getLocalizedStatusLabel(node.status, locale, node);

              if (!clickable) {
                return (
                  <div
                    key={node.id}
                    aria-disabled="true"
                    title={`${label} — ${statusLabel}`}
                    className={`flex items-center h-8 rounded-lg text-[13px] text-[#564F7A] cursor-not-allowed select-none ${
                      isCompact
                        ? "justify-center px-0"
                        : indented
                          ? "justify-between gap-2 pl-8 pr-2.5"
                          : "justify-between gap-2 px-2.5"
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
                isCompact
                  ? "justify-center px-0"
                  : indented
                    ? "gap-2.5 pl-8 pr-2.5"
                    : "gap-2.5 px-2.5"
              } ${
                active
                  ? "bg-[#B026FF]/15 text-[#D896FF] font-semibold"
                  : "text-[#B8B3D1] hover:text-[#F5F3FF] hover:bg-[#121733] font-medium"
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
                  href={node.route_path || "/dashboard"}
                  onClick={onNavigate}
                  title={label}
                  className={itemClass}
                >
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-[#B026FF]" />
                  )}
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-[#D896FF]" : "text-[#71717A]"}`} strokeWidth={1.9} />
                  {!isCompact && (
                    <span className="truncate flex-1">{label}</span>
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
              return <div key={root.id}>{renderLeafNode(root, false)}</div>;
            }

            return (
              <div key={root.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(root.menu_key)}
                  aria-expanded={isExpanded}
                  title={rootLabel}
                  className={`w-full flex items-center h-8.5 rounded-lg text-[13px] transition-colors duration-150 ${
                    isCompact ? "justify-center px-0" : "justify-between gap-2 px-2.5"
                  } ${
                    anyChildActive || rootActive
                      ? "text-[#F5F3FF] font-semibold bg-[#121733]/70"
                      : "text-[#D4D4D8] hover:text-[#F5F3FF] hover:bg-[#121733] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <RootIcon
                      className={`h-[18px] w-[18px] shrink-0 ${
                        anyChildActive || rootActive ? "text-[#D896FF]" : "text-[#71717A]"
                      }`}
                      strokeWidth={1.9}
                    />
                    {!isCompact && <span className="truncate">{rootLabel}</span>}
                  </span>
                  {!isCompact &&
                    (isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                    ))}
                </button>
                {!isCompact && isExpanded && (
                  <div className="ml-3.5 pl-2 border-l border-[#252D5C] space-y-0.5 py-1">
                    {children.map((child) => renderLeafNode(child, true))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </nav>

      {/* Suno-style Bottom Credits & Quick Actions Dock */}
      <div className="pt-3 mt-2 border-t border-[#252D5C] shrink-0">
        {isCompact ? (
          <div className="flex flex-col items-center gap-1.5">
            <Link
              href={primaryCtaHref}
              onClick={onNavigate}
              title={primaryCtaLabel}
              className="btn-primary flex h-9 w-9 items-center justify-center rounded-lg"
            >
              <Sparkles className="h-4 w-4" />
            </Link>
            <div
              title={`${t("common.credits")}: ${user?.credits_balance ?? "—"}`}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#272732] bg-[#14141B] text-[#FF2BD6] select-none cursor-default"
            >
              <Coins className="h-4 w-4" />
            </div>
            <Link
              href="/dashboard/queue"
              onClick={onNavigate}
              title={locale === "km" ? "ជួរការងារ" : "Job Queue"}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#71717A] hover:text-white hover:bg-[#121733] transition"
            >
              <Clock className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="rounded-xl border border-[#272732] bg-gradient-to-br from-[#161620] to-[#111118] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 select-none cursor-default">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#B026FF]/20 to-[#FF2BD6]/20 text-[#FF2BD6]">
                    <Coins className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium text-[#9D97BC]">
                      {locale === "km" ? "ក្រេឌីតនៅសល់" : "Available Credits"}
                    </div>
                    <div className="text-sm font-extrabold text-white tabular-nums leading-tight">
                      {user ? user.credits_balance.toLocaleString() : "—"}
                    </div>
                  </div>
                </div>
                <span className="rounded-md border border-[#272732] bg-[#181822] px-2 py-0.5 text-[10px] font-semibold text-[#B8B3D1]">
                  {t("common.credits")}
                </span>
              </div>

              <Link
                href={primaryCtaHref}
                onClick={onNavigate}
                className="btn-primary flex h-8.5 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{primaryCtaLabel}</span>
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <Link
                href="/dashboard/queue"
                onClick={onNavigate}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#252D5C] bg-[#14141B] py-1.5 text-[11px] font-medium text-[#B8B3D1] hover:border-[#FF2BD6]/40 hover:text-white transition"
              >
                <Clock className="h-3.5 w-3.5 text-[#FF2BD6]" />
                <span>{locale === "km" ? "ជួរការងារ" : "Queue"}</span>
              </Link>
              <Link
                href="/support"
                onClick={onNavigate}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#252D5C] bg-[#14141B] py-1.5 text-[11px] font-medium text-[#B8B3D1] hover:border-[#B026FF]/40 hover:text-white transition"
              >
                <LifeBuoy className="h-3.5 w-3.5 text-[#D896FF]" />
                <span>{locale === "km" ? "ជំនួយ" : "Support"}</span>
              </Link>
            </div>
          </div>
        )}
      </div>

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
                className="inline-flex h-8.5 w-9 xl:w-[190px] items-center justify-center xl:justify-start gap-2 rounded-lg border border-[#252D5C] bg-[#121733] px-2.5 text-xs text-[#B8B3D1] hover:border-[#B026FF]/40 hover:text-[#F5F3FF] transition-colors shrink-0"
                aria-label={t("studioNav.topbar.searchTrigger")}
              >
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden xl:inline max-w-[140px] truncate">{t("studioNav.topbar.searchTrigger")}</span>
                <kbd className="hidden xl:inline-flex items-center rounded-md border border-[#252D5C] bg-[#192044] px-1.5 py-0.5 text-[10px] font-medium text-[#B8B3D1]">
                  ⌘K
                </kbd>
              </button>
            )}

            {/* Credits Balance (read-only sleek status badge) */}
            <div
              title={`${user.credits_balance.toLocaleString()} ${t("common.credits")}`}
              className="inline-flex h-8.5 items-center justify-center gap-2 rounded-lg border border-[#252D5C] bg-[#16161F] px-3 text-xs whitespace-nowrap shrink-0 tabular-nums select-none cursor-default"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br from-[#B026FF]/25 to-[#FF2BD6]/25 text-[#FF2BD6]">
                <Coins className="h-3.5 w-3.5 shrink-0" />
              </span>
              <span className="font-bold text-[#F5F3FF]">{user.credits_balance.toLocaleString()}</span>
              <span className="hidden sm:inline text-[11px] font-medium text-[#B8B3D1]">
                {t("common.credits")}
              </span>
            </div>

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
                  <path d="M0 0L24 16M24 0L0 16" stroke="#FF2BD6" strokeWidth="1.6" />
                  <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
                  <path d="M12 0V16M0 8H24" stroke="#FF2BD6" strokeWidth="3" />
                </svg>
              )}
            </button>

            {/* Notifications */}
            <div className="relative">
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
                <div role="menu" className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#252D5C] bg-[#121733] p-2 shadow-2xl z-50">
                  <div className="flex items-center justify-between px-2.5 py-2 border-b border-[#252D5C] mb-1">
                    <span className="text-xs font-semibold text-[#F5F3FF]">{t("studioNav.topbar.notifications")}</span>
                    <Link href="/profile" onClick={() => setNotificationsOpen(false)} className="text-[11px] text-[#D896FF] hover:underline">{t("common.viewAll")}</Link>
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
                  className="absolute right-0 mt-2 w-56 rounded-xl border border-[#252D5C] bg-[#121733] p-1.5 shadow-2xl z-50"
                >
                  <div className="px-2.5 py-2 border-b border-[#252D5C] mb-1">
                    <div className="text-xs font-semibold text-[#F5F3FF] truncate">{user.display_name}</div>
                    <div className="text-[11px] text-[#B8B3D1] truncate">{user.email}</div>
                  </div>
                  <Link
                    href="/profile"
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#D4D4D8] hover:bg-[#192044] hover:text-[#F5F3FF]"
                  >
                    <UserRound className="h-[18px] w-[18px] text-[#B8B3D1]" strokeWidth={1.9} />
                    <span>{t("studioNav.items.userProfile")}</span>
                  </Link>
                  <div
                    role="menuitem"
                    aria-disabled="true"
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#71717A] cursor-not-allowed"
                  >
                    <Coins className="h-3.5 w-3.5 text-[#564F7A]" />
                    <span className="flex-1">{t("studioNav.items.creditsUsage")}</span>
                    <span className="rounded-md border border-[#252D5C] bg-[#192044] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#B8B3D1]">
                      {locale === "km" ? "ឆាប់ៗនេះ" : "Coming Soon"}
                    </span>
                  </div>
                  <div
                    role="menuitem"
                    aria-disabled="true"
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#71717A] cursor-not-allowed"
                  >
                    <CreditCard className="h-3.5 w-3.5 text-[#564F7A]" />
                    <span className="flex-1">{t("studioNav.items.mySubscription")}</span>
                    <span className="rounded-md border border-[#252D5C] bg-[#192044] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#B8B3D1]">
                      {locale === "km" ? "ឆាប់ៗនេះ" : "Coming Soon"}
                    </span>
                  </div>
                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#D4D4D8] hover:bg-[#192044] hover:text-[#F5F3FF]"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#B8B3D1]" />
                    <span>{t("studioNav.items.settings")}</span>
                  </Link>
                  <Link
                    href="/support"
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#D4D4D8] hover:bg-[#192044] hover:text-[#F5F3FF]"
                  >
                    <LifeBuoy className="h-[18px] w-[18px] text-[#B8B3D1]" strokeWidth={1.9} />
                    <span>{t("studioNav.items.helpSupport")}</span>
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
          className={`flex-1 min-h-0 w-full cascade-children ${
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
                {pathname !== "/dashboard/voice-conversion" && (
                  <Link
                    href="/dashboard/voice-conversion"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B026FF] hover:bg-[#D896FF] px-4 py-2 text-xs font-semibold text-[#080B1A] transition"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{locale === "km" ? "សាកល្បងបម្លែងសំឡេងឥឡូវនេះ" : "Try Voice Conversion"}</span>
                  </Link>
                )}
                <Link
                  href="/dashboard"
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
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 backdrop-blur-xs p-4 pt-16 sm:pt-24"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("studioNav.topbar.searchTrigger")}
            className="w-full max-w-lg rounded-xl border border-[#252D5C] bg-[#121733] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-[#252D5C] px-4 py-3">
              <Search className="h-4 w-4 text-[#D896FF] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("studioNav.topbar.searchPlaceholder")}
                className="!bg-transparent flex-1 text-sm text-[#F5F3FF] placeholder:text-[#71717A] focus:outline-none"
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
                        if (item.external && item.href) {
                          window.location.href = item.href;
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
