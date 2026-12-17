"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  Camera,
  Check,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Laptop,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Settings,
  ShieldCheck,
  Smartphone,
  Sun,
  UserRound,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayer } from "@/components/AudioPlayer";
import { useTheme, type ThemeMode } from "@/components/ThemeProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";

export type StudioSettingsSection = "profile" | "security" | "language" | "appearance" | "notifications" | "audio" | "general";

function parseDeviceInfo(ua: string | undefined, isKm: boolean): { label: string; isMobile: boolean } {
  const raw = (ua || "").trim();
  if (!raw) {
    return { label: isKm ? "ឧបករណ៍មិនស្គាល់" : "Unknown Device", isMobile: false };
  }
  const isMobile = /iPhone|Android|Mobile|iPad/i.test(raw);
  let browser = "Browser";
  if (/Edg\//i.test(raw)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(raw)) browser = "Opera";
  else if (/Chrome\//i.test(raw) && !/Chromium/i.test(raw)) browser = "Chrome";
  else if (/Firefox\//i.test(raw)) browser = "Firefox";
  else if (/Safari\//i.test(raw) && !/Chrome\//i.test(raw)) browser = "Safari";

  let os = "";
  if (/iPhone/i.test(raw)) os = "iPhone";
  else if (/iPad/i.test(raw)) os = "iPad";
  else if (/Android/i.test(raw)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(raw)) os = "macOS";
  else if (/Windows/i.test(raw)) os = "Windows";
  else if (/Linux/i.test(raw)) os = "Linux";

  return {
    label: os ? `${browser} · ${os}` : browser,
    isMobile,
  };
}

function formatSessionIp(ip: string | undefined): string {
  if (!ip) return "—";
  if (ip === "::1" || ip === "127.0.0.1") return "Localhost";
  return ip;
}

export function StudioSettingsView({ section: initialSection }: { section: StudioSettingsSection }) {
  const [section, setSection] = useState<StudioSettingsSection>(initialSection);
  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();
  const { volume, muted, setVolume, toggleMute } = usePlayer();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [profile, setProfile] = useState<{ display_name?: string; email?: string; role?: string; credits_balance?: number; avatar_url?: string | null } | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (section === "profile" && !profile) {
      Promise.allSettled([apiFetch<any>("/auth/me"), apiFetch<any>("/users/profile")])
        .then(([meRes, profRes]) => {
          const me = meRes.status === "fulfilled" ? meRes.value : {};
          const prof = profRes.status === "fulfilled" ? profRes.value : {};
          setProfile({ ...me, avatar_url: prof?.avatar_url || me?.avatar_url || null });
        })
        .catch(() => {});
    }
  }, [profile, section]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      pushToast(isKm ? "សូមជ្រើសរើសឯកសាររូបភាព (PNG, JPG, WebP)" : "Please select an image file.", "error");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      pushToast(isKm ? "ទំហំរូបភាពមិនត្រូវលើស 10MB ទេ" : "Image must be 10MB or smaller.", "error");
      return;
    }
    setUploadingAvatar(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiFetch<{ avatar_url?: string }>("/users/profile/avatar", {
        method: "POST",
        body: form,
      });
      if (res?.avatar_url) {
        setProfile((prev) => ({ ...(prev || {}), avatar_url: res.avatar_url }));
      }
      pushToast(isKm ? "បានអាប់ដេតរូបភាព Profile រួចរាល់" : "Profile photo updated!", "success");
    } catch (err: any) {
      pushToast(err?.message || (isKm ? "មិនអាចផ្ទុករូបភាពបានទេ" : "Failed to upload photo."), "error");
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const savePreferences = async (lang: "en" | "km", th: ThemeMode) => {
    setLocale(lang);
    setTheme(th);
    try {
      await apiFetch("/users/profile", { method: "PATCH", body: JSON.stringify({ preferred_language: lang, preferred_theme: th }) });
      pushToast(t("settings.savedToast"), "success");
    } catch { /* Local preference state is already updated. */ }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await apiFetch("/users/change-password", { method: "POST", body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }) });
      pushToast(t("settings.passwordChangedToast"), "success");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: any) {
      pushToast(err.message || t("settings.passwordFailedToast"), "error");
    } finally {
      setSavingPassword(false);
    }
  };

  const loadSessions = useCallback(async () => {
    try { setSessions((await apiFetch<{ items: any[] }>("/users/sessions")).items || []); } catch { setSessions([]); }
  }, []);
  const loadNotifications = useCallback(async () => {
    try { setNotifications((await apiFetch<{ items: any[] }>("/users/notifications")).items || []); } catch { setNotifications([]); }
  }, []);

  useEffect(() => {
    if (section === "security") loadSessions();
    if (section === "notifications") loadNotifications();
  }, [loadNotifications, loadSessions, section]);

  const revokeSession = async (sessionId: string) => {
    try {
      await apiFetch(`/users/sessions/${sessionId}/revoke`, { method: "POST" });
      pushToast(t("settings.sessionRevokedToast"), "success");
      loadSessions();
    } catch (err: any) { pushToast(err.message || t("settings.passwordFailedToast"), "error"); }
  };

  const headerMeta: Record<StudioSettingsSection, { title: string; subtitle: string; Icon: React.ComponentType<{ className?: string }> }> = {
    security: {
      title: isKm ? "សុវត្ថិភាពគណនី" : "Account Security",
      subtitle: isKm ? "គ្រប់គ្រងពាក្យសម្ងាត់ និងសម័យចូលប្រើប្រាស់លើឧបករណ៍របស់អ្នក" : "Manage your password and active signed-in devices",
      Icon: ShieldCheck,
    },
    language: {
      title: t("settings.language"),
      subtitle: isKm ? "ជ្រើសរើសភាសាបង្ហាញសម្រាប់ស្ទូឌីយោ" : "Choose your preferred Studio display language",
      Icon: Globe,
    },
    appearance: {
      title: t("settings.theme"),
      subtitle: isKm ? "ជ្រើសរើសរូបរាងភ្លឺ ងងឹត ឬតាមប្រព័ន្ធ" : "Customize light, dark, or system appearance",
      Icon: Palette,
    },
    audio: {
      title: t("settings.audioSettings"),
      subtitle: t("settings.audioNote"),
      Icon: Volume2,
    },
    notifications: {
      title: t("profile.notifications"),
      subtitle: isKm ? "មើលការជូនដំណឹងថ្មីៗពីប្រព័ន្ធស្ទូឌីយោ" : "View recent notifications from Studio",
      Icon: Bell,
    },
    general: {
      title: t("settings.title"),
      subtitle: isKm ? "ការកំណត់ទូទៅរបស់ស្ទូឌីយោ" : "General Studio preferences",
      Icon: Settings,
    },
    profile: {
      title: isKm ? "ព័ត៌មានផ្ទាល់ខ្លួន" : "Profile",
      subtitle: isKm ? "មើលព័ត៌មានគណនី និងសមតុល្យក្រេឌីតរបស់អ្នក" : "Inspect your account identity and credit balance",
      Icon: UserRound,
    },
  };

  const { title: pageTitle, subtitle: pageSubtitle, Icon: HeaderIcon } = headerMeta[section];

  const accountTabs: { key: StudioSettingsSection; labelKm: string; labelEn: string }[] = [
    { key: "profile", labelKm: "ព័ត៌មានផ្ទាល់ខ្លួន", labelEn: "Profile" },
    { key: "security", labelKm: "សុវត្ថិភាព", labelEn: "Security" },
    { key: "general", labelKm: "ការកំណត់ទូទៅ", labelEn: "Preferences" },
  ];

  return (
    <div className="w-full space-y-5">
      <div className="flex items-center gap-2 overflow-x-auto pb-1" role="tablist">
        {accountTabs.map((tab) => {
          const active = section === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(tab.key)}
              className={`shrink-0 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-[#B026FF]/50 bg-[#B026FF]/15 text-[#D896FF]"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[#B026FF]/30"
              }`}
            >
              {isKm ? tab.labelKm : tab.labelEn}
            </button>
          );
        })}
      </div>
      {/* Section Header Card */}
      <section className="pb-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-3.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#B026FF]/25 bg-[#B026FF]/12 text-[#B026FF]">
            <HeaderIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B026FF]">
              {isKm ? "ការកំណត់ស្ទូឌីយោ" : "Studio Settings"}
            </p>
            <h1 className="text-lg sm:text-sm font-semibold tracking-tight text-white truncate">
              {pageTitle}
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">{pageSubtitle}</p>
          </div>
        </div>
      </section>

      {section === "profile" && (
        <section className="border-t border-white/[0.06] pt-5 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="font-bold text-sm">{isKm ? "ព័ត៌មានគណនី" : "Account Profile"}</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {isKm ? "គណនីស្ទូឌីយោ MusicKH AI" : "MusicKH AI Studio customer profile"}
              </p>
            </div>
            <Link
              href="/credits"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:border-[#B026FF]/40"
            >
              <span>{isKm ? "ក្រេឌីត & ការប្រើប្រាស់" : "Credits & Usage"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-4 pb-2">
            <div className="relative h-16 w-16 rounded-full border border-white/[0.1] bg-white/[0.04] overflow-hidden flex items-center justify-center shrink-0">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name || "Profile"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-base font-bold text-[#D8B4FE]">
                  {(profile?.display_name || profile?.email || "MK").slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-xs font-medium text-white hover:border-white/[0.2] hover:bg-white/[0.06] transition-colors disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5 text-[#C084FC]" />
                  <span>
                    {uploadingAvatar
                      ? isKm
                        ? "កំពុងផ្ទុកឡើង..."
                        : "Uploading..."
                      : isKm
                      ? "ប្តូររូបភាព Profile"
                      : "Upload Photo"}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                {isKm ? "គាំទ្រ JPG, PNG ឬ WebP (អតិបរមា 10MB)" : "JPG, PNG, or WebP · max 10MB"}
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <div className="text-[var(--text-muted)]">{isKm ? "ឈ្មោះបង្ហាញ" : "Display Name"}</div>
              <div className="mt-1 font-semibold text-[var(--text-primary)]">{profile?.display_name || "—"}</div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <div className="text-[var(--text-muted)]">{isKm ? "អ៊ីមែល" : "Email"}</div>
              <div className="mt-1 font-semibold text-[var(--text-primary)] truncate">{profile?.email || "—"}</div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <div className="text-[var(--text-muted)]">{isKm ? "សមតុល្យក្រេឌីត" : "Credits Balance"}</div>
              <div className="mt-1 font-semibold text-[#D896FF] tabular-nums">{profile?.credits_balance ?? "—"}</div>
            </div>
          </div>
        </section>
      )}

      {section === "language" && (
        <section className="border-t border-white/[0.06] pt-5 space-y-4">
          <div className="pb-3 border-b border-white/[0.06]">
            <h2 className="font-bold text-sm text-white">{t("settings.language")}</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isKm ? "ជ្រើសរើសភាសាដែលអ្នកចង់ប្រើក្នុងស្ទូឌីយោទាំងមូល" : "Select your preferred display language across Studio"}
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => savePreferences("km", theme || "dark")}
              aria-pressed={locale === "km"}
              className={`flex items-center justify-between gap-3 rounded-lg border p-4 text-left transition ${
                locale === "km"
                  ? "border-[#B026FF]/60 bg-[#B026FF]/12"
                  : "border-white/[0.06] bg-white/[0.02] hover:border-[#B026FF]/35"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <svg className="h-5 w-7 rounded-[3px] shrink-0 shadow-xs" viewBox="0 0 24 16" aria-hidden="true">
                  <rect width="24" height="16" fill="#032EA1" />
                  <rect y="4" width="24" height="8" fill="#E00025" />
                  <path
                    fill="#FFFFFF"
                    d="M7.6 10.8H16.4V10.0H15.6V9.1H14.5V7.4L13.9 6.3L13.3 7.4V8.8H12.8V6.5L12 5.1L11.2 6.5V8.8H10.7V7.4L10.1 6.3L9.5 7.4V9.1H8.4V10.0H7.6Z"
                  />
                </svg>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">{t("language.km")}</div>
                  <div className="text-[11px] text-slate-400">Khmer (Cambodia)</div>
                </div>
              </div>
              {locale === "km" && (
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#B026FF] text-white">
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => savePreferences("en", theme || "dark")}
              aria-pressed={locale === "en"}
              className={`flex items-center justify-between gap-3 rounded-lg border p-4 text-left transition ${
                locale === "en"
                  ? "border-[#B026FF]/60 bg-[#B026FF]/12"
                  : "border-white/[0.06] bg-white/[0.02] hover:border-[#B026FF]/35"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <svg className="h-5 w-7 rounded-[3px] shrink-0 shadow-xs" viewBox="0 0 24 16" aria-hidden="true">
                  <rect width="24" height="16" fill="#012169" />
                  <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
                  <path d="M0 0L24 16M24 0L0 16" stroke="#FF2BD6" strokeWidth="1.6" />
                  <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
                  <path d="M12 0V16M0 8H24" stroke="#FF2BD6" strokeWidth="3" />
                </svg>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">{t("language.en")}</div>
                  <div className="text-[11px] text-slate-400">English (International)</div>
                </div>
              </div>
              {locale === "en" && (
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#B026FF] text-white">
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
            </button>
          </div>
        </section>
      )}

      {section === "appearance" && (
        <section className="border-t border-white/[0.06] pt-5 space-y-4">
          <div className="pb-3 border-b border-white/[0.06]">
            <h2 className="font-bold text-sm text-white">{t("settings.theme")}</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isKm ? "ជ្រើសរើសរូបរាងពណ៌ដែលសមនឹងភ្នែករបស់អ្នក" : "Choose the visual theme that suits your workspace"}
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            {(
              [
                { value: "dark" as ThemeMode, label: t("settings.darkStudio"), desc: isKm ? "ផ្ទៃងងឹតបែបស្ទូឌីយោ" : "Dark studio interface", Icon: Moon },
                { value: "light" as ThemeMode, label: t("settings.lightStudio"), desc: isKm ? "ផ្ទៃភ្លឺស្អាត" : "Clean bright interface", Icon: Sun },
                { value: "system" as ThemeMode, label: t("settings.systemStudio"), desc: isKm ? "ប្តូរតាមឧបករណ៍" : "Match OS setting", Icon: Monitor },
              ] as const
            ).map(({ value, label, desc, Icon }) => {
              const active = (theme || "dark") === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => savePreferences(locale, value)}
                  aria-pressed={active}
                  className={`flex flex-col gap-3 rounded-lg border p-4 text-left transition ${
                    active
                      ? "border-[#B026FF]/60 bg-[#B026FF]/12"
                      : "border-white/[0.06] bg-white/[0.02] hover:border-[#B026FF]/35"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border ${
                        active
                          ? "border-[#B026FF] bg-[#B026FF] text-white"
                          : "border-white/[0.06] bg-white/[0.03] text-slate-400"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    {active && (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#B026FF] text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">{label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {section === "audio" && (
        <section className="border-t border-white/[0.06] pt-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#B026FF]/20 bg-[#B026FF]/10 text-[#B026FF]">
                <Volume2 className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-bold text-sm text-white">{t("settings.audioSettings")}</h2>
                <p className="text-[11px] text-slate-400">{t("settings.audioNote")}</p>
              </div>
            </div>
            <span className="rounded-md bg-white/[0.06] border border-white/[0.08] px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
              {Math.round((muted ? 0 : volume) * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleMute}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-slate-200 hover:border-[#B026FF]/40 transition"
              aria-label={muted || volume === 0 ? t("settings.unmute") : t("settings.mute")}
            >
              {muted || volume === 0 ? <VolumeX className="h-4 w-4 text-[#FF8CE8]" /> : <Volume2 className="h-4 w-4 text-[#B026FF]" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={muted ? 0 : volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              className="w-full accent-[#B026FF]"
              aria-label={t("settings.volume")}
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            {[0, 0.5, 0.8, 1].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setVolume(preset)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition ${
                  Math.abs((muted ? 0 : volume) - preset) < 0.03
                    ? "border-[#B026FF]/50 bg-[#B026FF]/12 text-[#B026FF]"
                    : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:text-white"
                }`}
              >
                {Math.round(preset * 100)}%
              </button>
            ))}
          </div>
        </section>
      )}

      {section === "notifications" && (
        <section className="border-t border-white/[0.06] pt-5 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
            <h2 className="font-bold text-sm text-white">{t("profile.notifications")}</h2>
            <span className="rounded-md bg-white/[0.06] border border-white/[0.08] px-2 py-0.5 text-[11px] font-semibold text-slate-400 tabular-nums">
              {notifications.length}
            </span>
          </div>
          {notifications.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/[0.12] px-4 py-6 text-center text-xs text-slate-400">
              {t("profile.noNotifications")}
            </div>
          ) : (
            notifications.map((notification, index) => (
              <div key={notification.id || `notification-${index}`} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3.5">
                <div className="text-xs font-semibold text-white">{notification.title || notification.message}</div>
                {notification.body && <div className="mt-1 text-[11px] text-slate-400">{notification.body}</div>}
              </div>
            ))
          )}
        </section>
      )}

      {section === "general" && (
        <section className="w-full divide-y divide-white/[0.06]">
          {/* Language Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/20 text-[#D896FF]">
                <Globe className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white">{t("settings.language")}</div>
                <div className="text-xs text-slate-400">
                  {isKm ? "ភាសាបង្ហាញសម្រាប់ស្ទូឌីយោទាំងមូល" : "Display language across Studio"}
                </div>
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => savePreferences("km", theme || "dark")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                  locale === "km"
                    ? "bg-[#B026FF] text-white shadow-xs"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ខ្មែរ
              </button>
              <button
                type="button"
                onClick={() => savePreferences("en", theme || "dark")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                  locale === "en"
                    ? "bg-[#B026FF] text-white shadow-xs"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Appearance Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/20 text-[#D896FF]">
                <Palette className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white">{t("settings.theme")}</div>
                <div className="text-xs text-slate-400">
                  {isKm ? "ជ្រើសរើសរូបរាងផ្ទៃស្ទូឌីយោ" : "Choose your Studio workspace theme"}
                </div>
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5 shrink-0">
              {(
                [
                  { value: "dark" as ThemeMode, label: isKm ? "ងងឹត" : "Dark", Icon: Moon },
                  { value: "light" as ThemeMode, label: isKm ? "ភ្លឺ" : "Light", Icon: Sun },
                  { value: "system" as ThemeMode, label: isKm ? "ប្រព័ន្ធ" : "System", Icon: Monitor },
                ] as const
              ).map(({ value, label, Icon }) => {
                const active = (theme || "dark") === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => savePreferences(locale, value)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                      active
                        ? "bg-[#B026FF] text-white shadow-xs"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Studio Audio Volume Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/20 text-[#D896FF]">
                <Volume2 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white">{t("settings.audioSettings")}</div>
                <div className="text-xs text-slate-400">{t("settings.audioNote")}</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 sm:w-56 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-slate-300 hover:text-white hover:border-[#B026FF]/40 transition"
                aria-label={muted || volume === 0 ? t("settings.unmute") : t("settings.mute")}
              >
                {muted || volume === 0 ? <VolumeX className="h-3.5 w-3.5 text-[#FF8CE8]" /> : <Volume2 className="h-3.5 w-3.5 text-[#D896FF]" />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={muted ? 0 : volume}
                onChange={(event) => setVolume(Number(event.target.value))}
                className="flex-1 accent-[#B026FF]"
                aria-label={t("settings.volume")}
              />
              <span className="w-10 text-right text-xs font-semibold text-slate-300 tabular-nums">
                {Math.round((muted ? 0 : volume) * 100)}%
              </span>
            </div>
          </div>

          {/* Account Security Row */}
          <Link
            href="/settings"
            className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-white/[0.02] transition group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/20 text-[#D896FF]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white">
                  {isKm ? "សុវត្ថិភាពគណនី" : "Account Security"}
                </div>
                <div className="text-xs text-slate-400">
                  {isKm ? "ប្តូរពាក្យសម្ងាត់ និងគ្រប់គ្រងសម័យចូលប្រើលើឧបករណ៍" : "Change password & manage active device sessions"}
                </div>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-slate-500 group-hover:text-[#D896FF] shrink-0 transition" />
          </Link>
        </section>
      )}

      {section === "security" && (
        <div className="max-w-5xl space-y-4">
          {/* Change Password Card */}
          <form onSubmit={changePassword} className="rounded-xl border border-white/[0.08] bg-[#0B0F23]/70 p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-white/[0.06]">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#B026FF]/20 bg-[#B026FF]/12 text-[#B026FF]">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-bold text-sm text-white">{t("settings.securityPassword")}</h2>
                <p className="text-[11px] text-slate-400">
                  {isKm ? "ប្រើពាក្យសម្ងាត់រឹងមាំយ៉ាងតិច ៨ តួអក្សរ" : "Use a strong password with at least 8 characters"}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {t("settings.currentPassword")}
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPass ? "text" : "password"}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="studio-input w-full h-9 rounded-lg pl-3 pr-9 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Toggle current password"
                  >
                    {showCurrentPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {t("settings.newPassword")}
                </label>
                <div className="relative">
                  <input
                    type={showNewPass ? "text" : "password"}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="studio-input w-full h-9 rounded-lg pl-3 pr-9 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Toggle new password"
                  >
                    {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="btn-primary inline-flex h-8.5 items-center justify-center gap-2 rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{savingPassword ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : t("settings.savePassword")}</span>
              </button>
            </div>
          </form>

          {/* Active Sessions Card */}
          <section className="rounded-xl border border-white/[0.08] bg-[#0B0F23]/70 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#B026FF]/20 bg-[#B026FF]/10 text-[#B026FF]">
                  <Laptop className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-bold text-sm text-white">{t("settings.sessionsTitle")}</h2>
                  <p className="text-[11px] text-slate-400">
                    {isKm ? "ដកសិទ្ធិឧបករណ៍ដែលអ្នកលែងប្រើប្រាស់" : "Revoke access on devices you no longer recognize"}
                  </p>
                </div>
              </div>
              <span className="rounded-md bg-white/[0.06] border border-white/[0.08] px-2.5 py-0.5 text-[11px] font-semibold text-slate-400 tabular-nums">
                {sessions.length}
              </span>
            </div>

            {sessions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/[0.12] px-4 py-5 text-center text-xs text-slate-400">
                {t("settings.sessionsEmpty")}
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto studio-scroll pr-0.5">
                {sessions.map((session) => {
                  const device = parseDeviceInfo(session.user_agent, isKm);
                  const DeviceIcon = device.isMobile ? Smartphone : Laptop;
                  return (
                    <div
                      key={session.id}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 transition ${
                        session.is_current
                          ? "border-[#B026FF]/35 bg-[#B026FF]/[0.06]"
                          : "border-white/[0.06] bg-white/[0.02]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                            session.is_current
                              ? "border-[#B026FF]/30 bg-[#B026FF]/15 text-[#B026FF]"
                              : "border-white/[0.06] bg-white/[0.03] text-slate-400"
                          }`}
                        >
                          <DeviceIcon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                            <span className="truncate">{device.label}</span>
                            {session.is_current && (
                              <span className="shrink-0 rounded-md bg-[#B026FF]/15 border border-[#B026FF]/30 px-1.5 py-0.2 text-[10px] font-semibold text-[#B026FF]">
                                {t("settings.currentSession")}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {formatSessionIp(session.ip_address)} · {new Date(session.created_at).toLocaleString(isKm ? "km-KH" : "en-US")}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => revokeSession(session.id)}
                        className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-2.5 text-[11px] font-semibold text-[#FF8CE8] hover:bg-[#FF2BD6]/20 transition"
                      >
                        <LogOut className="h-3 w-3" />
                        <span>{t("settings.revokeSession")}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
