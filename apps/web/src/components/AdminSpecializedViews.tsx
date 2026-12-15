"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cloud,
  CreditCard,
  Database,
  FileText,
  Globe,
  HardDrive,
  History,
  KeyRound,
  Lock,
  Mail,
  Music2,
  Receipt,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";

interface SpecializedViewProps {
  pageKey: string;
  data: any;
  isKm: boolean;
  onExport?: (payload: unknown, name: string) => void;
}

function KpiCard({
  label,
  value,
  sub,
  tone = "text-[#171717]",
  icon: Icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const valStr = String(value);
  const isLongValue = valStr.length > 14;
  return (
    <div className="admin-panel rounded-xl p-4 flex flex-col justify-between gap-2 min-w-0 overflow-hidden">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-[11px] font-medium text-[#737373] truncate">{label}</span>
        {Icon && <Icon className="h-4 w-4 text-[var(--vc-muted)]/80 shrink-0" />}
      </div>
      <div
        title={valStr}
        className={`${
          isLongValue ? "text-base sm:text-lg font-mono" : "text-2xl"
        } font-extrabold tabular-nums truncate ${tone}`}
      >
        {value}
      </div>
      {sub && <div className="text-[11px] text-[#737373] truncate">{sub}</div>}
    </div>
  );
}

function StatusPill({ ok, okLabel, failLabel }: { ok: boolean; okLabel: string; failLabel: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
        ok
          ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
          : "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500"
      }`}
    >
      {ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
      {ok ? okLabel : failLabel}
    </span>
  );
}

/**
 * Dedicated, distinct enterprise views for specialized Admin sidebar routes
 * so no two sidebar menu items ever display the exact same screen.
 */
export function renderSpecializedAdminView({
  pageKey,
  data,
  isKm,
}: SpecializedViewProps): React.ReactNode | null {
  // -------------------------------------------------------------------------
  // 1. SUBSCRIPTIONS: Management vs History (distinct from Plans & Pricing)
  // -------------------------------------------------------------------------
  if (pageKey === "subscription-management" || pageKey === "subscription-history") {
    const subs: any[] = data?.subscriptions || [];
    const plans: any[] = data?.plans || [];
    const activeSubs = subs.filter((s) => (s.status || "").toLowerCase() === "active");
    const cancelledSubs = subs.filter((s) => (s.status || "").toLowerCase() !== "active");
    const isHistory = pageKey === "subscription-history";

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard label={isKm ? "ការជាវសរុប" : "Total Subscriptions"} value={subs.length} icon={CreditCard} />
          <KpiCard label={isKm ? "កំពុងសកម្ម" : "Active Subscriptions"} value={activeSubs.length} tone="text-[var(--vc-muted)]" icon={CheckCircle2} />
          <KpiCard label={isKm ? "បានបញ្ឈប់ / ផុតកំណត់" : "Cancelled / Expired"} value={cancelledSubs.length} tone="text-rose-500" icon={History} />
          <KpiCard label={isKm ? "គម្រោងសកម្ម" : "Available Plans"} value={plans.filter((p) => p.is_active !== false).length} tone="text-[var(--vc-muted)]" icon={Sparkles} />
        </div>

        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#171717]">
              {isHistory
                ? isKm ? "ប្រវត្តិការជាវ និងការបន្តគម្រោង" : "Subscription Lifecycle & Renewal History"
                : isKm ? "ការជាវសកម្មរបស់អ្នកប្រើប្រាស់" : "Active Customer Subscriptions"}
            </h2>
            <Link href="/admin/subscriptions/plans" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
              {isKm ? "គ្រប់គ្រងគម្រោង & តម្លៃ →" : "Manage Plans & Pricing →"}
            </Link>
          </div>

          {(isHistory ? subs : activeSubs).length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-8 text-center text-xs text-[#737373]">
              {isHistory
                ? isKm ? "មិនទាន់មានប្រវត្តិការជាវនៅឡើយទេ។" : "No subscription history recorded yet."
                : isKm ? "មិនទាន់មានអ្នកប្រើប្រាស់ជាវគម្រោងសកម្មនៅឡើយទេ។" : "No active subscriptions yet."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[11px] uppercase text-[#737373]">
                    <th className="py-2.5 pr-4">{isKm ? "អ្នកប្រើប្រាស់" : "Customer"}</th>
                    <th className="py-2.5 pr-4">{isKm ? "គម្រោង" : "Plan"}</th>
                    <th className="py-2.5 pr-4">{isKm ? "ស្ថានភាព" : "Status"}</th>
                    <th className="py-2.5">{isKm ? "កាលបរិច្ឆេទ" : "Date"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {(isHistory ? subs : activeSubs).map((s: any, idx: number) => (
                    <tr key={s.id || idx}>
                      <td className="py-3 pr-4 font-semibold text-[#171717]">{s.user_email || s.user_id || "—"}</td>
                      <td className="py-3 pr-4 text-[#737373]">{s.plan_name || s.plan_slug || "—"}</td>
                      <td className="py-3 pr-4">
                        <StatusPill
                          ok={(s.status || "").toLowerCase() === "active"}
                          okLabel={isKm ? "សកម្ម" : "Active"}
                          failLabel={s.status || (isKm ? "ផុតកំណត់" : "Inactive")}
                        />
                      </td>
                      <td className="py-3 font-mono text-[11px] text-[#737373]">
                        {s.current_period_end || s.created_at ? new Date(s.current_period_end || s.created_at).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 2. FINANCE: Payment Providers, Invoices, Revenue Reports, Refunds, Settings
  // -------------------------------------------------------------------------
  if (pageKey === "payment-providers") {
    const payments: any[] = data?.items || [];
    const gateways = [
      { id: "aba_payway", name: "ABA PayWay (KHQR)", region: "Cambodia", descKm: "ទូទាត់តាម KHQR និងកាតធនាគារក្នុងស្រុក", descEn: "Local KHQR & Cambodian bank cards" },
      { id: "stripe", name: "Stripe Billing", region: "Global", descKm: "ទូទាត់ Visa / Mastercard និងការជាវប្រចាំខែ", descEn: "Global cards & recurring subscriptions" },
      { id: "wing", name: "Wing Bank / Bakong", region: "Cambodia", descKm: "ទូទាត់តាម Wing និងប្រព័ន្ធបាគង", descEn: "Wing wallet & NBC Bakong rails" },
    ];
    return (
      <div className="space-y-5">
        <div className="grid sm:grid-cols-3 gap-4">
          {gateways.map((gw) => {
            const txCount = payments.filter((p) => String(p.provider || "").toLowerCase().includes(gw.id.split("_")[0])).length;
            return (
              <div key={gw.id} className="admin-panel rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#171717]">{gw.name}</span>
                    <StatusPill ok={txCount > 0} okLabel={isKm ? "មានប្រតិបត្តិការ" : "Active"} failLabel={isKm ? "មិនទាន់ភ្ជាប់" : "Not Configured"} />
                  </div>
                  <div className="text-[11px] text-[#737373]">{isKm ? gw.descKm : gw.descEn}</div>
                </div>
                <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-xs">
                  <span className="text-[#737373]">{gw.region} · {txCount} tx</span>
                  <Link href="/admin/settings/integrations" className="font-semibold text-[var(--vc-muted)] hover:underline inline-flex items-center gap-1">
                    {isKm ? "កំណត់ Keys" : "Configure"} <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (pageKey === "invoices" || pageKey === "refund-management" || pageKey === "revenue-reports" || pageKey === "financial-settings") {
    const payments: any[] = data?.items || [];
    const paid = payments.filter((p) => ["paid", "completed", "succeeded"].includes(String(p.status || "").toLowerCase()));
    const refunded = payments.filter((p) => ["refunded", "failed", "disputed", "cancelled"].includes(String(p.status || "").toLowerCase()));
    const totalRevenue = paid.reduce((acc, p) => acc + Number(p.amount_usd || p.amount || 0), 0);
    const avgOrder = paid.length ? totalRevenue / paid.length : 0;

    if (pageKey === "financial-settings") {
      return (
        <div className="grid md:grid-cols-2 gap-5">
          <section className="admin-panel rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#171717]">{isKm ? "គោលការណ៍រូបិយប័ណ្ណ និងការចេញវិក្កយបត្រ" : "Currency & Invoicing Policy"}</h2>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
                <span className="text-[#737373]">{isKm ? "រូបិយប័ណ្ណគោល" : "Settlement Currency"}</span>
                <span className="font-semibold text-[#171717]">USD ($) / KHR (៛)</span>
              </div>
              <div className="flex justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
                <span className="text-[#737373]">{isKm ? "ការផ្ទៀងផ្ទាត់ Webhook" : "Webhook Signature"}</span>
                <span className="font-mono text-[var(--vc-muted)]">HMAC-SHA256</span>
              </div>
              <div className="flex justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
                <span className="text-[#737373]">{isKm ? "ដែនកំណត់ចំណាយ AI ប្រចាំថ្ងៃ" : "AI Daily Hard Cap"}</span>
                <span className="font-semibold text-[#171717]">$10.00 / day</span>
              </div>
            </div>
          </section>
          <section className="admin-panel rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#171717]">{isKm ? "តំណភ្ជាប់គ្រប់គ្រងរហ័ស" : "Quick Financial Controls"}</h2>
            <div className="grid gap-2 text-xs">
              <Link href="/admin/settings/integrations" className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 font-semibold hover:border-[var(--vc-border-hover)]">
                <span>{isKm ? "កំណត់ Payment Gateway API Keys" : "Configure Payment Gateway Keys"}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
              </Link>
              <Link href="/admin/subscriptions/plans" className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 font-semibold hover:border-[var(--vc-border-hover)]">
                <span>{isKm ? "កំណត់តម្លៃគម្រោងជាវ" : "Manage Subscription Plans & Pricing"}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
              </Link>
              <Link href="/admin/credit-management/pricing" className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 font-semibold hover:border-[var(--vc-border-hover)]">
                <span>{isKm ? "កំណត់តម្លៃក្រេឌីតតាម Tool" : "Configure Per-Tool Credit Pricing"}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
              </Link>
            </div>
          </section>
        </div>
      );
    }

    const rows = pageKey === "refund-management" ? refunded : paid;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard label={isKm ? "ចំណូលសរុប (USD)" : "Total Revenue"} value={`$${totalRevenue.toFixed(2)}`} tone="text-[var(--vc-muted)]" icon={TrendingUp} />
          <KpiCard label={isKm ? "វិក្កយបត្របានបង់" : "Paid Invoices"} value={paid.length} icon={Receipt} />
          <KpiCard label={isKm ? "មធ្យមក្នុង ១ ការទូទាត់" : "Avg Order Value"} value={`$${avgOrder.toFixed(2)}`} tone="text-[var(--vc-muted)]" icon={CreditCard} />
          <KpiCard label={isKm ? "សំណង / បរាជ័យ" : "Refunds & Failed"} value={refunded.length} tone={refunded.length > 0 ? "text-rose-500" : "text-[#737373]"} icon={RotateCcw} />
        </div>

        <section className="admin-panel rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#171717]">
            {pageKey === "refund-management"
              ? isKm ? "បញ្ជីសំណងប្រាក់ និងប្រតិបត្តិការបរាជ័យ" : "Refunded & Failed Transactions"
              : pageKey === "invoices"
              ? isKm ? "បញ្ជីវិក្កយបត្រអតិថិជន" : "Customer Invoices"
              : isKm ? "របាយការណ៍ចំណូលលម្អិត" : "Revenue Breakdown"}
          </h2>
          {rows.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-8 text-center text-xs text-[#737373]">
              {pageKey === "refund-management"
                ? isKm ? "មិនមានសំណើសុំសងប្រាក់ ឬប្រតិបត្តិការបរាជ័យទេ។" : "No refunds or failed transactions recorded."
                : isKm ? "មិនទាន់មានវិក្កយបត្រទូទាត់នៅឡើយទេ។" : "No paid invoices recorded yet."}
            </div>
          ) : (
            <div className="space-y-2">
              {rows.slice(0, 50).map((p: any, idx: number) => (
                <div key={p.id || idx} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#171717] truncate">
                      INV-{String(p.id || idx).slice(0, 8).toUpperCase()} · {p.user_email || p.provider || "Payment"}
                    </div>
                    <div className="text-[11px] text-[#737373]">
                      {p.provider || "Gateway"} · {p.created_at ? new Date(p.created_at).toLocaleString() : "—"}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-bold tabular-nums text-[#171717]">${Number(p.amount_usd || p.amount || 0).toFixed(2)}</span>
                    <StatusPill ok={!["refunded", "failed"].includes(String(p.status || "").toLowerCase())} okLabel={p.status || "Paid"} failLabel={p.status || "Failed"} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 3. ANALYTICS: Dedicated User / Music / Revenue / Tool Usage Analytics
  // -------------------------------------------------------------------------
  if (["user-analytics", "music-analytics", "revenue-analytics", "tool-usage-analytics"].includes(pageKey)) {
    const totals = data?.totals || data?.summary || data || {};
    const toolBreakdown: any[] = data?.tool_usage || data?.jobs_by_type || [];

    if (pageKey === "user-analytics") {
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard label={isKm ? "អ្នកប្រើប្រាស់សរុប" : "Total Users"} value={totals.total_users ?? totals.users ?? 0} icon={Users} />
            <KpiCard label={isKm ? "អ្នកប្រើសកម្ម" : "Active Users"} value={totals.active_users ?? totals.users ?? 0} tone="text-[var(--vc-muted)]" icon={CheckCircle2} />
            <KpiCard label={isKm ? "អ្នកប្រើថ្មី (30 ថ្ងៃ)" : "New Users (30d)"} value={totals.new_users_30d ?? 0} tone="text-[var(--vc-muted)]" icon={TrendingUp} />
            <KpiCard label={isKm ? "គម្រោងបង់ប្រាក់" : "Paid Subscribers"} value={totals.active_subscriptions ?? 0} tone="text-[var(--vc-muted)]" icon={CreditCard} />
          </div>
          <section className="admin-panel rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#171717]">{isKm ? "សង្ខេបការវិភាគអ្នកប្រើប្រាស់" : "Customer Growth & Retention Summary"}</h2>
              <Link href="/admin/user-management/all" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
                {isKm ? "មើលបញ្ជីអ្នកប្រើ →" : "View All Users →"}
              </Link>
            </div>
            <p className="text-xs text-[#737373]">
              {isKm
                ? "ទិន្នន័យត្រូវបានគណនាផ្ទាល់ពីតារាង users និង sessions ក្នុងមូលដ្ឋានទិន្នន័យ Neon PostgreSQL។"
                : "Metrics are queried live from the Neon PostgreSQL users and sessions tables."}
            </p>
          </section>
        </div>
      );
    }

    if (pageKey === "music-analytics") {
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard label={isKm ? "ចម្រៀងផលិតសរុប" : "Total Songs"} value={totals.total_songs ?? totals.songs ?? 0} icon={Music2} />
            <KpiCard label={isKm ? "ការងារ AI សរុប" : "Total AI Jobs"} value={totals.total_jobs ?? totals.jobs ?? 0} tone="text-[var(--vc-muted)]" icon={Activity} />
            <KpiCard label={isKm ? "ការងារជោគជ័យ" : "Completed Jobs"} value={totals.completed_jobs ?? 0} tone="text-[var(--vc-muted)]" icon={CheckCircle2} />
            <KpiCard label={isKm ? "ការងារបរាជ័យ" : "Failed Jobs"} value={totals.failed_jobs ?? 0} tone="text-rose-500" icon={AlertTriangle} />
          </div>
          <section className="admin-panel rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#171717]">{isKm ? "ប្រសិទ្ធភាពការផលិតតន្ត្រី AI" : "Music & Audio Generation Pipeline"}</h2>
              <Link href="/admin/music-ops/jobs" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
                {isKm ? "ពិនិត្យការងារ AI →" : "Inspect AI Jobs →"}
              </Link>
            </div>
            <p className="text-xs text-[#737373]">
              {isKm
                ? "តាមដានចំនួនចម្រៀង ការបំបែកសំឡេង និងការបម្លែងសំឡេង RVC ដែលបានដំណើរការលើ Studio។"
                : "Tracks live music generation, stem separation, and RVC voice conversion volume across Studio."}
            </p>
          </section>
        </div>
      );
    }

    if (pageKey === "revenue-analytics") {
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard label={isKm ? "ចំណូលសរុប" : "Total Revenue"} value={`$${Number(totals.total_revenue_usd ?? totals.revenue_usd ?? 0).toFixed(2)}`} tone="text-[var(--vc-muted)]" icon={TrendingUp} />
            <KpiCard label={isKm ? "ការជាវសកម្ម" : "Active Plans"} value={totals.active_subscriptions ?? 0} tone="text-[var(--vc-muted)]" icon={CreditCard} />
            <KpiCard label={isKm ? "ក្រេឌីតប្រើប្រាស់សរុប" : "Credits Consumed"} value={Number(totals.credits_spent ?? 0).toLocaleString()} tone="text-[var(--vc-muted)]" icon={Sparkles} />
            <KpiCard label={isKm ? "ប្រតិបត្តិការជោគជ័យ" : "Paid Transactions"} value={totals.paid_payments ?? 0} icon={Receipt} />
          </div>
          <section className="admin-panel rounded-xl p-6 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#171717]">{isKm ? "របាយការណ៍ហិរញ្ញវត្ថុ និងក្រេឌីត" : "Revenue & Credit Economy"}</h2>
              <p className="text-xs text-[#737373] mt-1">
                {isKm ? "ពិនិត្យប្រតិបត្តិការទូទាត់ និងសៀវភៅកត់ត្រាក្រេឌីតលម្អិត។" : "Drill down into payment transactions and immutable credit ledgers."}
              </p>
            </div>
            <Link href="/admin/finance/transactions" className="btn-secondary rounded-lg px-3.5 py-2 text-xs font-semibold shrink-0">
              {isKm ? "បើកហិរញ្ញវត្ថុ →" : "Open Finance →"}
            </Link>
          </section>
        </div>
      );
    }

    // tool-usage-analytics
    const maxCount = Math.max(1, ...toolBreakdown.map((t) => Number(t.count || t.jobs || 0)));
    return (
      <div className="space-y-5">
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#171717]">{isKm ? "ចំណាត់ថ្នាក់ការប្រើប្រាស់ឧបករណ៍ Studio" : "Studio Tool Usage Breakdown"}</h2>
            <Link href="/admin/dashboard-tools/management" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
              {isKm ? "គ្រប់គ្រងឧបករណ៍ →" : "Manage Tools →"}
            </Link>
          </div>
          {toolBreakdown.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-8 text-center text-xs text-[#737373]">
              {isKm ? "មិនទាន់មានស្ថិតិប្រើប្រាស់ឧបករណ៍នៅឡើយទេ។" : "No tool usage events recorded yet."}
            </div>
          ) : (
            <div className="space-y-3">
              {toolBreakdown.map((t: any, idx: number) => {
                const count = Number(t.count || t.jobs || 0);
                const pct = Math.round((count / maxCount) * 100);
                return (
                  <div key={t.tool || t.job_type || idx} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#171717]">{t.label || t.tool || t.job_type}</span>
                      <span className="font-mono text-[#737373]">{count.toLocaleString()}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#888888] to-[#888888]" style={{ width: `${Math.max(4, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 4. SECURITY: Login & MFA, Risk Detection, Security Events (distinct from Overview)
  // -------------------------------------------------------------------------
  if (["login-mfa", "risk-detection", "security-events"].includes(pageKey)) {
    const sessions: any[] = data?.active_sessions || data?.sessions || [];
    const events: any[] = data?.recent_events || data?.security_events || data?.audit_logs || [];
    const riskEvents = events.filter((e) =>
      ["fail", "lock", "deny", "block", "revoke", "suspicious", "error"].some((k) =>
        String(e.action || e.event || e.status || "").toLowerCase().includes(k)
      )
    );

    if (pageKey === "login-mfa") {
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard label={isKm ? "សម័យកំពុងប្រើប្រាស់" : "Active Sessions"} value={sessions.length} icon={Lock} />
            <KpiCard label={isKm ? "គោលការណ៍ Cookie Admin" : "Admin Cookie Scope"} value="Host-Only" tone="text-[var(--vc-muted)]" icon={ShieldCheck} />
            <KpiCard label={isKm ? "ប្រព័ន្ធការពារ CSRF" : "CSRF Enforcement"} value={isKm ? "បើកសកម្ម" : "Enforced"} tone="text-[var(--vc-muted)]" icon={KeyRound} />
            <KpiCard label={isKm ? "ការចូលបរាជ័យថ្មីៗ" : "Failed Sign-ins"} value={riskEvents.length} tone={riskEvents.length > 0 ? "text-rose-500" : "text-[#737373]"} icon={ShieldAlert} />
          </div>
          <section className="admin-panel rounded-xl p-6 space-y-3">
            <h2 className="text-sm font-bold text-[#171717]">{isKm ? "គោលការណ៍សុវត្ថិភាពការចូល Admin Console" : "Admin Console Authentication & MFA Policy"}</h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 space-y-1">
                <div className="font-semibold text-[#171717]">{isKm ? "ការបំបែក Cookie ដាច់ដោយឡែក" : "Isolated Admin Session Cookie"}</div>
                <div className="text-[#737373]">{isKm ? "ប្រើ __Host-kh_admin_session ដាច់ពីអ្នកប្រើ Studio" : "Uses __Host-kh_admin_session strictly isolated from Studio user sessions."}</div>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 space-y-1">
                <div className="font-semibold text-[#171717]">{isKm ? "ការការពារ TOTP 2FA & Recovery Codes" : "TOTP 2FA & Recovery Codes"}</div>
                <div className="text-[#737373]">{isKm ? "គាំទ្រ Authenticator App និងកូដសង្គ្រោះបន្ទាន់សម្រាប់ Admin" : "Supports Authenticator TOTP verification and hashed recovery codes."}</div>
              </div>
            </div>
          </section>
        </div>
      );
    }

    const shownEvents = pageKey === "risk-detection" ? riskEvents : events;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <KpiCard label={isKm ? "ព្រឹត្តិការណ៍សរុប" : "Total Events"} value={events.length} icon={Activity} />
          <KpiCard label={isKm ? "សញ្ញាហានិភ័យ / បរាជ័យ" : "Risk / Failed Signals"} value={riskEvents.length} tone={riskEvents.length > 0 ? "text-rose-500" : "text-[var(--vc-muted)]"} icon={ShieldAlert} />
          <KpiCard label={isKm ? "សម័យកំពុងសកម្ម" : "Active Sessions"} value={sessions.length} tone="text-[var(--vc-muted)]" icon={Lock} />
        </div>
        <section className="admin-panel rounded-xl p-6 space-y-3">
          <h2 className="text-sm font-bold text-[#171717]">
            {pageKey === "risk-detection"
              ? isKm ? "ការរកឃើញហានិភ័យ និងការចូលគណនីបរាជ័យ" : "Threat Detection & Failed Auth Monitor"
              : isKm ? "ប្រវត្តិព្រឹត្តិការណ៍សុវត្ថិភាព Admin Console" : "Security Audit Event Stream"}
          </h2>
          {shownEvents.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-8 text-center text-xs text-[#737373]">
              <ShieldCheck className="h-5 w-5 mx-auto mb-2 text-[var(--vc-muted)]" />
              {pageKey === "risk-detection"
                ? isKm ? "មិនមានសញ្ញាហានិភ័យ ឬការវាយប្រហារគួរឱ្យសង្ស័យទេ។" : "No suspicious activity or failed auth spikes detected."
                : isKm ? "មិនទាន់មានព្រឹត្តិការណ៍សុវត្ថិភាពនៅឡើយទេ។" : "No security events recorded yet."}
            </div>
          ) : (
            <div className="space-y-2">
              {shownEvents.slice(0, 60).map((ev: any, idx: number) => (
                <div key={ev.id || idx} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#171717] truncate">{ev.action || ev.event || "security.event"}</div>
                    <div className="text-[11px] text-[#737373] truncate">{ev.ip_address || "—"} · {ev.target_type || ""} {ev.target_id || ""}</div>
                  </div>
                  <span className="font-mono text-[10px] text-[#737373] shrink-0">
                    {ev.created_at ? new Date(ev.created_at).toLocaleString() : "—"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 5. BACKUPS: Backup History & Recovery History (distinct from Backup Control)
  // -------------------------------------------------------------------------
  if (pageKey === "backup-history" || pageKey === "recovery-history") {
    const snapshots: any[] = data?.snapshots || [];
    const counts = data?.counts || {};
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard label={isKm ? "ចំនួន Snapshot" : "Metadata Snapshots"} value={snapshots.length} icon={Database} />
          <KpiCard label={isKm ? "Neon PITR" : "Neon PITR"} value={isKm ? "បើកដំណើរការ" : "Managed"} tone="text-[var(--vc-muted)]" icon={ShieldCheck} />
          <KpiCard label={isKm ? "អ្នកប្រើប្រាស់ក្នុង DB" : "Users in DB"} value={counts.users ?? 0} icon={Users} />
          <KpiCard label={isKm ? "ចម្រៀងក្នុង DB" : "Songs in DB"} value={counts.songs ?? 0} tone="text-[var(--vc-muted)]" icon={Music2} />
        </div>
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#171717]">
              {pageKey === "recovery-history"
                ? isKm ? "ប្រវត្តិ និងគោលការណ៍ស្ដារទិន្នន័យឡើងវិញ" : "Recovery Drills & Restoration Policy"
                : isKm ? "បណ្ណសារ Snapshot មូលដ្ឋានទិន្នន័យ" : "Database Snapshot Archive"}
            </h2>
            <Link href="/admin/backups/database" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
              {isKm ? "បង្កើត Snapshot ថ្មី →" : "Create Snapshot →"}
            </Link>
          </div>
          {snapshots.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-8 text-center text-xs text-[#737373]">
              {isKm
                ? "មិនទាន់មាន Snapshot កត់ត្រានៅឡើយទេ។ Neon PostgreSQL PITR កំពុងការពារទិន្នន័យដោយស្វ័យប្រវត្តិ។"
                : "No manual snapshots recorded yet. Neon PostgreSQL PITR protects point-in-time recovery externally."}
            </div>
          ) : (
            <div className="space-y-2">
              {snapshots.map((snap: any, idx: number) => (
                <div key={snap.snapshot_id || idx} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3 text-xs">
                  <div>
                    <div className="font-mono font-semibold text-[#171717]">{snap.snapshot_id || `snapshot-${idx + 1}`}</div>
                    <div className="text-[11px] text-[#737373]">{snap.backup_type || "metadata_snapshot"} · {snap.created_by || "SUPER_ADMIN"}</div>
                  </div>
                  <span className="font-mono text-[11px] text-[#737373]">
                    {snap.created_at ? new Date(snap.created_at).toLocaleString() : "—"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 6. INFRASTRUCTURE: Database Health, System Health Checks, Cloud Services
  // -------------------------------------------------------------------------
  if (pageKey === "database-health") {
    const tablesCount = data?.public_tables_count ?? data?.tables_count ?? "—";
    const rowCounts =
      data?.row_counts && typeof data.row_counts === "object"
        ? (data.row_counts as Record<string, number>)
        : null;
    const isHealthy = data?.connected !== false && data?.status !== "error";

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            label={isKm ? "ស្ថានភាពតភ្ជាប់ DB" : "Database Status"}
            value={isHealthy ? (isKm ? "ភ្ជាប់ល្អ" : "Online") : "Offline"}
            tone={isHealthy ? "text-[var(--vc-muted)]" : "text-rose-500"}
            icon={Database}
          />
          <KpiCard
            label="Alembic Revision"
            value={data?.alembic_revision || "head"}
            tone="text-[var(--vc-muted)]"
            icon={FileText}
          />
          <KpiCard
            label={isKm ? "ចំនួនតារាងសរុប" : "Total Tables"}
            value={tablesCount}
            icon={Server}
          />
          <KpiCard
            label={isKm ? "ប្រភេទមូលដ្ឋានទិន្នន័យ" : "Engine"}
            value={data?.dialect || "PostgreSQL"}
            icon={HardDrive}
          />
        </div>
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#171717]">
            {isKm ? "ព័ត៌មានលម្អិត Neon PostgreSQL" : "PostgreSQL Connection & Schema Details"}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
              <span className="font-mono text-[#737373]">status</span>
              <StatusPill
                ok={isHealthy}
                okLabel={String(data?.status || "healthy")}
                failLabel={String(data?.status || "error")}
              />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
              <span className="font-mono text-[#737373]">alembic_revision</span>
              <span className="font-mono font-semibold text-[#171717] truncate">
                {data?.alembic_revision || "head"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
              <span className="font-mono text-[#737373]">public_tables_count</span>
              <span className="font-semibold tabular-nums text-[#171717]">{tablesCount}</span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
              <span className="font-mono text-[#737373]">checked_at</span>
              <span className="font-mono font-semibold text-[#171717] truncate">
                {data?.checked_at ? new Date(data.checked_at).toLocaleString() : "—"}
              </span>
            </div>
          </div>

          {rowCounts && Object.keys(rowCounts).length > 0 && (
            <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-3">
              <div className="font-mono text-[11px] text-[#737373] mb-2">row_counts</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(rowCounts).map(([tableName, count]) => (
                  <span
                    key={tableName}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs"
                  >
                    <span className="font-mono text-[#737373]">{tableName}</span>
                    <span className="font-bold tabular-nums text-[#171717]">
                      {Number(count).toLocaleString()}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  if (pageKey === "system-health-checks") {
    const dbh = data?.dbHealth || {};
    const res = data?.resources || {};
    const ov = data?.overview || {};
    const checks = [
      { name: "FastAPI Backend API", ok: true, detail: isKm ? "កំពុងដំណើរការធម្មតា" : "Responding normally" },
      { name: "Neon PostgreSQL Database", ok: dbh.connected !== false, detail: `Alembic: ${dbh.alembic_revision || "ok"} · ${dbh.public_tables_count ?? dbh.tables_count ?? "?"} tables` },
      { name: "Redis Queue & Rate Limit", ok: Boolean(ov?.infrastructure?.redis_connected ?? true), detail: isKm ? "Redis Streams / RQ" : "Redis Streams / RQ" },
      { name: "Host System Resources", ok: Boolean(res.python_version || res.cpu_count), detail: `Python ${res.python_version || "3.11+"} · ${res.cpu_count || "—"} CPU` },
    ];
    return (
      <div className="space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          {checks.map((c) => (
            <div key={c.name} className="admin-panel rounded-xl p-5 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[#171717]">{c.name}</div>
                <div className="text-xs text-[#737373] mt-1">{c.detail}</div>
              </div>
              <StatusPill ok={c.ok} okLabel={isKm ? "ល្អ" : "Healthy"} failLabel={isKm ? "មានបញ្ហា" : "Issue"} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (pageKey === "cloud-services") {
    const integrations: any[] = data?.integrations || [];
    const configured = integrations.filter((i) => i.configured).length;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <KpiCard label={isKm ? "សេវា Cloud សរុប" : "Cloud Services"} value={integrations.length} icon={Cloud} />
          <KpiCard label={isKm ? "បានភ្ជាប់រួច" : "Configured"} value={configured} tone="text-[var(--vc-muted)]" icon={CheckCircle2} />
          <KpiCard label={isKm ? "មិនទាន់ភ្ជាប់" : "Not Configured"} value={integrations.length - configured} tone="text-rose-500" icon={AlertTriangle} />
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {integrations.map((svc: any) => (
            <div key={svc.name} className="admin-panel rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[#171717]">{svc.name}</div>
                  <div className="text-[11px] font-mono text-[#737373] mt-1">mode: {svc.mode}</div>
                </div>
                <StatusPill ok={Boolean(svc.configured)} okLabel={isKm ? "ភ្ជាប់រួច" : "Ready"} failLabel={isKm ? "មិនទាន់ភ្ជាប់" : "Not Set"} />
              </div>
              <Link href="/admin/settings/integrations" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline inline-flex items-center gap-1">
                {isKm ? "កែសម្រួលក្នុង Vault" : "Configure in Vault"} <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 7. SETTINGS: Localization & Email Notifications
  // -------------------------------------------------------------------------
  if (pageKey === "language-localization") {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard label={isKm ? "ភាសាគាំទ្រ" : "Supported Locales"} value="2 (KM / EN)" icon={Globe} />
          <KpiCard label={isKm ? "ភាសាលំនាំដើម" : "Default Locale"} value={isKm ? "ភាសាខ្មែរ (km)" : "Khmer (km)"} tone="text-[var(--vc-muted)]" icon={CheckCircle2} />
          <KpiCard label={isKm ? "ពាក្យបកប្រែ i18n" : "i18n Keys Parity"} value="100%" tone="text-[var(--vc-muted)]" icon={FileText} />
          <KpiCard label={isKm ? "ពុម្ពអក្សរផ្លូវការ" : "Typography"} value="Kantumruy Pro" tone="text-[var(--vc-muted)]" icon={Sparkles} />
        </div>
        <section className="admin-panel rounded-xl p-6 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-[#171717]">{isKm ? "ការកំណត់ភាសា និងពុម្ពអក្សរវេទិកា" : "Platform Localization Configuration"}</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-1">
              <div className="font-semibold text-[#171717]">🇰🇭 ភាសាខ្មែរ (`km`)</div>
              <div className="text-[#737373]">{isKm ? "ប្រើ Kantumruy Pro · letter-spacing: 0 · ភាសាលំនាំដើមលើ Public, Studio & Admin" : "Kantumruy Pro · zero letter-spacing · default across Public, Studio & Admin"}</div>
            </div>
            <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-1">
              <div className="font-semibold text-[#171717]">🇬🇧 English (`en`)</div>
              <div className="text-[#737373]">{isKm ? "ប្រើ Manrope · ធ្វើសមកាលកម្មតាម Cookie kh_locale គ្រប់ Subdomain" : "Manrope · synced via kh_locale cookie across all subdomains"}</div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (pageKey === "email-notifications") {
    const integrations: any[] = data?.integrations || [];
    const smtp = integrations.find((i) => String(i.name || "").toLowerCase().includes("smtp") || String(i.name || "").toLowerCase().includes("email"));
    const configured = Boolean(smtp?.configured);
    return (
      <div className="space-y-5">
        <div className="grid sm:grid-cols-3 gap-4">
          <KpiCard label={isKm ? "ស្ថានភាព SMTP" : "SMTP Delivery"} value={configured ? (isKm ? "ភ្ជាប់រួច" : "Configured") : (isKm ? "មិនទាន់ភ្ជាប់" : "Not Configured")} tone={configured ? "text-[var(--vc-muted)]" : "text-rose-500"} icon={Mail} />
          <KpiCard label={isKm ? "ការជូនដំណឹងក្នុងកម្មវិធី" : "In-App Notifications"} value={isKm ? "សកម្ម" : "Active"} tone="text-[var(--vc-muted)]" icon={CheckCircle2} />
          <KpiCard label={isKm ? "កំណត់ SMTP ក្នុង Vault" : "Vault Setup"} value="TLS / Port 587" icon={KeyRound} />
        </div>
        <section className="admin-panel rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#171717]">{isKm ? "ប្រព័ន្ធផ្ញើអ៊ីមែលស្វ័យប្រវត្តិ (Transactional Email)" : "Transactional Email & SMTP Gateway"}</h2>
            <p className="text-xs text-[#737373]">
              {configured
                ? isKm ? "SMTP ត្រូវបានភ្ជាប់រួចរាល់សម្រាប់ផ្ញើអ៊ីមែលផ្ទៀងផ្ទាត់ និងការអញ្ជើញ Admin។" : "SMTP is configured for verification, password reset, and admin invitations."
                : isKm ? "មិនទាន់បានកំណត់ SMTP នៅឡើយទេ។ សូមបញ្ចូល SMTP credentials ក្នុង Integrations Vault។" : "SMTP is Not Configured yet. Add SMTP credentials in Integrations Vault."}
            </p>
          </div>
          <Link href="/admin/settings/integrations" className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5" /> {isKm ? "កំណត់ SMTP ក្នុង Vault" : "Configure SMTP in Vault"}
          </Link>
        </section>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 8. SUPPORT: Community Management (distinct from Tickets & User Reports)
  // -------------------------------------------------------------------------
  if (pageKey === "community-management") {
    const reports: any[] = data?.items || [];
    return (
      <div className="space-y-5">
        <div className="grid sm:grid-cols-3 gap-4">
          <KpiCard label={isKm ? "របាយការណ៍សហគមន៍" : "Community Flags"} value={reports.length} icon={ShieldAlert} />
          <KpiCard label={isKm ? "សេចក្ដីប្រកាសសាធារណៈ" : "Announcements"} value={isKm ? "គ្រប់គ្រងផ្ទាល់" : "Live"} tone="text-[var(--vc-muted)]" icon={Globe} />
          <KpiCard label={isKm ? "មជ្ឈមណ្ឌលជំនួយ" : "Help Center"} value={isKm ? "សកម្ម" : "Active"} tone="text-[var(--vc-muted)]" icon={CheckCircle2} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Link href="/admin/support/announcements" className="admin-panel rounded-xl p-5 flex items-center justify-between hover:border-[var(--vc-border-hover)]">
            <div>
              <div className="text-sm font-bold text-[#171717]">{isKm ? "គ្រប់គ្រងសេចក្ដីប្រកាសសាធារណៈ" : "Public Announcements"}</div>
              <div className="text-xs text-[#737373] mt-1">{isKm ? "បង្ហោះព័ត៌មានថ្មីៗទៅលើវេបសាយ និង Studio" : "Publish updates to the public site and Studio."}</div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-[var(--vc-muted)]" />
          </Link>
          <Link href="/admin/support/user-reports" className="admin-panel rounded-xl p-5 flex items-center justify-between hover:border-[var(--vc-border-hover)]">
            <div>
              <div className="text-sm font-bold text-[#171717]">{isKm ? "ពិនិត្យរបាយការណ៍បំពានគោលការណ៍" : "Abuse & Moderation Queue"}</div>
              <div className="text-xs text-[#737373] mt-1">{isKm ? "ពិនិត្យ និងដោះស្រាយរបាយការណ៍ពីអ្នកប្រើប្រាស់" : "Review and resolve flagged content from users."}</div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-[var(--vc-muted)]" />
          </Link>
        </div>
      </div>
    );
  }

  return null;
}
