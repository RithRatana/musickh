"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  KeyRound,
  Lock,
  Mail,
  MonitorSmartphone,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export type AdminAccountsMode =
  | "overview"
  | "all"
  | "invite"
  | "security"
  | "mfa"
  | "sessions"
  | "login-history"
  | "activity"
  | "audit-logs";

type AdminOverviewData = {
  total_admins: number;
  active_admins: number;
  suspended_admins: number;
  super_admins: number;
  mfa_enabled_admins: number;
  active_admin_sessions: number;
  pending_invitations: number;
};

type AdminAccountItem = {
  id: string;
  email: string;
  display_name: string;
  role: "admin";
  rbac_role: string;
  is_active: boolean;
  is_verified: boolean;
  mfa_enabled: boolean;
  active_sessions?: number;
  last_login_at?: string | null;
  created_at: string;
};

type AdminDirectoryData = {
  items: AdminAccountItem[];
  total: number;
  app_env?: string;
  current_admin_id?: string;
  current_admin_rbac_role?: string;
};

type AdminInvitationItem = {
  id: string;
  email: string;
  rbac_role: string;
  note?: string;
  invited_by?: string;
  status?: string;
  created_at?: string;
};

type AdminInvitationsData = {
  items: AdminInvitationItem[];
  total: number;
  smtp_configured: boolean;
};

type AdminSessionItem = {
  id: string;
  user_id?: string;
  email: string;
  display_name?: string;
  ip_address: string;
  user_agent: string;
  created_at: string;
  expires_at: string;
};

type AdminLoginHistoryItem = {
  id: string;
  action: string;
  target_id?: string | null;
  ip_address: string;
  details: Record<string, unknown>;
  created_at: string;
};

type AdminAuditLogItem = {
  id: string;
  action: string;
  target_type?: string | null;
  target_id?: string | null;
  actor_user_id?: string | null;
  actor_email?: string | null;
  ip_address?: string | null;
  details?: Record<string, unknown>;
  details_json?: Record<string, unknown>;
  created_at: string;
};

type AdminOnlySecurityData = {
  posture: {
    total_admins: number;
    mfa_enabled_admins: number;
    active_admin_sessions: number;
    failed_logins_24h: number;
    cookie_secure: boolean;
    cookie_samesite: string;
    admin_cookie_host_only: boolean;
    csrf_enabled: boolean;
    rate_limit_enabled: boolean;
    app_env: string;
  };
  active_sessions: AdminSessionItem[];
  recent_events: Array<{
    id: string;
    action: string;
    actor_email?: string | null;
    ip_address: string;
    details: Record<string, unknown>;
    created_at: string;
  }>;
  can_manage: boolean;
};

const RBAC_ROLES = [
  { value: "super_admin", labelEn: "SUPER_ADMIN", labelKm: "SUPER_ADMIN (អ្នកគ្រប់គ្រងកំពូល)", dot: "bg-[var(--vc-text)]", pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500" },
  { value: "admin", labelEn: "ADMIN", labelKm: "ADMIN (អ្នកគ្រប់គ្រង)", dot: "bg-[var(--vc-text)]", pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" },
  { value: "ai_ops_admin", labelEn: "AI Ops Admin", labelKm: "AI Ops Admin", dot: "bg-[var(--vc-text)]", pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" },
  { value: "finance_admin", labelEn: "Finance Admin", labelKm: "Finance Admin", dot: "bg-[var(--vc-text)]", pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" },
  { value: "support_admin", labelEn: "Support Admin", labelKm: "Support Admin", dot: "bg-[var(--vc-text)]", pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" },
  { value: "security_admin", labelEn: "Security Admin", labelKm: "Security Admin", dot: "bg-[var(--vc-text)]", pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500" },
  { value: "readonly_analyst", labelEn: "Read-only Analyst", labelKm: "Read-only Analyst", dot: "bg-zinc-400", pill: "border-zinc-500/35 bg-zinc-500/12 text-zinc-300" },
] as const;

type RbacRoleOption = (typeof RBAC_ROLES)[number];

function RbacRoleDropdown({
  value,
  options,
  isKm,
  disabled,
  compact,
  ariaLabel,
  onChange,
}: {
  value: string;
  options: readonly RbacRoleOption[];
  isKm: boolean;
  disabled?: boolean;
  compact?: boolean;
  ariaLabel: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; openUp: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const computePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 250 && rect.top > spaceBelow;
    setPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: Math.max(rect.width, compact ? 184 : 210),
      openUp,
    });
  }, [compact]);

  const toggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) computePos();
      return next;
    });
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScrollOrResize = () => computePos();
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, computePos]);

  const current = options.find((r) => r.value === value) || options[0];

  return (
    <div className={compact ? "relative inline-block" : "relative w-full"}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={
          compact
            ? `inline-flex h-7 min-w-[144px] items-center justify-between gap-2 rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap transition hover:brightness-110 disabled:opacity-50 ${current.pill}`
            : `flex h-9 w-full items-center justify-between gap-2 rounded-lg border px-3 text-left text-xs transition disabled:opacity-50 ${
                open
                  ? "border-[var(--vc-border)] bg-[#16161C] text-white"
                  : "border-[var(--vc-border)] bg-[var(--vc-card)] text-[#DDD6F3] hover:border-[var(--vc-border)]"
              }`
        }
      >
        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${current.dot}`} />
          <span className="truncate">{compact ? current.labelEn : isKm ? current.labelKm : current.labelEn}</span>
        </span>
        <ChevronDown className={`h-3 w-3 shrink-0 opacity-75 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && pos && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              transform: pos.openUp ? "translateY(-100%)" : undefined,
            }}
            className="popover-enter z-[9999] max-h-64 overflow-y-auto rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1 shadow-2xl"
          >
            {options.map((r) => {
              const active = r.value === value;
              return (
                <button
                  key={r.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setOpen(false);
                    if (r.value !== value) onChange(r.value);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                    active
                      ? "bg-[var(--vc-subcard)] font-semibold text-[var(--vc-text-strong)]"
                      : "text-[var(--vc-text)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text-strong)]"
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-2 truncate">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${r.dot}`} />
                    <span className="truncate">{compact ? r.labelEn : isKm ? r.labelKm : r.labelEn}</span>
                  </span>
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-[var(--vc-text)] shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

function formatDate(value: string | null | undefined, isKm: boolean) {
  if (!value) return isKm ? "មិនទាន់មាន" : "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(isKm ? "km-KH" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function getHeaderCopy(mode: AdminAccountsMode, isKm: boolean) {
  switch (mode) {
    case "overview":
      return {
        eyebrow: isKm ? "គណនីអ្នកគ្រប់គ្រងផ្ទៃក្នុង · role=admin" : "INTERNAL ADMIN ACCOUNTS · role=admin",
        title: isKm ? "ទិដ្ឋភាពទូទៅអ្នកគ្រប់គ្រង" : "Admin Management Overview",
        desc: isKm
          ? "ត្រួតពិនិត្យគណនីអ្នកគ្រប់គ្រងផ្ទៃក្នុង ការប្រើប្រាស់ MFA សម័យសកម្ម និងគោលនយោបាយ RBAC ដាច់ដោយឡែកពីអ្នកប្រើ Studio។"
          : "Monitor internal administrator accounts, MFA adoption, active sessions, and RBAC boundaries isolated from Studio customers.",
      };
    case "all":
      return {
        eyebrow: isKm ? "គណនីអ្នកគ្រប់គ្រងផ្ទៃក្នុង · role=admin" : "INTERNAL ADMIN DIRECTORY · role=admin",
        title: isKm ? "គណនីអ្នកគ្រប់គ្រងទាំងអស់" : "All Admin Accounts",
        desc: isKm
          ? "បង្កើត ស្វែងរក កំណត់តួនាទី RBAC និងផ្អាក/បើកគណនីអ្នកគ្រប់គ្រងផ្ទៃក្នុង (មិនរាប់បញ្ចូលអ្នកប្រើ Studio)។"
          : "Create, search, assign RBAC roles, and suspend or restore internal administrator accounts (customers excluded).",
      };
    case "invite":
      return {
        eyebrow: isKm ? "ការអញ្ជើញអ្នកគ្រប់គ្រង · SUPER_ADMIN" : "ADMIN INVITATIONS · SUPER_ADMIN",
        title: isKm ? "អញ្ជើញអ្នកគ្រប់គ្រងថ្មី" : "Invite Admin",
        desc: isKm
          ? "ចេញការអញ្ជើញអ្នកគ្រប់គ្រងថ្មីដោយមានការត្រួតពិនិត្យសិទ្ធិ RBAC តាមបរិយាកាស (Local / Production)។"
          : "Issue scoped administrator invitations with server-enforced environment RBAC guardrails.",
      };
    case "security":
      return {
        eyebrow: isKm ? "សុវត្ថិភាពអ្នកគ្រប់គ្រងគេហទំព័រ · role=admin" : "WEBSITE ADMIN SECURITY · role=admin",
        title: isKm ? "សុវត្ថិភាពអ្នកគ្រប់គ្រង" : "Admin Security",
        desc: isKm
          ? "ត្រួតពិនិត្យសុវត្ថិភាព សម័យ និងព្រឹត្តិការណ៍ផ្ទៀងផ្ទាត់របស់អ្នកគ្រប់គ្រងគេហទំព័រតែប៉ុណ្ណោះ (មិនពាក់ព័ន្ធអ្នកប្រើ Studio)។"
          : "Monitor security posture, active sessions, and authentication events for website administrators only (customers excluded).",
      };
    case "mfa":
      return {
        eyebrow: isKm ? "សុវត្ថិភាព MFA · 2FA" : "ADMIN MFA & 2FA",
        title: isKm ? "ការគ្រប់គ្រង MFA និង 2FA" : "Admin MFA & 2FA",
        desc: isKm
          ? "តាមដានការបើកប្រើ TOTP 2FA របស់អ្នកគ្រប់គ្រងទាំងអស់ និងកំណត់ MFA ឡើងវិញក្នុងករណីចាំបាច់។"
          : "Review TOTP 2FA enrollment across all internal administrators and reset MFA when needed.",
      };
    case "sessions":
      return {
        eyebrow: isKm ? "សម័យចូលប្រើអ្នកគ្រប់គ្រង" : "ADMIN SESSIONS",
        title: isKm ? "សម័យអ្នកគ្រប់គ្រងកំពុងប្រើប្រាស់" : "Active Admin Sessions",
        desc: isKm
          ? "ពិនិត្យមើលឧបករណ៍ IP និងបិទសម័យចូលប្រើអ្នកគ្រប់គ្រងផ្ទៃក្នុងភ្លាមៗ។"
          : "Inspect active internal administrator devices and IPs, and revoke sessions immediately.",
      };
    case "login-history":
      return {
        eyebrow: isKm ? "ប្រវត្តិផ្ទៀងផ្ទាត់អ្នកគ្រប់គ្រង" : "ADMIN AUTHENTICATION STREAM",
        title: isKm ? "ប្រវត្តិចូលគណនីអ្នកគ្រប់គ្រង" : "Admin Login History",
        desc: isKm
          ? "តាមដានការចូលជោគជ័យ ការចូលបរាជ័យ ការចាក់សោ (Lockout) និងការចាកចេញពីផ្ទាំង Admin។"
          : "Verified authentication audit stream for Admin portal sign-ins, failures, lockouts, and logouts.",
      };
    case "activity":
      return {
        eyebrow: isKm ? "សកម្មភាពប្រតិបត្តិការអ្នកគ្រប់គ្រង" : "ADMIN OPERATIONS",
        title: isKm ? "កំណត់ហេតុសកម្មភាពអ្នកគ្រប់គ្រង" : "Admin Activity Logs",
        desc: isKm
          ? "តាមដានរាល់ការកែប្រែប្រតិបត្តិការដែលធ្វើឡើងដោយអ្នកគ្រប់គ្រងផ្ទៃក្នុង។"
          : "Real-time operational changes performed by internal administrators.",
      };
    case "audit-logs":
      return {
        eyebrow: isKm ? "សវនកម្មប្រព័ន្ធ · Immutable" : "IMMUTABLE AUDIT TRAIL",
        title: isKm ? "កំណត់ហេតុសវនកម្មអ្នកគ្រប់គ្រង" : "Admin Audit Logs",
        desc: isKm
          ? "កំណត់ត្រាសវនកម្មមិនអាចកែប្រែបាន រួមជាមួយការនាំចេញជាឯកសារ CSV។"
          : "Immutable compliance audit trail with searchable filtering and CSV export.",
      };
  }
}

export function AdminAccountsView({ mode }: { mode: AdminAccountsMode }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [directory, setDirectory] = useState<AdminDirectoryData | null>(null);
  const [invitations, setInvitations] = useState<AdminInvitationsData | null>(null);
  const [sessions, setSessions] = useState<AdminSessionItem[]>([]);
  const [loginHistory, setLoginHistory] = useState<AdminLoginHistoryItem[]>([]);
  const [canDeleteHistory, setCanDeleteHistory] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([]);
  const [canDeleteLogs, setCanDeleteLogs] = useState(false);
  const [securityData, setSecurityData] = useState<AdminOnlySecurityData | null>(null);

  // Filters & forms
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended" | "mfa">("all");
  const [loginFilter, setLoginFilter] = useState<"all" | "success" | "failure" | "lockout" | "logout">("all");

  // Create Admin form
  const [showCreate, setShowCreate] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("admin");
  const [submitting, setSubmitting] = useState(false);

  // Invite Admin form
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState("admin");
  const [invNote, setInvNote] = useState("");

  // Action loading state
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === "overview") {
        const [ov, dir] = await Promise.all([
          apiFetch<AdminOverviewData>("/admin/admin-accounts/overview"),
          apiFetch<AdminDirectoryData>("/admin/admin-accounts"),
        ]);
        setOverview(ov);
        setDirectory(dir);
      } else if (mode === "all" || mode === "mfa") {
        const dir = await apiFetch<AdminDirectoryData>("/admin/admin-accounts");
        setDirectory(dir);
      } else if (mode === "invite") {
        const inv = await apiFetch<AdminInvitationsData>("/admin/admin-accounts/invitations");
        setInvitations(inv);
      } else if (mode === "security") {
        const sec = await apiFetch<AdminOnlySecurityData>("/admin/admin-accounts/security");
        setSecurityData(sec);
      } else if (mode === "sessions") {
        const res = await apiFetch<{ items: AdminSessionItem[] }>("/admin/admin-accounts/sessions");
        setSessions(res.items || []);
      } else if (mode === "login-history") {
        const res = await apiFetch<{ items: AdminLoginHistoryItem[]; can_delete?: boolean }>("/admin/admin-accounts/login-history");
        setLoginHistory(res.items || []);
        setCanDeleteHistory(Boolean(res.can_delete));
      } else if (mode === "activity" || mode === "audit-logs") {
        const res = await apiFetch<{ items: AdminAuditLogItem[]; can_delete?: boolean }>("/admin/admin-accounts/audit-logs?limit=100");
        setAuditLogs(res.items || []);
        setCanDeleteLogs(Boolean(res.can_delete));
      }
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : isKm
            ? "មិនអាចផ្ទុកទិន្នន័យអ្នកគ្រប់គ្រងបានទេ"
            : "Failed to load admin management data",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [isKm, mode, pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!showCreate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowCreate(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreate]);

  const isSuperAdmin = directory?.current_admin_rbac_role === "super_admin";

  const filteredAdmins = useMemo(() => {
    const list = directory?.items || [];
    const q = search.trim().toLowerCase();
    return list.filter((a) => {
      if (q && !a.email.toLowerCase().includes(q) && !a.display_name.toLowerCase().includes(q) && !a.rbac_role.toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter === "active" && !a.is_active) return false;
      if (statusFilter === "suspended" && a.is_active) return false;
      if (statusFilter === "mfa" && !a.mfa_enabled) return false;
      return true;
    });
  }, [directory?.items, search, statusFilter]);

  const filteredLoginHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loginHistory.filter((item) => {
      if (loginFilter === "success" && item.action !== "admin.login_success") return false;
      if (loginFilter === "failure" && item.action !== "admin.login_failure") return false;
      if (loginFilter === "lockout" && item.action !== "admin.auth_lockout") return false;
      if (loginFilter === "logout" && item.action !== "admin.logout") return false;
      if (q) {
        const hay = `${item.action} ${item.ip_address} ${JSON.stringify(item.details || {})}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [loginFilter, loginHistory, search]);

  const filteredAuditLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (!q) return true;
      const hay = `${log.action} ${log.target_type || ""} ${log.target_id || ""} ${log.actor_email || ""} ${log.ip_address || ""} ${JSON.stringify(log.details || log.details_json || {})}`.toLowerCase();
      return hay.includes(q);
    });
  }, [auditLogs, search]);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/admin/admin-accounts", {
        method: "POST",
        body: JSON.stringify({
          email: newEmail.trim(),
          display_name: newName.trim(),
          password: newPassword,
          rbac_role: newRole,
        }),
      });
      pushToast(isKm ? "បានបង្កើតគណនីអ្នកគ្រប់គ្រងថ្មីរួចរាល់" : "Internal admin account created", "success");
      setNewEmail("");
      setNewName("");
      setNewPassword("");
      setNewRole("admin");
      setShowCreate(false);
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "ការបង្កើតបរាជ័យ" : "Create admin failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (a: AdminAccountItem) => {
    const confirmMsg = a.is_active
      ? isKm
        ? `ផ្អាកគណនីអ្នកគ្រប់គ្រង ${a.email} មែនទេ?`
        : `Suspend admin account ${a.email}?`
      : isKm
        ? `បើកដំណើរការគណនីអ្នកគ្រប់គ្រង ${a.email} ឡើងវិញមែនទេ?`
        : `Restore admin account ${a.email}?`;
    if (!window.confirm(confirmMsg)) return;
    setBusyId(a.id);
    try {
      await apiFetch(`/admin/admin-accounts/${a.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !a.is_active }),
      });
      pushToast(isKm ? "បានធ្វើបច្ចុប្បន្នភាពស្ថានភាពគណនី" : "Admin account status updated", "success");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "ត្រូវការសិទ្ធិ SUPER_ADMIN" : "Requires SUPER_ADMIN privileges", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleChangeRole = async (a: AdminAccountItem, roleSlug: string) => {
    setBusyId(a.id);
    try {
      await apiFetch(`/admin/roles/assign/${a.id}`, {
        method: "PUT",
        body: JSON.stringify({ role_slug: roleSlug }),
      });
      pushToast(isKm ? `បានប្ដូរតួនាទី ${a.email} ទៅ ${roleSlug}` : `Assigned role ${roleSlug} to ${a.email}`, "success");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចប្ដូរតួនាទីបានទេ" : "Role assignment failed", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleResetMfa = async (a: AdminAccountItem) => {
    if (
      !window.confirm(
        isKm
          ? `កំណត់ MFA ឡើងវិញសម្រាប់ ${a.email} មែនទេ?`
          : `Reset MFA/2FA enrollment for ${a.email}?`,
      )
    ) {
      return;
    }
    setBusyId(a.id);
    try {
      await apiFetch(`/admin/admin-accounts/${a.id}/reset-mfa`, { method: "POST" });
      pushToast(isKm ? "បានកំណត់ MFA ឡើងវិញរួចរាល់" : "Admin MFA reset successfully", "success");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចកំណត់ MFA ឡើងវិញបានទេ" : "Could not reset MFA", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleInviteAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/admin/admin-accounts/invitations", {
        method: "POST",
        body: JSON.stringify({
          email: invEmail.trim(),
          rbac_role: invRole,
          note: invNote.trim(),
        }),
      });
      pushToast(isKm ? "បានកត់ត្រាការអញ្ជើញអ្នកគ្រប់គ្រងរួចរាល់" : "Admin invitation recorded", "success");
      setInvEmail("");
      setInvNote("");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "ការអញ្ជើញបរាជ័យ" : "Invitation failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeInvite = async (id: string) => {
    setBusyId(id);
    try {
      await apiFetch(`/admin/admin-accounts/invitations/${id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបការអញ្ជើញរួចរាល់" : "Invitation revoked", "info");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចលុបការអញ្ជើញបានទេ" : "Revoke failed", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeSession = async (session: AdminSessionItem) => {
    if (
      !window.confirm(
        isKm
          ? `បិទសម័យចូលប្រើរបស់ ${session.email} មែនទេ?`
          : `Revoke active admin session for ${session.email}?`,
      )
    ) {
      return;
    }
    setBusyId(session.id);
    try {
      await apiFetch(`/admin/admin-accounts/sessions/${session.id}/revoke`, { method: "POST" });
      pushToast(isKm ? "បានបិទសម័យអ្នកគ្រប់គ្រងរួចរាល់" : "Admin session revoked", "success");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចបិទសម័យបានទេ" : "Could not revoke session", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLoginHistoryItem = async (id: string) => {
    if (
      !window.confirm(
        isKm ? "លុបកំណត់ត្រាប្រវត្តិចូលគណនីនេះមែនទេ?" : "Delete this login history record?",
      )
    ) {
      return;
    }
    setBusyId(id);
    try {
      await apiFetch(`/admin/admin-accounts/login-history/${id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបកំណត់ត្រាប្រវត្តិចូលគណនីរួចរាល់" : "Login history record deleted", "success");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចលុបបានទេ" : "Delete failed", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleClearLoginHistory = async () => {
    if (
      !window.confirm(
        isKm
          ? `លុបប្រវត្តិចូលគណនីអ្នកគ្រប់គ្រងទាំងអស់ (${loginHistory.length} កំណត់ត្រា) មែនទេ?`
          : `Clear all admin login history (${loginHistory.length} records)?`,
      )
    ) {
      return;
    }
    setBusyId("clear-history");
    try {
      await apiFetch("/admin/admin-accounts/login-history", { method: "DELETE" });
      pushToast(isKm ? "បានលុបប្រវត្តិចូលគណនីទាំងអស់រួចរាល់" : "All admin login history cleared", "success");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចលុបប្រវត្តិទាំងអស់បានទេ" : "Could not clear history", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAuditLogItem = async (id: string) => {
    if (
      !window.confirm(
        isKm ? "លុបកំណត់ត្រាកំណត់ហេតុនេះមែនទេ?" : "Delete this log entry?",
      )
    ) {
      return;
    }
    setBusyId(id);
    try {
      await apiFetch(`/admin/admin-accounts/audit-logs/${id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបកំណត់ត្រារួចរាល់" : "Log entry deleted", "success");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចលុបបានទេ" : "Delete failed", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAuditLogs = async () => {
    if (
      !window.confirm(
        isKm
          ? `លុបកំណត់ហេតុអ្នកគ្រប់គ្រងទាំងអស់ (${auditLogs.length} កំណត់ត្រា) មែនទេ?`
          : `Clear all admin logs (${auditLogs.length} records)?`,
      )
    ) {
      return;
    }
    setBusyId("clear-logs");
    try {
      await apiFetch("/admin/admin-accounts/audit-logs", { method: "DELETE" });
      pushToast(isKm ? "បានលុបកំណត់ហេតុទាំងអស់រួចរាល់" : "All admin logs cleared", "success");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចលុបទាំងអស់បានទេ" : "Could not clear logs", "error");
    } finally {
      setBusyId(null);
    }
  };

  const header = getHeaderCopy(mode, isKm);

  return (
    <AdminShell>
      <div key={refreshTick} className="space-y-5 cascade-children">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
              {header.eyebrow}
            </p>
            <h1 className="mt-1 text-xl font-bold text-[#F4F4F5]">{header.title}</h1>
            <p className="mt-1 text-xs text-[#A1A1AA]">{header.desc}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {mode === "all" && isSuperAdmin && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {isKm ? "បង្កើតអ្នកគ្រប់គ្រង" : "Add Admin"}
              </button>
            )}
            {mode === "login-history" && canDeleteHistory && loginHistory.length > 0 && (
              <button
                type="button"
                disabled={busyId === "clear-history"}
                onClick={() => void handleClearLoginHistory()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 text-[11px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {busyId === "clear-history"
                  ? isKm ? "កំពុងលុប..." : "Clearing..."
                  : isKm ? "លុបប្រវត្តិទាំងអស់" : "Clear History"}
              </button>
            )}
            {(mode === "activity" || mode === "audit-logs") && canDeleteLogs && auditLogs.length > 0 && (
              <button
                type="button"
                disabled={busyId === "clear-logs"}
                onClick={() => void handleClearAuditLogs()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 text-[11px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {busyId === "clear-logs"
                  ? isKm ? "កំពុងលុប..." : "Clearing..."
                  : isKm ? "លុបទាំងអស់" : "Clear All"}
              </button>
            )}
            {(mode === "activity" || mode === "audit-logs") && (
              <a
                href="/api/v1/admin/audit-logs/export"
                download
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-[11px] font-semibold text-[#D4D4D8] hover:border-[var(--vc-border-hover)]"
              >
                <Download className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                {isKm ? "នាំចេញ CSV" : "Export CSV"}
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setRefreshTick((t) => t + 1);
                void load();
              }}
              disabled={loading}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-[11px] font-semibold text-[#D4D4D8] hover:border-[var(--vc-border-hover)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[var(--vc-muted)] ${loading ? "animate-spin" : ""}`} />
              {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
            </button>
          </div>
        </header>

        {/* OVERVIEW MODE */}
        {mode === "overview" && (
          <>
            <div className="cascade-drop grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: isKm ? "អ្នកគ្រប់គ្រងសរុប" : "Total Admins", value: overview?.total_admins ?? 0, Icon: Users, color: "text-[var(--vc-muted)]" },
                { label: isKm ? "កំពុងសកម្ម / ផ្អាក" : "Active / Suspended", value: `${overview?.active_admins ?? 0} / ${overview?.suspended_admins ?? 0}`, Icon: UserCheck, color: "text-[var(--vc-muted)]" },
                { label: isKm ? "Super Admins" : "Super Admins", value: overview?.super_admins ?? 0, Icon: ShieldCheck, color: "text-rose-500" },
                { label: isKm ? "បើកប្រើ MFA" : "MFA Enrolled", value: overview?.mfa_enabled_admins ?? 0, Icon: KeyRound, color: "text-[var(--vc-muted)]" },
                { label: isKm ? "សម័យសកម្ម" : "Active Sessions", value: overview?.active_admin_sessions ?? 0, Icon: MonitorSmartphone, color: "text-[var(--vc-muted)]" },
                { label: isKm ? "ការអញ្ជើញរង់ចាំ" : "Pending Invites", value: overview?.pending_invitations ?? 0, Icon: Mail, color: "text-[var(--vc-muted)]" },
              ].map(({ label, value, Icon, color }, idx) => (
                <section key={idx} className="admin-panel rounded-xl p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
                    {label}
                    <Icon className={`h-4 w-4 ${color}`} />
                  </div>
                  <div className={`mt-1.5 text-xl font-bold tabular-nums ${color}`}>
                    {loading ? "—" : typeof value === "number" ? value.toLocaleString() : value}
                  </div>
                </section>
              ))}
            </div>

            <section className="admin-panel rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vc-border)] pb-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Shield className="h-4 w-4 text-[var(--vc-muted)]" />
                  {isKm ? "គោលនយោបាយ RBAC តាមបរិយាកាស" : "Environment-Scoped RBAC Guardrails"}
                </div>
                <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--vc-muted)]">
                  {directory?.app_env || "local"}
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] p-3">
                  <div className="font-semibold text-white">{isKm ? "Local Development" : "Local Development"}</div>
                  <p className="mt-1 text-[11px] text-[#A1A1AA]">
                    <code>dev@rithratana.com</code> = <strong>SUPER_ADMIN</strong> ({isKm ? "សម្រាប់តែ local ប៉ុណ្ណោះ" : "local only; never in production"}).
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] p-3">
                  <div className="font-semibold text-white">{isKm ? "Production" : "Production"}</div>
                  <p className="mt-1 text-[11px] text-[#A1A1AA]">
                    <code>admin@rithratana.com</code> = <strong>SUPER_ADMIN</strong> · <code>support@rithratana.com</code> = <strong>ADMIN</strong>.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] p-3">
                  <div className="font-semibold text-white">{isKm ? "ការបំបែកដាច់ពី Studio" : "Domain Isolation"}</div>
                  <p className="mt-1 text-[11px] text-[#A1A1AA]">
                    {isKm
                      ? "គណនីអ្នកគ្រប់គ្រង (role=admin) ត្រូវបានបំបែកដាច់ពីគណនីអ្នកប្រើ Studio (role=user) ទាំង cookie និង API។"
                      : "Internal Admin accounts (role=admin) are strictly isolated from Studio customers (role=user)."}
                  </p>
                </div>
              </div>
            </section>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { href: "/admin/admin-accounts/all", title: isKm ? "គណនីអ្នកគ្រប់គ្រងទាំងអស់" : "All Admins", desc: isKm ? "ស្វែងរក បង្កើត និងគ្រប់គ្រងគណនី" : "Search, create & manage admins", Icon: UserCog },
                { href: "/admin/admin-accounts/invite", title: isKm ? "អញ្ជើញអ្នកគ្រប់គ្រង" : "Invite Admin", desc: isKm ? "ចេញការអញ្ជើញតាមតួនាទី RBAC" : "Issue RBAC-scoped invitations", Icon: UserPlus },
                { href: "/admin/admin-accounts/roles", title: isKm ? "តួនាទី និងសិទ្ធិ" : "Roles & Permissions", desc: isKm ? "កំណត់សិទ្ធិ SUPER_ADMIN / ADMIN" : "Inspect & assign RBAC roles", Icon: Lock },
                { href: "/admin/admin-accounts/sessions", title: isKm ? "សម័យសកម្ម & MFA" : "Sessions & MFA", desc: isKm ? "ពិនិត្យ និងបិទសម័យចូលប្រើ" : "Inspect & revoke admin sessions", Icon: MonitorSmartphone },
              ].map(({ href, title, desc, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="admin-panel group rounded-xl p-4 transition hover:border-[var(--vc-border-hover)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white group-hover:text-[var(--vc-muted)] transition">{title}</span>
                    <Icon className="h-4 w-4 text-[var(--vc-muted)]" />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#A1A1AA]">{desc}</p>
                </Link>
              ))}
            </div>

            <section className="admin-panel overflow-hidden rounded-xl">
              <div className="flex items-center justify-between border-b border-[var(--vc-border)] px-4 py-3">
                <h2 className="text-sm font-bold text-white">
                  {isKm ? "បញ្ជីអ្នកគ្រប់គ្រងផ្ទៃក្នុង" : "Internal Administrator Directory"}
                </h2>
                <Link href="/admin/admin-accounts/all" className="text-[11px] font-semibold text-[var(--vc-muted)] hover:underline">
                  {isKm ? "គ្រប់គ្រងទាំងអស់ →" : "Manage all →"}
                </Link>
              </div>
              {loading ? (
                <p className="p-6 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p>
              ) : (directory?.items || []).length === 0 ? (
                <p className="p-6 text-center text-xs text-[#A1A1AA]">{isKm ? "មិនមានគណនីអ្នកគ្រប់គ្រងទេ។" : "No admin accounts found."}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-b border-[var(--vc-border)] bg-[var(--vc-card)] text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      <tr>
                        <th className="px-4 py-2.5">{isKm ? "អ្នកគ្រប់គ្រង" : "Administrator"}</th>
                        <th className="px-3 py-2.5">{isKm ? "តួនាទី RBAC" : "RBAC Role"}</th>
                        <th className="px-3 py-2.5">{isKm ? "ស្ថានភាព" : "Status"}</th>
                        <th className="px-3 py-2.5">MFA</th>
                        <th className="px-3 py-2.5">{isKm ? "ចូលចុងក្រោយ" : "Last Login"}</th>
                        <th className="px-4 py-2.5 text-right">{isKm ? "សម័យ" : "Sessions"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--vc-border)]">
                      {(directory?.items || []).slice(0, 8).map((a) => (
                        <tr key={a.id} className="transition hover:bg-white/[0.025]">
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-white">{a.display_name}</div>
                            <div className="text-[10px] text-[#A1A1AA]">{a.email}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--vc-muted)]">
                              {a.rbac_role}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${a.is_active ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "bg-[var(--vc-subcard)] text-rose-500"}`}>
                              {a.is_active ? (isKm ? "សកម្ម" : "Active") : isKm ? "ផ្អាក" : "Suspended"}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${a.mfa_enabled ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "bg-[var(--vc-subcard)] text-rose-500"}`}>
                              {a.mfa_enabled ? "ON" : "OFF"}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-[#A1A1AA] tabular-nums">
                            {formatDate(a.last_login_at, isKm)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-[11px] font-semibold text-[#D4D4D8] tabular-nums">
                            {a.active_sessions ?? 0}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* ALL ADMINS MODE */}
        {mode === "all" && (
          <>
            {showCreate && isSuperAdmin && (
              <div
                className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-xs"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget) setShowCreate(false);
                }}
              >
                <form
                  role="dialog"
                  aria-modal="true"
                  aria-label={isKm ? "បង្កើតគណនីអ្នកគ្រប់គ្រងផ្ទៃក្នុងថ្មី" : "Create New Internal Admin"}
                  onSubmit={handleCreateAdmin}
                  className="modal-panel admin-panel w-full max-w-xl rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 space-y-3.5 shadow-2xl"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <UserPlus className="h-4 w-4 text-[var(--vc-muted)]" />
                      {isKm ? "បង្កើតគណនីអ្នកគ្រប់គ្រងផ្ទៃក្នុងថ្មី (role=admin)" : "Create New Internal Admin (role=admin)"}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowCreate(false)}
                      aria-label={isKm ? "បិទ" : "Close"}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/5 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">Email</label>
                      <input
                        type="email"
                        required
                        autoFocus
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="admin@musickh.com"
                        className="admin-input w-full rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">{isKm ? "ឈ្មោះអ្នកគ្រប់គ្រង" : "Display name"}</label>
                      <input
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder={isKm ? "ឈ្មោះអ្នកគ្រប់គ្រង" : "Display name"}
                        className="admin-input w-full rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">{isKm ? "ពាក្យសម្ងាត់ (8+ តួ)" : "Password (8+ chars)"}</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={isKm ? "ពាក្យសម្ងាត់ (8+ តួ)" : "Password (8+ chars)"}
                        className="admin-input w-full rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">{isKm ? "តួនាទី RBAC" : "RBAC Role"}</label>
                      <RbacRoleDropdown
                        value={newRole}
                        options={RBAC_ROLES}
                        isKm={isKm}
                        ariaLabel={isKm ? "តួនាទី RBAC" : "RBAC Role"}
                        onChange={setNewRole}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 border-t border-[var(--vc-border)] pt-3">
                    <button
                      type="button"
                      onClick={() => setShowCreate(false)}
                      className="rounded-lg border border-[var(--vc-border)] px-4 py-2 text-xs font-semibold text-[#A1A1AA] hover:text-white"
                    >
                      {isKm ? "បោះបង់" : "Cancel"}
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                    >
                      {submitting ? (isKm ? "កំពុងបង្កើត..." : "Creating...") : isKm ? "បង្កើតគណនី" : "Create Admin"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            <section className="admin-panel rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="relative w-full max-w-xs">
                  <Search className="h-3.5 w-3.5 text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={isKm ? "ស្វែងរកតាមអ៊ីមែល ឈ្មោះ ឬតួនាទី..." : "Search by email, name, or role..."}
                    className="admin-input w-full rounded-lg pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ["all", isKm ? "ទាំងអស់" : "All"],
                      ["active", isKm ? "សកម្ម" : "Active"],
                      ["suspended", isKm ? "ផ្អាក" : "Suspended"],
                      ["mfa", "MFA"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        statusFilter === key
                          ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]"
                          : "border border-[var(--vc-border)] bg-[var(--vc-card)] text-[#A1A1AA] hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <p className="py-8 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p>
              ) : filteredAdmins.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#A1A1AA]">
                  {isKm ? "មិនមានគណនីអ្នកគ្រប់គ្រងត្រូវនឹងការស្វែងរកទេ។" : "No matching internal admin accounts."}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[var(--vc-border)]">
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead className="border-b border-[var(--vc-border)] bg-[var(--vc-card)] text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      <tr>
                        <th className="px-3.5 py-2.5 w-10">#</th>
                        <th className="px-3 py-2.5">{isKm ? "ឈ្មោះ & អ៊ីមែល" : "Name & Email"}</th>
                        <th className="px-3 py-2.5">{isKm ? "តួនាទី RBAC" : "RBAC Role"}</th>
                        <th className="px-3 py-2.5">{isKm ? "ស្ថានភាព" : "Status"}</th>
                        <th className="px-3 py-2.5">MFA</th>
                        <th className="px-3 py-2.5">{isKm ? "សម័យ" : "Sessions"}</th>
                        <th className="px-3 py-2.5">{isKm ? "ចូលចុងក្រោយ" : "Last Login"}</th>
                        <th className="px-3.5 py-2.5 text-right">{isKm ? "សកម្មភាព" : "Actions"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--vc-border)] bg-[#111116]">
                      {filteredAdmins.map((a, idx) => {
                        const isSelf = directory?.current_admin_id === a.id;
                        return (
                          <tr key={a.id} className="transition hover:bg-white/[0.025]">
                            <td className="px-3.5 py-2.5 text-[11px] text-[#71717A] tabular-nums">{idx + 1}</td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#888888]/30 to-[#888888]/30 text-[10px] font-bold text-white border border-white/10">
                                  {(a.display_name || a.email).slice(0, 2).toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 font-semibold text-white">
                                    <span className="truncate">{a.display_name}</span>
                                    {isSelf && (
                                      <span className="rounded-md bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--vc-muted)]">
                                        {isKm ? "អ្នក" : "You"}
                                      </span>
                                    )}
                                  </div>
                                  <div className="truncate text-[10px] text-[#A1A1AA]">{a.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              {isSuperAdmin ? (
                                <RbacRoleDropdown
                                  value={a.rbac_role}
                                  options={RBAC_ROLES}
                                  isKm={isKm}
                                  disabled={busyId === a.id}
                                  compact
                                  ariaLabel="RBAC Role"
                                  onChange={(next) => void handleChangeRole(a, next)}
                                />
                              ) : (
                                <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--vc-muted)]">
                                  {a.rbac_role}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  a.is_active
                                    ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                                    : "bg-[var(--vc-subcard)] text-rose-500"
                                }`}
                              >
                                {a.is_active ? (isKm ? "សកម្ម" : "Active") : isKm ? "ផ្អាក" : "Suspended"}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  a.mfa_enabled
                                    ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                                    : "bg-[var(--vc-subcard)] text-rose-500"
                                }`}
                              >
                                {a.mfa_enabled ? (isKm ? "បើក" : "ON") : isKm ? "បិទ" : "OFF"}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-[11px] text-[#D4D4D8] tabular-nums">
                              {a.active_sessions ?? 0}
                            </td>
                            <td className="px-3 py-2.5 text-[11px] text-[#A1A1AA] tabular-nums">
                              {formatDate(a.last_login_at, isKm)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right">
                              {a.rbac_role === "super_admin" ? (
                                <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-semibold text-rose-500">
                                  Owner
                                </span>
                              ) : isSuperAdmin && !isSelf ? (
                                <button
                                  type="button"
                                  disabled={busyId === a.id}
                                  onClick={() => void handleToggleStatus(a)}
                                  className={`rounded-md border px-2.5 py-1 text-[10px] font-semibold transition disabled:opacity-50 ${
                                    a.is_active
                                      ? "border-[var(--vc-border)] text-rose-500 hover:bg-[var(--vc-subcard)]"
                                      : "border-[var(--vc-border)] text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)]"
                                  }`}
                                >
                                  {a.is_active ? (isKm ? "ផ្អាក" : "Suspend") : isKm ? "បើកឡើងវិញ" : "Activate"}
                                </button>
                              ) : (
                                <span className="text-[10px] text-[#71717A]">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* INVITE ADMIN MODE */}
        {mode === "invite" && (
          <section className="admin-panel rounded-xl p-5 space-y-5">
            {invitations && !invitations.smtp_configured && (
              <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-2.5 text-xs text-rose-500">
                <strong>SMTP Email Delivery: Not Configured.</strong>{" "}
                {isKm
                  ? "ការអញ្ជើញត្រូវបានរក្សាទុកដោយសុវត្ថិភាពក្នុងមូលដ្ឋានទិន្នន័យ និងកំណត់ហេតុសវនកម្មដោយមិនផ្ញើអ៊ីមែលខាងក្រៅទេ។"
                  : "Invitations are stored securely in the database and audit log without sending external emails."}
              </div>
            )}

            <form onSubmit={handleInviteAdmin} className="grid gap-2.5 sm:grid-cols-4">
              <input
                type="email"
                required
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="admin@musickh.com"
                className="admin-input rounded-lg px-3 py-2 text-xs"
              />
              <RbacRoleDropdown
                value={invRole}
                options={RBAC_ROLES.filter((r) => r.value !== "super_admin")}
                isKm={isKm}
                ariaLabel={isKm ? "តួនាទីអញ្ជើញ" : "Invite Role"}
                onChange={setInvRole}
              />
              <input
                value={invNote}
                onChange={(e) => setInvNote(e.target.value)}
                placeholder={isKm ? "កំណត់ចំណាំផ្ទៃក្នុង..." : "Internal note..."}
                className="admin-input rounded-lg px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {submitting ? (isKm ? "កំពុងអញ្ជើញ..." : "Inviting...") : isKm ? "អញ្ជើញអ្នកគ្រប់គ្រង" : "Invite Admin"}
              </button>
            </form>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[#A1A1AA]">
                {isKm ? "ការអញ្ជើញដែលកំពុងរង់ចាំ" : "Pending Admin Invitations"} ({invitations?.total ?? 0})
              </div>
              {loading ? (
                <p className="py-6 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p>
              ) : (invitations?.items || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-[#A1A1AA]">
                  {isKm ? "មិនមានការអញ្ជើញកំពុងរង់ចាំទេ។" : "No pending admin invitations."}
                </p>
              ) : (
                (invitations?.items || []).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{inv.email}</span>
                        <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--vc-muted)]">
                          {inv.rbac_role}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#A1A1AA]">
                        {inv.note ? `${inv.note} · ` : ""}
                        {inv.invited_by ? `${isKm ? "អញ្ជើញដោយ" : "Invited by"} ${inv.invited_by} · ` : ""}
                        {formatDate(inv.created_at, isKm)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === inv.id}
                      onClick={() => void handleRevokeInvite(inv.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      {isKm ? "លុបចោល" : "Revoke"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* ADMIN-ONLY SECURITY MODE */}
        {mode === "security" && (
          <>
            <div className="cascade-drop grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: isKm ? "អ្នកគ្រប់គ្រងសរុប" : "Website Admins", value: securityData?.posture?.total_admins ?? 0, Icon: Shield, color: "text-[var(--vc-muted)]" },
                { label: isKm ? "បានបើក MFA" : "MFA Enrolled", value: securityData?.posture?.mfa_enabled_admins ?? 0, Icon: KeyRound, color: "text-[var(--vc-muted)]" },
                { label: isKm ? "សម័យអ្នកគ្រប់គ្រងសកម្ម" : "Active Admin Sessions", value: securityData?.posture?.active_admin_sessions ?? 0, Icon: MonitorSmartphone, color: "text-[var(--vc-muted)]" },
                { label: isKm ? "ចូលបរាជ័យ (២៤ ម៉ោង)" : "Failed Admin Logins (24h)", value: securityData?.posture?.failed_logins_24h ?? 0, Icon: ShieldAlert, color: "text-rose-500" },
              ].map(({ label, value, Icon, color }, idx) => (
                <section key={idx} className="admin-panel rounded-xl p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
                    {label}
                    <Icon className={`h-4 w-4 ${color}`} />
                  </div>
                  <div className={`mt-1.5 text-xl font-bold tabular-nums ${color}`}>
                    {loading ? "—" : value.toLocaleString()}
                  </div>
                </section>
              ))}
            </div>

            <section className="admin-panel rounded-xl p-4">
              <div className="mb-3 flex items-center justify-between border-b border-[var(--vc-border)] pb-2.5">
                <h2 className="text-xs font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--vc-muted)]" />
                  {isKm ? "គោលនយោបាយសុវត្ថិភាពផ្ទាំង Admin" : "Admin Portal Security Controls"}
                </h2>
                <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--vc-muted)]">
                  {securityData?.posture?.app_env || "local"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-[11px]">
                {[
                  [isKm ? "Host-only Admin Cookie" : "Host-only Admin Cookie", securityData?.posture?.admin_cookie_host_only ? "ON" : "OFF"],
                  [isKm ? "ការការពារ CSRF" : "CSRF Protection", securityData?.posture?.csrf_enabled ? "ON" : "OFF"],
                  [isKm ? "កម្រិត Rate Limit" : "Rate Limiting", securityData?.posture?.rate_limit_enabled ? "ON" : "OFF"],
                  ["Cookie SameSite", String(securityData?.posture?.cookie_samesite || "lax").toUpperCase()],
                ].map(([label, val], idx) => (
                  <div key={idx} className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 py-2">
                    <div className="text-[10px] text-[#A1A1AA]">{label}</div>
                    <div className="mt-0.5 font-bold text-[var(--vc-muted)]">{val}</div>
                  </div>
                ))}
              </div>
            </section>

            <div className="grid gap-4 2xl:grid-cols-[1.1fr_0.9fr]">
              <section className="admin-panel overflow-hidden rounded-xl">
                <div className="flex items-center justify-between border-b border-[var(--vc-border)] px-4 py-3">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                    <MonitorSmartphone className="h-4 w-4 text-[var(--vc-muted)]" />
                    {isKm ? "សម័យអ្នកគ្រប់គ្រងសកម្ម" : "Active Admin Sessions"}
                  </h2>
                  <span className="text-[10px] text-[#A1A1AA]">{securityData?.active_sessions.length ?? 0}</span>
                </div>
                {loading ? (
                  <p className="p-6 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p>
                ) : (securityData?.active_sessions || []).length === 0 ? (
                  <p className="p-8 text-center text-xs text-[#A1A1AA]">
                    {isKm ? "មិនមានសម័យអ្នកគ្រប់គ្រងសកម្មទេ។" : "No active admin sessions."}
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--vc-border)]">
                    {(securityData?.active_sessions || []).map((s) => (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-white">{s.display_name || s.email}</div>
                          <div className="truncate text-[10px] text-[#A1A1AA]">{s.email} · {s.ip_address}</div>
                          <div className="mt-0.5 text-[10px] text-[#71717A] truncate max-w-xl" title={s.user_agent}>{s.user_agent}</div>
                        </div>
                        {securityData?.can_manage && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => void handleRevokeSession(s)}
                            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[var(--vc-border)] px-2.5 text-[10px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                          >
                            <ShieldOff className="h-3 w-3" />
                            {isKm ? "បិទសម័យ" : "Revoke"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="admin-panel overflow-hidden rounded-xl">
                <div className="border-b border-[var(--vc-border)] px-4 py-3">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Activity className="h-4 w-4 text-[var(--vc-muted)]" />
                    {isKm ? "ព្រឹត្តិការណ៍សុវត្ថិភាពអ្នកគ្រប់គ្រងថ្មីៗ" : "Recent Admin Security Events"}
                  </h2>
                </div>
                {loading ? (
                  <p className="p-6 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p>
                ) : (securityData?.recent_events || []).length === 0 ? (
                  <p className="p-8 text-center text-xs text-[#A1A1AA]">
                    {isKm ? "មិនមានព្រឹត្តិការណ៍សុវត្ថិភាពទេ។" : "No admin security events recorded."}
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--vc-border)]">
                    {(securityData?.recent_events || []).map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[10px]">
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-[var(--vc-muted)]">{ev.action}</div>
                          <div className="mt-0.5 truncate text-[#A1A1AA]">
                            {ev.actor_email ? `${ev.actor_email} · ` : ""}{ev.ip_address}
                          </div>
                        </div>
                        <time className="shrink-0 text-[#A1A1AA]">{formatDate(ev.created_at, isKm)}</time>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}

        {/* MFA & 2FA MODE */}
        {mode === "mfa" && (() => {
          const items = directory?.items || [];
          const enabledCount = items.filter((a) => a.mfa_enabled).length;
          const pct = items.length ? Math.round((enabledCount / items.length) * 100) : 0;
          return (
            <>
              <div className="cascade-drop grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  { label: isKm ? "អ្នកគ្រប់គ្រងសរុប" : "Total Admins", value: items.length, Icon: Users, color: "text-[var(--vc-muted)]" },
                  { label: isKm ? "បានបើក MFA" : "MFA Enrolled", value: enabledCount, Icon: ShieldCheck, color: "text-[var(--vc-muted)]" },
                  { label: isKm ? "មិនទាន់បើក MFA" : "Not Enrolled", value: items.length - enabledCount, Icon: ShieldAlert, color: "text-rose-500" },
                  { label: isKm ? "អត្រាប្រើប្រាស់ MFA" : "MFA Coverage", value: `${pct}%`, Icon: KeyRound, color: "text-[var(--vc-muted)]" },
                ].map(({ label, value, Icon, color }, idx) => (
                  <section key={idx} className="admin-panel rounded-xl p-3.5">
                    <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
                      {label}
                      <Icon className={`h-4 w-4 ${color}`} />
                    </div>
                    <div className={`mt-1.5 text-xl font-bold tabular-nums ${color}`}>
                      {loading ? "—" : value}
                    </div>
                  </section>
                ))}
              </div>

              <section className="admin-panel overflow-hidden rounded-xl">
                <div className="border-b border-[var(--vc-border)] px-4 py-3 text-sm font-bold text-white">
                  {isKm ? "ស្ថានភាព 2FA / TOTP តាមគណនីអ្នកគ្រប់គ្រង" : "Per-Admin TOTP 2FA Status"}
                </div>
                {loading ? (
                  <p className="p-6 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-xs">
                      <thead className="border-b border-[var(--vc-border)] bg-[var(--vc-card)] text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                        <tr>
                          <th className="px-4 py-2.5 w-10">#</th>
                          <th className="px-3 py-2.5">{isKm ? "អ្នកគ្រប់គ្រង" : "Administrator"}</th>
                          <th className="px-3 py-2.5">{isKm ? "តួនាទី RBAC" : "RBAC Role"}</th>
                          <th className="px-3 py-2.5">{isKm ? "ស្ថានភាព MFA" : "MFA Status"}</th>
                          <th className="px-4 py-2.5 text-right">{isKm ? "សកម្មភាព" : "Action"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--vc-border)]">
                        {items.map((a, idx) => (
                          <tr key={a.id} className="transition hover:bg-white/[0.025]">
                            <td className="px-4 py-2.5 text-[11px] text-[#71717A] tabular-nums">{idx + 1}</td>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-white">{a.display_name}</div>
                              <div className="text-[10px] text-[#A1A1AA]">{a.email}</div>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--vc-muted)]">
                                {a.rbac_role}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              {a.mfa_enabled ? (
                                <span className="rounded-md bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-semibold text-[var(--vc-muted)]">
                                  {isKm ? "បានបើក TOTP 2FA" : "TOTP 2FA Enabled"}
                                </span>
                              ) : (
                                <span className="rounded-md bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-semibold text-rose-500">
                                  {isKm ? "មិនទាន់បានបើក" : "Not Enrolled"}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              {isSuperAdmin && a.mfa_enabled ? (
                                <button
                                  type="button"
                                  disabled={busyId === a.id}
                                  onClick={() => void handleResetMfa(a)}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--vc-border)] px-2.5 py-1 text-[10px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                                >
                                  <ShieldOff className="h-3 w-3" />
                                  {isKm ? "កំណត់ MFA ឡើងវិញ" : "Reset MFA"}
                                </button>
                              ) : (
                                <span className="text-[10px] text-[#71717A]">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          );
        })()}

        {/* ACTIVE SESSIONS MODE */}
        {mode === "sessions" && (
          <section className="admin-panel overflow-hidden rounded-xl">
            <div className="flex items-center justify-between border-b border-[var(--vc-border)] px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <MonitorSmartphone className="h-4 w-4 text-[var(--vc-muted)]" />
                {isKm ? "សម័យអ្នកគ្រប់គ្រងសកម្ម" : "Active Internal Admin Sessions"}
              </h2>
              <span className="text-[11px] text-[#A1A1AA]">{sessions.length}</span>
            </div>
            {loading ? (
              <p className="p-6 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p>
            ) : sessions.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#A1A1AA]">
                {isKm ? "មិនមានសម័យអ្នកគ្រប់គ្រងសកម្មទេ។" : "No active internal admin sessions."}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] text-left text-xs">
                  <thead className="border-b border-[var(--vc-border)] bg-[var(--vc-card)] text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    <tr>
                      <th className="px-4 py-2.5 w-10">#</th>
                      <th className="px-3 py-2.5">{isKm ? "អ្នកគ្រប់គ្រង" : "Administrator"}</th>
                      <th className="px-3 py-2.5">IP</th>
                      <th className="px-3 py-2.5">{isKm ? "ឧបករណ៍ / Browser" : "Device / Agent"}</th>
                      <th className="px-3 py-2.5">{isKm ? "ចាប់ផ្ដើម / ផុតកំណត់" : "Started / Expires"}</th>
                      <th className="px-4 py-2.5 text-right">{isKm ? "សកម្មភាព" : "Action"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--vc-border)]">
                    {sessions.map((s, idx) => (
                      <tr key={s.id} className="transition hover:bg-white/[0.025]">
                        <td className="px-4 py-2.5 text-[11px] text-[#71717A] tabular-nums">{idx + 1}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-white">{s.display_name || s.email}</div>
                          <div className="text-[10px] text-[#A1A1AA]">{s.email}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--vc-muted)]">{s.ip_address}</td>
                        <td className="px-3 py-2.5 max-w-[240px] truncate text-[10px] text-[#A1A1AA]" title={s.user_agent}>
                          {s.user_agent}
                        </td>
                        <td className="px-3 py-2.5 text-[10px] text-[#A1A1AA] tabular-nums">
                          <div>{formatDate(s.created_at, isKm)}</div>
                          <div className="text-[#71717A]">→ {formatDate(s.expires_at, isKm)}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => void handleRevokeSession(s)}
                            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--vc-border)] px-2.5 text-[10px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                          >
                            <ShieldOff className="h-3 w-3" />
                            {busyId === s.id ? (isKm ? "កំពុងបិទ..." : "Revoking...") : isKm ? "បិទសម័យ" : "Revoke"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* LOGIN HISTORY MODE */}
        {mode === "login-history" && (
          <section className="admin-panel rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative w-full max-w-xs">
                <Search className="h-3.5 w-3.5 text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isKm ? "ស្វែងរកតាម IP ឬព័ត៌មានលម្អិត..." : "Search by IP or details..."}
                  className="admin-input w-full rounded-lg pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["all", isKm ? "ទាំងអស់" : "All"],
                    ["success", isKm ? "ជោគជ័យ" : "Success"],
                    ["failure", isKm ? "បរាជ័យ" : "Failure"],
                    ["lockout", isKm ? "ចាក់សោ" : "Lockout"],
                    ["logout", isKm ? "ចាកចេញ" : "Logout"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLoginFilter(key)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      loginFilter === key
                        ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]"
                        : "border border-[var(--vc-border)] bg-[var(--vc-card)] text-[#A1A1AA] hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <p className="py-8 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p>
            ) : filteredLoginHistory.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#A1A1AA]">
                {isKm ? "មិនមានប្រវត្តិចូលគណនីអ្នកគ្រប់គ្រងទេ។" : "No admin login history recorded."}
              </p>
            ) : (
              <div className="divide-y divide-[var(--vc-border)]">
                {filteredLoginHistory.map((item) => {
                  const isSuccess = item.action === "admin.login_success";
                  const isFail = item.action === "admin.login_failure" || item.action === "admin.auth_lockout";
                  return (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isSuccess ? (
                          <CheckCircle2 className="h-4 w-4 text-[var(--vc-muted)] mt-0.5 shrink-0" />
                        ) : isFail ? (
                          <XCircle className="h-4 w-4 text-rose-500 mt-0.5 shrink-0" />
                        ) : (
                          <Clock3 className="h-4 w-4 text-[var(--vc-muted)] mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] font-semibold text-white">
                            {item.action}{" "}
                            <span className="font-normal text-[#A1A1AA]">· {item.ip_address}</span>
                          </div>
                          {item.details && Object.keys(item.details).length > 0 && (
                            <div className="mt-0.5 truncate text-[10px] text-[#71717A]">
                              {JSON.stringify(item.details)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <time className="text-[10px] text-[#A1A1AA]">
                          {formatDate(item.created_at, isKm)}
                        </time>
                        {canDeleteHistory && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleDeleteLoginHistoryItem(item.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] px-2 py-1 text-[10px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                            title={isKm ? "លុបកំណត់ត្រានេះ" : "Delete record"}
                          >
                            <Trash2 className="h-3 w-3" />
                            {isKm ? "លុប" : "Delete"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ACTIVITY & AUDIT LOGS MODE */}
        {(mode === "activity" || mode === "audit-logs") && (
          <section className="admin-panel rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative w-full max-w-sm">
                <Search className="h-3.5 w-3.5 text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isKm ? "ស្វែងរកសកម្មភាព target ឬ IP..." : "Filter by action, target, or IP..."}
                  className="admin-input w-full rounded-lg pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <span className="text-[11px] text-[#A1A1AA]">
                {filteredAuditLogs.length} {isKm ? "កំណត់ត្រា" : "events"}
              </span>
            </div>

            {loading ? (
              <p className="py-8 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p>
            ) : filteredAuditLogs.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#A1A1AA]">
                {isKm ? "មិនមានកំណត់ហេតុសវនកម្មទេ។" : "No audit log entries found."}
              </p>
            ) : (
              <div className="divide-y divide-[var(--vc-border)]">
                {filteredAuditLogs.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Activity className="h-3.5 w-3.5 text-[var(--vc-muted)] shrink-0" />
                        <span className="font-mono text-[11px] font-semibold text-[var(--vc-muted)]">{log.action}</span>
                        {log.actor_email && (
                          <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--vc-muted)]">
                            {log.actor_email}
                          </span>
                        )}
                        {log.target_type && (
                          <span className="rounded-md bg-[var(--vc-card)] px-1.5 py-0.5 text-[10px] text-[#D4D4D8]">
                            {log.target_type}
                            {log.target_id ? `:${log.target_id.slice(0, 8)}` : ""}
                          </span>
                        )}
                        {log.ip_address && <span className="text-[10px] text-[#71717A]">{log.ip_address}</span>}
                      </div>
                      {(log.details || log.details_json) && Object.keys(log.details || log.details_json || {}).length > 0 && (
                        <div className="mt-0.5 truncate text-[10px] text-[#A1A1AA]">
                          {JSON.stringify(log.details || log.details_json)}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <time className="text-[10px] text-[#A1A1AA]">
                        {formatDate(log.created_at, isKm)}
                      </time>
                      {canDeleteLogs && (
                        <button
                          type="button"
                          disabled={busyId === log.id}
                          onClick={() => void handleDeleteAuditLogItem(log.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] px-2 py-1 text-[10px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                          title={isKm ? "លុបកំណត់ត្រានេះ" : "Delete record"}
                        >
                          <Trash2 className="h-3 w-3" />
                          {isKm ? "លុប" : "Delete"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </AdminShell>
  );
}
