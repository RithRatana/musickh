"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Eye,
  ShieldAlert,
  ShieldBan,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminDataTable, type AdminColumn } from "@/components/admin/ui/AdminDataTable/AdminDataTable";
import { AdminKpiCard } from "@/components/admin/ui/AdminKpiCard/AdminKpiCard";
import { AdminModal } from "@/components/admin/ui/AdminModal/AdminModal";
import { AdminPageHeader } from "@/components/admin/ui/AdminPageHeader/AdminPageHeader";
import { AdminStatusBadge } from "@/components/admin/ui/AdminStatusBadge/AdminStatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import styles from "./AdminUsersModule.module.css";

export type AdminUsersSection =
  | "list"
  | "pending-approvals"
  | "profiles"
  | "accounts"
  | "verified"
  | "suspended"
  | "activity"
  | "sessions";

interface CustomerRow {
  id: string;
  email: string;
  display_name: string;
  preferred_language?: string;
  role: string;
  is_active: boolean;
  is_verified: boolean;
  approval_status: string;
  approval_rejection_reason?: string | null;
  credits_balance: number;
  created_at: string;
  last_login_at?: string | null;
}

interface CustomerDetail extends CustomerRow {
  approval_reviewed_by?: string | null;
  approval_reviewed_at?: string | null;
  active_sessions: number;
  total_jobs: number;
  recent_activity: Array<{ id: string; action: string; ip_address: string; created_at: string }>;
}

interface ActivityRow {
  id: string;
  user_id?: string | null;
  email: string;
  action: string;
  target_type: string;
  target_id: string;
  ip_address: string;
  created_at: string;
}

interface SessionRow {
  id: string;
  email: string;
  display_name: string;
  ip_address: string;
  user_agent: string;
  created_at: string;
  expires_at: string;
}

const SECTION_COPY: Record<
  AdminUsersSection,
  { km: string; en: string; descKm: string; descEn: string }
> = {
  list: {
    km: "បញ្ជីអ្នកប្រើប្រាស់",
    en: "User List",
    descKm: "បញ្ជីអតិថិជន Studio ទាំងអស់ ស្ថានភាពអនុម័ត និងសមតុល្យ Credit។",
    descEn: "Complete directory of Studio customer accounts, approval status, and credits.",
  },
  "pending-approvals": {
    km: "សំណើចុះឈ្មោះរង់ចាំ",
    en: "Pending Approvals",
    descKm: "ពិនិត្យ អនុម័ត ឬបដិសេធការចុះឈ្មោះគណនីអតិថិជនថ្មី។",
    descEn: "Review, approve, or reject new customer registrations before Studio access.",
  },
  profiles: {
    km: "ព័ត៌មានអ្នកប្រើប្រាស់",
    en: "User Profiles",
    descKm: "ពិនិត្យព័ត៌មានលម្អិត ភាសា ការប្រើប្រាស់ និងសកម្មភាពរបស់អតិថិជន។",
    descEn: "Inspect detailed customer profile metadata, usage, and activity.",
  },
  accounts: {
    km: "គ្រប់គ្រងគណនី",
    en: "Account Management",
    descKm: "គ្រប់គ្រងស្ថានភាពគណនី ផ្អាក ឬបើកដំណើរការគណនីអតិថិជនឡើងវិញ។",
    descEn: "Manage customer account lifecycle, suspension, verification, and status.",
  },
  verified: {
    km: "គណនីបានផ្ទៀងផ្ទាត់",
    en: "Verified Accounts",
    descKm: "បញ្ជីគណនីអតិថិជនដែលបានផ្ទៀងផ្ទាត់ និងអនុម័តរួចរាល់។",
    descEn: "Customer accounts that have been verified and approved.",
  },
  suspended: {
    km: "គណនីត្រូវបានផ្អាក",
    en: "Suspended Accounts",
    descKm: "បញ្ជីគណនីអតិថិជនដែលត្រូវបានផ្អាក ឬបដិសេធ។",
    descEn: "Suspended or rejected customer accounts requiring review.",
  },
  activity: {
    km: "ប្រវត្តិសកម្មភាព",
    en: "User Activity History",
    descKm: "កំណត់ត្រាសកម្មភាព និងការចូលប្រើប្រាស់របស់អតិថិជន។",
    descEn: "Audit trail of customer authentication and operational activity.",
  },
  sessions: {
    km: "ឧបករណ៍ និង Sessions",
    en: "Devices & Sessions",
    descKm: "តាមដាន និងដកហូត Session សកម្មរបស់អតិថិជន។",
    descEn: "Inspect and revoke active customer device sessions.",
  },
};

const SUB_TABS: Array<{ id: AdminUsersSection; href: string; km: string; en: string }> = [
  { id: "list", href: "/users", km: "បញ្ជី", en: "User List" },
  { id: "pending-approvals", href: "/users/pending-approvals", km: "រង់ចាំអនុម័ត", en: "Pending" },
  { id: "profiles", href: "/users/profiles", km: "ព័ត៌មាន", en: "Profiles" },
  { id: "accounts", href: "/users/accounts", km: "គណនី", en: "Accounts" },
  { id: "verified", href: "/users/verified", km: "បានផ្ទៀងផ្ទាត់", en: "Verified" },
  { id: "suspended", href: "/users/suspended", km: "ត្រូវបានផ្អាក", en: "Suspended" },
  { id: "activity", href: "/users/activity", km: "សកម្មភាព", en: "Activity" },
  { id: "sessions", href: "/users/sessions", km: "Sessions", en: "Sessions" },
];

export function AdminUsersModule({ section }: { section: AdminUsersSection }) {
  return (
    <AdminShell>
      <AdminUsersModuleInner section={section} />
    </AdminShell>
  );
}

function AdminUsersModuleInner({ section }: { section: AdminUsersSection }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [users, setUsers] = useState<CustomerRow[]>([]);
  const [activityRows, setActivityRows] = useState<ActivityRow[]>([]);
  const [sessionRows, setSessionRows] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [detailUser, setDetailUser] = useState<CustomerDetail | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<{
    user: CustomerRow;
    action: "approve" | "reject";
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (section === "activity") {
        const res = await apiFetch<{ items: ActivityRow[] }>("/admin/user-management/activity?limit=150");
        setActivityRows(res.items || []);
      } else if (section === "sessions") {
        const res = await apiFetch<{ items: SessionRow[] }>("/admin/user-management/sessions");
        setSessionRows(res.items || []);
      } else {
        const query =
          section === "pending-approvals"
            ? "?approval_status=PENDING_APPROVAL&page_size=200"
            : section === "verified"
              ? "?verified=true&page_size=200"
              : section === "suspended"
                ? "?status=suspended&page_size=200"
                : "?page_size=200";
        const res = await apiFetch<{ items: CustomerRow[] }>(`/admin/user-management/users${query}`);
        setUsers(res.items || []);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : isKm ? "មិនអាចផ្ទុកទិន្នន័យបានទេ" : "Failed to load user data.");
    } finally {
      setLoading(false);
    }
  }, [isKm, section]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openDetail = async (userId: string) => {
    setBusyId(userId);
    try {
      const detail = await apiFetch<CustomerDetail>(`/admin/user-management/users/${userId}`);
      setDetailUser(detail);
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to load user details.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    const { user, action } = decisionTarget;
    if (action === "reject" && rejectReason.trim().length < 3) {
      pushToast(isKm ? "សូមបញ្ចូលមូលហេតុនៃការបដិសេធ។" : "Please enter a rejection reason.", "error");
      return;
    }
    setBusyId(user.id);
    try {
      if (action === "approve") {
        await apiFetch(`/admin/user-management/users/${user.id}/approve`, { method: "POST" });
        pushToast(isKm ? `បានអនុម័តគណនី ${user.email}` : `Approved ${user.email}`, "success");
      } else {
        await apiFetch(`/admin/user-management/users/${user.id}/reject`, {
          method: "POST",
          body: JSON.stringify({ reason: rejectReason.trim() }),
        });
        pushToast(isKm ? `បានបដិសេធគណនី ${user.email}` : `Rejected ${user.email}`, "success");
      }
      setDecisionTarget(null);
      setRejectReason("");
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Decision failed.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const toggleSuspend = async (user: CustomerRow) => {
    setBusyId(user.id);
    try {
      await apiFetch(`/admin/user-management/users/${user.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      pushToast(
        user.is_active
          ? isKm ? `បានផ្អាកគណនី ${user.email}` : `Suspended ${user.email}`
          : isKm ? `បានបើកដំណើរការគណនី ${user.email}` : `Reactivated ${user.email}`,
        "success"
      );
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Status update failed.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const revokeSession = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      await apiFetch(`/admin/user-management/security-center/sessions/${sessionId}/revoke`, {
        method: "POST",
      });
      pushToast(isKm ? "បានដកហូត Session រួចរាល់" : "Session revoked.", "success");
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to revoke session.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = useMemo(
    () => users.filter((u) => u.approval_status === "PENDING_APPROVAL").length,
    [users]
  );
  const approvedCount = useMemo(
    () => users.filter((u) => u.approval_status === "APPROVED" && u.is_active).length,
    [users]
  );
  const suspendedCount = useMemo(() => users.filter((u) => !u.is_active).length, [users]);

  const copy = SECTION_COPY[section];

  const userColumns: AdminColumn<CustomerRow>[] = [
    {
      key: "name",
      header: isKm ? "ឈ្មោះ" : "Name",
      render: (u) => {
        const displayName = (u.display_name || u.email.split("@")[0] || "User").trim();
        const initials = displayName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || "")
          .join("");
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-7 w-7 rounded-full border border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[11px] font-semibold text-[var(--vc-text)] inline-flex items-center justify-center shrink-0">
              {initials || "U"}
            </span>
            <span className="font-semibold text-[var(--vc-text)] truncate">{displayName}</span>
          </div>
        );
      },
    },
    {
      key: "email",
      header: isKm ? "អ៊ីមែល" : "Email",
      render: (u) => <span className="font-mono text-xs text-[var(--vc-muted)]">{u.email}</span>,
    },
    {
      key: "approval",
      header: isKm ? "ការអនុម័ត" : "Approval",
      render: (u) => {
        const tone =
          u.approval_status === "APPROVED"
            ? "success"
            : u.approval_status === "REJECTED"
              ? "error"
              : "warn";
        const label =
          u.approval_status === "APPROVED"
            ? isKm ? "បានអនុម័ត" : "Approved"
            : u.approval_status === "REJECTED"
              ? isKm ? "បានបដិសេធ" : "Rejected"
              : isKm ? "រង់ចាំអនុម័ត" : "Pending";
        return <AdminStatusBadge tone={tone} label={label} />;
      },
    },
    {
      key: "status",
      header: isKm ? "ស្ថានភាព" : "Status",
      render: (u) => (
        <AdminStatusBadge
          tone={u.is_active ? "info" : "error"}
          label={u.is_active ? (isKm ? "សកម្ម" : "Active") : isKm ? "ផ្អាក" : "Suspended"}
        />
      ),
    },
    {
      key: "credits",
      header: isKm ? "ក្រេឌីត" : "Credits",
      align: "right",
      render: (u) => <span className="font-mono tabular-nums">{u.credits_balance}</span>,
    },
    {
      key: "created",
      header: isKm ? "ថ្ងៃចុះឈ្មោះ" : "Registered",
      render: (u) => (
        <span className="font-mono text-[var(--text-secondary)]">
          {new Date(u.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "actions",
      header: isKm ? "សកម្មភាព" : "Actions",
      align: "right",
      render: (u) => (
        <div className={styles.actionRow}>
          <button
            type="button"
            disabled={busyId === u.id}
            onClick={() => void openDetail(u.id)}
            className="btn-secondary inline-flex items-center gap-1"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{isKm ? "មើល" : "View"}</span>
          </button>
          {u.approval_status === "PENDING_APPROVAL" && (
            <>
              <button
                type="button"
                disabled={busyId === u.id}
                onClick={() => setDecisionTarget({ user: u, action: "approve" })}
                className="btn-primary inline-flex items-center gap-1"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isKm ? "អនុម័ត" : "Approve"}</span>
              </button>
              <button
                type="button"
                disabled={busyId === u.id}
                onClick={() => {
                  setRejectReason("");
                  setDecisionTarget({ user: u, action: "reject" });
                }}
                className="btn-secondary inline-flex items-center gap-1"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>{isKm ? "បដិសេធ" : "Reject"}</span>
              </button>
            </>
          )}
          {(section === "accounts" || section === "suspended") && (
            <button
              type="button"
              disabled={busyId === u.id}
              onClick={() => void toggleSuspend(u)}
              className="btn-secondary"
            >
              {u.is_active ? (isKm ? "ផ្អាក" : "Suspend") : isKm ? "បើកឡើងវិញ" : "Reactivate"}
            </button>
          )}
        </div>
      ),
    },
  ];

  const activityColumns: AdminColumn<ActivityRow>[] = [
    {
      key: "email",
      header: isKm ? "អតិថិជន" : "Customer",
      render: (r) => <span className="font-semibold">{r.email}</span>,
    },
    {
      key: "action",
      header: isKm ? "សកម្មភាព" : "Action",
      render: (r) => <AdminStatusBadge tone="accent" label={r.action} />,
    },
    {
      key: "ip",
      header: "IP",
      render: (r) => <span className="font-mono text-[var(--text-secondary)]">{r.ip_address}</span>,
    },
    {
      key: "time",
      header: isKm ? "ពេលវេលា" : "Timestamp",
      render: (r) => (
        <span className="font-mono text-[var(--text-secondary)]">
          {new Date(r.created_at).toLocaleString()}
        </span>
      ),
    },
  ];

  const sessionColumns: AdminColumn<SessionRow>[] = [
    {
      key: "email",
      header: isKm ? "អតិថិជន" : "Customer",
      render: (s) => (
        <div>
          <div className="font-semibold">{s.display_name}</div>
          <div className="text-[var(--text-secondary)]">{s.email}</div>
        </div>
      ),
    },
    {
      key: "ip",
      header: "IP",
      render: (s) => <span className="font-mono">{s.ip_address}</span>,
    },
    {
      key: "ua",
      header: isKm ? "ឧបករណ៍" : "Device / User Agent",
      render: (s) => <span className="line-clamp-1 max-w-xs text-[var(--text-secondary)]">{s.user_agent}</span>,
    },
    {
      key: "action",
      header: isKm ? "សកម្មភាព" : "Action",
      align: "right",
      render: (s) => (
        <button
          type="button"
          disabled={busyId === s.id}
          onClick={() => void revokeSession(s.id)}
          className="btn-secondary"
        >
          {isKm ? "ដកហូត" : "Revoke"}
        </button>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <AdminPageHeader
        eyebrow={isKm ? "គ្រប់គ្រងអ្នកប្រើប្រាស់ និងអតិថិជន" : "User & Customer Management"}
        title={isKm ? copy.km : copy.en}
        subtitle={isKm ? copy.descKm : copy.descEn}
        isKm={isKm}
        loading={loading}
        onRefresh={() => void loadData()}
        subTabs={SUB_TABS.map((t) => ({
          id: t.id,
          label: isKm ? t.km : t.en,
          href: t.href,
          active: t.id === section,
        }))}
      />

      {section !== "activity" && section !== "sessions" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <AdminKpiCard label={isKm ? "អតិថិជនសរុប" : "Shown Customers"} value={users.length} icon={Users} />
          <AdminKpiCard
            label={isKm ? "រង់ចាំអនុម័ត" : "Pending Approval"}
            value={pendingCount}
            tone={pendingCount > 0 ? "text-rose-500" : undefined}
            icon={Clock}
          />
          <AdminKpiCard
            label={isKm ? "អនុម័ត & សកម្ម" : "Approved & Active"}
            value={approvedCount}
            tone={approvedCount > 0 ? "text-emerald-500" : undefined}
            icon={UserCheck}
          />
          <AdminKpiCard
            label={isKm ? "បានផ្អាក" : "Suspended"}
            value={suspendedCount}
            icon={ShieldBan}
          />
        </div>
      )}

      {error && (
        <div className="admin-panel rounded-xl p-4 border border-[var(--vc-border)] bg-[var(--vc-subcard)] flex items-center gap-3">
          <ShieldAlert className="h-5 w-5 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {section === "activity" ? (
        <AdminDataTable
          rows={activityRows}
          columns={activityColumns}
          rowKey={(r) => r.id}
          isKm={isKm}
          searchPlaceholder={isKm ? "ស្វែងរកតាមអ៊ីមែល ឬសកម្មភាព..." : "Search by email or action..."}
          searchFilter={(r, q) => r.email.toLowerCase().includes(q) || r.action.toLowerCase().includes(q)}
          emptyMessage={isKm ? "មិនមានប្រវត្តិសកម្មភាពនៅឡើយទេ។" : "No customer activity recorded."}
        />
      ) : section === "sessions" ? (
        <AdminDataTable
          rows={sessionRows}
          columns={sessionColumns}
          rowKey={(s) => s.id}
          isKm={isKm}
          searchPlaceholder={isKm ? "ស្វែងរក Session..." : "Search sessions by email or IP..."}
          searchFilter={(s, q) => s.email.toLowerCase().includes(q) || s.ip_address.toLowerCase().includes(q)}
          emptyMessage={isKm ? "មិនមាន Session សកម្មទេ។" : "No active customer sessions."}
        />
      ) : (
        <AdminDataTable
          rows={users}
          columns={userColumns}
          rowKey={(u) => u.id}
          isKm={isKm}
          searchPlaceholder={isKm ? "ស្វែងរកអ៊ីមែល ឬឈ្មោះ..." : "Search customers by email or name..."}
          searchFilter={(u, q) =>
            u.email.toLowerCase().includes(q) || (u.display_name || "").toLowerCase().includes(q)
          }
          emptyMessage={isKm ? "រកមិនឃើញគណនីអតិថិជនទេ។" : "No customer accounts match this view."}
        />
      )}

      <AdminModal
        open={Boolean(detailUser)}
        onClose={() => setDetailUser(null)}
        eyebrow={isKm ? "ព័ត៌មានលម្អិតអតិថិជន" : "Customer Profile"}
        title={detailUser?.display_name || detailUser?.email || ""}
        subtitle={detailUser?.email}
      >
        {detailUser && (
          <div className="space-y-4">
            <div className={styles.detailGrid}>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>{isKm ? "ស្ថានភាពអនុម័ត" : "Approval Status"}</div>
                <div className={styles.detailValue}>{detailUser.approval_status}</div>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>{isKm ? "ក្រេឌីត" : "Credits"}</div>
                <div className={styles.detailValue}>{detailUser.credits_balance}</div>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>{isKm ? "Sessions សកម្ម" : "Active Sessions"}</div>
                <div className={styles.detailValue}>{detailUser.active_sessions}</div>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>{isKm ? "ការងារ AI សរុប" : "Total AI Jobs"}</div>
                <div className={styles.detailValue}>{detailUser.total_jobs}</div>
              </div>
            </div>
            {detailUser.approval_rejection_reason && (
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>{isKm ? "មូលហេតុបដិសេធ" : "Rejection Reason"}</div>
                <div className={styles.detailValue}>{detailUser.approval_rejection_reason}</div>
              </div>
            )}
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        eyebrow={isKm ? "ការសម្រេចចិត្តចុះឈ្មោះ" : "Registration Decision"}
        title={
          decisionTarget?.action === "approve"
            ? isKm ? "អនុម័តគណនីអតិថិជន" : "Approve Customer Registration"
            : isKm ? "បដិសេធគណនីអតិថិជន" : "Reject Customer Registration"
        }
        subtitle={decisionTarget?.user?.email}
        footer={
          <>
            <button type="button" onClick={() => setDecisionTarget(null)} className="btn-secondary">
              {isKm ? "បោះបង់" : "Cancel"}
            </button>
            <button
              type="submit"
              form="customer-decision-form"
              disabled={Boolean(busyId)}
              className="btn-primary"
            >
              {decisionTarget?.action === "approve"
                ? isKm ? "បញ្ជាក់ការអនុម័ត" : "Confirm Approval"
                : isKm ? "បញ្ជាក់ការបដិសេធ" : "Confirm Rejection"}
            </button>
          </>
        }
      >
        <form id="customer-decision-form" onSubmit={(e) => void submitDecision(e)} className="space-y-3">
          {decisionTarget?.action === "approve" ? (
            <p className="text-[var(--text-secondary)]">
              {isKm
                ? "គណនីនេះនឹងក្លាយជា APPROVED ហើយអាចប្រើប្រាស់ Studio និងសេវាកម្ម AI បាន។"
                : "This account will be marked APPROVED and granted access to Studio and AI features."}
            </p>
          ) : (
            <div>
              <label className={styles.fieldLabel}>
                {isKm ? "មូលហេតុនៃការបដិសេធ *" : "Rejection Reason *"}
              </label>
              <textarea
                required
                minLength={3}
                maxLength={500}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={
                  isKm
                    ? "បញ្ចូលមូលហេតុច្បាស់លាស់សម្រាប់ការបដិសេធ..."
                    : "Enter a clear reason for rejecting this registration..."
                }
                className={styles.fieldTextarea}
              />
            </div>
          )}
        </form>
      </AdminModal>
    </div>
  );
}
