"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  CheckCircle2,
  Copy,
  History,
  Key,
  KeyRound,
  Laptop,
  LifeBuoy,
  Lock,
  LogOut,
  Palette,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Trash2,
  UserCircle,
  UserPen,
} from "lucide-react";
import { apiFetch, setAccessToken } from "@/lib/api";
import { useI18n } from "@/i18n/I18nProvider";
import { useToast } from "@/components/ToastProvider";
import { AdminSelect } from "@/components/AdminSelect";

export type AccountSectionId =
  | "profile"
  | "edit"
  | "password"
  | "security"
  | "mfa"
  | "devices"
  | "sessions"
  | "login-history"
  | "activity"
  | "tokens"
  | "preferences"
  | "appearance"
  | "notifications"
  | "recovery"
  | "sign-out";

export const ADMIN_ACCOUNT_MENU: readonly {
  id: AccountSectionId;
  href: string;
  labelKm: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "profile", href: "/account", labelKm: "ព័ត៌មានគណនី", labelEn: "Profile Information", icon: UserCircle },
  { id: "edit", href: "/account/edit", labelKm: "កែប្រែព័ត៌មានផ្ទាល់ខ្លួន", labelEn: "Edit Profile", icon: UserPen },
  { id: "password", href: "/account/password", labelKm: "ប្តូរពាក្យសម្ងាត់", labelEn: "Change Password", icon: KeyRound },
  { id: "security", href: "/account/security", labelKm: "សុវត្ថិភាពគណនី", labelEn: "Account Security", icon: Shield },
  { id: "mfa", href: "/account/mfa", labelKm: "ការផ្ទៀងផ្ទាត់ពីរជាន់", labelEn: "Two-Factor Authentication", icon: ShieldCheck },
  { id: "devices", href: "/account/devices", labelKm: "ឧបករណ៍ផ្ទៀងផ្ទាត់", labelEn: "Authenticator Devices", icon: Smartphone },
  { id: "sessions", href: "/account/sessions", labelKm: "សម័យចូលប្រើប្រាស់", labelEn: "Active Sessions", icon: Laptop },
  { id: "login-history", href: "/account/login-history", labelKm: "ប្រវត្តិចូលគណនី", labelEn: "Login History", icon: History },
  { id: "activity", href: "/account/activity", labelKm: "សកម្មភាពគណនី", labelEn: "My Activity Logs", icon: Activity },
  { id: "tokens", href: "/account/tokens", labelKm: "API Tokens", labelEn: "Personal Access Tokens", icon: Key },
  { id: "preferences", href: "/account/preferences", labelKm: "ចំណូលចិត្ត", labelEn: "Preferences", icon: Sliders },
  { id: "appearance", href: "/account/appearance", labelKm: "ភាសា និងរូបរាង", labelEn: "Language & Appearance", icon: Palette },
  { id: "notifications", href: "/account/notifications", labelKm: "ការជូនដំណឹង", labelEn: "Notification Preferences", icon: Bell },
  { id: "recovery", href: "/account/recovery", labelKm: "ស្តារគណនី", labelEn: "Account Recovery", icon: LifeBuoy },
  { id: "sign-out", href: "/account/sign-out", labelKm: "ចាកចេញ", labelEn: "Sign Out", icon: LogOut },
];

export function AdminAccountLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { locale } = useI18n();
  const isKm = locale === "km";

  return (
    <div className="space-y-5">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--vc-muted)]">
          {isKm ? "មជ្ឈមណ្ឌលគណនីអ្នកគ្រប់គ្រង" : "ADMIN ACCOUNT CENTER"}
        </div>
        <h1 className="text-2xl font-extrabold text-[#171717] mt-0.5">
          {isKm ? "គ្រប់គ្រងគណនី និងសុវត្ថិភាព Admin" : "Admin Account & Security Management"}
        </h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 admin-panel rounded-xl p-2.5 space-y-0.5">
          {ADMIN_ACCOUNT_MENU.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors ${
                  active
                    ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)] font-semibold"
                    : item.id === "sign-out"
                    ? "text-rose-500 hover:bg-[var(--vc-subcard)] font-medium"
                    : "text-[#525252] hover:text-[#171717] hover:bg-[#F5F5F5] font-medium"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[var(--vc-muted)]" : ""}`} />
                <span className="truncate">{isKm ? item.labelKm : item.labelEn}</span>
              </Link>
            );
          })}
        </aside>

        <div className="lg:col-span-9 min-w-0">{children}</div>
      </div>
    </div>
  );
}

export function AdminAccountSectionView({ section }: { section: AccountSectionId }) {
  const { locale, setLocale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [overview, setOverview] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loginHistory, setLoginHistory] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [tokens, setTokens] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Form states
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [revokeOthersOnPass, setRevokeOthersOnPass] = useState(true);

  // MFA states
  const [mfaSetup, setMfaSetup] = useState<{ secret?: string; otpauth_url?: string } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [issuedRecoveryCodes, setIssuedRecoveryCodes] = useState<string[]>([]);
  const [reauthPass, setReauthPass] = useState("");

  // PAT states
  const [patName, setPatName] = useState("");
  const [patScopes, setPatScopes] = useState("overview.read,analytics.read");
  const [patDays, setPatDays] = useState(30);
  const [issuedPat, setIssuedPat] = useState<string | null>(null);

  // Preferences & Notifications
  const [compactTables, setCompactTables] = useState(false);
  const [timezoneVal, setTimezoneVal] = useState("Asia/Phnom_Penh");
  const [autoRefresh, setAutoRefresh] = useState(0);
  const [notif, setNotif] = useState({
    security_alerts: true,
    failed_login_alerts: true,
    budget_threshold_alerts: true,
    system_health_alerts: true,
    approval_requests: true,
    digest_frequency: "realtime",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      let ov: any;
      try {
        ov = await apiFetch<any>("/admin/account/overview");
      } catch (overviewErr: any) {
        if (overviewErr?.status === 403 || overviewErr?.status === 404 || String(overviewErr?.message || "").includes("404")) {
          ov = await apiFetch<any>("/admin/auth/me");
        } else {
          throw overviewErr;
        }
      }
      setOverview(ov);
      setDisplayName(ov.user?.display_name || ov.display_name || "");
      setBio(ov.user?.bio || ov.bio || "");
      if (ov.preferences) {
        setCompactTables(Boolean(ov.preferences.compact_tables));
        setTimezoneVal(ov.preferences.timezone || "Asia/Phnom_Penh");
        setAutoRefresh(Number(ov.preferences.auto_refresh_seconds || 0));
      }
      if (ov.notifications) setNotif((prev) => ({ ...prev, ...ov.notifications }));

      if (section === "sessions") {
        try {
          const res = await apiFetch<{ items: any[] }>("/admin/account/sessions");
          setSessions(res.items || []);
        } catch { setSessions([]); }
      } else if (section === "login-history") {
        try {
          const res = await apiFetch<{ items: any[] }>("/admin/account/login-history");
          setLoginHistory(res.items || []);
        } catch { setLoginHistory([]); }
      } else if (section === "activity") {
        try {
          const res = await apiFetch<{ items: any[] }>("/admin/account/activity-logs");
          setActivityLogs(res.items || []);
        } catch { setActivityLogs([]); }
      } else if (section === "tokens") {
        try {
          const res = await apiFetch<{ items: any[] }>("/admin/account/tokens");
          setTokens(res.items || []);
        } catch { setTokens([]); }
      }
    } catch (err: any) {
      setError(err.message || "Failed to load account data.");
    } finally {
      setLoading(false);
    }
  }, [section]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const copyText = (txt: string) => {
    navigator.clipboard?.writeText(txt);
    pushToast(isKm ? "បានចម្លង!" : "Copied to clipboard!", "success");
  };

  if (loading && !overview) {
    return (
      <div className="admin-panel rounded-xl p-6 space-y-3">
        <div className="h-5 w-48 rounded skeleton-shimmer" />
        <div className="h-24 w-full rounded-lg skeleton-shimmer" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-5 flex items-center justify-between gap-3">
        <span className="text-sm text-rose-500">{error}</span>
        <button type="button" onClick={loadData} className="btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold">
          {isKm ? "ព្យាយាមម្តងទៀត" : "Retry"}
        </button>
      </div>
    );
  }

  const u = overview?.user || {};
  const sec = overview?.security || {};

  // 1. Profile Information
  if (section === "profile") {
    return (
      <section className="admin-panel rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="font-bold text-base text-[#171717]">{isKm ? "ព័ត៌មានគណនី" : "Profile Information"}</h2>
            <p className="text-xs text-[#737373] mt-0.5">{isKm ? "ទិន្នន័យគណនីអ្នកគ្រប់គ្រងពិតប្រាកដពីប្រព័ន្ធផ្ទៀងផ្ទាត់" : "Authenticated administrator identity & RBAC scope."}</p>
          </div>
          <Link href="/admin/account/edit" className="btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold">
            {isKm ? "កែប្រែព័ត៌មាន" : "Edit Profile"}
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          {[
            [isKm ? "ឈ្មោះបង្ហាញ" : "Display Name", u.display_name],
            [isKm ? "អ៊ីមែល" : "Admin Email", u.email],
            [isKm ? "តួនាទី RBAC" : "RBAC Role", String(u.rbac_role || "super_admin").toUpperCase()],
            [isKm ? "ស្ថានភាពគណនី" : "Account Status", u.is_active ? "Active" : "Suspended"],
            [isKm ? "ការផ្ទៀងផ្ទាត់ពីរជាន់ (MFA)" : "Two-Factor Auth", sec.mfa_enabled ? "Enabled (TOTP)" : "Not Enabled"],
            [isKm ? "ចូលប្រើចុងក្រោយ" : "Last Sign-In", sec.last_login_at ? `${new Date(sec.last_login_at).toLocaleString()} (${sec.last_login_ip || "-"})` : "—"],
          ].map(([k, v]) => (
            <div key={String(k)} className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
              <div className="text-[10px] uppercase text-[#737373] font-semibold">{k}</div>
              <div className="text-sm font-semibold text-[#171717] mt-1">{v}</div>
            </div>
          ))}
        </div>
        {u.bio && (
          <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 text-xs">
            <div className="text-[10px] uppercase text-[#737373] font-semibold mb-1">{isKm ? "ប្រវត្តិសង្ខេប" : "Bio"}</div>
            <p className="text-[#171717]">{u.bio}</p>
          </div>
        )}
      </section>
    );
  }

  // 2. Edit Profile
  if (section === "edit") {
    const saveProfile = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiFetch("/admin/settings/admin_account_profile", {
          method: "PUT",
          body: JSON.stringify({ value_json: { display_name: displayName, bio } }),
        });
        pushToast(isKm ? "បានរក្សាទុកព័ត៌មានផ្ទាល់ខ្លួន!" : "Profile updated!", "success");
        loadData();
      } catch (err: any) {
        pushToast(err.message || "Update failed", "error");
      }
    };
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base text-[#171717]">{isKm ? "កែប្រែព័ត៌មានផ្ទាល់ខ្លួន" : "Edit Profile"}</h2>
        <form onSubmit={saveProfile} className="space-y-4 max-w-lg">
          <div>
            <label className="block text-xs font-medium text-[#737373] mb-1">{isKm ? "ឈ្មោះបង្ហាញ" : "Display Name"}</label>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required className="admin-input w-full rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#737373] mb-1">{isKm ? "ប្រវត្តិសង្ខេប" : "Bio / Role Notes"}</label>
            <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="admin-input w-full rounded-lg px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
            {isKm ? "រក្សាទុកការផ្លាស់ប្តូរ" : "Save Changes"}
          </button>
        </form>
      </section>
    );
  }

  // 3. Change Password
  if (section === "password") {
    const submitPassword = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiFetch("/admin/account/change-password", {
          method: "POST",
          body: JSON.stringify({
            current_password: curPass,
            new_password: newPass,
            revoke_other_sessions: revokeOthersOnPass,
          }),
        });
        setCurPass("");
        setNewPass("");
        pushToast(isKm ? "បានប្ដូរពាក្យសម្ងាត់ដោយជោគជ័យ!" : "Password changed successfully!", "success");
      } catch (err: any) {
        pushToast(
          err?.status === 404
            ? (isKm ? "មុខងារប្តូរពាក្យសម្ងាត់មិនទាន់មាន endpoint នៅ server នៅឡើយទេ។" : "Password change endpoint is not available in the current backend.")
            : (err?.message || "Password change failed"),
          "error"
        );
      }
    };
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base text-[#171717]">{isKm ? "ប្តូរពាក្យសម្ងាត់" : "Change Password"}</h2>
        <p className="text-xs text-[#737373]">{isKm ? "ត្រូវការផ្ទៀងផ្ទាត់ពាក្យសម្ងាត់បច្ចុប្បន្នជាមុន។ ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ១០ តួអក្សរ (អក្សរធំ តូច និងលេខ)។" : "Requires current password re-authentication. Minimum 10 chars with uppercase, lowercase, and digit."}</p>
        <form onSubmit={submitPassword} className="space-y-3.5 max-w-md">
          <div>
            <label className="block text-xs font-medium text-[#737373] mb-1">{isKm ? "ពាក្យសម្ងាត់បច្ចុប្បន្ន" : "Current Password"}</label>
            <input type="password" required value={curPass} onChange={(e) => setCurPass(e.target.value)} className="admin-input w-full rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#737373] mb-1">{isKm ? "ពាក្យសម្ងាត់ថ្មី" : "New Password"}</label>
            <input type="password" required minLength={10} value={newPass} onChange={(e) => setNewPass(e.target.value)} className="admin-input w-full rounded-lg px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#525252]">
            <input type="checkbox" checked={revokeOthersOnPass} onChange={(e) => setRevokeOthersOnPass(e.target.checked)} className="accent-[#3B82F6]" />
            <span>{isKm ? "បិទសម័យចូលប្រើផ្សេងទៀតទាំងអស់" : "Revoke all other active admin sessions"}</span>
          </label>
          <button type="submit" className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
            {isKm ? "ប្តូរពាក្យសម្ងាត់" : "Update Password"}
          </button>
        </form>
      </section>
    );
  }

  // 4. Account Security
  if (section === "security") {
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base text-[#171717]">{isKm ? "សុវត្ថិភាពគណនី" : "Account Security Overview"}</h2>
        <div className="grid sm:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
            <div className="text-[#737373]">{isKm ? "ស្ថានភាព MFA" : "MFA Status"}</div>
            <div className={`text-base font-bold mt-1 ${sec.mfa_enabled ? "text-[var(--vc-muted)]" : "text-rose-500"}`}>
              {sec.mfa_enabled ? (isKm ? "បានបើក (TOTP)" : "Enabled (TOTP)") : isKm ? "មិនទាន់បើក" : "Not Enabled"}
            </div>
            <Link href="/admin/account/mfa" className="text-[11px] text-[var(--vc-muted)] font-semibold mt-2 inline-block">
              {isKm ? "គ្រប់គ្រង MFA →" : "Manage MFA →"}
            </Link>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
            <div className="text-[#737373]">{isKm ? "សម័យកំពុងប្រើ" : "Active Sessions"}</div>
            <div className="text-base font-bold text-[#171717] mt-1">{sec.active_sessions_count}</div>
            <Link href="/admin/account/sessions" className="text-[11px] text-[var(--vc-muted)] font-semibold mt-2 inline-block">
              {isKm ? "មើលសម័យទាំងអស់ →" : "Review Sessions →"}
            </Link>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
            <div className="text-[#737373]">{isKm ? "API Tokens សកម្ម" : "Active API Tokens"}</div>
            <div className="text-base font-bold text-[#171717] mt-1">{sec.active_tokens_count}</div>
            <Link href="/admin/account/tokens" className="text-[11px] text-[var(--vc-muted)] font-semibold mt-2 inline-block">
              {isKm ? "គ្រប់គ្រង Tokens →" : "Manage Tokens →"}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // 5. Two-Factor Authentication (TOTP)
  if (section === "mfa") {
    const startSetup = async () => {
      try {
        const res = await apiFetch<any>("/admin/auth/mfa/setup", { method: "POST" });
        setMfaSetup(res);
        pushToast(isKm ? "បានបង្កើតកូដ TOTP — សូមបញ្ចូលលេខ ៦ ខ្ទង់ដើម្បីបញ្ជាក់" : "TOTP secret generated — enter 6-digit code to enable.", "info");
      } catch (err: any) {
        pushToast(err.message || "MFA setup failed", "error");
      }
    };
    const confirmEnable = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        const res = await apiFetch<{ recovery_codes?: string[] }>("/admin/auth/mfa/enable", {
          method: "POST",
          body: JSON.stringify({ totp_code: mfaCode }),
        });
        setIssuedRecoveryCodes(res.recovery_codes || []);
        setMfaSetup(null);
        setMfaCode("");
        pushToast(isKm ? "បានបើក 2FA ដោយជោគជ័យ!" : "Two-Factor Authentication enabled!", "success");
        loadData();
      } catch (err: any) {
        pushToast(err.message || "Invalid TOTP code", "error");
      }
    };
    const disableMfa = async () => {
      try {
        await apiFetch("/admin/auth/mfa/disable", { method: "POST" });
        pushToast(isKm ? "បានបិទ 2FA" : "Two-Factor Authentication disabled.", "info");
        loadData();
      } catch (err: any) {
        pushToast(err.message || "Disable failed", "error");
      }
    };
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-bold text-base text-[#171717]">{isKm ? "ការផ្ទៀងផ្ទាត់ពីរជាន់ (TOTP 2FA)" : "Two-Factor Authentication (TOTP)"}</h2>
          <span className={`rounded-md border px-2.5 py-0.5 text-xs font-bold ${sec.mfa_enabled ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" : "bg-[#FAFAFA] border-[#E5E7EB] text-[#737373]"}`}>
            {sec.mfa_enabled ? "Enabled" : "Disabled"}
          </span>
        </div>

        {!sec.mfa_enabled && !mfaSetup && (
          <button type="button" onClick={startSetup} className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
            {isKm ? "ចាប់ផ្ដើមដំឡើង Authenticator App" : "Setup Authenticator App (TOTP)"}
          </button>
        )}

        {mfaSetup && (
          <form onSubmit={confirmEnable} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-3 max-w-lg">
            <div className="text-xs text-[#737373]">{isKm ? "បញ្ចូល Secret នេះទៅក្នុង Google Authenticator / 1Password (បង្ហាញតែម្ដងប៉ុណ្ណោះ):" : "Add this secret to your Authenticator app (shown once only):"}</div>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-mono text-[#171717] break-all">{mfaSetup.secret}</code>
              <button type="button" onClick={() => copyText(mfaSetup.secret || "")} className="btn-secondary rounded-lg p-2"><Copy className="h-3.5 w-3.5" /></button>
            </div>
            <input value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} required placeholder="6-digit TOTP code" className="admin-input w-full rounded-lg px-3 py-2 text-sm font-mono" />
            <button type="submit" className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold">{isKm ? "បញ្ជាក់ និងបើក 2FA" : "Verify & Enable 2FA"}</button>
          </form>
        )}

        {issuedRecoveryCodes.length > 0 && (
          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-2">
            <div className="text-xs font-bold text-rose-500">{isKm ? "រក្សាទុក Recovery Codes ទាំងនេះឥឡូវ (មិនបង្ហាញម្ដងទៀតទេ):" : "Save these recovery codes now (never shown again):"}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
              {issuedRecoveryCodes.map((c) => (
                <div key={c} className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-center font-bold">{c}</div>
              ))}
            </div>
          </div>
        )}

        {sec.mfa_enabled && (
          <button type="button" onClick={disableMfa} className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-2 text-xs font-semibold text-rose-500">
            {isKm ? "បិទការផ្ទៀងផ្ទាត់ពីរជាន់" : "Disable Two-Factor Authentication"}
          </button>
        )}
      </section>
    );
  }

  // 6. Authenticator Devices
  if (section === "devices") {
    const devices: any[] = sec.authenticator_devices || [];
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base text-[#171717]">{isKm ? "ឧបករណ៍ផ្ទៀងផ្ទាត់" : "Authenticator Devices"}</h2>
          <Link href="/admin/account/mfa" className="btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold">
            {isKm ? "គ្រប់គ្រង 2FA" : "Manage 2FA"}
          </Link>
        </div>
        {devices.length === 0 ? (
          <p className="text-xs text-[#737373]">{isKm ? "មិនទាន់មានឧបករណ៍ Authenticator បានភ្ជាប់នៅឡើយទេ។" : "No authenticator devices registered yet."}</p>
        ) : (
          <div className="space-y-2.5">
            {devices.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-xs">
                <div className="flex items-center gap-3">
                  <Smartphone className="h-4 w-4 text-[var(--vc-muted)]" />
                  <div>
                    <div className="font-semibold text-[#171717]">{d.label}</div>
                    <div className="text-[#737373]">{d.added_at ? new Date(d.added_at).toLocaleString() : "Active TOTP"}</div>
                  </div>
                </div>
                <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-bold text-[var(--vc-muted)]">Active</span>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  // 7. Active Sessions
  if (section === "sessions") {
    const revokeOne = async (id: string) => {
      try {
        await apiFetch(`/admin/account/sessions/${id}/revoke`, { method: "POST" });
        pushToast(isKm ? "បានបិទសម័យចូលប្រើ!" : "Session revoked.", "success");
        loadData();
      } catch (err: any) {
        pushToast(err.message || "Revoke failed", "error");
      }
    };
    const revokeOthers = async () => {
      try {
        const res = await apiFetch<{ revoked_count: number }>("/admin/account/sessions/revoke-others", { method: "POST" });
        pushToast(isKm ? `បានបិទសម័យផ្សេងទៀត ${res.revoked_count}` : `Revoked ${res.revoked_count} other sessions.`, "success");
        loadData();
      } catch (err: any) {
        pushToast(err.message || "Failed", "error");
      }
    };
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-bold text-base text-[#171717]">{isKm ? "សម័យចូលប្រើប្រាស់" : "Active Admin Sessions"} ({sessions.length})</h2>
          <button type="button" onClick={revokeOthers} className="btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold">
            {isKm ? "បិទសម័យផ្សេងទាំងអស់" : "Revoke All Other Sessions"}
          </button>
        </div>
        <div className="space-y-2.5">
          {sessions.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-[#171717]">{s.ip_address}</span>
                  {s.is_current && <span className="rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2 py-0.5 text-[10px] font-bold text-[var(--vc-muted)]">Current</span>}
                </div>
                <div className="text-[11px] text-[#737373] truncate mt-0.5">{s.user_agent}</div>
                <div className="text-[10px] text-[#A1A1AA] mt-0.5">Expires: {new Date(s.expires_at).toLocaleString()}</div>
              </div>
              {!s.is_current && (
                <button type="button" onClick={() => revokeOne(s.id)} className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 py-1 text-[11px] font-semibold text-rose-500 shrink-0">
                  {isKm ? "បិទ" : "Revoke"}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    );
  }

  // 8. Login History
  if (section === "login-history") {
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base text-[#171717]">{isKm ? "ប្រវត្តិចូលគណនី" : "Login History"}</h2>
          <button type="button" onClick={loadData} className="btn-secondary rounded-lg p-1.5"><RefreshCw className="h-3.5 w-3.5" /></button>
        </div>
        {loginHistory.length === 0 ? (
          <p className="text-xs text-[#737373]">{isKm ? "មិនទាន់មានប្រវត្តិចូលគណនីនៅឡើយទេ។" : "No login events recorded yet."}</p>
        ) : (
          <div className="space-y-2">
            {loginHistory.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`font-mono font-semibold ${item.action.includes("failure") || item.action.includes("lockout") ? "text-rose-500" : "text-[var(--vc-muted)]"}`}>{item.action}</span>
                  <span className="text-[#737373] font-mono">{item.ip_address}</span>
                </div>
                <span className="text-[#737373] tabular-nums shrink-0">{new Date(item.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  // 9. My Activity Logs
  if (section === "activity") {
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base text-[#171717]">{isKm ? "សកម្មភាពគណនី" : "My Activity Logs"} ({activityLogs.length})</h2>
        <div className="space-y-2">
          {activityLogs.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <span className="font-mono font-semibold text-[var(--vc-muted)]">{l.action}</span>
                <span className="text-[#737373] ml-2">{l.target_type}</span>
              </div>
              <span className="text-[#737373] tabular-nums shrink-0">{new Date(l.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // 10. Personal Access Tokens (API Tokens)
  if (section === "tokens") {
    const createToken = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        const res = await apiFetch<{ token: string }>("/admin/account/tokens", {
          method: "POST",
          body: JSON.stringify({
            name: patName,
            scopes: patScopes.split(",").map((s) => s.trim()).filter(Boolean),
            expires_in_days: patDays,
            current_password: reauthPass,
          }),
        });
        setIssuedPat(res.token);
        setPatName("");
        setReauthPass("");
        pushToast(isKm ? "បានបង្កើត Personal Access Token ថ្មី!" : "Personal Access Token created!", "success");
        loadData();
      } catch (err: any) {
        pushToast(err.message || "Token creation failed", "error");
      }
    };
    const revokeToken = async (id: string) => {
      try {
        await apiFetch(`/admin/account/tokens/${id}`, { method: "DELETE" });
        pushToast(isKm ? "បានបិទ Token!" : "Token revoked.", "info");
        loadData();
      } catch (err: any) {
        pushToast(err.message || "Revoke failed", "error");
      }
    };
    return (
      <section className="admin-panel rounded-xl p-6 space-y-5">
        <h2 className="font-bold text-base text-[#171717]">{isKm ? "API Tokens / Personal Access Tokens" : "Personal Access Tokens"}</h2>
        <form onSubmit={createToken} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
          <input value={patName} onChange={(e) => setPatName(e.target.value)} required placeholder="Token Name" className="admin-input rounded-lg px-2.5 py-2 text-xs" />
          <input value={patScopes} onChange={(e) => setPatScopes(e.target.value)} required placeholder="Scopes (comma)" className="admin-input rounded-lg px-2.5 py-2 text-xs" />
          <input type="number" min={1} max={365} value={patDays} onChange={(e) => setPatDays(Number(e.target.value))} className="admin-input rounded-lg px-2.5 py-2 text-xs" />
          <input type="password" required value={reauthPass} onChange={(e) => setReauthPass(e.target.value)} placeholder={isKm ? "ពាក្យសម្ងាត់បច្ចុប្បន្ន" : "Current Password"} className="admin-input rounded-lg px-2.5 py-2 text-xs" />
          <button type="submit" className="btn-primary rounded-lg px-3 py-2 text-xs font-semibold">{isKm ? "បង្កើត Token" : "Create Token"}</button>
        </form>

        {issuedPat && (
          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-2">
            <div className="text-xs font-bold text-[var(--vc-muted)]">{isKm ? "ចម្លង Token នេះឥឡូវ (បង្ហាញតែម្ដងប៉ុណ្ណោះ):" : "Copy this token now (never displayed again):"}</div>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-md bg-white border border-[#E5E7EB] px-3 py-2 font-mono text-xs break-all">{issuedPat}</code>
              <button type="button" onClick={() => copyText(issuedPat)} className="btn-secondary rounded-lg p-2"><Copy className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {tokens.length === 0 ? (
            <p className="text-xs text-[#737373]">{isKm ? "មិនទាន់មាន Personal Access Tokens នៅឡើយទេ។" : "No personal access tokens issued."}</p>
          ) : (
            tokens.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
                <div>
                  <div className="font-semibold text-[#171717]">{t.name} <span className="font-mono text-[#737373] ml-1">{t.token_hint}</span></div>
                  <div className="text-[11px] text-[#737373]">Scopes: {(t.scopes || []).join(", ")} · Expires: {new Date(t.expires_at).toLocaleDateString()}</div>
                </div>
                {t.revoked_at ? (
                  <span className="text-rose-500 font-semibold">Revoked</span>
                ) : (
                  <button type="button" onClick={() => revokeToken(t.id)} className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-1.5 text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    );
  }

  // 11. Preferences
  if (section === "preferences") {
    const savePrefs = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiFetch("/admin/account/preferences", {
          method: "PUT",
          body: JSON.stringify({ compact_tables: compactTables, timezone: timezoneVal, auto_refresh_seconds: autoRefresh }),
        });
        pushToast(isKm ? "បានរក្សាទុកចំណូលចិត្ត!" : "Preferences saved!", "success");
      } catch (err: any) {
        pushToast(err.message || "Failed", "error");
      }
    };
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base text-[#171717]">{isKm ? "ចំណូលចិត្ត" : "Preferences"}</h2>
        <form onSubmit={savePrefs} className="space-y-4 max-w-md text-xs">
          <label className="flex items-center gap-2 text-[#171717]">
            <input type="checkbox" checked={compactTables} onChange={(e) => setCompactTables(e.target.checked)} className="accent-[#3B82F6]" />
            <span>{isKm ? "បង្ហាញតារាងបែបបង្រួម (Compact Tables)" : "Use compact data tables"}</span>
          </label>
          <div>
            <label className="block text-[#737373] mb-1">{isKm ? "តំបន់ម៉ោង (Timezone)" : "Timezone"}</label>
            <AdminSelect
              value={timezoneVal}
              onChange={setTimezoneVal}
              ariaLabel={isKm ? "តំបន់ម៉ោង" : "Timezone"}
              options={[
                { value: "Asia/Phnom_Penh", label: "Asia/Phnom_Penh (UTC+7)" },
                { value: "UTC", label: "UTC" },
                { value: "Asia/Singapore", label: "Asia/Singapore (UTC+8)" },
              ]}
            />
          </div>
          <div>
            <label className="block text-[#737373] mb-1">{isKm ? "ផ្ទុកឡើងវិញស្វ័យប្រវត្តិ (វិនាទី, 0 = បិទ)" : "Auto-refresh interval (seconds, 0 = off)"}</label>
            <input type="number" min={0} max={300} value={autoRefresh} onChange={(e) => setAutoRefresh(Number(e.target.value))} className="admin-input w-full rounded-lg px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold">{isKm ? "រក្សាទុក" : "Save Preferences"}</button>
        </form>
      </section>
    );
  }

  // 12. Language & Appearance
  if (section === "appearance") {
    const applyLang = async (lang: "km" | "en") => {
      setLocale(lang);
      await apiFetch("/admin/account/preferences", { method: "PUT", body: JSON.stringify({ preferred_language: lang }) }).catch(() => {});
      pushToast(lang === "km" ? "បានប្ដូរទៅភាសាខ្មែរ" : "Switched to English", "success");
    };
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base text-[#171717]">{isKm ? "ភាសា និងរូបរាង" : "Language & Appearance"}</h2>
        <div className="space-y-3 max-w-md text-xs">
          <div className="font-semibold text-[#737373]">{isKm ? "ជ្រើសរើសភាសា" : "Interface Language"}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => applyLang("km")} className={`rounded-lg border px-4 py-2 font-semibold ${isKm ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "border-[#E5E7EB] bg-[#FAFAFA] text-[#171717]"}`}>ភាសាខ្មែរ (KH)</button>
            <button type="button" onClick={() => applyLang("en")} className={`rounded-lg border px-4 py-2 font-semibold ${!isKm ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "border-[#E5E7EB] bg-[#FAFAFA] text-[#171717]"}`}>English (EN)</button>
          </div>
          <p className="text-[#737373] pt-2">{isKm ? "ប្រើប៊ូតុង ☀️ / 🌙 នៅខាងលើស្តាំដើម្បីប្ដូរ Light / True Dark Black Mode គ្រប់ពេល។" : "Use the ☀️ / 🌙 button in the top bar anytime to switch between Light and True Dark Black Mode."}</p>
        </div>
      </section>
    );
  }

  // 13. Notification Preferences
  if (section === "notifications") {
    const saveNotif = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiFetch("/admin/account/notifications", { method: "PUT", body: JSON.stringify(notif) });
        pushToast(isKm ? "បានរក្សាទុកការកំណត់ការជូនដំណឹង!" : "Notification preferences saved!", "success");
      } catch (err: any) {
        pushToast(err.message || "Failed", "error");
      }
    };
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base text-[#171717]">{isKm ? "ការជូនដំណឹង" : "Notification Preferences"}</h2>
        <form onSubmit={saveNotif} className="space-y-3 max-w-md text-xs">
          {([
            ["security_alerts", isKm ? "ការព្រមានសុវត្ថិភាព" : "Security alerts"],
            ["failed_login_alerts", isKm ? "ការចូលគណនីបរាជ័យ" : "Failed login attempts"],
            ["budget_threshold_alerts", isKm ? "ការព្រមានថវិកា AI (50%/80%/100%)" : "AI budget threshold alerts"],
            ["system_health_alerts", isKm ? "សុខភាពប្រព័ន្ធ និង Workers" : "System health & worker alerts"],
            ["approval_requests", isKm ? "សំណើអនុម័តប្រតិបត្តិការ" : "Approval requests"],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
              <span className="text-[#171717] font-medium">{label}</span>
              <input type="checkbox" checked={Boolean((notif as any)[key])} onChange={(e) => setNotif((prev) => ({ ...prev, [key]: e.target.checked }))} className="accent-[#3B82F6]" />
            </label>
          ))}
          <button type="submit" className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold">{isKm ? "រក្សាទុក" : "Save Notifications"}</button>
        </form>
      </section>
    );
  }

  // 14. Account Recovery
  if (section === "recovery") {
    const regenCodes = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        const res = await apiFetch<{ recovery_codes: string[] }>("/admin/account/mfa/regenerate-recovery-codes", {
          method: "POST",
          body: JSON.stringify({ current_password: reauthPass }),
        });
        setIssuedRecoveryCodes(res.recovery_codes || []);
        setReauthPass("");
        pushToast(isKm ? "បានបង្កើត Recovery Codes ថ្មី!" : "Fresh recovery codes generated!", "success");
        loadData();
      } catch (err: any) {
        pushToast(err.message || "Failed", "error");
      }
    };
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base text-[#171717]">{isKm ? "ស្តារគណនី (Account Recovery)" : "Account Recovery"}</h2>
        <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-xs space-y-1">
          <div className="font-semibold text-[#171717] flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? `Recovery Codes នៅសល់៖ ${sec.recovery_codes_remaining}` : `Remaining Recovery Codes: ${sec.recovery_codes_remaining}`}</span>
          </div>
          <p className="text-[#737373]">{isKm ? "Recovery codes ត្រូវបានរក្សាទុកជា SHA-256 hash តែប៉ុណ្ណោះ។" : "Recovery codes are stored strictly as SHA-256 hashes and cannot be viewed again after issuance."}</p>
        </div>
        <form onSubmit={regenCodes} className="flex flex-wrap items-center gap-2 max-w-md">
          <input type="password" required value={reauthPass} onChange={(e) => setReauthPass(e.target.value)} placeholder={isKm ? "ពាក្យសម្ងាត់បច្ចុប្បន្ន" : "Current Password"} className="admin-input flex-1 rounded-lg px-3 py-2 text-xs" />
          <button type="submit" className="btn-primary rounded-lg px-3.5 py-2 text-xs font-semibold">{isKm ? "បង្កើត Codes ថ្មី" : "Regenerate Codes"}</button>
        </form>
        {issuedRecoveryCodes.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
            {issuedRecoveryCodes.map((c) => (
              <div key={c} className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 py-1.5 text-center font-bold text-rose-500">{c}</div>
            ))}
          </div>
        )}
      </section>
    );
  }

  // 15. Sign Out
  const doSignOut = async () => {
    try {
      await apiFetch("/admin/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setAccessToken("");
    window.location.replace("/login");
  };
  return (
    <section className="admin-panel rounded-xl p-6 space-y-4">
      <h2 className="font-bold text-base text-[#171717] flex items-center gap-2">
        <Lock className="h-4 w-4 text-rose-500" />
        <span>{isKm ? "ចាកចេញពី Admin Console" : "Sign Out of Admin Console"}</span>
      </h2>
      <p className="text-xs text-[#737373]">
        {isKm
          ? "សកម្មភាពនេះនឹងបិទសម័យ Admin បច្ចុប្បន្ន និងលុប Cookie Admin ដោយមិនប៉ះពាល់សម័យ User Studio ផ្សេងឡើយ។"
          : "This revokes your current Admin session and clears the host-only Admin cookie without affecting normal User sessions."}
      </p>
      <button type="button" onClick={doSignOut} className="rounded-lg bg-[var(--vc-text)] hover:bg-[var(--vc-text)] text-[var(--vc-canvas)] px-4 py-2 text-xs font-semibold">
        {isKm ? "បញ្ជាក់ការចាកចេញ" : "Confirm Sign Out"}
      </button>
    </section>
  );
}
