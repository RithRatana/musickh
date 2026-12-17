"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  History,
  RefreshCw,
  Save,
  Search,
  Sliders,
  Users,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { AdminSelect } from "@/components/AdminSelect";

export type AdminCreditSection = "overview" | "adjust" | "ledger" | "pricing";

const TOOL_PRICING_LIST = [
  { key: "ai_music_generator", km: "ការបង្កើតចម្រៀង", en: "AI Music Generator" },
  { key: "lyrics_generator", km: "ការបង្កើតទំនុកច្រៀង", en: "AI Lyrics Generator" },
  { key: "voice_conversion", km: "ការបំម្លែងសម្លេង", en: "AI Voice Conversion" },
  { key: "vocal_separation", km: "ការសម្រួលសម្លេង", en: "Audio Enhancement" },
] as const;

export function AdminCreditManagementView({ section }: { section: AdminCreditSection }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [users, setUsers] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [cpConfig, setCpConfig] = useState<any | null>(null);
  const [toolCosts, setToolCosts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  // Adjust credits form
  const [selectedUserId, setSelectedUserId] = useState("");
  const [delta, setDelta] = useState<number>(100);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Ledger search/filter
  const [search, setSearch] = useState("");
  const [txFilter, setTxFilter] = useState<"all" | "credit" | "debit">("all");
  const [savingPricing, setSavingPricing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, lRes, cpRes] = await Promise.all([
        apiFetch<{ items: any[] }>("/admin/user-management/users").catch(() => ({ items: [] })),
        apiFetch<{ items: any[] }>("/admin/user-management/credits").catch(() => ({ items: [] })),
        apiFetch<any>("/admin/control-plane/config").catch(() => null),
      ]);
      const uList = uRes.items || [];
      setUsers(uList);
      setLedger(lRes.items || []);
      if (uList.length && !selectedUserId) {
        setSelectedUserId(uList[0].id);
      }
      const cfg = cpRes?.config || null;
      setCpConfig(cfg);
      if (cfg?.tools) {
        const costs: Record<string, number> = {};
        for (const t of TOOL_PRICING_LIST) {
          costs[t.key] = Number(cfg.tools[t.key]?.credit_cost ?? 8);
        }
        setToolCosts(costs);
      }
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចផ្ទុកទិន្នន័យក្រេឌីតបានទេ" : "Failed to load credit data"), "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast, selectedUserId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !delta) return;
    setSubmitting(true);
    try {
      await apiFetch(`/admin/users/${selectedUserId}`, {
        method: "PATCH",
        body: JSON.stringify({
          credit_delta: Number(delta),
          reason: reason.trim() || (delta > 0 ? "Admin credit grant" : "Admin credit deduction"),
        }),
      });
      pushToast(
        isKm
          ? `បានកែក្រេឌីតជោគជ័យ (${delta > 0 ? `+${delta}` : delta} ក្រេឌីត)`
          : `Credits updated (${delta > 0 ? `+${delta}` : delta})`,
        "success",
      );
      setReason("");
      void loadData();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "កែក្រេឌីតបរាជ័យ" : "Credit update failed"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePricing = async () => {
    if (!cpConfig) return;
    setSavingPricing(true);
    try {
      const nextTools = { ...(cpConfig.tools || {}) };
      for (const t of TOOL_PRICING_LIST) {
        nextTools[t.key] = {
          ...(nextTools[t.key] || {}),
          credit_cost: Number(toolCosts[t.key] ?? 8),
        };
      }
      const res = await apiFetch<any>("/admin/control-plane/config", {
        method: "PUT",
        body: JSON.stringify({
          config: { ...cpConfig, tools: nextTools },
          reason: "Admin updated Studio tool credit pricing",
        }),
      });
      setCpConfig(res?.config || { ...cpConfig, tools: nextTools });
      pushToast(isKm ? "បានរក្សាទុកតម្លៃក្រេឌីតតាម Tool ជោគជ័យ" : "Tool credit pricing saved", "success");
    } catch (err: any) {
      pushToast(err.message || (isKm ? "រក្សាទុកបរាជ័យ" : "Save failed"), "error");
    } finally {
      setSavingPricing(false);
    }
  };

  const totalBalance = useMemo(
    () => users.reduce((sum, u) => sum + Number(u.credits_balance ?? u.credits ?? 0), 0),
    [users],
  );
  const totalGranted = useMemo(
    () => ledger.filter((tx) => Number(tx.amount) > 0).reduce((s, tx) => s + Number(tx.amount), 0),
    [ledger],
  );
  const totalSpent = useMemo(
    () => ledger.filter((tx) => Number(tx.amount) < 0).reduce((s, tx) => s + Math.abs(Number(tx.amount)), 0),
    [ledger],
  );

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ledger.filter((tx) => {
      const amt = Number(tx.amount);
      if (txFilter === "credit" && amt < 0) return false;
      if (txFilter === "debit" && amt >= 0) return false;
      if (!q) return true;
      return (
        (tx.description || "").toLowerCase().includes(q) ||
        (tx.user_email || "").toLowerCase().includes(q) ||
        (tx.tx_type || "").toLowerCase().includes(q)
      );
    });
  }, [ledger, search, txFilter]);

  const headerMeta: Record<AdminCreditSection, { titleKm: string; titleEn: string; descKm: string; descEn: string }> = {
    overview: {
      titleKm: "ទិដ្ឋភាពទូទៅក្រេឌីតប្រព័ន្ធ",
      titleEn: "Credits Overview",
      descKm: "តាមដានសមតុល្យក្រេឌីតសរុប ការផ្ដល់ក្រេឌីត ការប្រើប្រាស់ និងតម្លៃក្រេឌីតតាម Tool",
      descEn: "Monitor total balances, grants, spend, and tool credit pricing",
    },
    adjust: {
      titleKm: "ផ្ដល់ ឬកាត់ក្រេឌីតអ្នកប្រើប្រាស់",
      titleEn: "Grant or Deduct User Credits",
      descKm: "បន្ថែម ឬកាត់ក្រេឌីតគណនីអ្នកប្រើ Studio ដោយមានកំណត់ត្រា Audit ពេញលេញ",
      descEn: "Grant bonus credits or deduct credits with full audit logging",
    },
    ledger: {
      titleKm: "ប្រវត្តិប្រតិបត្តិការក្រេឌីតទាំងអស់",
      titleEn: "Full Credit Transactions Ledger",
      descKm: "ស្វែងរក និងត្រួតពិនិត្យរាល់ការបន្ថែម កាត់ និងសងក្រេឌីតវិញក្នុងប្រព័ន្ធ",
      descEn: "Search and audit every credit grant, spend, and refund transaction",
    },
    pricing: {
      titleKm: "កំណត់តម្លៃក្រេឌីតតាម Tool ទាំង ៥",
      titleEn: "Tool Credit Pricing",
      descKm: "កំណត់ចំនួនក្រេឌីតក្នុង ១ ការងារសម្រាប់ឧបករណ៍ផលិតចម្រៀងទាំង ៥",
      descEn: "Configure credit cost per job for all 5 Studio production tools",
    },
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center shrink-0">
              <Coins className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
                {isKm ? "ការគ្រប់គ្រងក្រេឌីត" : "Credit Management"}
              </p>
              <h1 className="text-xl font-bold text-[#171717]">
                {isKm ? headerMeta[section].titleKm : headerMeta[section].titleEn}
              </h1>
              <p className="text-xs text-[#737373] mt-0.5">
                {isKm ? headerMeta[section].descKm : headerMeta[section].descEn}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#171717] hover:bg-[#FAFAFA] transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
          </button>
        </div>

        {/* Sub-nav Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E7EB] pb-3">
          {(
            [
              { id: "overview", href: "/admin/credit-management", km: "ទិដ្ឋភាពទូទៅ", en: "Overview" },
              { id: "adjust", href: "/admin/credit-management/adjust", km: "ផ្ដល់ / កាត់ក្រេឌីត", en: "Grant / Deduct" },
              { id: "ledger", href: "/admin/credit-management/ledger", km: "ប្រវត្តិប្រតិបត្តិការ", en: "Transactions Ledger" },
              { id: "pricing", href: "/admin/credit-management/pricing", km: "តម្លៃក្រេឌីតតាម Tool", en: "Tool Pricing" },
            ] as const
          ).map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                section === tab.id
                  ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                  : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
              }`}
            >
              {isKm ? tab.km : tab.en}
            </Link>
          ))}
        </div>

        {/* KPI Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ក្រេឌីតសរុបកំពុងមាន" : "Total Active Balance"}</div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">{totalBalance.toLocaleString()}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "បានផ្ដល់សរុប (+)" : "Total Granted (+)"}</div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">+{totalGranted.toLocaleString()}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "បានប្រើប្រាស់ (-)" : "Total Spent (-)"}</div>
            <div className="text-2xl font-extrabold text-rose-500 mt-1.5 tabular-nums">{totalSpent.toLocaleString()}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ប្រតិបត្តិការសរុប" : "Total Transactions"}</div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">{ledger.length}</div>
          </div>
        </div>

        {/* OVERVIEW */}
        {section === "overview" && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 admin-panel rounded-xl p-6 space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
                  <Users className="h-4 w-4 text-[var(--vc-muted)]" />
                  <span>{isKm ? "សមតុល្យក្រេឌីតតាមគណនីអ្នកប្រើ" : "User Credit Balances"}</span>
                </h2>
                <Link href="/admin/credit-management/adjust" className="text-xs font-semibold text-[var(--vc-muted)] hover:underline">
                  {isKm ? "ផ្ដល់ / កាត់ក្រេឌីត →" : "Adjust credits →"}
                </Link>
              </div>
              {users.length === 0 ? (
                <p className="text-xs text-[#737373] py-4 text-center">{isKm ? "មិនទាន់មានគណនីអ្នកប្រើទេ។" : "No customer accounts yet."}</p>
              ) : (
                <div className="space-y-2">
                  {users.slice(0, 8).map((u) => (
                    <div key={u.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#171717] truncate">{u.display_name || u.email}</div>
                        <div className="text-[11px] text-[#737373] truncate">{u.email}</div>
                      </div>
                      <span className="font-bold text-[var(--vc-muted)] tabular-nums shrink-0">
                        {Number(u.credits_balance ?? u.credits ?? 0).toLocaleString()} {isKm ? "ក្រេឌីត" : "cr"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 admin-panel rounded-xl p-6 space-y-3">
              <h2 className="font-bold text-sm text-[#171717] pb-2 border-b border-[#E5E7EB]">
                {isKm ? "ផ្លូវកាត់គ្រប់គ្រងក្រេឌីត" : "Quick Credit Actions"}
              </h2>
              {[
                { href: "/admin/credit-management/adjust", label: isKm ? "ផ្ដល់ ឬកាត់ក្រេឌីតអ្នកប្រើ" : "Grant / Deduct User Credits", Icon: Coins },
                { href: "/admin/credit-management/ledger", label: isKm ? "មើលប្រវត្តិប្រតិបត្តិការក្រេឌីត" : "View Transactions Ledger", Icon: History },
                { href: "/admin/credit-management/pricing", label: isKm ? "កំណត់តម្លៃក្រេឌីតតាម Tool" : "Configure Tool Credit Pricing", Icon: Sliders },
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
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#737373]" />
                </Link>
              ))}
            </section>
          </div>
        )}

        {/* ADJUST FORM */}
        {section === "adjust" && (
          <form onSubmit={handleAdjustSubmit} className="admin-panel rounded-xl p-6 max-w-2xl space-y-4">
            <h2 className="font-bold text-sm text-[#171717] pb-3 border-b border-[#E5E7EB] flex items-center gap-2">
              <Coins className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "បន្ថែម ឬកាត់ក្រេឌីតគណនីអ្នកប្រើ" : "Grant or Deduct Customer Credits"}</span>
            </h2>

            <div>
              <label className="block text-xs font-medium text-[#737373] mb-1.5">{isKm ? "ជ្រើសគណនីអ្នកប្រើ" : "Select Customer"}</label>
              <AdminSelect
                value={selectedUserId}
                onChange={setSelectedUserId}
                placeholder={isKm ? "ជ្រើសគណនីអ្នកប្រើ" : "Select Customer"}
                ariaLabel={isKm ? "ជ្រើសគណនីអ្នកប្រើ" : "Select Customer"}
                options={users.map((u) => ({
                  value: u.id,
                  label: `${u.display_name || u.email} (${u.email}) — ${Number(u.credits_balance ?? u.credits ?? 0).toLocaleString()} ${isKm ? "ក្រេឌីត" : "cr"}`,
                }))}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#737373] mb-1.5">
                {isKm ? "ចំនួនក្រេឌីត (+ បន្ថែម, - កាត់ចេញ)" : "Amount (+ grant, - deduct)"}
              </label>
              <input
                type="number"
                required
                value={delta}
                onChange={(e) => setDelta(Number(e.target.value))}
                className="w-full h-10 rounded-lg admin-input px-3 text-sm"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[50, 100, 500, 1000, -50, -100].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setDelta(val)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                      delta === val
                        ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    {val > 0 ? `+${val}` : val}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#737373] mb-1.5">{isKm ? "មូលហេតុ" : "Reason"}</label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={isKm ? "ឧ. ផ្ដល់ក្រេឌីតសាកល្បងសម្រាប់ក្រុមការងារ..." : "e.g. Promotional grant or correction"}
                className="w-full h-10 rounded-lg admin-input px-3 text-xs"
              />
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                disabled={submitting || !selectedUserId}
                className="btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{submitting ? (isKm ? "កំពុងរក្សាទុក..." : "Applying...") : isKm ? "បញ្ជាក់ការកែក្រេឌីត" : "Apply Adjustment"}</span>
              </button>
            </div>
          </form>
        )}

        {/* LEDGER */}
        {section === "ledger" && (
          <section className="admin-panel rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                {(
                  [
                    { id: "all" as const, km: "ទាំងអស់", en: "All" },
                    { id: "credit" as const, km: "បន្ថែម (+)", en: "Grants (+)" },
                    { id: "debit" as const, km: "កាត់ (-)", en: "Spends (-)" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTxFilter(tab.id)}
                    className={`rounded-lg border px-2.5 py-1 transition ${
                      txFilter === tab.id
                        ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
                    }`}
                  >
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
                  placeholder={isKm ? "ស្វែងរកប្រតិបត្តិការ..." : "Search transactions..."}
                  className="w-full h-9 rounded-lg admin-input pl-8.5 pr-3 text-xs"
                />
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-8 text-center text-xs text-[#737373]">
                {isKm ? "មិនទាន់មានប្រតិបត្តិការក្រេឌីតទេ។" : "No credit transactions found."}
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto studio-scroll pr-0.5">
                {filteredLedger.map((tx, idx) => {
                  const pos = Number(tx.amount) >= 0;
                  return (
                    <div key={tx.id || idx} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`h-7 w-7 rounded-lg inline-flex items-center justify-center shrink-0 ${pos ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "bg-[var(--vc-subcard)] text-rose-500"}`}>
                          {pos ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-[#171717] truncate">{tx.description || tx.tx_type}</div>
                          <div className="text-[11px] text-[#737373] truncate">
                            {tx.user_email || tx.user_id} · {tx.created_at ? new Date(tx.created_at).toLocaleString() : ""}
                          </div>
                        </div>
                      </div>
                      <span className={`font-bold tabular-nums shrink-0 ${pos ? "text-[var(--vc-muted)]" : "text-rose-500"}`}>
                        {pos ? `+${tx.amount}` : tx.amount}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TOOL PRICING */}
        {section === "pricing" && (
          <section className="admin-panel rounded-xl p-6 space-y-4">
            <h2 className="font-bold text-sm text-[#171717] pb-3 border-b border-[#E5E7EB] flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "តម្លៃក្រេឌីតក្នុង ១ ការងារសម្រាប់ Tool ទាំង ៥" : "Credit Cost per Job (5 Production Tools)"}</span>
            </h2>

            <div className="space-y-2.5">
              {TOOL_PRICING_LIST.map((t) => (
                <div key={t.key} className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3">
                  <div className="text-xs font-bold text-[#171717]">{isKm ? t.km : t.en}</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={toolCosts[t.key] ?? 8}
                      onChange={(e) => setToolCosts((prev) => ({ ...prev, [t.key]: Number(e.target.value) }))}
                      className="w-24 h-8.5 rounded-lg admin-input px-2.5 text-xs text-right tabular-nums"
                    />
                    <span className="text-xs text-[#737373] w-12">{isKm ? "ក្រេឌីត" : "credits"}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                disabled={savingPricing || !cpConfig}
                onClick={() => void handleSavePricing()}
                className="btn-primary inline-flex h-9.5 items-center gap-1.5 rounded-lg px-5 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingPricing ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុកតម្លៃក្រេឌីត" : "Save Pricing"}</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
