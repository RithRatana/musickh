"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart3,
  CreditCard,
  Flag,
  HardDrive,
  Layers,
  Plus,
  Receipt,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { AdminSelect } from "@/components/AdminSelect";

interface ModuleProps {
  isKm: boolean;
  onRefresh: () => void;
  pushToast: (msg: string, type?: "success" | "error" | "info") => void;
}

export function AdminPlansModule({
  plans,
  subscriptions,
  isKm,
  onRefresh,
  pushToast,
}: ModuleProps & { plans: any[]; subscriptions: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [monthlyCredits, setMonthlyCredits] = useState(500);
  const [priceUsd, setPriceUsd] = useState(9.99);
  const [maxConcurrent, setMaxConcurrent] = useState(2);

  useEffect(() => {
    if (!showCreate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowCreate(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreate]);

  const createPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/settings/admin_subscription_plans", {
        method: "PUT",
        body: JSON.stringify({
          value_json: { name, slug, monthly_credits: monthlyCredits, price_usd: priceUsd, max_concurrent_jobs: maxConcurrent },
        }),
      });
      pushToast(isKm ? "បានបង្កើតកញ្ចប់ថ្មី" : "Subscription plan created!", "success");
      setName("");
      setSlug("");
      setShowCreate(false);
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Failed to create plan", "error");
    }
  };

  const togglePlan = async (id: string) => {
    try {
      await apiFetch("/admin/settings/admin_subscription_plans", {
        method: "PUT",
        body: JSON.stringify({ value_json: { toggle_plan_id: id } }),
      });
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Toggle failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <section className="admin-panel rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
            <CreditCard className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? "កញ្ចប់សេវាកម្ម (Plans)" : "Subscription Plans"}</span>
            <span className="text-xs font-normal text-[#737373] tabular-nums">({plans.length})</span>
          </h2>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isKm ? "បន្ថែមកញ្ចប់" : "Add Plan"}</span>
          </button>
        </div>

        {showCreate && (
          <div
            className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowCreate(false);
            }}
          >
            <form
              role="dialog"
              aria-modal="true"
              aria-label={isKm ? "បន្ថែមកញ្ចប់សេវាកម្មថ្មី" : "Add Subscription Plan"}
              onSubmit={createPlan}
              className="modal-panel admin-panel w-full max-w-2xl rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 space-y-3.5 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <h3 className="font-bold text-sm text-[#ededed] flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[#a1a1aa]" />
                  <span>{isKm ? "បន្ថែមកញ្ចប់សេវាកម្មថ្មី" : "Add Subscription Plan"}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  aria-label={isKm ? "បិទ" : "Close"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ឈ្មោះកញ្ចប់" : "Plan Name"}</label>
                  <input type="text" required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={isKm ? "ឧ. Pro Monthly" : "Plan Name"} className="w-full rounded-lg admin-input px-3 py-2 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">Slug</label>
                  <input type="text" required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="pro-monthly" className="w-full rounded-lg admin-input px-3 py-2 text-xs font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ក្រេឌីតប្រចាំខែ" : "Monthly Credits"}</label>
                  <input type="number" min={0} value={monthlyCredits} onChange={(e) => setMonthlyCredits(Number(e.target.value))} className="w-full rounded-lg admin-input px-3 py-2 text-xs tabular-nums" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "តម្លៃ (USD/ខែ)" : "Price (USD/mo)"}</label>
                  <input type="number" min={0} step="0.01" value={priceUsd} onChange={(e) => setPriceUsd(Number(e.target.value))} className="w-full rounded-lg admin-input px-3 py-2 text-xs tabular-nums" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ការងារដំណើរការព្រមគ្នាអតិបរមា" : "Max Concurrent Jobs"}</label>
                  <input type="number" min={1} max={50} value={maxConcurrent} onChange={(e) => setMaxConcurrent(Number(e.target.value))} className="w-full rounded-lg admin-input px-3 py-2 text-xs tabular-nums" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
                <button type="button" onClick={() => setShowCreate(false)} className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0f0f10] px-4 text-xs font-semibold text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white">
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ededed] px-4 text-xs font-semibold text-[#000000] transition hover:bg-white">
                  <Plus className="h-3.5 w-3.5" /> {isKm ? "បន្ថែមកញ្ចប់" : "Add Plan"}
                </button>
              </div>
            </form>
          </div>
        )}

        {plans.length === 0 ? (
          <p className="text-sm text-[#737373]">{isKm ? "មិនទាន់មានកញ្ចប់សេវាកម្មនៅឡើយទេ។" : "No plans configured yet."}</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {plans.map((p) => (
              <div key={p.id} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#171717]">{p.name}</span>
                    <span className="font-bold text-sm text-[var(--vc-muted)] tabular-nums">${Number(p.price_usd).toFixed(2)}/mo</span>
                  </div>
                  <div className="font-mono text-[11px] text-[#737373] mt-0.5">{p.slug}</div>
                  <div className="text-xs text-[#525252] mt-2">
                    {p.monthly_credits.toLocaleString()} credits/mo • Max {p.max_concurrent_jobs} concurrent jobs
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => togglePlan(p.id)}
                  className={`self-start rounded-lg border px-3 py-1 text-xs font-semibold ${
                    p.is_active ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" : "bg-white border-[#E5E7EB] text-[#737373]"
                  }`}
                >
                  {p.is_active ? "Active" : "Disabled"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="admin-panel rounded-xl p-6 space-y-3">
        <h3 className="font-bold text-sm text-[#171717]">
          {isKm ? "ការជាវរបស់អ្នកប្រើប្រាស់ (Active Subscriptions)" : "User Subscriptions"} ({subscriptions.length})
        </h3>
        {subscriptions.length === 0 ? (
          <p className="text-xs text-[#737373]">{isKm ? "មិនទាន់មានការជាវនៅឡើយទេ។" : "No user subscriptions recorded yet."}</p>
        ) : (
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {subscriptions.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-[#171717]">{s.user_email}</span>
                  <span className="text-[#737373] ml-2">({s.plan_name})</span>
                </div>
                <span className="rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2 py-0.5 font-semibold text-[var(--vc-muted)] uppercase text-[10px]">
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AdminPaymentsModule({
  data,
  isKm,
}: {
  data: {
    configured_payment_providers: string[];
    payments: any[];
    credit_transactions: any[];
  } | null;
  isKm: boolean;
}) {
  const providers = data?.configured_payment_providers || [];
  const payments = data?.payments || [];
  const txs = data?.credit_transactions || [];

  return (
    <div className="space-y-6">
      <section className="admin-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
            <Receipt className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? "ប្រព័ន្ធទូទាត់ដែលបានភ្ជាប់" : "Configured Payment Providers"}</span>
          </h2>
          <p className="text-xs text-[#737373] mt-1">
            {providers.length === 0
              ? isKm
                ? "មិនទាន់មាន Payment Gateway ខាងក្រៅត្រូវបានភ្ជាប់ទេ (Phase 1 Trial — គ្រប់គ្រងក្រេឌីតដោយ Admin ផ្ទាល់)។"
                : "No external payment gateway is configured yet (Phase 1 Trial — manual admin credit ledger active)."
              : providers.join(", ")}
          </p>
        </div>
        <span className="rounded-lg bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-3 py-1 text-xs font-semibold text-[var(--vc-muted)]">
          {providers.length === 0 ? "0 External Gateways" : `${providers.length} Active`}
        </span>
      </section>

      <section className="admin-panel rounded-xl p-6 space-y-3">
        <h3 className="font-bold text-sm text-[#171717]">
          {isKm ? "ប្រវត្តិការទូទាត់ (Payments)" : "Payment Records"} ({payments.length})
        </h3>
        {payments.length === 0 ? (
          <p className="text-xs text-[#737373]">{isKm ? "មិនទាន់មានប្រតិបត្តិការទូទាត់ទេ។" : "No payment records yet."}</p>
        ) : (
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {payments.map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-[#171717]">{p.user_email}</span>
                  <span className="ml-2 text-[#737373]">{p.provider}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-[#171717] tabular-nums">
                    ${Number(p.amount_usd).toFixed(2)} {p.currency}
                  </span>
                  <span className="rounded-md bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 uppercase text-[10px] font-semibold">
                    {p.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="admin-panel rounded-xl p-6 space-y-3">
        <h3 className="font-bold text-sm text-[#171717]">
          {isKm ? "បញ្ជីប្រតិបត្តិការក្រេឌីត (Credit Ledger)" : "Credit Transactions Ledger"} ({txs.length})
        </h3>
        <div className="divide-y divide-[#E5E7EB] text-xs max-h-[380px] overflow-y-auto studio-scroll">
          {txs.map((t) => (
            <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="font-semibold text-[#171717]">{t.user_email}</span>
                <span className="ml-2 text-[#737373] truncate">{t.description}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                <span className={`font-bold ${t.amount >= 0 ? "text-[var(--vc-muted)]" : "text-rose-500"}`}>
                  {t.amount >= 0 ? `+${t.amount}` : t.amount}
                </span>
                <span className="text-[#737373]">Bal: {t.balance_after}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

const CORE_5_STUDIO_TOOLS = [
  { key: "ai_music_generator", km: "តន្ត្រី AI", en: "AI Music", route: "/ai-music" },
  { key: "lyrics_generator", km: "ទំនុកច្រៀង AI", en: "AI Lyrics", route: "/ai-lyrics" },
  { key: "voice_conversion", km: "ចម្រៀង Cover AI", en: "AI Song Cover", route: "/ai-song-cover" },
  { key: "vocal_separation", km: "បំបែកសំឡេងច្រៀង", en: "Stem Splitter", route: "/stem-splitter" },
] as const;

export function AdminToolsModule({
  tools,
  isKm,
  onRefresh,
  pushToast,
}: ModuleProps & { tools: any[] }) {
  const [cpConfig, setCpConfig] = useState<any | null>(null);
  const [savingToolKey, setSavingToolKey] = useState<string | null>(null);

  React.useEffect(() => {
    apiFetch<any>("/admin/control-plane/config")
      .then((res) => setCpConfig(res?.config || null))
      .catch(() => {});
  }, []);

  const setCoreToolStatus = async (toolKey: string, label: string, availability: "enabled" | "coming_soon" | "disabled") => {
    if (!cpConfig) return;
    setSavingToolKey(toolKey);
    try {
      const nextConfig = {
        ...cpConfig,
        tools: {
          ...(cpConfig.tools || {}),
          [toolKey]: {
            ...(cpConfig.tools?.[toolKey] || {}),
            availability,
            enabled: availability === "enabled",
            maintenance: availability === "disabled",
          },
        },
      };
      const res = await apiFetch<any>("/admin/control-plane/config", {
        method: "PUT",
        body: JSON.stringify({
          config: nextConfig,
          reason: `Admin set ${toolKey} to ${availability}`,
        }),
      });
      setCpConfig(res?.config || nextConfig);
      const statusText =
        availability === "enabled"
          ? isKm ? "សកម្ម" : "Active"
          : availability === "coming_soon"
          ? isKm ? "ឆាប់ៗនេះ" : "Coming Soon"
          : isKm ? "បានបិទ" : "Disabled";
      pushToast(`${label}: ${statusText}`, "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "កែប្រែបរាជ័យ" : "Update failed"), "error");
    } finally {
      setSavingToolKey(null);
    }
  };

  const toggleTool = async (tool: any) => {
    const nextEnabled = !tool.enabled;
    if (!nextEnabled && !window.confirm(`Put ${tool.name} into maintenance mode?`)) return;
    try {
      await apiFetch(`/admin/settings/studio_tool_${tool.slug}`, {
        method: "PUT",
        body: JSON.stringify({
          value_json: {
            enabled: nextEnabled,
            maintenance_message: nextEnabled ? null : "Temporarily under maintenance by administrator.",
          },
        }),
      });
      pushToast(`${tool.name}: ${nextEnabled ? "Enabled" : "Maintenance"}`, "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      {/* 5 Core Studio Tools — 1-Click Status Control (Active / Coming Soon / Disabled) */}
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
              <Layers className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "គ្រប់គ្រងឧបករណ៍ Studio ទាំង ៥" : "5 Core Studio Tools Control"}</span>
            </h2>
            <p className="text-xs text-[#737373] mt-0.5">
              {isKm
                ? "បើក ដាក់ឆាប់ៗនេះ ឬបិទឧបករណ៍នីមួយៗក្នុង ១ ចុច (បង្ហាញលើ Studio ភ្លាមៗ)"
                : "Set each Studio tool to Active, Coming Soon, or Disabled in 1 click (syncs immediately to Studio)"}
            </p>
          </div>
          <span className="rounded-md bg-[#FAFAFA] border border-[#E5E7EB] px-2.5 py-0.5 text-xs font-semibold text-[#737373]">
            5 {isKm ? "ឧបករណ៍" : "tools"}
          </span>
        </div>

        <div className="space-y-2.5">
          {CORE_5_STUDIO_TOOLS.map((item) => {
            const policy = cpConfig?.tools?.[item.key];
            const currentStatus: "enabled" | "coming_soon" | "disabled" =
              policy?.availability || (policy?.enabled ? "enabled" : "coming_soon");
            const isSaving = savingToolKey === item.key;
            return (
              <div
                key={item.key}
                className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#171717] truncate">
                    {isKm ? item.km : item.en}
                  </div>
                  <div className="font-mono text-[11px] text-[#737373] truncate">
                    {item.route} · {policy?.credit_cost ?? 10} {isKm ? "ក្រេឌីត" : "credits"}
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  {(
                    [
                      { val: "enabled" as const, km: "សកម្ម", en: "Active", activeCls: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]" },
                      { val: "coming_soon" as const, km: "ឆាប់ៗនេះ", en: "Coming Soon", activeCls: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500" },
                      { val: "disabled" as const, km: "បិទ", en: "Disabled", activeCls: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500" },
                    ] as const
                  ).map((opt) => {
                    const active = currentStatus === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        disabled={!cpConfig || isSaving}
                        onClick={() => void setCoreToolStatus(item.key, isKm ? item.km : item.en, opt.val)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                          active
                            ? opt.activeCls
                            : "border-[#E5E7EB] bg-white text-[#737373] hover:text-[#171717]"
                        }`}
                      >
                        {isKm ? opt.km : opt.en}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* All 10 Backend Tool Guards */}
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
            <Layers className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? "ឧបករណ៍ប្រព័ន្ធទាំងអស់ (Backend Guards)" : "All System Tool Guards"}</span>
          </h2>
          <span className="text-xs text-[#737373]">{tools.length} tools</span>
        </div>
        <div className="grid md:grid-cols-2 gap-3.5">
          {tools.map((t) => (
            <div key={t.slug} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold text-sm text-[#171717] truncate">{t.name}</div>
                <div className="font-mono text-[11px] text-[#737373] truncate">{t.route}</div>
                <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-semibold ${
                      t.provider_status === "live" || t.provider_status === "gpu_connected"
                        ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]"
                        : t.provider_status === "mock_dev"
                        ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]"
                        : "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500"
                    }`}
                  >
                    {t.provider_status}
                  </span>
                  <span className="text-[#737373] tabular-nums">Usage: {t.usage_count}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleTool(t)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold shrink-0 transition ${
                  t.enabled
                    ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)]"
                    : "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500 hover:bg-[var(--vc-subcard)]"
                }`}
              >
                {t.enabled ? (isKm ? "បើកដំណើរការ" : "Enabled") : isKm ? "ផ្អាកថែទាំ" : "Maintenance"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminStorageModule({
  storage,
  isKm,
  onRefresh,
  pushToast,
}: ModuleProps & { storage: any }) {
  const deleteAsset = async (asset: any) => {
    if (!window.confirm(`Soft-delete metadata for ${asset.filename}?`)) return;
    try {
      await apiFetch(`/admin/storage/${asset.asset_type}/${asset.id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបឯកសារចេញពីបញ្ជី" : "Asset marked deleted.", "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Delete failed", "error");
    }
  };

  const totalMb = storage ? (storage.total_bytes / (1024 * 1024)).toFixed(2) : "0.00";
  return (
    <section className="admin-panel rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
          <HardDrive className="h-4 w-4 text-[var(--vc-muted)]" />
          <span>{isKm ? "ផ្ទុកទិន្នន័យ និងមេឌៀ (Metadata Only)" : "Storage & Media Registry (Private Files Protected)"}</span>
        </h2>
        <div className="text-xs text-[#737373] tabular-nums">
          {storage?.storage_backend?.toUpperCase()} • {totalMb} MB ({storage?.uploaded_count || 0} uploads / {storage?.generated_count || 0} generated)
        </div>
      </div>

      {!storage || storage.items.length === 0 ? (
        <p className="text-xs text-[#737373]">{isKm ? "មិនទាន់មានឯកសារនៅឡើយទេ។" : "No media files stored yet."}</p>
      ) : (
        <div className="divide-y divide-[#E5E7EB] text-xs">
          {storage.items.map((a: any) => (
            <div key={`${a.asset_type}-${a.id}`} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-[#171717] truncate">{a.filename}</div>
                <div className="text-[#737373]">
                  {a.asset_type} • {a.role} • {a.mime_type} • {(a.size_bytes / 1024).toFixed(1)} KB
                </div>
              </div>
              <button
                type="button"
                onClick={() => deleteAsset(a)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 py-1 font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] shrink-0"
              >
                <Trash2 className="h-3 w-3" /> {isKm ? "លុប" : "Delete"}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AdminAnalyticsModule({ analytics, isKm }: { analytics: any; isKm: boolean }) {
  if (!analytics) return null;
  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="admin-panel rounded-xl p-5">
          <div className="text-xs text-[#737373]">{isKm ? "ក្រេឌីតសរុបដែលបានចែក" : "Lifetime Credits Issued"}</div>
          <div className="text-3xl font-extrabold text-[#171717] mt-2 tabular-nums">
            {analytics.credits_summary.lifetime_earned.toLocaleString()}
          </div>
        </div>
        <div className="admin-panel rounded-xl p-5">
          <div className="text-xs text-[#737373]">{isKm ? "ក្រេឌីតសរុបដែលបានប្រើ" : "Lifetime Credits Spent"}</div>
          <div className="text-3xl font-extrabold text-[var(--vc-muted)] mt-2 tabular-nums">
            {analytics.credits_summary.lifetime_spent.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <section className="admin-panel rounded-xl p-6 space-y-3">
          <h3 className="font-bold text-sm flex items-center gap-2 text-[#171717]">
            <BarChart3 className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? "ស្ថានភាពការងារតាមម៉ាស៊ីន AI" : "Jobs by Engine & Status"}</span>
          </h3>
          {(["music", "rvc", "separation"] as const).map((k) => (
            <div key={k} className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3 text-xs">
              <div className="font-bold uppercase text-[#171717] mb-1">{k}</div>
              <div className="text-[#525252] font-mono">
                {JSON.stringify(analytics.jobs_by_status[k] || {})}
              </div>
            </div>
          ))}
        </section>

        <section className="admin-panel rounded-xl p-6 space-y-3">
          <h3 className="font-bold text-sm text-[#171717]">
            {isKm ? "បទចម្រៀងតាមប្រភពឧបករណ៍" : "Library Tracks by Tool Source"}
          </h3>
          {Object.keys(analytics.songs_by_source || {}).length === 0 ? (
            <p className="text-xs text-[#737373]">No tracks recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {Object.entries(analytics.songs_by_source).map(([src, cnt]) => (
                <div key={src} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2">
                  <span className="font-mono text-[var(--vc-muted)]">{src}</span>
                  <span className="font-bold text-[#171717] tabular-nums">{String(cnt)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function AdminSupportModule({
  supportData,
  isKm,
  onRefresh,
  pushToast,
}: ModuleProps & { supportData: { abuse_reports: any[]; support_tickets: any[] } | null }) {
  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/admin/abuse-reports/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      pushToast(`Report marked ${status}`, "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  const abuse = supportData?.abuse_reports || [];
  const tickets = supportData?.support_tickets || [];

  return (
    <div className="space-y-6">
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
          <Flag className="h-4 w-4 text-[var(--vc-muted)]" />
          <span>{isKm ? "របាយការណ៍បំពានសិទ្ធិ (Abuse Reports)" : "Voice & Content Abuse Reports"} ({abuse.length})</span>
        </h2>
        {abuse.length === 0 ? (
          <p className="text-xs text-[#737373]">{isKm ? "មិនមានរបាយការណ៍បំពានទេ។" : "No abuse reports submitted."}</p>
        ) : (
          <div className="space-y-2.5 text-xs">
            {abuse.map((r) => (
              <div key={r.id} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="font-bold text-[#171717]">{r.reason}</div>
                  <div className="text-[#525252]">{r.details}</div>
                  <div className="text-[11px] text-[#737373]">{new Date(r.created_at).toLocaleString()}</div>
                </div>
                <AdminSelect
                  value={r.status}
                  onChange={(next) => void updateStatus(r.id, next)}
                  size="sm"
                  className="w-36"
                  ariaLabel="Report Status"
                  options={[
                    { value: "open", label: "Open", dot: "bg-[var(--vc-text)]" },
                    { value: "investigating", label: "Investigating", dot: "bg-[var(--vc-text)]" },
                    { value: "resolved", label: "Resolved", dot: "bg-[var(--vc-text)]" },
                    { value: "dismissed", label: "Dismissed", dot: "bg-zinc-400" },
                  ]}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="admin-panel rounded-xl p-6 space-y-3">
        <h3 className="font-bold text-sm text-[#171717]">
          {isKm ? "សំណើជំនួយពីទំព័រ Contact Support" : "Contact Support Submissions"} ({tickets.length})
        </h3>
        {tickets.length === 0 ? (
          <p className="text-xs text-[#737373]">{isKm ? "មិនទាន់មានសំណើជំនួយទេ។" : "No support tickets submitted yet."}</p>
        ) : (
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {tickets.map((t) => (
              <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-[#171717] truncate">
                    {t.details?.subject || t.reference_id}
                  </div>
                  <div className="text-[#737373] truncate">
                    {t.details?.inquiry_type || "general"} • {t.details?.email || "redacted"}
                  </div>
                </div>
                <span className="text-[#737373] tabular-nums shrink-0">
                  {new Date(t.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
