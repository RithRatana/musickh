"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Coins,
  Download,
  LogOut,
  RefreshCw,
  Search,
  ShieldBan,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminSelect } from "@/components/AdminSelect";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export type AdminUserMgmtSection = "overview" | "all" | "credits";

export function AdminUserManagementView({ section }: { section: AdminUserMgmtSection }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [users, setUsers] = useState<any[]>([]);
  const [overviewMetrics, setOverviewMetrics] = useState<any>(null);
  const [signupDays, setSignupDays] = useState(30);
  const [creditLedger, setCreditLedger] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [verificationFilter, setVerificationFilter] = useState<"all" | "verified" | "unverified">("all");

  // Credit adjustment modal
  const [creditTarget, setCreditTarget] = useState<any | null>(null);
  const [creditDelta, setCreditDelta] = useState<number>(50);
  const [creditReason, setCreditReason] = useState("");
  const [adjustingCredits, setAdjustingCredits] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, cRes] = await Promise.all([
        apiFetch<{ items: any[] }>("/admin/user-management/users"),
        section === "credits"
          ? apiFetch<{ items: any[] }>("/admin/user-management/credits").catch(() => ({ items: [] }))
          : Promise.resolve({ items: [] }),
      ]);
      setUsers(uRes.items || []);
      setCreditLedger(cRes.items || []);
      if (section === "overview") {
        const metrics = await apiFetch<any>(`/admin/user-management/overview?days=${signupDays}`);
        setOverviewMetrics(metrics);
      }
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចផ្ទុកបញ្ជីអ្នកប្រើបានទេ" : "Failed to load users"), "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast, section, signupDays]);

  useEffect(() => {
    void loadData();
  }, [loadData]);



  const handleToggleActive = async (u: any) => {
    const nextActive = !u.is_active;
    const msg = nextActive
      ? isKm ? `បើកដំណើរការគណនី ${u.email} ឡើងវិញ?` : `Reactivate ${u.email}?`
      : isKm ? `ផ្អាកគណនី ${u.email}?` : `Suspend ${u.email}?`;
    if (!window.confirm(msg)) return;
    try {
      await apiFetch(`/admin/user-management/users/${u.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: nextActive }),
      });
      pushToast(
        nextActive
          ? isKm ? "បានបើកគណនីឡើងវិញ" : "User reactivated"
          : isKm ? "បានផ្អាកគណនីជោគជ័យ" : "User suspended",
        "success",
      );
      void loadData();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  const handleToggleVerify = async (u: any) => {
    try {
      const res = await apiFetch<{ is_verified: boolean; approval_status?: string }>(`/admin/user-management/users/${u.id}/verify`, {
        method: "PATCH",
      });
      const approved = res.approval_status ? res.approval_status === "APPROVED" : res.is_verified;
      pushToast(
        approved
          ? isKm ? "បានអនុម័ត (Approve) គណនីជោគជ័យ" : "Customer approved & verified"
          : isKm ? "បានដាក់គណនីទៅជា Pending Approval" : "Moved back to Pending Approval",
        "success",
      );
      void loadData();
    } catch (err: any) {
      pushToast(err.message || "Approval update failed", "error");
    }
  };

  const handleRevokeSessions = async (u: any) => {
    if (!window.confirm(isKm ? `បង្ខំឱ្យ ${u.email} ចាកចេញពីគ្រប់ឧបករណ៍?` : `Force sign-out all sessions for ${u.email}?`)) {
      return;
    }
    try {
      await apiFetch(`/admin/users/${u.id}/revoke-sessions`, { method: "POST" });
      pushToast(isKm ? "បានដកសិទ្ធិសម័យចូលប្រើទាំងអស់" : "All user sessions revoked", "info");
    } catch (err: any) {
      pushToast(err.message || "Revoke failed", "error");
    }
  };

  const handleAdjustCredits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditTarget || !creditDelta) return;
    setAdjustingCredits(true);
    try {
      await apiFetch(`/admin/users/${creditTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          credit_delta: Number(creditDelta),
          reason: creditReason.trim() || (creditDelta > 0 ? "Admin credit grant" : "Admin credit deduction"),
        }),
      });
      pushToast(
        isKm
          ? `បានកែក្រេឌីត ${creditTarget.email} (${creditDelta > 0 ? `+${creditDelta}` : creditDelta})`
          : `Adjusted credits for ${creditTarget.email}`,
        "success",
      );
      setCreditTarget(null);
      setCreditReason("");
      void loadData();
    } catch (err: any) {
      pushToast(err.message || "Credit adjustment failed", "error");
    } finally {
      setAdjustingCredits(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "suspended" && u.is_active) return false;
      if (verificationFilter === "verified" && !u.is_verified) return false;
      if (verificationFilter === "unverified" && u.is_verified) return false;
      if (!q) return true;
      return (
        (u.email || "").toLowerCase().includes(q) ||
        (u.display_name || "").toLowerCase().includes(q)
      );
    });
  }, [search, statusFilter, users, verificationFilter]);

  const activeCount = overviewMetrics?.active_users ?? users.filter((u) => u.is_active).length;
  const suspendedCount = overviewMetrics?.suspended_users ?? users.length - users.filter((u) => u.is_active).length;
  const totalCredits = overviewMetrics?.total_credits ?? users.reduce((sum, u) => sum + Number(u.credits_balance ?? u.credits ?? 0), 0);

  const exportCustomersCsv = () => {
    if (!users.length) return;
    const rows: (string | number)[][] = [
      ["display_name", "email", "status", "verified", "credits_balance", "created_at"],
      ...filteredUsers.map((user) => [
        user.display_name || "",
        user.email || "",
        user.is_active ? "active" : "suspended",
        user.is_verified ? "yes" : "no",
        Number(user.credits_balance ?? user.credits ?? 0),
        user.created_at || "",
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `musickh-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center shrink-0">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
                {isKm ? "ការគ្រប់គ្រងគណនីអ្នកប្រើប្រាស់" : "Customer User Management"}
              </p>
              <h1 className="text-xl font-bold text-[#171717]">
                {section === "overview"
                  ? isKm ? "ទិដ្ឋភាពទូទៅអ្នកប្រើប្រាស់" : "Customer Users Overview"
                  : section === "credits"
                  ? isKm ? "ក្រេឌីតអ្នកប្រើប្រាស់" : "Customer Credits & Ledger"
                  : isKm ? "អ្នកប្រើប្រាស់ទាំងអស់ (Studio Customers)" : "All Customer Accounts"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(section === "overview" || section === "all") && (
              <button
                type="button"
                onClick={exportCustomersCsv}
                disabled={filteredUsers.length === 0}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-[11px] font-semibold text-[#D4D4D8] transition hover:border-[var(--vc-border-hover)] hover:text-white disabled:opacity-40"
              >
                <Download className="h-3 w-3 text-[var(--vc-muted)]" />
                <span>{isKm ? "ទាញយក CSV" : "Export CSV"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-semibold text-[#171717] hover:bg-[#FAFAFA] transition"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
              <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "អ្នកប្រើសរុប" : "Total Customers"}</span>
              <Users className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">{overviewMetrics?.total_users ?? users.length}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "គណនីសកម្ម" : "Active"}</span>
              <UserCheck className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">{activeCount}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "បានផ្អាក" : "Suspended"}</span>
              <ShieldBan className="h-4 w-4 text-rose-500" />
            </div>
            <div className="text-2xl font-extrabold text-rose-500 mt-1.5 tabular-nums">{suspendedCount}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "ក្រេឌីតសរុប" : "Total Credits"}</span>
              <Coins className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">
              {totalCredits.toLocaleString()}
            </div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "បានផ្ទៀងផ្ទាត់" : "Verified"}</span>
              <ShieldCheck className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">{overviewMetrics?.verified_users ?? users.filter((u) => u.is_verified).length}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? `គណនីអតិថិជនថ្មី · ${signupDays} ថ្ងៃ` : `New customer accounts · ${signupDays}d`}</span>
              <UserPlus className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">{overviewMetrics?.new_users_period ?? 0}</div>
          </div>
        </div>

        {/* OVERVIEW SUMMARY */}
        {section === "overview" && (
          <div className="space-y-5">
          <section className="admin-panel rounded-xl p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-sm text-[#171717]">{isKm ? "គណនីអតិថិជនថ្មី" : "New Customer Accounts"}</h2>
                <p className="mt-1 text-[10px] text-[#737373]">{isKm ? "បង្ហាញតែអ្នកដែលបានចុះឈ្មោះ និងចូលប្រើ Studio · role=user" : "Only registered customers with a login · role=user · Daily UTC totals"}</p>
              </div>
              <AdminSelect
                value={String(signupDays)}
                ariaLabel={isKm ? "រយៈពេលគណនីថ្មី" : "New customer account period"}
                size="sm"
                className="w-36"
                minMenuWidth={148}
                onChange={(next) => setSignupDays(Number(next))}
                options={[7, 30, 90].map((days) => ({
                  value: String(days),
                  label: isKm ? `${days} ថ្ងៃចុងក្រោយ` : `Last ${days} days`,
                }))}
              />
            </div>
            {overviewMetrics?.signup_trend?.length ? (
              <div className="flex h-28 items-end gap-1 border-b border-[var(--vc-border)] pb-1">
                {overviewMetrics.signup_trend.map((point: any) => {
                  const max = Math.max(1, ...overviewMetrics.signup_trend.map((item: any) => Number(item.count) || 0));
                  const count = Number(point.count) || 0;
                  const height = count ? Math.max(8, (count / max) * 100) : 3;
                  return <div key={point.date} title={`${point.date}: ${count}`} className="group relative flex h-full min-w-0 flex-1 items-end">
                    <span className={`w-full rounded-t-sm transition-colors ${count ? "bg-gradient-to-t from-[#888888]/60 to-[#888888] group-hover:from-[#888888] group-hover:to-[#888888]" : "bg-[#262626]"}`} style={{ height: `${height}%` }} />
                  </div>;
                })}
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-[#737373]">{isKm ? "មិនមានគណនីអតិថិជនថ្មីក្នុងរយៈពេលនេះទេ។" : "No new customer accounts in this period."}</p>
            )}
            <div className="mt-2 flex justify-between text-[9px] text-[#737373]">
              <span>{overviewMetrics?.signup_trend?.[0]?.date || ""}</span><span>{overviewMetrics?.signup_trend?.at(-1)?.date || ""}</span>
            </div>
          </section>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 admin-panel rounded-xl p-6 space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                <h2 className="font-bold text-sm text-[#171717]">
                  {isKm ? "អ្នកប្រើប្រាស់ថ្មីៗ" : "Recent Customers"}
                </h2>
                <Link href="/admin/user-management/all" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
                  {isKm ? "គ្រប់គ្រងទាំងអស់ →" : "Manage all →"}
                </Link>
              </div>
              {users.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-6 text-center text-xs text-[#737373]">
                  {isKm ? "មិនទាន់មានគណនីអ្នកប្រើប្រាស់ទេ។" : "No customer accounts yet."}
                </div>
              ) : (
                <div className="space-y-2">
                  {users.slice(0, 6).map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#171717] truncate">{u.display_name || u.email}</div>
                        <div className="text-[11px] text-[#737373] truncate">{u.email}</div>
                        {u.created_at && <div className="mt-0.5 text-[10px] text-[#71717A]">{isKm ? "បង្កើត" : "Joined"} · {new Date(u.created_at).toLocaleDateString(isKm ? "km-KH" : "en-US")}</div>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-semibold text-[var(--vc-muted)] tabular-nums">
                          {Number(u.credits_balance ?? u.credits ?? 0).toLocaleString()} {isKm ? "ក្រេឌីត" : "cr"}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            u.is_active ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "bg-[var(--vc-subcard)] text-rose-500"
                          }`}
                        >
                          {u.is_active ? (isKm ? "សកម្ម" : "Active") : isKm ? "ផ្អាក" : "Suspended"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 admin-panel rounded-xl p-6 space-y-3">
              <h2 className="font-bold text-sm text-[#171717] pb-2 border-b border-[#E5E7EB]">
                {isKm ? "ផ្លូវកាត់គ្រប់គ្រងអ្នកប្រើប្រាស់" : "Quick User Actions"}
              </h2>
              {[
                { href: "/admin/user-management/all", label: isKm ? "គ្រប់គ្រងអ្នកប្រើទាំងអស់" : "Manage All Customers", Icon: Users },
                { href: "/admin/user-management/credits", label: isKm ? "គ្រប់គ្រងក្រេឌីត & ប្រវត្តិ" : "Credits & Ledger", Icon: Coins },
                { href: "/admin/user-management/reports", label: isKm ? "របាយការណ៍អ្នកប្រើប្រាស់" : "User Abuse Reports", Icon: ShieldBan },
              ].map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs font-semibold text-[#171717] hover:border-[var(--vc-border-hover)] transition"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-[var(--vc-muted)]" />
                    <span>{label}</span>
                  </span>
                  <span className="text-[#737373]">→</span>
                </Link>
              ))}
            </section>
          </div>
          </div>
        )}

        {/* ALL USERS TABLE WITH FULL CONTROLS */}
        {(section === "all" || section === "credits") && (
          <section className="admin-panel rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                {(
                  [
                    { id: "all" as const, km: "ទាំងអស់", en: "All status" },
                    { id: "active" as const, km: "សកម្ម", en: "Active" },
                    { id: "suspended" as const, km: "ផ្អាក", en: "Suspended" },
                  ] as const
                ).map((tab) => (
                  <button key={tab.id} type="button" onClick={() => setStatusFilter(tab.id)} className={`rounded-lg border px-2.5 py-1 transition ${statusFilter === tab.id ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"}`}>
                    {isKm ? tab.km : tab.en}
                  </button>
                ))}
                <span className="mx-0.5 h-5 border-l border-[var(--vc-border)]" />
                {(
                  [
                    { id: "all" as const, km: "ផ្ទៀងផ្ទាត់ទាំងអស់", en: "Any verification" },
                    { id: "verified" as const, km: "ផ្ទៀងផ្ទាត់រួច", en: "Verified" },
                    { id: "unverified" as const, km: "មិនទាន់ផ្ទៀងផ្ទាត់", en: "Unverified" },
                  ] as const
                ).map((tab) => (
                  <button key={tab.id} type="button" onClick={() => setVerificationFilter(tab.id)} className={`rounded-lg border px-2.5 py-1 transition ${verificationFilter === tab.id ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"}`}>
                    {isKm ? tab.km : tab.en}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isKm ? "ស្វែងរកអ៊ីមែល ឬឈ្មោះ..." : "Search email or name..."}
                  className="w-full h-9 rounded-lg admin-input pl-8.5 pr-3 text-xs"
                />
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-8 text-center text-xs text-[#737373]">
                {isKm ? "រកមិនឃើញគណនីអ្នកប្រើប្រាស់ទេ។" : "No customer accounts match your filter."}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[#E5E7EB]">
                <table className="w-full min-w-[900px] table-fixed text-left text-[10px]">
                  <thead className="bg-[#202024] text-[#A1A1AA]">
                    <tr>
                      <th className="w-[24%] px-3 py-2 font-semibold">{isKm ? "អតិថិជន" : "Customer"}</th>
                      <th className="w-[14%] px-3 py-2 font-semibold">{isKm ? "ថ្ងៃចុះឈ្មោះ" : "Registered"}</th>
                      <th className="w-[14%] px-3 py-2 font-semibold">{isKm ? "ចូលប្រើចុងក្រោយ" : "Last Login"}</th>
                      <th className="w-[10%] px-3 py-2 font-semibold">{isKm ? "ស្ថានភាព" : "Status"}</th>
                      <th className="w-[14%] px-3 py-2 font-semibold">{isKm ? "ផ្ទៀងផ្ទាត់" : "Verification"}</th>
                      <th className="w-[8%] px-3 py-2 text-right font-semibold">{isKm ? "ក្រេឌីត" : "Credits"}</th>
                      <th className="w-[16%] px-3 py-2 text-right font-semibold">{isKm ? "សកម្មភាព" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => {
                      const balance = Number(u.credits_balance ?? u.credits ?? 0);
                      const actionClass = "inline-flex h-6 w-7 items-center justify-center rounded-md border transition hover:bg-white/5";
                      return (
                        <tr key={u.id} className="border-t border-[var(--vc-border)] text-[#D4D4D8]">
                          <td className="px-3 py-1.5">
                            <div className="truncate font-semibold text-white" title={u.display_name || u.email}>{u.display_name || u.email}</div>
                            <div className="truncate text-[9px] text-[#A1A1AA]" title={u.email}>{u.email}</div>
                          </td>
                          <td className="px-3 py-1.5 text-[#A1A1AA]">{new Date(u.created_at).toLocaleDateString(isKm ? "km-KH" : "en-US")}</td>
                          <td className="px-3 py-1.5 text-[#A1A1AA]">{u.last_login_at ? new Date(u.last_login_at).toLocaleString(isKm ? "km-KH" : "en-US", { dateStyle: "short", timeStyle: "short" }) : "—"}</td>
                          <td className="px-3 py-1.5">
                            <span className={`rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${u.is_active ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "bg-[var(--vc-subcard)] text-rose-500"}`}>
                              {u.is_active ? (isKm ? "សកម្ម" : "Active") : (isKm ? "បានផ្អាក" : "Suspended")}
                            </span>
                          </td>
                          <td className="px-3 py-1.5">
                            {u.approval_status === "PENDING_APPROVAL" ? (
                              <span className="rounded-md bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[9px] font-semibold text-rose-500">
                                {isKm ? "រង់ចាំអនុម័ត" : "Pending Approval"}
                              </span>
                            ) : u.is_verified ? (
                              <span className="rounded-md bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--vc-muted)]">
                                {isKm ? "បានអនុម័ត" : "Approved"}
                              </span>
                            ) : (
                              <span className="text-[#A1A1AA]">{isKm ? "មិនទាន់ផ្ទៀងផ្ទាត់" : "Pending"}</span>
                            )}
                          </td>
                          <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-[var(--vc-muted)]">{balance.toLocaleString()}</td>
                          <td className="px-3 py-1.5">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                title={u.approval_status === "PENDING_APPROVAL" ? (isKm ? "អនុម័តគណនី (Approve)" : "Approve user") : u.is_verified ? (isKm ? "ដកការអនុម័ត" : "Revoke approval") : (isKm ? "អនុម័តគណនី" : "Approve user")}
                                aria-label={u.approval_status === "PENDING_APPROVAL" ? "Approve customer" : "Toggle customer approval"}
                                onClick={() => void handleToggleVerify(u)}
                                className={`${u.approval_status === "PENDING_APPROVAL" ? "inline-flex h-6 items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 text-[9px] font-bold text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)] transition" : `${actionClass} border-[var(--vc-border)] text-[var(--vc-muted)]`}`}
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                {u.approval_status === "PENDING_APPROVAL" && <span>{isKm ? "អនុម័ត" : "Approve"}</span>}
                              </button>
                              <button type="button" title={isKm ? "កែប្រែក្រេឌីត" : "Adjust credits"} aria-label="Adjust customer credits" onClick={() => { setCreditTarget(u); setCreditDelta(100); setCreditReason(""); }} className={`${actionClass} border-[var(--vc-border)] text-[var(--vc-muted)]`}><Coins className="h-3 w-3" /></button>
                              <button type="button" title={isKm ? "ដកសិទ្ធិសម័យចូល" : "Revoke sessions"} aria-label="Revoke customer sessions" onClick={() => void handleRevokeSessions(u)} className={`${actionClass} border-[#E5E7EB] text-[#A1A1AA]`}><LogOut className="h-3 w-3" /></button>
                              <button type="button" title={u.is_active ? (isKm ? "ផ្អាកគណនី" : "Suspend") : (isKm ? "បើកគណនីឡើងវិញ" : "Reactivate")} aria-label={u.is_active ? "Suspend customer" : "Reactivate customer"} onClick={() => void handleToggleActive(u)} className={`${actionClass} ${u.is_active ? "border-[var(--vc-border)] text-rose-500" : "border-[var(--vc-border)] text-[var(--vc-muted)]"}`}>{u.is_active ? <ShieldBan className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* CREDIT LEDGER TABLE (on Credits tab) */}
        {section === "credits" && (
          <section className="admin-panel rounded-xl p-6 space-y-3.5">
            <h2 className="font-bold text-sm text-[#171717]">
              {isKm ? "ប្រវត្តិប្រតិបត្តិការក្រេឌីតថ្មីៗ" : "Recent Credit Transactions"} ({creditLedger.length})
            </h2>
            {creditLedger.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-6 text-center text-xs text-[#737373]">
                {isKm ? "មិនទាន់មានប្រតិបត្តិការក្រេឌីតទេ។" : "No credit transactions recorded yet."}
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto studio-scroll pr-0.5">
                {creditLedger.slice(0, 25).map((tx, idx) => (
                  <div
                    key={tx.id || idx}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#171717] truncate">
                        {tx.description || tx.tx_type || "Credit adjustment"}
                      </div>
                      <div className="text-[11px] text-[#737373] truncate">
                        {tx.user_email || tx.user_id} · {tx.created_at ? new Date(tx.created_at).toLocaleString() : ""}
                      </div>
                    </div>
                    <span
                      className={`font-bold tabular-nums shrink-0 ${
                        Number(tx.amount) >= 0 ? "text-[var(--vc-muted)]" : "text-rose-500"
                      }`}
                    >
                      {Number(tx.amount) >= 0 ? `+${tx.amount}` : tx.amount}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Credit Adjustment Modal */}
      {creditTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
          onClick={() => setCreditTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            onSubmit={handleAdjustCredits}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="font-bold text-sm text-[#ededed] flex items-center gap-2">
                  <Coins className="h-4 w-4 text-[#a1a1aa]" />
                  <span>{isKm ? "បន្ថែម ឬកាត់ក្រេឌីត" : "Adjust User Credits"}</span>
                </h3>
                <div className="mt-0.5 text-[11px] text-[#71717a]">
                  {creditTarget.display_name || creditTarget.email} ({creditTarget.email})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreditTarget(null)}
                aria-label={isKm ? "បិទ" : "Close"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">
                  {isKm ? "ចំនួនក្រេឌីត (+ បន្ថែម / - កាត់)" : "Credit Delta (+ grant / - deduct)"}
                </label>
                <input
                  type="number"
                  required
                  value={creditDelta}
                  onChange={(e) => setCreditDelta(Number(e.target.value))}
                  className="w-full h-9.5 rounded-lg admin-input px-3 text-sm tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[50, 100, 500, -50].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setCreditDelta(v)}
                      className="rounded-md border border-white/[0.08] bg-[#0f0f10] px-2 py-0.5 text-[11px] font-semibold text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
                    >
                      {v > 0 ? `+${v}` : v}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "មូលហេតុ" : "Reason"}</label>
                <input
                  type="text"
                  value={creditReason}
                  onChange={(e) => setCreditReason(e.target.value)}
                  placeholder={isKm ? "ឧ. ផ្ដល់ក្រេឌីតបន្ថែមសម្រាប់សាកល្បង" : "e.g. Promotional studio bonus"}
                  className="w-full h-9.5 rounded-lg admin-input px-3 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setCreditTarget(null)}
                className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0f0f10] px-4 text-xs font-semibold text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
              >
                {isKm ? "បោះបង់" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={adjustingCredits}
                className="inline-flex h-9 items-center rounded-lg bg-[#ededed] px-4 text-xs font-semibold text-[#000000] transition hover:bg-white disabled:opacity-50"
              >
                {adjustingCredits ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "បញ្ជាក់" : "Apply"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
