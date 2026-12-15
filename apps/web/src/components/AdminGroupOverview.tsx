"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Cpu,
  CreditCard,
  LayoutGrid,
  Mic2,
  RefreshCw,
  Settings,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { ADMIN_SIDEBAR_GROUPS, getAdminGroupLabel, getAdminItemLabel } from "@/lib/admin-navigation";

export type AdminGroupOverviewKey = "music-ops" | "infrastructure" | "subscriptions" | "settings";

interface KpiItem {
  labelKm: string;
  labelEn: string;
  value: string | number;
  tone?: string;
}

export function AdminGroupOverview({ groupId }: { groupId: AdminGroupOverviewKey }) {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<KpiItem[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const resolvedGroupId =
    groupId === "subscriptions"
      ? "plans-subscriptions"
      : groupId === "settings"
        ? "system-config-dr"
        : groupId;
  const group = ADMIN_SIDEBAR_GROUPS.find((g) => g.id === resolvedGroupId);
  const SUBSCRIPTION_FALLBACK_ITEMS = [
    { id: "subscriptions-overview", label: "Overview", labelKm: "ទិដ្ឋភាពទូទៅ", href: "/admin/subscriptions", description: "Overview of subscription tiers and billing status (payments disabled until enabled)." },
    { id: "plans-pricing", label: "Plans & Pricing", labelKm: "គម្រោង និងតម្លៃ", href: "/admin/subscriptions/plans", description: "Configure monthly/annual plan features and pricing." },
    { id: "subscription-management", label: "Active Subscriptions", labelKm: "ការជាវសកម្ម", href: "/admin/subscriptions/manage", description: "Manage active customer subscriptions and renewals." },
    { id: "promotions-coupons", label: "Promotions & Coupons", labelKm: "ប្រូម៉ូសិន និងប័ណ្ណបញ្ចុះតម្លៃ", href: "/admin/subscriptions/promotions", description: "Create discount codes and promotional campaigns." },
  ];
  const rawItems = (group?.items || []).filter((item) => !item.id.endsWith("-overview"));
  const childItems =
    groupId === "subscriptions" && rawItems.length === 0 ? SUBSCRIPTION_FALLBACK_ITEMS : rawItems;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (groupId === "music-ops") {
        const [ov, vm] = await Promise.all([
          apiFetch<any>("/admin/overview").catch(() => null),
          apiFetch<{ items: any[] }>("/admin/voice-models").catch(() => ({ items: [] })),
        ]);
        const models = vm.items || [];
        setKpis([
          { labelKm: "គំរូសំឡេង RVC សរុប", labelEn: "Total Voice Models", value: models.length },
          { labelKm: "គំរូសកម្មលើ Studio", labelEn: "Active Voices", value: models.filter((m) => m.is_active).length, tone: "text-[var(--vc-muted)]" },
          { labelKm: "ការងារកំពុងរត់", labelEn: "Active Jobs", value: ov?.active_jobs ?? 0, tone: "text-[var(--vc-muted)]" },
          { labelKm: "ការងារបរាជ័យ", labelEn: "Failed Jobs", value: ov?.failed_jobs ?? 0, tone: "text-rose-500" },
        ]);
      } else if (groupId === "infrastructure") {
        const [ov, st] = await Promise.all([
          apiFetch<any>("/admin/overview").catch(() => null),
          apiFetch<any>("/admin/storage?page_size=1").catch(() => null),
        ]);
        const infra = ov?.infrastructure;
        const gpuOnline = Boolean(infra && !infra.is_mock_mode && infra.gpu_worker?.online);
        const mb = ((st?.total_bytes ?? 0) / (1024 * 1024)).toFixed(1);
        setKpis([
          { labelKm: "GPU Worker", labelEn: "GPU Worker", value: gpuOnline ? "Online" : isKm ? "មិនទាន់ភ្ជាប់" : "Offline", tone: gpuOnline ? "text-[var(--vc-muted)]" : "text-rose-500" },
          { labelKm: "Redis Queue", labelEn: "Redis Queue", value: infra?.redis_online ? "Online" : "Offline", tone: infra?.redis_online ? "text-[var(--vc-muted)]" : "text-rose-500" },
          { labelKm: "ទំហំផ្ទុកសរុប", labelEn: "Storage Used", value: `${mb} MB`, tone: "text-[var(--vc-muted)]" },
          { labelKm: "ប្រភេទ Storage", labelEn: "Storage Backend", value: (st?.storage_backend || "local").toUpperCase() },
        ]);
      } else if (groupId === "subscriptions") {
        const [pl, pay] = await Promise.all([
          apiFetch<{ plans: any[]; subscriptions: any[] }>("/admin/plans").catch(() => ({ plans: [], subscriptions: [] })),
          apiFetch<any>("/admin/payments").catch(() => null),
        ]);
        const activeSubs = (pl.subscriptions || []).filter((s) => s.status === "active").length;
        const txCount = (pay?.transactions || pay?.items || []).length;
        setKpis([
          { labelKm: "គម្រោងកញ្ចប់សរុប", labelEn: "Total Plans", value: (pl.plans || []).length },
          { labelKm: "ការជាវកំពុងសកម្ម", labelEn: "Active Subscriptions", value: activeSubs, tone: "text-[var(--vc-muted)]" },
          { labelKm: "ប្រតិបត្តិការទូទាត់", labelEn: "Transactions", value: txCount, tone: "text-[var(--vc-muted)]" },
          { labelKm: "ចំណូលសរុប", labelEn: "Verified Revenue", value: `$${Number(pay?.total_revenue_usd ?? 0).toFixed(2)}`, tone: "text-[var(--vc-muted)]" },
        ]);
      } else {
        const [ov, cp, au] = await Promise.all([
          apiFetch<any>("/admin/overview").catch(() => null),
          apiFetch<any>("/admin/control-plane/config").catch(() => null),
          apiFetch<{ items: any[] }>("/admin/audit-logs?page_size=20").catch(() => ({ items: [] })),
        ]);
        const maint = Boolean(cp?.config?.maintenance_mode);
        setKpis([
          { labelKm: "របៀបថែទាំប្រព័ន្ធ", labelEn: "Maintenance Mode", value: maint ? (isKm ? "បើក" : "ON") : (isKm ? "បិទ" : "OFF"), tone: maint ? "text-rose-500" : "text-[var(--vc-muted)]" },
          { labelKm: "Control Plane", labelEn: "Config Version", value: `v${cp?.version ?? 1}`, tone: "text-[var(--vc-muted)]" },
          { labelKm: "កំណត់ត្រាសុវត្ថិភាពថ្មីៗ", labelEn: "Recent Audit Events", value: (au.items || []).length },
          { labelKm: "អ្នកប្រើប្រាស់សរុប", labelEn: "Total Users", value: ov?.total_users ?? 0 },
        ]);
      }
    } finally {
      setLoading(false);
    }
  }, [groupId, isKm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const Icon =
    groupId === "music-ops"
      ? Mic2
      : groupId === "infrastructure"
      ? Cpu
      : groupId === "subscriptions"
      ? CreditCard
      : Settings;

  const groupTitle = group ? getAdminGroupLabel(group.id, group.label, isKm) : groupId;

  return (
    <AdminShell>
      <div key={refreshTick} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center shrink-0">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
                {groupTitle}
              </p>
              <h1 className="text-xl font-bold text-[#171717]">
                {isKm ? `ទិដ្ឋភាពទូទៅ — ${groupTitle}` : `${groupTitle} Overview`}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setRefreshTick((t) => t + 1);
              void loadData();
            }}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#171717] hover:bg-[#FAFAFA] transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
          </button>
        </div>

        {/* Sub-navigation Tabs for consolidated groups */}
        {groupId === "subscriptions" && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {SUBSCRIPTION_FALLBACK_ITEMS.map((item) => {
              const active = item.href === "/admin/subscriptions";
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                      : "border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:border-[var(--vc-border-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {isKm ? item.labelKm : item.label}
                </Link>
              );
            })}
          </div>
        )}

        {/* KPI Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((k) => (
            <div key={k.labelEn} className="admin-panel rounded-xl p-4">
              <div className="text-xs text-[#737373]">{isKm ? k.labelKm : k.labelEn}</div>
              <div className={`text-2xl font-extrabold mt-1.5 tabular-nums ${k.tone || "text-[#171717]"}`}>
                {k.value}
              </div>
            </div>
          ))}
        </div>

        {/* All Modules in this Group */}
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2 pb-3 border-b border-[#E5E7EB]">
            <LayoutGrid className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? "មុខងារគ្រប់គ្រងទាំងអស់ក្នុងផ្នែកនេះ" : "All Modules in this Section"} ({childItems.length})</span>
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {childItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex flex-col justify-between gap-2.5 hover:border-[var(--vc-border-hover)] transition group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-xs text-[#171717]">
                    {getAdminItemLabel(item.id, item.label, isKm)}
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[#737373] group-hover:text-[var(--vc-muted)] shrink-0 transition" />
                </div>
                <p className="text-[11px] text-[#737373] leading-relaxed">{item.description}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
