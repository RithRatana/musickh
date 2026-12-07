import React from "react";

/**
 * Theme-aware layout-matched loading skeleton for public & Studio routes.
 * Reserves exact navbar (64px) and hero/card dimensions to eliminate CLS and dark-mode flash.
 */
export default function PublicLoading() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#09090B]">
      <div className="h-16 border-b border-[#E5E7EB] dark:border-[#27272A] px-6 flex items-center justify-between max-w-7xl mx-auto">
        <div className="h-8 w-32 rounded-lg skeleton-shimmer" />
        <div className="hidden md:flex items-center gap-4">
          <div className="h-4 w-16 rounded skeleton-shimmer" />
          <div className="h-4 w-16 rounded skeleton-shimmer" />
          <div className="h-4 w-16 rounded skeleton-shimmer" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-16 rounded-lg skeleton-shimmer" />
          <div className="h-8 w-24 rounded-lg skeleton-shimmer" />
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-6 py-16 space-y-10">
        <div className="max-w-2xl mx-auto text-center space-y-4">
          <div className="h-6 w-44 rounded-full mx-auto skeleton-shimmer" />
          <div className="h-12 w-full rounded-xl skeleton-shimmer" />
          <div className="h-5 w-4/5 mx-auto rounded-lg skeleton-shimmer" />
          <div className="flex justify-center gap-3 pt-2">
            <div className="h-11 w-40 rounded-xl skeleton-shimmer" />
            <div className="h-11 w-36 rounded-xl skeleton-shimmer" />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border border-[#E5E7EB] dark:border-[#27272A] p-6 space-y-3 bg-white dark:bg-[#111115]">
              <div className="h-10 w-10 rounded-xl skeleton-shimmer" />
              <div className="h-5 w-2/3 rounded skeleton-shimmer" />
              <div className="h-4 w-full rounded skeleton-shimmer" />
              <div className="h-4 w-4/5 rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
