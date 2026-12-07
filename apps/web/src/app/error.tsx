"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { locale } = useI18n();
  const isKm = locale === "km";

  useEffect(() => {
    console.error("Application error boundary caught:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] px-6 py-16">
      <div className="studio-panel max-w-lg w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 sm:p-10 text-center space-y-6">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
          <AlertTriangle className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            {isKm ? "មានបញ្ហាបច្ចេកទេស" : "Something Went Wrong"}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {isKm ? "មិនអាចផ្ទុកទំព័រនេះបានទេ" : "Unable to load this page"}
          </h1>
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            {isKm
              ? "សូមសាកល្បងផ្ទុកឡើងវិញម្ដងទៀត ឬត្រឡប់ទៅទំព័រដើម។"
              : "Please try reloading this section or return to the homepage."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="btn-primary inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            {isKm ? "សាកល្បងម្ដងទៀត" : "Try Again"}
          </button>
          <Link
            href="/"
            className="btn-secondary inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium"
          >
            <Home className="h-4 w-4" />
            {isKm ? "ត្រឡប់ទៅទំព័រដើម" : "Back to Home"}
          </Link>
        </div>
      </div>
    </div>
  );
}
