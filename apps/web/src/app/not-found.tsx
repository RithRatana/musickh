"use client";

import Link from "next/link";
import { ArrowLeft, Compass, Home } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";

export default function NotFound() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] px-6 py-16">
      <div className="studio-panel max-w-lg w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 sm:p-10 text-center space-y-6">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-pink)]">
          <Compass className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-pink)]">
            404 · {isKm ? "រកមិនឃើញទំព័រ" : "Page Not Found"}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-balance text-[var(--text-primary)]">
            {isKm ? "រកមិនឃើញទំព័រដែលអ្នកកំពុងស្វែងរកទេ" : "We couldn't find that page"}
          </h1>
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            {isKm
              ? "តំណភ្ជាប់នេះអាចត្រូវបានផ្លាស់ប្តូរ លុបចោល ឬវាយអាសយដ្ឋានមិនត្រឹមត្រូវ។"
              : "The link may have moved, been removed, or the address might be mistyped."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="btn-primary inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold"
          >
            <Home className="h-4 w-4" />
            {isKm ? "ត្រឡប់ទៅទំព័រដើម" : "Back to Home"}
          </Link>
          <Link
            href="/ai-studio"
            className="btn-secondary inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            {isKm ? "ស្វែងយល់ឧបករណ៍ AI" : "Explore AI Tools"}
          </Link>
        </div>
      </div>
    </div>
  );
}
