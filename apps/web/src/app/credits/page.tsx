"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, BarChart3, Coins, RefreshCw, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  StudioEmptyState,
  StudioErrorState,
  StudioLoadingState,
  StudioPageHeader,
} from "@/components/studio/StudioStateViews";
import { apiFetch } from "@/lib/api";
import { useI18n } from "@/i18n/I18nProvider";
import {
  fetchStudioRuntimeConfig,
  type StudioRuntimeConfig,
} from "@/lib/studio-runtime-config";

interface CreditTransaction {
  id: string;
  amount: number;
  transaction_type?: string;
  reason?: string;
  description?: string;
  created_at: string;
}

interface CreditsResponse {
  balance: number;
  transactions: CreditTransaction[];
}

interface HistoryJob {
  id: string;
  job_type?: string;
  status?: string;
  credits_cost?: number;
  created_at?: string;
}

export default function CreditsUsagePage() {
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [credits, setCredits] = useState<CreditsResponse | null>(null);
  const [jobs, setJobs] = useState<HistoryJob[]>([]);
  const [runtimeConfig, setRuntimeConfig] = useState<StudioRuntimeConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, jRes, rcRes] = await Promise.all([
        apiFetch<CreditsResponse>("/users/credits"),
        apiFetch<{ items?: HistoryJob[] }>("/jobs/history?limit=100").catch(() => ({ items: [] })),
        fetchStudioRuntimeConfig().catch(() => null),
      ]);
      setCredits(cRes);
      setJobs(jRes.items || []);
      if (rcRes?.config) setRuntimeConfig(rcRes.config);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load credits");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const metrics = useMemo(() => {
    const txs = credits?.transactions || [];
    const txTotalSpent = txs
      .filter((tx) => tx.amount < 0)
      .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
    const now = new Date();
    const txMonthSpent = txs
      .filter((tx) => {
        if (tx.amount >= 0) return false;
        const d = new Date(tx.created_at);
        return d.getUTCFullYear() === now.getUTCFullYear() && d.getUTCMonth() === now.getUTCMonth();
      })
      .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);

    const byTool: Record<string, { count: number; credits: number }> = {};
    let jobTotalSpent = 0;
    let jobMonthSpent = 0;
    for (const j of jobs) {
      const key = j.job_type || "music";
      const cost = Number(j.credits_cost || 0);
      if (!byTool[key]) byTool[key] = { count: 0, credits: 0 };
      byTool[key].count += 1;
      byTool[key].credits += cost;
      jobTotalSpent += cost;
      if (j.created_at) {
        const d = new Date(j.created_at);
        if (d.getUTCFullYear() === now.getUTCFullYear() && d.getUTCMonth() === now.getUTCMonth()) {
          jobMonthSpent += cost;
        }
      }
    }

    const totalSpent = txTotalSpent > 0 ? txTotalSpent : jobTotalSpent;
    const monthSpent = txMonthSpent > 0 ? txMonthSpent : jobMonthSpent;

    return { totalSpent, monthSpent, byTool: Object.entries(byTool) };
  }, [credits, jobs]);

  return (
    <AppShell>
      <div className="w-full space-y-6">
        <StudioPageHeader
          eyebrow={isKm ? "គណនី និងក្រេឌីត" : "ACCOUNT & BILLING LEDGER"}
          title={isKm ? "ក្រេឌីត និងការប្រើប្រាស់" : "Credits & Usage"}
          description={
            isKm
              ? "សមតុល្យក្រេឌីត និងប្រវត្តិប្រតិបត្តិការទាំងអស់ត្រូវបានគណនា និងផ្ទៀងផ្ទាត់ដោយម៉ាស៊ីនមេ (Server-Side)។"
              : "All credit balances, deductions, and refunds are calculated and enforced server-side."
          }
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadData}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#252D5C] bg-[#121733] px-3 text-xs font-medium text-[#FAFAFA] hover:bg-[#192044] transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
              </button>
              <Link
                href="/ai-music-generator"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#B026FF] hover:bg-[#8A12D6] px-3.5 text-xs font-semibold text-white transition"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isKm ? "តន្ត្រី AI" : "AI Music"}</span>
              </Link>
            </div>
          }
        />

        {loading ? (
          <StudioLoadingState label={t("common.loading")} />
        ) : error ? (
          <StudioErrorState message={error} onRetry={loadData} />
        ) : (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-[#B026FF]/30 bg-[#121733] p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                  <span>{isKm ? "ក្រេឌីតដែលមាន" : "Available Credits"}</span>
                  <Coins className="h-4 w-4 text-[#B026FF]" />
                </div>
                <div className="text-3xl font-bold tabular-nums text-[#FAFAFA]">
                  {(credits?.balance ?? 0).toLocaleString()}
                </div>
                <p className="text-[11px] text-[#A1A1AA]">{t("common.credits")}</p>
              </div>

              <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                  <span>{isKm ? "ការប្រើប្រាស់ខែនេះ" : "Monthly Usage"}</span>
                  <BarChart3 className="h-4 w-4 text-[#D896FF]" />
                </div>
                <div className="text-3xl font-bold tabular-nums text-[#FAFAFA]">
                  {metrics.monthSpent.toLocaleString()}
                </div>
                <p className="text-[11px] text-[#A1A1AA]">{isKm ? "ក្រេឌីតបានប្រើក្នុងខែនេះ" : "Credits spent this month"}</p>
              </div>

              <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                  <span>{isKm ? "ក្រេឌីតបានប្រើសរុប" : "Total Used Credits"}</span>
                  <ArrowUpRight className="h-4 w-4 text-[#FF8CE8]" />
                </div>
                <div className="text-3xl font-bold tabular-nums text-[#FAFAFA]">
                  {metrics.totalSpent.toLocaleString()}
                </div>
                <p className="text-[11px] text-[#A1A1AA]">
                  {jobs.length} {isKm ? "ការងារក្នុងប្រវត្តិ" : "recorded jobs"}
                </p>
              </div>
            </div>

            {/* Usage by Tool */}
            {metrics.byTool.length > 0 && (
              <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-5 space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  {isKm ? "ការប្រើប្រាស់តាមឧបករណ៍" : "Usage by Tool"}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {metrics.byTool.map(([tool, info]) => (
                    <div key={tool} className="rounded-xl border border-[#252D5C] bg-[#0B0F21] p-3.5 space-y-1">
                      <div className="text-xs font-semibold uppercase tracking-wide text-[#D896FF]">{tool}</div>
                      <div className="text-lg font-bold tabular-nums text-[#FAFAFA]">
                        {info.credits.toLocaleString()} <span className="text-xs font-normal text-[#A1A1AA]">{t("common.credits")}</span>
                      </div>
                      <div className="text-[11px] text-[#A1A1AA]">
                        {info.count} {isKm ? "ដង" : "jobs"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Admin-Managed Credit Rates & Workspace Limits */}
            {runtimeConfig?.tools && (
              <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#FAFAFA]">
                    {isKm ? "តារាងអត្រាក្រេឌីត និងដែនកំណត់បច្ចុប្បន្ន" : "Current Studio Credit Rates & Limits"}
                  </h2>
                  <span className="text-[11px] text-[#A1A1AA]">
                    {isKm ? "ដែនកំណត់ការងារព្រមគ្នា៖" : "Max concurrent jobs:"}{" "}
                    <strong className="text-[#FAFAFA]">{runtimeConfig.max_concurrent_jobs}</strong> ·{" "}
                    {isKm ? "ឯកសារអតិបរមា៖" : "Max upload:"}{" "}
                    <strong className="text-[#FAFAFA]">{runtimeConfig.max_upload_mb} MB</strong>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {(
                    [
                      ["ai_music_generator", isKm ? "បង្កើតតន្ត្រី AI" : "AI Music Generator"],
                      ["instrumental_generator", isKm ? "បង្កើតភ្លេងសុទ្ធ" : "Instrumental Generator"],
                      ["lyrics_generator", isKm ? "ទំនុកច្រៀងទៅជាបទ" : "Lyrics to Song"],
                    ] as const
                  ).map(([key, label]) => {
                    const pol = runtimeConfig.tools[key];
                    if (!pol) return null;
                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-[#252D5C] bg-[#0B0F21] p-3.5 space-y-1"
                      >
                        <div className="text-xs font-semibold text-[#FAFAFA] truncate">{label}</div>
                        <div className="text-base font-bold tabular-nums text-[#D896FF]">
                          {pol.credit_cost} <span className="text-xs font-normal text-[#A1A1AA]">{t("common.credits")}</span>
                        </div>
                        <div className="text-[11px] text-[#A1A1AA]">
                          {isKm ? "រយៈពេលអតិបរមា៖" : "Max duration:"} {pol.max_duration_seconds}s
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Immutable Transaction Ledger */}
            <div className="rounded-xl border border-[#252D5C] bg-[#121733] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#252D5C] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#FAFAFA]">
                  {isKm ? "ប្រវត្តិប្រតិបត្តិការក្រេឌីត" : "Credit Transaction History"}
                </h2>
                <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                  {(credits?.transactions || []).length} {isKm ? "ប្រតិបត្តិការ" : "records"}
                </span>
              </div>

              {!credits?.transactions?.length ? (
                <div className="p-6">
                  <StudioEmptyState
                    title={isKm ? "មិនទាន់មានប្រតិបត្តិការក្រេឌីតទេ" : "No credit transactions yet"}
                    description={
                      isKm
                        ? "នៅពេលអ្នកបង្កើតតន្ត្រី ឬដំណើរការអូឌីយ៉ូ ប្រតិបត្តិការក្រេឌីតនឹងបង្ហាញនៅទីនេះ។"
                        : "Credit grants, generation deductions, and refunds will appear here."
                    }
                  />
                </div>
              ) : (
                <div className="divide-y divide-[#252D5C]">
                  {credits.transactions.map((tx) => {
                    const isPositive = tx.amount >= 0;
                    return (
                      <div key={tx.id} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#192044]/60 transition">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isPositive
                                ? "bg-[#B026FF]/15 text-[#D896FF]"
                                : "bg-[#FF2BD6]/15 text-[#FF8CE8]"
                            }`}
                          >
                            {isPositive ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#FAFAFA] truncate">
                              {tx.reason || tx.description || tx.transaction_type || "Credit adjustment"}
                            </div>
                            <div className="text-[11px] text-[#A1A1AA]">
                              {new Date(tx.created_at).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-sm font-bold tabular-nums shrink-0 ${
                            isPositive ? "text-[#D896FF]" : "text-[#FF8CE8]"
                          }`}
                        >
                          {isPositive ? `+${tx.amount}` : tx.amount}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
