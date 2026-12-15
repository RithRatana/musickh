"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyRound,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminDataTable, type AdminColumn } from "@/components/admin/ui/AdminDataTable/AdminDataTable";
import { AdminKpiCard } from "@/components/admin/ui/AdminKpiCard/AdminKpiCard";
import { AdminModal } from "@/components/admin/ui/AdminModal/AdminModal";
import { AdminPageHeader } from "@/components/admin/ui/AdminPageHeader/AdminPageHeader";
import { AdminStatusBadge } from "@/components/admin/ui/AdminStatusBadge/AdminStatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { adminApiFetch } from "@/lib/api";
import { hasAdminPermission, normalizeAdminProfile, type AdminProfileLike } from "@/lib/admin-permissions";
import styles from "./AdminRbacModule.module.css";

export type AdminRbacSection =
  | "list"
  | "create"
  | "roles"
  | "permissions"
  | "teams"
  | "activity-logs"
  | "account-status";

interface AdminAccountRow {
  id: string;
  email: string;
  displayName: string;
  status: string;
  mfaRequired: boolean;
}

interface RoleRow {
  id: string;
  roleKey: string;
  description: string;
  isSystemRole: boolean;
  permissions: string[];
  memberCount: number;
}

interface PermissionRow {
  id: string;
  permissionKey: string;
  description: string;
  roles: string[];
}

interface TeamMemberRow {
  adminId: string;
  email: string;
  displayName: string;
  teamRole: string;
  joinedAt: string;
}

interface TeamRow {
  id: string;
  teamKey: string;
  name: string;
  description: string;
  isActive: boolean;
  members: TeamMemberRow[];
}

interface AuditLogRow {
  id: string;
  actorAdminId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  ipAddress?: string | null;
  outcome: string;
  createdAt: string;
}

const SECTION_COPY: Record<AdminRbacSection, { km: string; en: string; descKm: string; descEn: string }> = {
  list: {
    km: "បញ្ជី Admin",
    en: "Admin List",
    descKm: "បញ្ជីប្រតិបត្តិករ Admin Console និងការអនុវត្ត MFA ដាច់ដោយឡែក។",
    descEn: "Directory of internal Admin Console operators and mandatory MFA posture.",
  },
  create: {
    km: "បង្កើត Admin",
    en: "Create Admin",
    descKm: "បង្កើត ឬអញ្ជើញគណនី Admin ថ្មីជាមួយ MFA និងតួនាទី RBAC។",
    descEn: "Create or invite internal Admin accounts with mandatory MFA and RBAC roles.",
  },
  roles: {
    km: "គ្រប់គ្រងតួនាទី",
    en: "Role Management",
    descKm: "គ្រប់គ្រងតួនាទី RBAC និងព្រំដែនសិទ្ធិ SUPER_ADMIN។",
    descEn: "Manage Admin RBAC roles and enforce SUPER_ADMIN privilege boundaries.",
  },
  permissions: {
    km: "គ្រប់គ្រងសិទ្ធិ",
    en: "Permission Management",
    descKm: "ពិនិត្យបញ្ជីសិទ្ធិលម្អិត និងតួនាទីដែលទទួលបានសិទ្ធិនីមួយៗ។",
    descEn: "Inspect granular Admin permissions and mapped RBAC roles.",
  },
  teams: {
    km: "ក្រុម Admin",
    en: "Admin Teams",
    descKm: "រៀបចំប្រតិបត្តិករ Admin តាមក្រុមប្រតិបត្តិការ។",
    descEn: "Organize Admin operators into operational security and governance teams.",
  },
  "activity-logs": {
    km: "កំណត់ត្រាសកម្មភាព Admin",
    en: "Admin Activity Logs",
    descKm: "កំណត់ត្រាសវនកម្ម Admin មិនអាចកែប្រែបានពី PostgreSQL។",
    descEn: "Immutable Admin governance and security audit events.",
  },
  "account-status": {
    km: "ស្ថានភាពគណនី Admin",
    en: "Admin Account Status",
    descKm: "បើក ផ្អាក ឬបិទគណនី Admin ដោយរក្សាការការពារ SUPER_ADMIN។",
    descEn: "Activate, suspend, or disable Admin accounts with SUPER_ADMIN safeguards.",
  },
};

const SUB_TABS: Array<{ id: AdminRbacSection; href: string; km: string; en: string }> = [
  { id: "list", href: "/admin-management", km: "បញ្ជី Admin", en: "Admin List" },
  { id: "create", href: "/admin-management/create", km: "បង្កើត", en: "Create" },
  { id: "roles", href: "/admin-management/roles", km: "តួនាទី", en: "Roles" },
  { id: "permissions", href: "/admin-management/permissions", km: "សិទ្ធិ", en: "Permissions" },
  { id: "teams", href: "/admin-management/teams", km: "ក្រុម", en: "Teams" },
  { id: "activity-logs", href: "/admin-management/activity-logs", km: "សវនកម្ម", en: "Activity Logs" },
  { id: "account-status", href: "/admin-management/account-status", km: "ស្ថានភាព", en: "Status" },
];

export function AdminRbacModule({ section }: { section: AdminRbacSection }) {
  return (
    <AdminShell>
      <AdminRbacModuleInner section={section} />
    </AdminShell>
  );
}

function AdminRbacModuleInner({ section }: { section: AdminRbacSection }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [accounts, setAccounts] = useState<AdminAccountRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [permissions, setPermissions] = useState<PermissionRow[]>([]);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [currentAdmin, setCurrentAdmin] = useState<AdminProfileLike | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create Admin form state
  const [createEmail, setCreateEmail] = useState("");
  const [createName, setCreateName] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [createRoleKey, setCreateRoleKey] = useState("ADMIN");
  const [createMfaCode, setCreateMfaCode] = useState("");
  const [createdAdminEmail, setCreatedAdminEmail] = useState<string | null>(null);

  // Role modal state
  const [showCreateRole, setShowCreateRole] = useState(false);
  const [newRoleKey, setNewRoleKey] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [editingRole, setEditingRole] = useState<RoleRow | null>(null);
  const [assignTarget, setAssignTarget] = useState<AdminAccountRow | null>(null);
  const [assignRoleKey, setAssignRoleKey] = useState("ADMIN");

  // Team modal state
  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [teamKey, setTeamKey] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamDesc, setTeamDesc] = useState("");
  const [addMemberTeam, setAddMemberTeam] = useState<TeamRow | null>(null);
  const [memberAdminId, setMemberAdminId] = useState("");
  const [memberRole, setMemberRole] = useState("MEMBER");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (section === "activity-logs") {
        const res = await adminApiFetch<{ content?: AuditLogRow[] }>("/admin/audit-logs?page=0&size=50");
        setAuditLogs(Array.isArray(res?.content) ? res.content : []);
      } else if (section === "roles" || section === "permissions") {
        const [rRes, pRes] = await Promise.all([
          adminApiFetch<RoleRow[]>("/admin/rbac/roles"),
          adminApiFetch<PermissionRow[]>("/admin/rbac/permissions"),
        ]);
        setRoles(Array.isArray(rRes) ? rRes : []);
        setPermissions(Array.isArray(pRes) ? pRes : []);
      } else if (section === "teams") {
        const [tRes, aRes] = await Promise.all([
          adminApiFetch<TeamRow[]>("/admin/rbac/teams"),
          adminApiFetch<AdminAccountRow[]>("/admin/accounts").catch(() => []),
        ]);
        setTeams(Array.isArray(tRes) ? tRes : []);
        setAccounts(Array.isArray(aRes) ? aRes : []);
      } else {
        const [aRes, rRes] = await Promise.all([
          adminApiFetch<AdminAccountRow[]>("/admin/accounts"),
          adminApiFetch<RoleRow[]>("/admin/rbac/roles").catch(() => []),
        ]);
        setAccounts(Array.isArray(aRes) ? aRes : []);
        setRoles(Array.isArray(rRes) ? rRes : []);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load Admin RBAC data.");
    } finally {
      setLoading(false);
    }
  }, [section]);

  useEffect(() => {
    void loadData();
    adminApiFetch("/admin/auth/me")
      .then((me) => setCurrentAdmin(normalizeAdminProfile(me)))
      .catch(() => setCurrentAdmin(null));
  }, [loadData]);

  const isSuperAdmin = currentAdmin?.rbac_role === "super_admin";
  const canManageAccounts = isSuperAdmin && hasAdminPermission(currentAdmin, "roles", "manage");

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("create-admin");
    try {
      const extraHeaders: Record<string, string> = {};
      const trimmedMfa = createMfaCode.replace(/\s+/g, "").trim();
      if (trimmedMfa) {
        extraHeaders["X-Admin-MFA-Code"] = trimmedMfa;
      }
      await adminApiFetch("/admin/accounts/create", {
        method: "POST",
        headers: extraHeaders,
        body: JSON.stringify({
          email: createEmail,
          displayName: createName,
          password: createPassword,
          roleKey: createRoleKey,
        }),
      });
      pushToast(isKm ? "បានបង្កើតគណនី Admin ថ្មីរួចរាល់" : "Created Admin account with mandatory MFA.", "success");
      setCreatedAdminEmail(createEmail.trim());
      setCreateEmail("");
      setCreateName("");
      setCreatePassword("");
      setCreateMfaCode("");
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to create Admin.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleChangeStatus = async (account: AdminAccountRow, nextStatus: string) => {
    setBusyId(account.id);
    try {
      await adminApiFetch(`/admin/accounts/${account.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      pushToast(isKm ? `បានប្តូរស្ថានភាពទៅ ${nextStatus}` : `Updated status to ${nextStatus}.`, "success");
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to update status.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget) return;
    setBusyId(assignTarget.id);
    try {
      await adminApiFetch(`/admin/rbac/accounts/${assignTarget.id}/role`, {
        method: "POST",
        body: JSON.stringify({ roleKey: assignRoleKey }),
      });
      pushToast(isKm ? "បានកំណត់តួនាទី Admin រួចរាល់" : "Assigned Admin role.", "success");
      setAssignTarget(null);
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Role assignment failed.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("create-role");
    try {
      await adminApiFetch("/admin/rbac/roles", {
        method: "POST",
        body: JSON.stringify({
          roleKey: newRoleKey,
          description: newRoleDesc,
          permissionKeys: selectedPerms,
        }),
      });
      pushToast(isKm ? "បានបង្កើតតួនាទីថ្មីរួចរាល់" : "Created RBAC role.", "success");
      setShowCreateRole(false);
      setNewRoleKey("");
      setNewRoleDesc("");
      setSelectedPerms([]);
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to create role.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveRolePerms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole) return;
    setBusyId(editingRole.id);
    try {
      await adminApiFetch(`/admin/rbac/roles/${editingRole.id}/permissions`, {
        method: "PUT",
        body: JSON.stringify({ permissionKeys: selectedPerms }),
      });
      pushToast(isKm ? "បានធ្វើបច្ចុប្បន្នភាពសិទ្ធិតួនាទី" : "Updated role permissions.", "success");
      setEditingRole(null);
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to update permissions.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("create-team");
    try {
      await adminApiFetch("/admin/rbac/teams", {
        method: "POST",
        body: JSON.stringify({ teamKey, name: teamName, description: teamDesc }),
      });
      pushToast(isKm ? "បានបង្កើតក្រុម Admin រួចរាល់" : "Created Admin team.", "success");
      setShowCreateTeam(false);
      setTeamKey("");
      setTeamName("");
      setTeamDesc("");
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to create team.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addMemberTeam || !memberAdminId) return;
    setBusyId(addMemberTeam.id);
    try {
      await adminApiFetch(`/admin/rbac/teams/${addMemberTeam.id}/members`, {
        method: "POST",
        body: JSON.stringify({ adminId: memberAdminId, teamRole: memberRole }),
      });
      pushToast(isKm ? "បានបន្ថែមសមាជិកក្រុម" : "Added team member.", "success");
      setAddMemberTeam(null);
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to add team member.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveMember = async (teamId: string, adminId: string) => {
    setBusyId(`${teamId}-${adminId}`);
    try {
      await adminApiFetch(`/admin/rbac/teams/${teamId}/members/${adminId}`, { method: "DELETE" });
      pushToast(isKm ? "បានដកសមាជិកចេញពីក្រុម" : "Removed team member.", "success");
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to remove member.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = useMemo(() => accounts.filter((a) => a.status === "ACTIVE").length, [accounts]);
  const copy = SECTION_COPY[section];

  const accountColumns: AdminColumn<AdminAccountRow>[] = [
    {
      key: "admin",
      header: isKm ? "គណនី Admin" : "Administrator",
      render: (a) => (
        <div>
          <div className="font-semibold text-[var(--text-primary)]">{a.displayName}</div>
          <div className="text-[var(--text-secondary)]">{a.email}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: isKm ? "ស្ថានភាព" : "Status",
      render: (a) => (
        <AdminStatusBadge
          tone={a.status === "ACTIVE" ? "success" : a.status === "INVITED" ? "warn" : "error"}
          label={a.status}
        />
      ),
    },
    {
      key: "mfa",
      header: "MFA",
      render: (a) => (
        <AdminStatusBadge
          tone={a.mfaRequired ? "accent" : "neutral"}
          label={a.mfaRequired ? (isKm ? "បង្ខំប្រើ MFA" : "MFA Required") : "Optional"}
        />
      ),
    },
    {
      key: "actions",
      header: isKm ? "សកម្មភាព" : "Actions",
      align: "right",
      render: (a) => (
        <div className={styles.actionRow}>
          {section === "list" && isSuperAdmin && (
            <button
              type="button"
              onClick={() => {
                setAssignRoleKey("ADMIN");
                setAssignTarget(a);
              }}
              className="btn-secondary"
            >
              {isKm ? "កំណត់តួនាទី" : "Assign Role"}
            </button>
          )}
          {section === "account-status" && isSuperAdmin && (
            <>
              {a.status !== "ACTIVE" && (
                <button
                  type="button"
                  disabled={busyId === a.id}
                  onClick={() => void handleChangeStatus(a, "ACTIVE")}
                  className="btn-primary"
                >
                  {isKm ? "បើកដំណើរការ" : "Activate"}
                </button>
              )}
              {a.status === "ACTIVE" && (
                <button
                  type="button"
                  disabled={busyId === a.id}
                  onClick={() => void handleChangeStatus(a, "SUSPENDED")}
                  className="btn-secondary"
                >
                  {isKm ? "ផ្អាក" : "Suspend"}
                </button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  const roleColumns: AdminColumn<RoleRow>[] = [
    {
      key: "role",
      header: isKm ? "តួនាទី" : "Role",
      render: (r) => (
        <div>
          <div className="font-semibold text-[var(--vc-muted)]">{r.roleKey}</div>
          <div className="text-[var(--text-secondary)]">{r.description}</div>
        </div>
      ),
    },
    {
      key: "type",
      header: isKm ? "ប្រភេទ" : "Type",
      render: (r) => (
        <AdminStatusBadge
          tone={r.isSystemRole ? "accent" : "info"}
          label={r.isSystemRole ? (isKm ? "ប្រព័ន្ធ" : "System") : isKm ? "ផ្ទាល់ខ្លួន" : "Custom"}
        />
      ),
    },
    {
      key: "perms",
      header: isKm ? "សិទ្ធិ" : "Permissions",
      render: (r) => <span className="font-mono">{r.permissions.length}</span>,
    },
    {
      key: "members",
      header: isKm ? "សមាជិក" : "Members",
      render: (r) => <span className="font-mono">{r.memberCount}</span>,
    },
    {
      key: "actions",
      header: isKm ? "សកម្មភាព" : "Actions",
      align: "right",
      render: (r) =>
        r.roleKey === "SUPER_ADMIN" || !isSuperAdmin ? (
          <AdminStatusBadge tone="neutral" label={r.roleKey === "SUPER_ADMIN" ? (isKm ? "ការពារ" : "Protected") : (isKm ? "មើលប៉ុណ្ណោះ" : "Read-only")} />
        ) : (
          <button
            type="button"
            onClick={() => {
              setSelectedPerms(r.permissions);
              setEditingRole(r);
            }}
            className="btn-secondary"
          >
            {isKm ? "កែសិទ្ធិ" : "Edit Permissions"}
          </button>
        ),
    },
  ];

  const permColumns: AdminColumn<PermissionRow>[] = [
    {
      key: "key",
      header: isKm ? "សោសិទ្ធិ" : "Permission Key",
      render: (p) => <span className="font-mono font-semibold text-[var(--vc-muted)]">{p.permissionKey}</span>,
    },
    {
      key: "desc",
      header: isKm ? "ការពិពណ៌នា" : "Description",
      render: (p) => <span>{p.description}</span>,
    },
    {
      key: "roles",
      header: isKm ? "តួនាទីដែលប្រើ" : "Assigned Roles",
      render: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.roles.map((rk) => (
            <AdminStatusBadge key={rk} tone={rk === "SUPER_ADMIN" ? "accent" : "info"} label={rk} />
          ))}
        </div>
      ),
    },
  ];

  const auditColumns: AdminColumn<AuditLogRow>[] = [
    {
      key: "action",
      header: isKm ? "សកម្មភាព" : "Action",
      render: (l) => <AdminStatusBadge tone="accent" label={l.action} />,
    },
    {
      key: "target",
      header: isKm ? "គោលដៅ" : "Target",
      render: (l) => (
        <span className="font-mono text-[var(--text-secondary)]">
          {l.targetType || "—"}: {l.targetId || "—"}
        </span>
      ),
    },
    {
      key: "ip",
      header: "IP",
      render: (l) => <span className="font-mono text-[var(--text-secondary)]">{l.ipAddress || "—"}</span>,
    },
    {
      key: "time",
      header: isKm ? "ពេលវេលា" : "Timestamp",
      render: (l) => (
        <span className="font-mono text-[var(--text-secondary)]">
          {new Date(l.createdAt).toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <AdminPageHeader
        eyebrow={isKm ? "គ្រប់គ្រង Admin និងសិទ្ធិចូលប្រើ" : "Admin & RBAC Management"}
        title={isKm ? copy.km : copy.en}
        subtitle={isKm ? copy.descKm : copy.descEn}
        isKm={isKm}
        loading={loading}
        onRefresh={() => void loadData()}
        actions={
          section === "roles" && isSuperAdmin ? (
            <button
              type="button"
              onClick={() => {
                setSelectedPerms(["admin.accounts.view"]);
                setShowCreateRole(true);
              }}
              className="btn-primary inline-flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>{isKm ? "បង្កើតតួនាទី" : "New Role"}</span>
            </button>
          ) : section === "teams" && canManageAccounts ? (
            <button
              type="button"
              onClick={() => setShowCreateTeam(true)}
              className="btn-primary inline-flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>{isKm ? "បង្កើតក្រុម" : "New Team"}</span>
            </button>
          ) : undefined
        }
        subTabs={SUB_TABS.map((t) => ({
          id: t.id,
          label: isKm ? t.km : t.en,
          href: t.href,
          active: t.id === section,
        }))}
      />

      {error && (
        <div className="admin-panel rounded-xl p-4 border border-[var(--vc-border)] bg-[var(--vc-subcard)] flex items-center gap-3">
          <ShieldAlert className="h-5 w-5 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {(section === "list" || section === "account-status") && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <AdminKpiCard label={isKm ? "គណនី Admin សរុប" : "Total Admins"} value={accounts.length} icon={UserCog} />
            <AdminKpiCard label={isKm ? "សកម្ម" : "Active Admins"} value={activeCount} tone="text-[var(--vc-muted)]" icon={ShieldCheck} />
            <AdminKpiCard label={isKm ? "តួនាទី RBAC" : "RBAC Roles"} value={roles.length} icon={KeyRound} />
          </div>
          <AdminDataTable
            rows={accounts}
            columns={accountColumns}
            rowKey={(a) => a.id}
            isKm={isKm}
            searchPlaceholder={isKm ? "ស្វែងរកគណនី Admin..." : "Search Admin accounts..."}
            searchFilter={(a, q) => a.email.toLowerCase().includes(q) || a.displayName.toLowerCase().includes(q)}
            emptyMessage={isKm ? "មិនមានគណនី Admin ទេ។" : "No Admin accounts found."}
          />
        </>
      )}

      {section === "create" && !isSuperAdmin && (
        <div className={`${styles.formCard} text-sm text-[#A1A1AA]`}>
          {isKm ? "មានតែ SUPER_ADMIN ប៉ុណ្ណោះដែលអាចបង្កើតគណនី Admin ថ្មីបាន។" : "Only SUPER_ADMIN may create new Admin accounts."}
        </div>
      )}

      {section === "create" && isSuperAdmin && (
        <form onSubmit={(e) => void handleCreateAdmin(e)} className={`${styles.formCard} space-y-4`}>
          <div className="flex items-center gap-2 text-[var(--vc-muted)] font-semibold">
            <UserPlus className="h-4 w-4" />
            <span>{isKm ? "បង្កើតគណនីប្រតិបត្តិករ Admin ថ្មី (តម្រូវឱ្យប្រើ MFA)" : "Create Admin Operator (MFA Required)"}</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={styles.fieldLabel}>{isKm ? "អ៊ីមែល Admin" : "Admin Email"}</label>
              <input
                type="email"
                required
                value={createEmail}
                onChange={(e) => setCreateEmail(e.target.value)}
                placeholder="operator@musickh.com"
                className={styles.fieldInput}
              />
            </div>
            <div>
              <label className={styles.fieldLabel}>{isKm ? "ឈ្មោះបង្ហាញ" : "Display Name"}</label>
              <input
                required
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="Operations Admin"
                className={styles.fieldInput}
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={styles.fieldLabel}>{isKm ? "ពាក្យសម្ងាត់ដំបូង (≥12 តួអក្សរ)" : "Initial Password (min 12 chars)"}</label>
              <input
                type="password"
                required
                minLength={12}
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                className={styles.fieldInput}
              />
            </div>
            <div>
              <label className={styles.fieldLabel}>{isKm ? "តួនាទី RBAC" : "RBAC Role"}</label>
              <select
                value={createRoleKey}
                onChange={(e) => setCreateRoleKey(e.target.value)}
                className={styles.fieldInput}
              >
                {(roles.length > 0 ? roles : [{ id: "admin", roleKey: "ADMIN" }]).map((r) => (
                  <option key={r.roleKey} value={r.roleKey}>
                    {r.roleKey}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={styles.fieldLabel}>
              {isKm
                ? "កូដ 2FA Authenticator (Step-Up MFA — បញ្ចូលបើ Login លើស 5 នាទី)"
                : "Authenticator 2FA Code (Step-Up MFA — required if logged in >5 min ago)"}
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={createMfaCode}
              onChange={(e) => setCreateMfaCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
              placeholder="123456"
              className={`${styles.fieldInput} max-w-xs font-mono tracking-widest`}
            />
          </div>
          <button type="submit" disabled={busyId === "create-admin"} className="btn-primary">
            {isKm ? "បង្កើតគណនី Admin" : "Create Admin Account"}
          </button>
          {createdAdminEmail && (
            <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-3.5 text-xs space-y-1">
              <div className="font-semibold text-[var(--vc-muted)]">
                {isKm ? `បានបង្កើតគណនី ${createdAdminEmail} ជោគជ័យ!` : `Created ${createdAdminEmail}!`}
              </div>
              <p className="text-[var(--text-secondary)]">
                {isKm
                  ? "សូមផ្ញើតំណ Admin Login អ៊ីមែល និងពាក្យសម្ងាត់ដំបូងទៅឱ្យ Admin ថ្មីផ្ទាល់ (ប្រព័ន្ធមិនផ្ញើអ៊ីមែលដោយស្វ័យប្រវត្តិទេ ហើយតម្រូវឱ្យភ្ជាប់ 2FA ពេលចូលលើកដំបូង)។"
                  : "Share the Admin login link, email, and initial password directly via secure chat (no email is sent automatically; 2FA setup is required on first login)."}
              </p>
            </div>
          )}
        </form>
      )}

      {section === "roles" && (
        <AdminDataTable
          rows={roles}
          columns={roleColumns}
          rowKey={(r) => r.id}
          isKm={isKm}
          searchPlaceholder={isKm ? "ស្វែងរកតួនាទី..." : "Search roles..."}
          searchFilter={(r, q) => r.roleKey.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)}
        />
      )}

      {section === "permissions" && (
        <AdminDataTable
          rows={permissions}
          columns={permColumns}
          rowKey={(p) => p.id}
          isKm={isKm}
          searchPlaceholder={isKm ? "ស្វែងរកសិទ្ធិ..." : "Search permissions..."}
          searchFilter={(p, q) => p.permissionKey.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)}
        />
      )}

      {section === "teams" && (
        <div className="space-y-4">
          {teams.map((t) => (
            <section key={t.id} className={styles.teamCard}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                    <Users className="h-4 w-4 text-[var(--vc-muted)]" />
                    <span>{t.name}</span>
                    <AdminStatusBadge tone="info" label={t.teamKey} />
                  </div>
                  <p className="text-[var(--text-secondary)] mt-1">{t.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMemberAdminId(accounts[0]?.id || "");
                    setMemberRole("MEMBER");
                    setAddMemberTeam(t);
                  }}
                  className="btn-secondary inline-flex items-center gap-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{isKm ? "បន្ថែមសមាជិក" : "Add Member"}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {t.members.length === 0 ? (
                  <span className="text-[var(--text-secondary)]">
                    {isKm ? "មិនទាន់មានសមាជិកនៅឡើយទេ។" : "No members assigned yet."}
                  </span>
                ) : (
                  t.members.map((m) => (
                    <span key={m.adminId} className={styles.memberChip}>
                      <span>{m.displayName} ({m.teamRole})</span>
                      <button
                        type="button"
                        onClick={() => void handleRemoveMember(t.id, m.adminId)}
                        className="text-rose-500 hover:text-white"
                        aria-label={`Remove ${m.email}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {section === "activity-logs" && (
        <AdminDataTable
          rows={auditLogs}
          columns={auditColumns}
          rowKey={(l) => l.id}
          isKm={isKm}
          searchPlaceholder={isKm ? "ស្វែងរកសកម្មភាព Admin..." : "Search Admin audit actions..."}
          searchFilter={(l, q) => l.action.toLowerCase().includes(q) || (l.targetId || "").toLowerCase().includes(q)}
          emptyMessage={isKm ? "មិនមានកំណត់ត្រាសវនកម្មទេ។" : "No Admin audit events recorded."}
        />
      )}

      <AdminModal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        eyebrow="RBAC"
        title={isKm ? "កំណត់តួនាទី Admin" : "Assign Admin Role"}
        subtitle={assignTarget?.email}
        footer={
          <>
            <button type="button" onClick={() => setAssignTarget(null)} className="btn-secondary">
              {isKm ? "បោះបង់" : "Cancel"}
            </button>
            <button type="submit" form="assign-role-form" className="btn-primary">
              {isKm ? "រក្សាទុក" : "Save Role"}
            </button>
          </>
        }
      >
        <form id="assign-role-form" onSubmit={(e) => void handleAssignRole(e)} className="space-y-3">
          <label className={styles.fieldLabel}>{isKm ? "ជ្រើសរើសតួនាទី" : "Select Role"}</label>
          <select
            value={assignRoleKey}
            onChange={(e) => setAssignRoleKey(e.target.value)}
            className={styles.fieldInput}
          >
            {roles.map((r) => (
              <option key={r.roleKey} value={r.roleKey}>
                {r.roleKey}
              </option>
            ))}
          </select>
        </form>
      </AdminModal>

      <AdminModal
        open={showCreateRole || Boolean(editingRole)}
        onClose={() => {
          setShowCreateRole(false);
          setEditingRole(null);
        }}
        eyebrow="RBAC"
        title={
          editingRole
            ? `${isKm ? "កែសិទ្ធិ" : "Edit Permissions"}: ${editingRole.roleKey}`
            : isKm ? "បង្កើតតួនាទី Admin ថ្មី" : "Create New RBAC Role"
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setShowCreateRole(false);
                setEditingRole(null);
              }}
              className="btn-secondary"
            >
              {isKm ? "បោះបង់" : "Cancel"}
            </button>
            <button type="submit" form="role-form" className="btn-primary">
              {isKm ? "រក្សាទុក" : "Save"}
            </button>
          </>
        }
      >
        <form
          id="role-form"
          onSubmit={(e) => void (editingRole ? handleSaveRolePerms(e) : handleCreateRole(e))}
          className="space-y-4"
        >
          {!editingRole && (
            <>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "កូដតួនាទី (Role Key)" : "Role Key"}</label>
                <input
                  required
                  value={newRoleKey}
                  onChange={(e) => setNewRoleKey(e.target.value)}
                  placeholder="SECURITY_AUDITOR"
                  className={styles.fieldInput}
                />
              </div>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "ការពិពណ៌នា" : "Description"}</label>
                <input
                  required
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  className={styles.fieldInput}
                />
              </div>
            </>
          )}
          <div className={styles.permGrid}>
            {permissions.map((p) => {
              const checked = selectedPerms.includes(p.permissionKey);
              return (
                <label key={p.id} className={styles.permCheck}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedPerms((prev) =>
                        checked ? prev.filter((k) => k !== p.permissionKey) : [...prev, p.permissionKey]
                      )
                    }
                  />
                  <span className="font-mono">{p.permissionKey}</span>
                </label>
              );
            })}
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={showCreateTeam}
        onClose={() => setShowCreateTeam(false)}
        eyebrow={isKm ? "ក្រុម Admin" : "Admin Teams"}
        title={isKm ? "បង្កើតក្រុម Admin ថ្មី" : "Create Admin Team"}
        footer={
          <>
            <button type="button" onClick={() => setShowCreateTeam(false)} className="btn-secondary">
              {isKm ? "បោះបង់" : "Cancel"}
            </button>
            <button type="submit" form="create-team-form" className="btn-primary">
              {isKm ? "បង្កើត" : "Create"}
            </button>
          </>
        }
      >
        <form id="create-team-form" onSubmit={(e) => void handleCreateTeam(e)} className="space-y-3">
          <div>
            <label className={styles.fieldLabel}>Team Key</label>
            <input required value={teamKey} onChange={(e) => setTeamKey(e.target.value)} placeholder="trust-safety" className={styles.fieldInput} />
          </div>
          <div>
            <label className={styles.fieldLabel}>{isKm ? "ឈ្មោះក្រុម" : "Team Name"}</label>
            <input required value={teamName} onChange={(e) => setTeamName(e.target.value)} className={styles.fieldInput} />
          </div>
          <div>
            <label className={styles.fieldLabel}>{isKm ? "ការពិពណ៌នា" : "Description"}</label>
            <input value={teamDesc} onChange={(e) => setTeamDesc(e.target.value)} className={styles.fieldInput} />
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(addMemberTeam)}
        onClose={() => setAddMemberTeam(null)}
        eyebrow={addMemberTeam?.name || "Team"}
        title={isKm ? "បន្ថែមសមាជិកក្រុម" : "Add Team Member"}
        footer={
          <>
            <button type="button" onClick={() => setAddMemberTeam(null)} className="btn-secondary">
              {isKm ? "បោះបង់" : "Cancel"}
            </button>
            <button type="submit" form="add-member-form" className="btn-primary">
              {isKm ? "បន្ថែម" : "Add"}
            </button>
          </>
        }
      >
        <form id="add-member-form" onSubmit={(e) => void handleAddMember(e)} className="space-y-3">
          <div>
            <label className={styles.fieldLabel}>{isKm ? "ជ្រើសរើស Admin" : "Select Admin"}</label>
            <select value={memberAdminId} onChange={(e) => setMemberAdminId(e.target.value)} className={styles.fieldInput}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName} ({a.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={styles.fieldLabel}>{isKm ? "តួនាទីក្នុងក្រុម" : "Team Role"}</label>
            <input value={memberRole} onChange={(e) => setMemberRole(e.target.value)} className={styles.fieldInput} />
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
