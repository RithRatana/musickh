"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Globe,
  KeyRound,
  Lock,
  Power,
  RefreshCw,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  UserCog,
  Wrench,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { AdminSelect } from "@/components/AdminSelect";

export type SystemSettingsSection = "overview" | "general" | "maintenance";

interface IntegrationItem {
  name: string;
  configured: boolean;
  mode: string;
}

interface SettingRow {
  key: string;
  value_json: Record<string, unknown>;
  description?: string | null;
  updated_at?: string | null;
}

interface SecurityCenterData {
  posture: {
    active_sessions: number;
    cookie_secure: boolean;
    cookie_samesite: string;
    admin_cookie_host_only: boolean;
    csrf_enabled: boolean;
    rate_limit_enabled: boolean;
    production_mock_guard: boolean;
  };
  alerts: Array<{ severity: string; source: string; message: string }>;
}

interface AuditLogRow {
  id: string;
  action: string;
  target_type?: string | null;
  target_id?: string | null;
  actor_email?: string | null;
  ip_address?: string | null;
  created_at: string;
}

const SECTION_TABS: Array<{ id: SystemSettingsSection; href: string; km: string; en: string }> = [
  { id: "overview", href: "/admin/settings", km: "ទិដ្ឋភាពទូទៅ", en: "Overview" },
  { id: "general", href: "/admin/settings/general", km: "ការកំណត់ទូទៅ", en: "General Settings" },
  { id: "maintenance", href: "/admin/settings/maintenance", km: "របៀបថែទាំប្រព័ន្ធ", en: "Maintenance Mode" },
];

export function AdminSystemSettingsView({ section }: { section: SystemSettingsSection }) {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [settingsRows, setSettingsRows] = useState<SettingRow[]>([]);
  const [security, setSecurity] = useState<SecurityCenterData | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);

  // General platform settings state (backed by system_settings key "platform_general")
  const [platformName, setPlatformName] = useState("MusicKH AI");
  const [defaultLang, setDefaultLang] = useState<"km" | "en">("km");
  const [supportEmail, setSupportEmail] = useState("support@rithratana.com");
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [defaultSignupCredits, setDefaultSignupCredits] = useState(20);
  const [maxUploadMb, setMaxUploadMb] = useState(50);
  const [savingGeneral, setSavingGeneral] = useState(false);

  // Maintenance mode state (backed by PUT /admin/maintenance-mode)
  const [maintEnabled, setMaintEnabled] = useState(false);
  const [maintMessage, setMaintMessage] = useState(
    "ប្រព័ន្ធ MusicKH AI កំពុងធ្វើបច្ចុប្បន្នភាពបណ្ដោះអាសន្ន។ សូមអភ័យទោសចំពោះការរំខាន និងសូមព្យាយាមម្ដងទៀតក្នុងពេលបន្តិចទៀត។"
  );
  const [maintUpdatedBy, setMaintUpdatedBy] = useState<string | null>(null);
  const [savingMaint, setSavingMaint] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, secRes, auditRes] = await Promise.all([
        apiFetch<{ integrations: IntegrationItem[]; items: SettingRow[] }>("/admin/settings"),
        apiFetch<SecurityCenterData>("/admin/security-center").catch(() => null),
        apiFetch<{ items: AuditLogRow[] }>("/admin/audit-logs?limit=8").catch(() => ({ items: [] })),
      ]);

      const rows: SettingRow[] = settingsRes?.items || [];
      setIntegrations(settingsRes?.integrations || []);
      setSettingsRows(rows);
      setSecurity(secRes);
      setAuditLogs(auditRes?.items || []);

      const generalRow = rows.find((r) => r.key === "platform_general");
      if (generalRow && generalRow.value_json) {
        const v = generalRow.value_json;
        if (typeof v.platform_name === "string") setPlatformName(v.platform_name);
        if (v.default_language === "km" || v.default_language === "en") setDefaultLang(v.default_language);
        if (typeof v.support_email === "string") setSupportEmail(v.support_email);
        if (typeof v.registration_enabled === "boolean") setRegistrationEnabled(v.registration_enabled);
        if (typeof v.default_signup_credits === "number") setDefaultSignupCredits(v.default_signup_credits);
        if (typeof v.max_upload_mb === "number") setMaxUploadMb(v.max_upload_mb);
      }

      const maintRow = rows.find((r) => r.key === "maintenance_mode");
      if (maintRow && maintRow.value_json) {
        const v = maintRow.value_json;
        setMaintEnabled(Boolean(v.enabled));
        if (typeof v.message === "string" && v.message.trim()) setMaintMessage(v.message);
        if (typeof v.updated_by === "string") setMaintUpdatedBy(v.updated_by);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : isKm ? "មិនអាចផ្ទុកការកំណត់ប្រព័ន្ធបានទេ" : "Failed to load system settings");
    } finally {
      setLoading(false);
    }
  }, [isKm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGeneral(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/admin/settings/platform_general", {
        method: "PUT",
        body: JSON.stringify({
          value_json: {
            platform_name: platformName.trim() || "MusicKH AI",
            default_language: defaultLang,
            support_email: supportEmail.trim() || "support@rithratana.com",
            registration_enabled: registrationEnabled,
            default_signup_credits: Math.max(0, Number(defaultSignupCredits) || 0),
            max_upload_mb: Math.max(5, Math.min(500, Number(maxUploadMb) || 50)),
          },
          description: "Core MusicKH AI platform general runtime settings",
        }),
      });
      setNotice(isKm ? "បានរក្សាទុកការកំណត់ទូទៅដោយជោគជ័យ" : "General platform settings saved.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleSaveMaintenance = async (nextEnabled: boolean) => {
    setSavingMaint(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/admin/maintenance-mode", {
        method: "PUT",
        body: JSON.stringify({
          enabled: nextEnabled,
          message: maintMessage.trim() || "MusicKH AI is under scheduled maintenance.",
        }),
      });
      setMaintEnabled(nextEnabled);
      setNotice(
        nextEnabled
          ? isKm
            ? "បានបើករបៀបថែទាំប្រព័ន្ធរួចរាល់"
            : "Maintenance mode enabled."
          : isKm
          ? "បានបិទរបៀបថែទាំប្រព័ន្ធ — ប្រព័ន្ធដំណើរការធម្មតា"
          : "Maintenance mode disabled."
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update maintenance mode");
    } finally {
      setSavingMaint(false);
    }
  };

  const configuredCount = integrations.filter((i) => i.configured).length;

  const pageTitle =
    section === "general"
      ? isKm
        ? "ការកំណត់ទូទៅ"
        : "General Settings"
      : section === "maintenance"
      ? isKm
        ? "របៀបថែទាំប្រព័ន្ធ"
        : "Maintenance Mode"
      : isKm
      ? "ការគ្រប់គ្រងការកំណត់ប្រព័ន្ធ"
      : "System Settings Management";

  const pageSubtitle =
    section === "general"
      ? isKm
        ? "កំណត់អត្តសញ្ញាណវេទិកា ភាសាលំនាំដើម ការចុះឈ្មោះ ក្រេឌីតស្វាគមន៍ និងការកំណត់ក្នុងមូលដ្ឋានទិន្នន័យ"
        : "Configure platform identity, default language, sign-up rules, welcome credits, and database runtime settings."
      : section === "maintenance"
      ? isKm
        ? "បើក ឬបិទរបៀបថែទាំប្រព័ន្ធទូទាំងវេទិកា និងកំណត់សារជូនដំណឹងសម្រាប់អ្នកប្រើប្រាស់ស្ទូឌីយោ"
        : "Toggle global maintenance mode and customize the public maintenance notice banner."
      : isKm
      ? "មជ្ឈមណ្ឌលគ្រប់គ្រងការកំណត់ប្រព័ន្ធ សុវត្ថិភាព គណនីអ្នកគ្រប់គ្រង និងការតភ្ជាប់សេវាកម្មរបស់ MusicKH AI"
      : "Central control for MusicKH AI platform settings, security posture, administrator accounts, and integrations.";

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#171717]">{pageTitle}</h1>
            <p className="mt-1 text-xs text-[#737373]">{pageSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] transition-colors hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
          </button>
        </div>

        {/* Top Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white p-1">
            {SECTION_TABS.map((tab) => {
              const active = tab.id === section;
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[var(--vc-text)] text-[var(--vc-canvas)] shadow-sm"
                      : "text-[#525252] hover:bg-[#F5F5F5] hover:text-[#171717]"
                  }`}
                >
                  {isKm ? tab.km : tab.en}
                </Link>
              );
            })}
            <Link
              href="/admin/admin-accounts/all"
              className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-[#525252] transition-colors hover:bg-[#F5F5F5] hover:text-[#171717]"
            >
              {isKm ? "គណនីអ្នកគ្រប់គ្រង" : "Admin Accounts"}
            </Link>
            <Link
              href="/admin/security/overview"
              className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-[#525252] transition-colors hover:bg-[#F5F5F5] hover:text-[#171717]"
            >
              {isKm ? "សុវត្ថិភាពប្រព័ន្ធ" : "Security"}
            </Link>
            <Link
              href="/admin/security/events"
              className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-[#525252] transition-colors hover:bg-[#F5F5F5] hover:text-[#171717]"
            >
              {isKm ? "កំណត់ហេតុសវនកម្ម" : "Audit Logs"}
            </Link>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-4 py-3 text-sm text-rose-500">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-4 py-3 text-sm text-[var(--vc-muted)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* ==================== OVERVIEW ==================== */}
        {section === "overview" && (
          <>
            {/* KPI Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#737373]">
                    {isKm ? "របៀបថែទាំប្រព័ន្ធ" : "Maintenance Mode"}
                  </span>
                  <Wrench className={`h-4 w-4 ${maintEnabled ? "text-rose-500" : "text-[var(--vc-muted)]"}`} />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-xs font-bold ${
                      maintEnabled
                        ? "bg-[var(--vc-subcard)] text-rose-500"
                        : "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        maintEnabled ? "bg-emerald-500" : "bg-[var(--vc-subcard)]"
                      }`}
                    />
                    {maintEnabled
                      ? isKm
                        ? "កំពុងថែទាំ (ON)"
                        : "Active (ON)"
                      : isKm
                      ? "ដំណើរការធម្មតា (OFF)"
                      : "Normal (OFF)"}
                  </span>
                </div>
                <Link
                  href="/admin/settings/maintenance"
                  className="mt-2 inline-block text-[11px] font-semibold text-[var(--vc-muted)] hover:underline"
                >
                  {isKm ? "គ្រប់គ្រងរបៀបថែទាំ →" : "Manage maintenance →"}
                </Link>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#737373]">
                    {isKm ? "សម័យកំពុងសកម្ម" : "Active Sessions"}
                  </span>
                  <ShieldCheck className="h-4 w-4 text-[var(--vc-muted)]" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-[#171717]">
                  {security?.posture?.active_sessions ?? "—"}
                </p>
                <p className="mt-1 text-[11px] text-[#737373]">
                  {isKm ? "CSRF + Rate Limit សកម្ម" : "CSRF & Rate Limit active"}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#737373]">
                    {isKm ? "ការតភ្ជាប់សេវាកម្ម" : "Configured Integrations"}
                  </span>
                  <Globe className="h-4 w-4 text-[var(--vc-muted)]" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-[#171717]">
                  {configuredCount} / {integrations.length}
                </p>
                <p className="mt-1 text-[11px] text-[#737373]">
                  {isKm ? "PostgreSQL, R2, GPU, Redis, OAuth" : "DB, Storage, GPU, Queue, OAuth"}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#737373]">
                    {isKm ? "ការកំណត់ក្នុង DB" : "System Settings Keys"}
                  </span>
                  <Sliders className="h-4 w-4 text-[var(--vc-muted)]" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-[#171717]">{settingsRows.length}</p>
                <p className="mt-1 text-[11px] text-[#737373]">
                  {isKm ? "រក្សាទុកក្នុង system_settings" : "Stored in system_settings"}
                </p>
              </div>
            </div>

            {/* Sub-Module Quick Cards */}
            <div>
              <h2 className="mb-3 text-sm font-bold text-[#171717]">
                {isKm ? "មុខងារទាំងអស់ក្នុងការគ្រប់គ្រងការកំណត់ប្រព័ន្ធ" : "System Settings Modules"}
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    href: "/admin/settings/general",
                    icon: Settings,
                    title: isKm ? "ការកំណត់ទូទៅ" : "General Settings",
                    desc: isKm
                      ? "ឈ្មោះវេទិកា ភាសាលំនាំដើម ការចុះឈ្មោះ ក្រេឌីតស្វាគមន៍ និងការកំណត់ទំហំឯកសារ"
                      : "Platform identity, default language, signup policy, and runtime settings.",
                  },
                  {
                    href: "/admin/settings/maintenance",
                    icon: Power,
                    title: isKm ? "របៀបថែទាំប្រព័ន្ធ" : "Maintenance Mode",
                    desc: isKm
                      ? "បើក/បិទរបៀបថែទាំប្រព័ន្ធភ្លាមៗ និងកែសម្រួលសារជូនដំណឹងលើស្ទូឌីយោ"
                      : "Instant global maintenance toggle with custom banner preview.",
                  },
                  {
                    href: "/admin/admin-accounts/all",
                    icon: UserCog,
                    title: isKm ? "គណនីអ្នកគ្រប់គ្រង" : "Admin Accounts",
                    desc: isKm
                      ? "គ្រប់គ្រងគណនី SUPER_ADMIN និង ADMIN ដោយផ្ដាច់ដាច់ពីគណនីអតិថិជន"
                      : "Manage internal SUPER_ADMIN and ADMIN accounts separately from customers.",
                  },
                  {
                    href: "/admin/security/overview",
                    icon: Shield,
                    title: isKm ? "សុវត្ថិភាពប្រព័ន្ធ" : "Security Overview",
                    desc: isKm
                      ? "ត្រួតពិនិត្យសម័យសកម្ម MFA ការការពារ CSRF និងដកសិទ្ធិសម័យភ្លាមៗ"
                      : "Monitor active sessions, MFA posture, CSRF protection, and session revocation.",
                  },
                  {
                    href: "/admin/security/events",
                    icon: FileText,
                    title: isKm ? "កំណត់ហេតុសវនកម្ម" : "Security & Audit Events",
                    desc: isKm
                      ? "តាមដានរាល់សកម្មភាពកែប្រែប្រព័ន្ធ ការចូលគណនី និងកំណត់ត្រាសុវត្ថិភាព"
                      : "Immutable audit stream of admin actions, logins, and configuration updates.",
                  },
                  {
                    href: "/admin/account",
                    icon: KeyRound,
                    title: isKm ? "គណនីអ្នកគ្រប់គ្រងរបស់ខ្ញុំ" : "My Admin Account",
                    desc: isKm
                      ? "ប្ដូរពាក្យសម្ងាត់ គ្រប់គ្រង MFA ឧបករណ៍ និងសម័យផ្ទាល់ខ្លួន"
                      : "Manage your own admin password, MFA devices, and active sessions.",
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <Link
                      key={card.href}
                      href={card.href}
                      className="group rounded-xl border border-[#E5E7EB] bg-white p-4 transition-all hover:border-[var(--vc-border-hover)] hover:shadow-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--vc-subcard)] text-[var(--vc-muted)]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <h3 className="text-sm font-bold text-[#171717] group-hover:text-[var(--vc-muted)]">
                          {card.title}
                        </h3>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#737373]">{card.desc}</p>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Security Posture Strip */}
            {security?.posture && (
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-[var(--vc-muted)]" />
                    <h2 className="text-sm font-bold text-[#171717]">
                      {isKm ? "ស្ថានភាពសុវត្ថិភាពស្នូល" : "Core Security Posture"}
                    </h2>
                  </div>
                  <Link href="/admin/security/overview" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
                    {isKm ? "មើលលម្អិត →" : "Full posture →"}
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    { label: "CSRF Guard", ok: security.posture.csrf_enabled },
                    { label: "Rate Limiter", ok: security.posture.rate_limit_enabled },
                    { label: "Admin Host-Only Cookie", ok: security.posture.admin_cookie_host_only },
                    { label: "Prod Mock Guard", ok: security.posture.production_mock_guard },
                    { label: `SameSite: ${security.posture.cookie_samesite}`, ok: true },
                    { label: "Secure Cookie", ok: security.posture.cookie_secure },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2"
                    >
                      <span className="truncate text-[11px] font-medium text-[#525252]">{item.label}</span>
                      <span
                        className={`ml-1.5 h-2 w-2 shrink-0 rounded-full ${
                          item.ok ? "bg-emerald-500" : "bg-rose-500"
                        }`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Integrations & Recent Audit Logs */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#171717]">
                    {isKm ? "ស្ថានភាពការតភ្ជាប់សេវាកម្ម" : "Platform Integrations"}
                  </h2>
                  <span className="text-[11px] text-[#737373]">
                    {isKm ? "មិនបង្ហាញ Secret Keys" : "Zero secrets exposed"}
                  </span>
                </div>
                <div className="space-y-2">
                  {integrations.map((intg) => (
                    <div
                      key={intg.name}
                      className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#171717]">{intg.name}</p>
                        <p className="text-[11px] text-[#737373]">{intg.mode}</p>
                      </div>
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${
                          intg.configured
                            ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                            : "bg-neutral-500/15 text-[#737373]"
                        }`}
                      >
                        {intg.configured
                          ? isKm
                            ? "បានភ្ជាប់"
                            : "Configured"
                          : isKm
                          ? "មិនទាន់ភ្ជាប់"
                          : "Not Configured"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[var(--vc-muted)]" />
                    <h2 className="text-sm font-bold text-[#171717]">
                      {isKm ? "កំណត់ហេតុសវនកម្មថ្មីៗ" : "Recent Audit Events"}
                    </h2>
                  </div>
                  <Link href="/admin/security/events" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
                    {isKm ? "មើលទាំងអស់ →" : "View all →"}
                  </Link>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-xs text-[#737373]">
                    {isKm ? "មិនទាន់មានកំណត់ហេតុសវនកម្មថ្មីៗទេ" : "No recent audit events found."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs font-semibold text-[#171717]">
                            {log.action}
                          </p>
                          <p className="truncate text-[11px] text-[#737373]">
                            {log.target_type || "system"}
                            {log.target_id ? ` · ${log.target_id}` : ""}
                            {log.ip_address ? ` · ${log.ip_address}` : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] text-[#737373]">
                          {log.created_at ? new Date(log.created_at).toLocaleString() : "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* ==================== GENERAL SETTINGS ==================== */}
        {section === "general" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleSaveGeneral}
              className="space-y-5 rounded-xl border border-[#E5E7EB] bg-white p-6 lg:col-span-7"
            >
              <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-3">
                <Settings className="h-4 w-4 text-[var(--vc-muted)]" />
                <h2 className="text-sm font-bold text-[#171717]">
                  {isKm ? "ការកំណត់ទូទៅរបស់វេទិកា MusicKH AI" : "MusicKH AI Core Platform Settings"}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#525252]">
                    {isKm ? "ឈ្មោះវេទិកា" : "Platform Name"}
                  </label>
                  <input
                    type="text"
                    value={platformName}
                    onChange={(e) => setPlatformName(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#525252]">
                    {isKm ? "ភាសាលំនាំដើម" : "Default Language"}
                  </label>
                  <AdminSelect
                    value={defaultLang}
                    onChange={(next) => setDefaultLang(next === "en" ? "en" : "km")}
                    size="lg"
                    ariaLabel={isKm ? "ភាសាលំនាំដើម" : "Default Language"}
                    options={[
                      { value: "km", label: "ភាសាខ្មែរ (Khmer — km)" },
                      { value: "en", label: "English (en)" },
                    ]}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#525252]">
                    {isKm ? "អ៊ីមែលជំនួយអតិថិជន" : "Support Email"}
                  </label>
                  <input
                    type="email"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#525252]">
                    {isKm ? "ក្រេឌីតស្វាគមន៍សម្រាប់អ្នកចុះឈ្មោះថ្មី" : "Default Signup Credits"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={defaultSignupCredits}
                    onChange={(e) => setDefaultSignupCredits(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#525252]">
                    {isKm ? "ទំហំឯកសារអតិបរមា (MB)" : "Max Audio Upload Size (MB)"}
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={500}
                    value={maxUploadMb}
                    onChange={(e) => setMaxUploadMb(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-[#171717]">
                      {isKm ? "អនុញ្ញាតការចុះឈ្មោះថ្មី" : "Allow Public Sign-Up"}
                    </p>
                    <p className="text-[11px] text-[#737373]">
                      {isKm ? "បើក ឬបិទការបង្កើតគណនីថ្មី" : "Enable or pause new registrations"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRegistrationEnabled((v) => !v)}
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      registrationEnabled ? "bg-emerald-500" : "bg-[var(--vc-subcard)]"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        registrationEnabled ? "left-5" : "left-0.5"
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingGeneral}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--vc-text)] px-3.5 text-xs font-semibold text-[var(--vc-canvas)] transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingGeneral
                    ? isKm
                      ? "កំពុងរក្សាទុក..."
                      : "Saving..."
                    : isKm
                    ? "រក្សាទុកការកំណត់ទូទៅ"
                    : "Save General Settings"}
                </button>
              </div>
            </form>

            {/* Stored system_settings list */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 lg:col-span-5">
              <h2 className="mb-3 text-sm font-bold text-[#171717]">
                {isKm ? "បញ្ជីការកំណត់ក្នុងមូលដ្ឋានទិន្នន័យ" : "Database System Settings"}
              </h2>
              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {settingsRows.length === 0 ? (
                  <p className="text-xs text-[#737373]">
                    {isKm ? "មិនទាន់មានកំណត់ត្រាទេ" : "No settings stored yet."}
                  </p>
                ) : (
                  settingsRows.map((row) => (
                    <div
                      key={row.key}
                      className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#171717]">{row.key}</span>
                        {row.updated_at && (
                          <span className="text-[10px] text-[#737373]">
                            {new Date(row.updated_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      {row.description && (
                        <p className="mt-0.5 text-[11px] text-[#737373]">{row.description}</p>
                      )}
                      <pre className="mt-2 overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white p-2 font-mono text-[10px] text-[#525252]">
                        {JSON.stringify(row.value_json, null, 2)}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== MAINTENANCE MODE ==================== */}
        {section === "maintenance" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-5 rounded-xl border border-[#E5E7EB] bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      maintEnabled ? "bg-[var(--vc-subcard)] text-rose-500" : "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                    }`}
                  >
                    <Power className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#171717]">
                      {isKm ? "ស្ថានភាពរបៀបថែទាំប្រព័ន្ធ" : "Global Maintenance Mode"}
                    </h2>
                    <p className="text-xs text-[#737373]">
                      {maintEnabled
                        ? isKm
                          ? "កំពុងបើក — អ្នកប្រើស្ទូឌីយ៉ូនឹងឃើញសារថែទាំប្រព័ន្ធ"
                          : "Enabled — Studio users see the maintenance banner"
                        : isKm
                        ? "កំពុងបិទ — វេទិកាដំណើរការជាធម្មតា"
                        : "Disabled — Platform is operating normally"}
                    </p>
                  </div>
                </div>

                <span
                  className={`rounded-md px-3 py-1 text-xs font-bold ${
                    maintEnabled
                      ? "bg-[var(--vc-subcard)] text-rose-500"
                      : "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                  }`}
                >
                  {maintEnabled ? "ON" : "OFF"}
                </span>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#525252]">
                    {isKm ? "សារជូនដំណឹងសម្រាប់អ្នកប្រើប្រាស់" : "Maintenance Notice Message"}
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setMaintMessage(
                          "ប្រព័ន្ធ MusicKH AI កំពុងធ្វើបច្ចុប្បន្នភាពបណ្ដោះអាសន្ន។ សូមព្យាយាមម្ដងទៀតក្នុងពេលបន្តិចទៀត។"
                        )
                      }
                      className="rounded-lg border border-[#E5E7EB] px-2 py-0.5 text-[11px] text-[#525252] hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)]"
                    >
                      គំរូខ្មែរ
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMaintMessage(
                          "MusicKH AI is undergoing scheduled maintenance to upgrade our AI audio engines. We will be back shortly."
                        )
                      }
                      className="rounded-lg border border-[#E5E7EB] px-2 py-0.5 text-[11px] text-[#525252] hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)]"
                    >
                      EN Template
                    </button>
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={maintMessage}
                  onChange={(e) => setMaintMessage(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[var(--vc-border-hover)]"
                />
                {maintUpdatedBy && (
                  <p className="mt-1.5 text-[11px] text-[#737373]">
                    {isKm ? `កែប្រែចុងក្រោយដោយ៖ ${maintUpdatedBy}` : `Last updated by: ${maintUpdatedBy}`}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={savingMaint}
                  onClick={() => void handleSaveMaintenance(!maintEnabled)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 ${
                    maintEnabled ? "bg-emerald-500" : "bg-[var(--vc-subcard)]"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {savingMaint
                    ? isKm
                      ? "កំពុងរក្សាទុក..."
                      : "Updating..."
                    : maintEnabled
                    ? isKm
                      ? "បិទរបៀបថែទាំ (បើកដំណើរការវិញ)"
                      : "Disable Maintenance Mode"
                    : isKm
                    ? "បើករបៀបថែទាំប្រព័ន្ធ"
                    : "Enable Maintenance Mode"}
                </button>

                <button
                  type="button"
                  disabled={savingMaint}
                  onClick={() => void handleSaveMaintenance(maintEnabled)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {isKm ? "រក្សាទុកសារជូនដំណឹង" : "Save Message Only"}
                </button>
              </div>
            </div>

            {/* Live Banner Preview */}
            <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-6 lg:col-span-5">
              <h2 className="text-sm font-bold text-[#171717]">
                {isKm ? "មើលជាមុនលើផ្ទាំងស្ទូឌីយោ" : "Studio Banner Preview"}
              </h2>
              <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
                  <div>
                    <p className="text-xs font-bold text-rose-500">
                      {isKm ? "សេចក្ដីជូនដំណឹងថែទាំប្រព័ន្ធ" : "Scheduled Maintenance Notice"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#525252]">{maintMessage}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 text-xs leading-relaxed text-[#737373]">
                {isKm
                  ? "ចំណាំ៖ ទោះបីបើករបៀបថែទាំប្រព័ន្ធក៏ដោយ គណនីអ្នកគ្រប់គ្រងនៅតែអាចចូលប្រើ Admin Console (admin.localhost:3000/admin) បានជាធម្មតា ដើម្បីត្រួតពិនិត្យ និងបិទរបៀបថែទាំវិញ។"
                  : "Note: Even while Maintenance Mode is active, administrators keep full access to the Admin Console to verify services and resume normal operation."}
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
