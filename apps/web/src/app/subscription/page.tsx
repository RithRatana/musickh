"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Coins, CreditCard, ShieldCheck } from "lucide-react";
import { AppShell, type CurrentUser } from "@/components/AppShell";
import { StudioLoadingState, StudioPageHeader } from "@/components/studio/StudioStateViews";
import { apiFetch } from "@/lib/api";
import { useI18n } from "@/i18n/I18nProvider";
import type { StudioPlansResponse } from "@/lib/studio-runtime-config";

export default function SubscriptionPage() {
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [user, setUser] = useState<CurrentUser | null>(null);
  const [plansData, setPlansData] = useState<StudioPlansResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<CurrentUser>("/auth/me").catch(() => null),
      apiFetch<StudioPlansResponse>("/studio/plans").catch(() => null),
    ])
      .then(([u, p]) => {
        if (u) setUser(u);
        if (p) setPlansData(p);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <StudioPageHeader
          eyebrow={isKm ? "គម្រោងជាវ និងការទូទាត់" : "SUBSCRIPTION & BILLING"}
          title={isKm ? "គម្រោងជាវរបស់ខ្ញុំ" : "My Subscription"}
          description={
            isKm
              ? "ពិនិត្យស្ថានភាពគណនីបច្ចុប្បន្ន និងព័ត៌មានអំពីការទូទាត់។"
              : "Review your active workspace account status and billing availability."
          }
        />

        {loading ? (
          <StudioLoadingState label={t("common.loading")} />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#2B2B36] bg-[#18181F] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    {isKm ? "ស្ថានភាពគណនី" : "Account Tier"}
                  </span>
                  <ShieldCheck className="h-4 w-4 text-[#00B8CC]" />
                </div>
                <div className="text-xl font-bold text-[#FAFAFA]">
                  {plansData?.active_subscription?.plan_name
                    ? plansData.active_subscription.plan_name
                    : isKm
                      ? "គណនី Studio ស្តង់ដារ (ប្រើក្រេឌីត)"
                      : "Standard Credit-Based Studio Account"}
                </div>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  {isKm
                    ? "ការប្រើប្រាស់ឧបករណ៍ AI ត្រូវបានគ្រប់គ្រងដោយសមតុល្យក្រេឌីតនៅលើម៉ាស៊ីនមេ។"
                    : "AI generation and audio processing usage is metered via your server-verified credit balance."}
                </p>
              </div>

              <div className="rounded-xl border border-[#EC168C]/30 bg-[#18181F] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    {isKm ? "សមតុល្យក្រេឌីត" : "Current Credit Balance"}
                  </span>
                  <Coins className="h-4 w-4 text-[#F472B6]" />
                </div>
                <div className="text-3xl font-bold tabular-nums text-[#FAFAFA]">
                  {(user?.credits_balance ?? 0).toLocaleString()} {t("common.credits")}
                </div>
                <Link
                  href="/credits"
                  className="inline-flex text-xs font-semibold text-[#F472B6] hover:underline"
                >
                  {isKm ? "មើលប្រវត្តិក្រេឌីត និងការប្រើប្រាស់ →" : "View Credits & Usage Ledger →"}
                </Link>
              </div>
            </div>

            {/* Admin-Managed Active Subscription Plans Catalog */}
            {plansData && plansData.plans.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-[#FAFAFA]">
                  {isKm ? "គម្រោងជាវដែលកំណត់ដោយប្រព័ន្ធ" : "Available Platform Plans"}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {plansData.plans.map((plan) => {
                    const isCurrent = plansData.active_subscription?.plan_slug === plan.slug;
                    return (
                      <div
                        key={plan.id}
                        className={`rounded-xl border p-5 space-y-3 ${
                          isCurrent
                            ? "border-[#EC168C]/50 bg-[#EC168C]/10"
                            : "border-[#2B2B36] bg-[#18181F]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-base font-bold text-[#FAFAFA]">{plan.name}</div>
                          {isCurrent && (
                            <span className="rounded-md bg-[#EC168C]/20 border border-[#EC168C]/40 px-2 py-0.5 text-[10px] font-bold text-[#F472B6]">
                              {isKm ? "គម្រោងបច្ចុប្បន្ន" : "Current"}
                            </span>
                          )}
                        </div>
                        <div className="text-2xl font-bold text-[#FAFAFA] tabular-nums">
                          ${plan.price_usd.toFixed(2)}
                          <span className="text-xs font-normal text-[#A1A1AA]">
                            /{isKm ? "ខែ" : "mo"}
                          </span>
                        </div>
                        <div className="space-y-1 text-xs text-[#A1A1AA]">
                          <div>
                            • {plan.monthly_credits.toLocaleString()} {t("common.credits")} / {isKm ? "ខែ" : "month"}
                          </div>
                          <div>
                            • {isKm ? "ការងារដំណើរការព្រមគ្នា៖" : "Max concurrent jobs:"} {plan.max_concurrent_jobs}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-6 flex items-start gap-3.5">
              <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#FAFAFA] flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-amber-400" />
                  <span>
                    {isKm
                      ? "ប្រព័ន្ធទូទាត់ និងការជាវប្រចាំខែ៖ Not Configured"
                      : "Payment Gateway & Self-Serve Billing: Not Configured"}
                  </span>
                </h2>
                <p className="text-xs text-amber-100/80 leading-relaxed">
                  {isKm
                    ? "មិនទាន់មានការភ្ជាប់ប្រព័ន្ធទូទាត់ប្រាក់ (Stripe/KHQR) ឬការកាត់ប្រាក់ដោយស្វ័យប្រវត្តិនៅឡើយទេ។ សម្រាប់ការបន្ថែមក្រេឌីត ឬសំណួរអំពីគម្រោង សូមទាក់ទងក្រុមជំនួយ។"
                    : "Automated payment checkout, renewal billing, and self-serve plan upgrades are not configured in this environment. No payment method is stored. Contact Support for credit or plan inquiries."}
                </p>
                <div className="pt-2">
                  <Link
                    href="/support"
                    className="inline-flex h-8.5 items-center rounded-lg border border-amber-400/35 bg-amber-500/15 px-3.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition"
                  >
                    {isKm ? "ទាក់ទងជំនួយ" : "Contact Support"}
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
