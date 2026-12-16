"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, CheckCircle2, Clock3, CreditCard, RefreshCw, ShieldAlert, UserCheck, Users } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";
import { AdminSelect } from "@/components/AdminSelect";

type CustomerSection = "registration" | "verification" | "transactions" | "usage" | "reports";

const sectionCopy: Record<CustomerSection, { km: string; en: string; descKm: string; descEn: string }> = {
  registration: { km: "ប្រវត្តិចុះឈ្មោះអតិថិជន", en: "Customer Signup History", descKm: "មើលគណនីអតិថិជន role=user តាមថ្ងៃចុះឈ្មោះ។", descEn: "Review customer accounts only, ordered by registration date." },
  verification: { km: "ផ្ទៀងផ្ទាត់គណនីអតិថិជន", en: "Customer Account Verification", descKm: "ពិនិត្យគណនីដែលមិនទាន់ផ្ទៀងផ្ទាត់ និងផ្ទៀងផ្ទាត់ពីទីនេះ។", descEn: "Review unverified customer accounts and verify them here." },
  transactions: { km: "ប្រតិបត្តិការអតិថិជន", en: "Customer Transactions", descKm: "មើលការទូទាត់ និងប្រតិបត្តិការក្រេឌីតរបស់អតិថិជន។", descEn: "Review customer payments and credit ledger transactions." },
  usage: { km: "ប្រវត្តិប្រើប្រាស់ Studio និង AI", en: "Studio & AI Usage History", descKm: "តាមដានការងារដែលគណនីអតិថិជនបានដំណើរការ។", descEn: "Track Studio and AI jobs submitted by customer accounts." },
  reports: { km: "របាយការណ៍អ្នកប្រើប្រាស់", en: "Customer Abuse Reports", descKm: "ពិនិត្យរបាយការណ៍ដែលដាក់ដោយគណនីអតិថិជន។", descEn: "Review reports submitted by customer accounts." },
};

export function AdminCustomerSectionPage({ section }: { section: CustomerSection }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();
  const [customers, setCustomers] = useState<any[]>([]);
  const [overview, setOverview] = useState<any>(null);
  const [paymentsData, setPaymentsData] = useState<any>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const customerRequest = apiFetch<{ items: any[] }>(
        section === "verification" ? "/admin/user-management/users?verified=false" : "/admin/user-management/users",
      );
      const [customerResponse, result] = await Promise.all([
        customerRequest,
        section === "registration"
          ? apiFetch<any>("/admin/user-management/overview?days=30")
          : section === "transactions"
            ? apiFetch<any>("/admin/payments")
            : section === "usage"
              ? apiFetch<any>("/admin/jobs?page_size=100")
              : section === "reports"
                ? apiFetch<any>("/admin/support-reports")
                : Promise.resolve(null),
      ]);
      setCustomers(customerResponse.items || []);
      if (section === "registration") setOverview(result);
      if (section === "transactions") setPaymentsData(result);
      if (section === "usage") setJobs(result?.items || []);
      if (section === "reports") setReports(result?.abuse_reports || []);
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចផ្ទុកទិន្នន័យបានទេ" : "Could not load customer data", "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast, section]);

  useEffect(() => { void load(); }, [load]);

  const customerIds = useMemo(() => new Set(customers.map((user) => user.id)), [customers]);
  const customerEmails = useMemo(() => new Set(customers.map((user) => String(user.email || "").toLowerCase())), [customers]);
  const customerJobs = jobs.filter((job) => customerIds.has(job.user_id));
  const customerPayments = (paymentsData?.payments || []).filter((payment: any) => customerEmails.has(String(payment.user_email || "").toLowerCase()));
  const customerCreditTransactions = (paymentsData?.credit_transactions || []).filter((transaction: any) => customerEmails.has(String(transaction.user_email || "").toLowerCase()));
  const customerReports = reports.filter((report) => customerIds.has(report.reporter_user_id));

  const verifyCustomer = async (userId: string) => {
    try {
      await apiFetch(`/admin/user-management/users/${userId}/verify`, { method: "PATCH" });
      pushToast(isKm ? "បានផ្ទៀងផ្ទាត់គណនីរួចរាល់" : "Customer verified", "success");
      void load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : "Verification failed", "error");
    }
  };

  const updateReport = async (reportId: string, status: string) => {
    try {
      await apiFetch(`/admin/abuse-reports/${reportId}`, { method: "PATCH", body: JSON.stringify({ status }) });
      pushToast(isKm ? "បានធ្វើបច្ចុប្បន្នភាពរបាយការណ៍" : "Report status updated", "success");
      void load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : "Report update failed", "error");
    }
  };

  const title = isKm ? sectionCopy[section].km : sectionCopy[section].en;
  return (
    <AdminShell>
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vc-muted)]">{isKm ? "បានចុះឈ្មោះ និងចូលប្រើ · role=user" : "SIGNED UP & LOGGED IN · role=user"}</p>
            <h1 className="mt-1 text-xl font-bold text-[#F4F4F5]">{title}</h1>
            <p className="mt-1 text-xs text-[#A1A1AA]">{isKm ? sectionCopy[section].descKm : sectionCopy[section].descEn}</p>
          </div>
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-[11px] font-semibold text-[#D4D4D8] hover:border-[var(--vc-border-hover)] disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 text-[var(--vc-muted)] ${loading ? "animate-spin" : ""}`} />{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
          </button>
        </header>

        {loading ? <div className="admin-panel rounded-xl p-8 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading customer data..."}</div> : (
          <>
            {section === "registration" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {[
                    { label: isKm ? "អតិថិជនសរុប" : "Total customers", value: overview?.total_users ?? customers.length, Icon: Users },
                    { label: isKm ? "គណនីថ្មី · ៣០ថ្ងៃ" : "New · 30 days", value: overview?.new_users_period ?? 0, Icon: UserCheck },
                    { label: isKm ? "សកម្ម" : "Active", value: overview?.active_users ?? 0, Icon: CheckCircle2 },
                    { label: isKm ? "មិនទាន់ផ្ទៀងផ្ទាត់" : "Unverified", value: (overview?.total_users ?? 0) - (overview?.verified_users ?? 0), Icon: Clock3 },
                  ].map(({ label, value, Icon }) => <div key={label} className="admin-panel rounded-xl p-4"><div className="flex justify-between text-[11px] text-[#A1A1AA]">{label}<Icon className="h-4 w-4 text-[var(--vc-muted)]" /></div><div className="mt-2 text-2xl font-bold tabular-nums text-white">{Number(value).toLocaleString()}</div></div>)}
                </div>
                <CustomerTable title={isKm ? "គណនីដែលបានបង្កើតថ្មីៗ" : "Recently created customer accounts"} customers={customers} isKm={isKm} />
              </div>
            )}

            {section === "verification" && (
              <CustomerTable title={isKm ? `គណនីមិនទាន់ផ្ទៀងផ្ទាត់ (${customers.length})` : `Pending verification (${customers.length})`} customers={customers} isKm={isKm} onVerify={verifyCustomer} />
            )}

            {section === "transactions" && (
              <div className="grid gap-4 xl:grid-cols-2">
                <DataTable title={isKm ? `ការទូទាត់ (${customerPayments.length})` : `Customer payments (${customerPayments.length})`} icon={<CreditCard className="h-4 w-4 text-[var(--vc-muted)]" />} columns={isKm ? ["អ៊ីមែល", "ចំនួន", "ស្ថានភាព", "កាលបរិច្ឆេទ"] : ["Customer", "Amount", "Status", "Date"]} rows={customerPayments.map((payment: any) => [payment.user_email, `${payment.amount_usd} ${payment.currency}`, payment.status, payment.created_at])} />
                <DataTable title={isKm ? `ប្រតិបត្តិការក្រេឌីត (${customerCreditTransactions.length})` : `Credit transactions (${customerCreditTransactions.length})`} icon={<CreditCard className="h-4 w-4 text-[var(--vc-muted)]" />} columns={isKm ? ["អ៊ីមែល", "ចំនួន", "ប្រភេទ", "ក្រេឌីតនៅសល់"] : ["Customer", "Amount", "Type", "Balance after"]} rows={customerCreditTransactions.map((transaction: any) => [transaction.user_email, transaction.amount, transaction.tx_type, transaction.balance_after])} />
              </div>
            )}

            {section === "usage" && (
              <DataTable title={isKm ? `ការងាររបស់អតិថិជន (${customerJobs.length})` : `Customer Studio & AI jobs (${customerJobs.length})`} icon={<Activity className="h-4 w-4 text-[var(--vc-muted)]" />} columns={isKm ? ["ប្រភេទ", "ចំណងជើង", "ស្ថានភាព", "កាលបរិច្ឆេទ"] : ["Tool", "Job", "Status", "Created"]} rows={customerJobs.map((job) => [job.job_type, job.title || job.id, job.status, job.created_at])} />
            )}

            {section === "reports" && (
              <section className="admin-panel rounded-xl p-4">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white"><ShieldAlert className="h-4 w-4 text-rose-500" />{isKm ? `របាយការណ៍អតិថិជន (${customerReports.length})` : `Customer reports (${customerReports.length})`}</h2>
                {customerReports.length ? <div className="space-y-2">{customerReports.map((report) => <div key={report.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--vc-border)] bg-[#202024] px-3 py-2.5 text-xs"><div><div className="font-semibold text-white">{report.reason}</div><div className="mt-1 text-[10px] text-[#A1A1AA]">{report.details || "—"} · {new Date(report.created_at).toLocaleString()}</div></div><AdminSelect value={report.status} onChange={(next) => void updateReport(report.id, next)} size="xs" className="w-36" ariaLabel="Report Status" options={[{ value: "open", label: "Open", dot: "bg-[var(--vc-text)]" }, { value: "investigating", label: "Investigating", dot: "bg-[var(--vc-text)]" }, { value: "resolved", label: "Resolved", dot: "bg-[var(--vc-text)]" }, { value: "dismissed", label: "Dismissed", dot: "bg-zinc-400" }]} /></div>)}</div> : <p className="py-8 text-center text-xs text-[#A1A1AA]">{isKm ? "មិនមានរបាយការណ៍របស់អតិថិជនទេ។" : "No customer reports found."}</p>}
              </section>
            )}
          </>
        )}
      </div>
    </AdminShell>
  );
}

function formatRegistrationDate(value: string | undefined, isKm: boolean) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(isKm ? "km-KH" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function CustomerTable({ title, customers, isKm, onVerify }: { title: string; customers: any[]; isKm: boolean; onVerify?: (id: string) => void }) {
  return <DataTable title={title} icon={<Users className="h-4 w-4 text-[var(--vc-muted)]" />} columns={isKm ? ["អតិថិជន", "ថ្ងៃចុះឈ្មោះ", "ចូលប្រើចុងក្រោយ", "ស្ថានភាព", "ផ្ទៀងផ្ទាត់", "ក្រេឌីត"] : ["Customer", "Registered", "Last Login", "Status", "Verification", "Credits"]} rows={customers.map((user) => [user.display_name || user.email, formatRegistrationDate(user.created_at, isKm), formatRegistrationDate(user.last_login_at, isKm), user.is_active ? (isKm ? "សកម្ម" : "Active") : (isKm ? "បានផ្អាក" : "Suspended"), user.is_verified ? (isKm ? "បានផ្ទៀងផ្ទាត់" : "Verified") : (onVerify ? <button type="button" onClick={() => onVerify(user.id)} className="rounded-md border border-[var(--vc-border)] px-2 py-1 text-[10px] font-semibold text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)]">{isKm ? "ផ្ទៀងផ្ទាត់" : "Verify"}</button> : (isKm ? "មិនទាន់ផ្ទៀងផ្ទាត់" : "Pending")), Number(user.credits_balance ?? 0).toLocaleString()])} />;
}

function DataTable({ title, icon, columns, rows }: { title: string; icon: React.ReactNode; columns: string[]; rows: (React.ReactNode | string | number)[][] }) {
  return <section className="admin-panel overflow-hidden rounded-xl">
    <h2 className="flex items-center gap-2 border-b border-[var(--vc-border)] px-4 py-3 text-sm font-bold text-white">{icon}{title}</h2>
    {rows.length ? <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-[var(--vc-border)] text-[10px] text-[#A1A1AA]">{columns.map((column) => <th key={column} className="px-3 py-2 font-medium">{column}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-b border-[var(--vc-border)] last:border-0 text-[#D4D4D8]">{row.map((cell, cellIndex) => <td key={cellIndex} className="max-w-64 truncate px-3 py-2.5">{cell || "—"}</td>)}</tr>)}</tbody></table></div> : <p className="px-4 py-8 text-center text-xs text-[#A1A1AA]">No records found.</p>}
  </section>;
}
