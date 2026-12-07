"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CreditCard, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { apiFetch } from "@/lib/api";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

interface PublicPlan {
  id: string;
  name: string;
  slug: string;
  monthly_credits: number;
  price_usd: number;
  max_concurrent_jobs: number;
  features?: Record<string, unknown>;
}

const FALLBACK_PLANS: PublicPlan[] = [
  {
    id: "free",
    name: "Free Starter",
    slug: "free",
    monthly_credits: 30,
    price_usd: 0,
    max_concurrent_jobs: 1,
    features: {
      quality: "Standard MP3 / WAV",
      voice_models: "Public authorized voices",
      commercial_use: false,
      priority_queue: false,
    },
  },
  {
    id: "creator",
    name: "Creator Pro",
    slug: "creator",
    monthly_credits: 300,
    price_usd: 12,
    max_concurrent_jobs: 3,
    features: {
      quality: "Lossless WAV + Stems",
      voice_models: "All authorized RVC & Khmer voices",
      commercial_use: true,
      priority_queue: true,
    },
  },
  {
    id: "studio",
    name: "Studio Enterprise",
    slug: "studio",
    monthly_credits: 1200,
    price_usd: 39,
    max_concurrent_jobs: 8,
    features: {
      quality: "24-bit Master WAV + Multi-Stem",
      voice_models: "Custom authorized voice slots",
      commercial_use: true,
      priority_queue: true,
    },
  },
];

export function PricingView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioRegisterHref = useStudioHref("/register");
  const studioSubscriptionHref = useStudioHref("/subscription");

  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [plans, setPlans] = useState<PublicPlan[]>(FALLBACK_PLANS);
  const [liveLoaded, setLiveLoaded] = useState(false);
  const [pricingEnabled, setPricingEnabled] = useState<boolean>(false);
  const [checkingFlag, setCheckingFlag] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    apiFetch<{ enabled?: boolean; plans?: PublicPlan[] }>("/public/plans")
      .then((res) => {
        if (!active) return;
        const enabled = Boolean(res?.enabled);
        setPricingEnabled(enabled);
        if (enabled && Array.isArray(res?.plans) && res.plans.length > 0) {
          setPlans(res.plans);
          setLiveLoaded(true);
        }
      })
      .catch(() => {
        if (active) setPricingEnabled(false);
      })
      .finally(() => {
        if (active) setCheckingFlag(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const formatPrice = (monthlyUsd: number) => {
    if (monthlyUsd <= 0) return "$0";
    const effective = billingCycle === "yearly" ? Math.round(monthlyUsd * 0.8 * 100) / 100 : monthlyUsd;
    return `$${Number.isInteger(effective) ? effective : effective.toFixed(2)}`;
  };

  const pricingFaqs = [
    {
      q: isKm ? "តើក្រេឌីតដំណើរការយ៉ាងដូចម្តេច?" : "How do monthly credits work?",
      a: isKm
        ? "រាល់ការបង្កើតតន្ត្រី AI, ការបម្លែងសំឡេង RVC ឬការបំបែកសំឡេងប្រើប្រាស់ក្រេឌីតទៅតាមប្រវែង និងម៉ូដែល។ ប្រសិនបើការងារបរាជ័យ ប្រព័ន្ធនឹងបង្វិលក្រេឌីតជូនវិញដោយស្វ័យប្រវត្តិ។"
        : "Each AI music generation, authorized RVC voice conversion, or stem separation uses credits based on model and duration. Failed jobs are automatically refunded.",
    },
    {
      q: isKm ? "តើខ្ញុំអាចសាកល្បងដោយឥតគិតថ្លៃបានទេ?" : "Can I start for free without a credit card?",
      a: isKm
        ? "បាន។ កញ្ចប់ Free Starter អនុញ្ញាតឱ្យអ្នកបង្កើតគណនី និងសាកល្បងឧបករណ៍ MusicKH AI Studio ដោយមិនចាំបាច់ភ្ជាប់កាតធនាគារឡើយ។"
        : "Yes. The Free Starter tier lets you sign up and test MusicKH AI Studio workflows with zero payment card required.",
    },
    {
      q: isKm ? "តើខ្ញុំអាចប្តូរ ឬបោះបង់កញ្ចប់ពេលណាក៏បានទេ?" : "Can I upgrade or cancel anytime?",
      a: isKm
        ? "បាន។ អ្នកអាចគ្រប់គ្រងកញ្ចប់ជាវ វិក្កយបត្រ និងប្រវត្តិក្រេឌីតដោយផ្ទាល់នៅក្នុង Studio គ្រប់ពេលវេលា។"
        : "Yes. You can manage your subscription tier, billing history, and credit ledger directly inside MusicKH AI Studio at any time.",
    },
  ];

  if (!checkingFlag && !pricingEnabled) {
    return (
      <PublicPageShell>
        <section className="section-enter mx-auto max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-14 text-center sm:px-10 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400">
            <CreditCard className="h-3.5 w-3.5" />
            {isKm ? "បិទជាបណ្តោះអាសន្ន" : "Temporarily Paused"}
          </div>
          <h1 className="fluid-h2 font-bold text-[var(--text-primary)]">
            {isKm ? "មុខងារតម្លៃ និងកញ្ចប់សេវាកម្មត្រូវបានបិទសិន" : "Pricing & Plans are currently disabled"}
          </h1>
          <p className="mx-auto max-w-xl text-sm leading-7 text-[var(--text-secondary)]">
            {isKm
              ? "អ្នកគ្រប់គ្រងប្រព័ន្ធបានបិទទំព័រតម្លៃជាបណ្តោះអាសន្ន។ អ្នកអាចចូលទៅស្វែងយល់ និងសាកល្បងឧបករណ៍ MusicKH AI Studio បានភ្លាមៗ។"
              : "Public pricing is currently paused by the platform administrator. You can still explore MusicKH AI tools and open Studio."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/" className="btn-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold">
              {isKm ? "ត្រឡប់ទៅទំព័រដើម" : "Back to Home"}
            </Link>
            <Link href={studioRegisterHref} className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold">
              {isKm ? "បើក MusicKH AI Studio" : "Open MusicKH AI Studio"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </PublicPageShell>
    );
  }

  return (
    <PublicPageShell>
      {/* Hero Header */}
      <section className="section-enter rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-12 text-center sm:px-10 lg:py-16">
        <div className="inline-flex items-center gap-2 rounded-md border border-[#EC168C]/30 bg-[#EC168C]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EC168C]">
          <CreditCard className="h-3.5 w-3.5" />
          {isKm ? "តម្លៃ និងកញ្ចប់សេវាកម្ម" : "Transparent Pricing"}
        </div>

        <h1 className="fluid-hero-title mx-auto mt-4 max-w-3xl font-bold text-[var(--text-primary)]">
          {isKm
            ? "ជ្រើសរើសកញ្ចប់ដែលសមស្របសម្រាប់ការបង្កើតតន្ត្រីរបស់អ្នក"
            : "Simple plans built for Khmer & AI music creators"}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
          {isKm
            ? "ចាប់ផ្ដើមដោយឥតគិតថ្លៃ ហើយដំឡើងកញ្ចប់នៅពេលអ្នកត្រូវការក្រេឌីតច្រើនជាងមុន ជួរការងារលឿន និងសិទ្ធិប្រើប្រាស់ពាណិជ្ជកម្ម។"
            : "Start free and upgrade when you need higher monthly credits, priority GPU queues, lossless stems, and commercial rights."}
        </p>

        {/* Billing Cycle Toggle */}
        <div className="mt-7 inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
          <button
            type="button"
            onClick={() => setBillingCycle("monthly")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              billingCycle === "monthly"
                ? "bg-[#EC168C] text-white shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {isKm ? "បង់ប្រចាំខែ" : "Monthly"}
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("yearly")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              billingCycle === "yearly"
                ? "bg-[#EC168C] text-white shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span>{isKm ? "បង់ប្រចាំឆ្នាំ" : "Yearly"}</span>
            <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
              -20%
            </span>
          </button>
        </div>

        {liveLoaded && (
          <p className="mt-3 text-[11px] text-[var(--text-muted)]">
            {isKm ? "● កញ្ចប់សេវាកម្មត្រូវបានធ្វើសមកាលកម្មផ្ទាល់ពីប្រព័ន្ធ Admin" : "● Plans synced live from MusicKH AI platform catalog"}
          </p>
        )}
      </section>

      {/* Plan Cards */}
      <section className="cascade-drop grid gap-5 md:grid-cols-3">
        {plans.map((plan, idx) => {
          const isPopular =
            plan.slug.toLowerCase().includes("pro") ||
            plan.slug.toLowerCase().includes("creator") ||
            (plans.length >= 3 && idx === 1);
          const isFree = plan.price_usd <= 0;
          const featuresObj = plan.features || {};
          const bullets = [
            isKm
              ? `${plan.monthly_credits.toLocaleString()} ក្រេឌីត / ខែ`
              : `${plan.monthly_credits.toLocaleString()} monthly AI credits`,
            isKm
              ? `រត់ការងារព្រមគ្នាបាន ${plan.max_concurrent_jobs}`
              : `Up to ${plan.max_concurrent_jobs} concurrent AI job${plan.max_concurrent_jobs > 1 ? "s" : ""}`,
            typeof featuresObj.quality === "string"
              ? featuresObj.quality
              : isFree
                ? isKm ? "គុណភាពសំឡេងស្តង់ដា MP3 / WAV" : "Standard MP3 / WAV exports"
                : isKm ? "គុណភាពខ្ពស់ WAV + បំបែក Stems" : "Lossless WAV + Stem separation",
            Boolean(featuresObj.priority_queue) || !isFree
              ? isKm ? "ជួររង់ចាំ GPU អាទិភាព" : "Priority GPU processing queue"
              : isKm ? "ជួររង់ចាំស្តង់ដា" : "Standard processing queue",
            Boolean(featuresObj.commercial_use) || !isFree
              ? isKm ? "សិទ្ធិប្រើប្រាស់សម្រាប់ពាណិជ្ជកម្ម" : "Commercial usage license included"
              : isKm ? "សម្រាប់ការសាកល្បងផ្ទាល់ខ្លួន" : "Personal & evaluation use",
          ];

          return (
            <article
              key={plan.id}
              className={`studio-panel relative flex h-full flex-col rounded-xl p-6 transition ${
                isPopular ? "border-[#EC168C]/60 ring-1 ring-[#EC168C]/30" : ""
              }`}
            >
              {isPopular && (
                <span className="absolute -top-3 right-5 inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-[#EC168C] to-[#00B8CC] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                  <Sparkles className="h-3 w-3" />
                  {isKm ? "ពេញនិយម" : "Most Popular"}
                </span>
              )}

              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">{plan.name}</h2>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] tabular-nums">
                    {formatPrice(plan.price_usd)}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {isKm ? "/ ខែ" : "/ month"}
                  </span>
                </div>
                {billingCycle === "yearly" && plan.price_usd > 0 && (
                  <p className="mt-1 text-[11px] text-emerald-400">
                    {isKm
                      ? `សន្សំ 20% ពេលបង់ប្រចាំឆ្នាំ ($${Math.round(plan.price_usd * 0.8 * 12)}/ឆ្នាំ)`
                      : `Save 20% billed annually ($${Math.round(plan.price_usd * 0.8 * 12)}/year)`}
                  </p>
                )}
              </div>

              <ul className="mt-6 flex-1 space-y-3 border-t border-[var(--border-subtle)] pt-5 text-xs text-[var(--text-secondary)]">
                {bullets.map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#EC168C]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 pt-2">
                <Link
                  href={isFree ? studioRegisterHref : studioSubscriptionHref}
                  className={`inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition ${
                    isPopular ? "btn-primary" : "btn-secondary"
                  }`}
                >
                  {isFree
                    ? isKm ? "ចាប់ផ្ដើមឥតគិតថ្លៃ" : "Start Free in Studio"
                    : isKm ? "ជ្រើសរើសកញ្ចប់នេះ" : "Continue in Studio"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </section>

      {/* Enterprise Guarantees */}
      <section className="cascade-drop grid gap-4 md:grid-cols-3">
        {[
          {
            icon: ShieldCheck,
            title: isKm ? "សុវត្ថិភាព និងការយល់ព្រមសំឡេង" : "Authorized Voice Safeguards",
            desc: isKm
              ? "គ្រប់ម៉ូដែលសំឡេង RVC និង TTS អនុវត្តតាមគោលការណ៍ការពារសិទ្ធិ និងការយល់ព្រមពីម្ចាស់សំឡេង។"
              : "Every RVC and voice workflow enforces strict consent, ownership verification, and audit logging.",
          },
          {
            icon: Zap,
            title: isKm ? "បង្វិលក្រេឌីតស្វ័យប្រវត្តិ" : "Automatic Failed-Job Refunds",
            desc: isKm
              ? "ប្រសិនបើការងារ AI បរាជ័យ ឬត្រូវបានបោះបង់ ក្រេឌីតនឹងត្រឡប់ចូលគណនីអ្នកវិញភ្លាមៗ។"
              : "If an AI generation or separation job fails or is cancelled, credits are automatically returned to your balance.",
          },
          {
            icon: Sparkles,
            title: isKm ? "បង្កើតឡើងសម្រាប់សិល្បករខ្មែរ" : "Built for Khmer & Global Creators",
            desc: isKm
              ? "គាំទ្រភាសាខ្មែរពេញលេញ ឧបករណ៍ Studio ទាំង ១០ និងការនាំចេញឯកសារអូឌីយ៉ូគុណភាពខ្ពស់។"
              : "Native Khmer & English UI, all 10 Studio audio tools, and clean export workflows in one workspace.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="studio-panel rounded-xl p-5 space-y-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[#EC168C]">
                <Icon className="h-4 w-4" />
              </span>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{item.title}</h3>
              <p className="text-xs leading-6 text-[var(--text-secondary)]">{item.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Pricing FAQ */}
      <section className="mx-auto max-w-4xl space-y-4">
        <h2 className="text-center text-xl font-bold text-[var(--text-primary)]">
          {isKm ? "សំណួរញឹកញាប់អំពីតម្លៃ" : "Pricing FAQ"}
        </h2>
        <div className="space-y-3">
          {pricingFaqs.map((faq) => (
            <details key={faq.q} className="studio-panel rounded-xl p-5">
              <summary className="cursor-pointer list-none text-sm font-semibold text-[var(--text-primary)]">
                {faq.q}
              </summary>
              <p className="mt-3 border-t border-[var(--border-subtle)] pt-3 text-xs leading-6 text-[var(--text-secondary)]">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </section>
    </PublicPageShell>
  );
}
