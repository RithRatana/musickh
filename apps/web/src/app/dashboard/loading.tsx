import React from "react";

/**
 * Layout-matched loading skeleton for User Studio workspace routes.
 * Mirrors the exact 240px sidebar, 56px top bar, and 2-column Studio layout.
 */
export default function StudioLoading() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      <aside className="hidden lg:flex w-60 flex-col border-r border-[#E5E7EB] bg-white p-3.5 gap-3 shrink-0">
        <div className="h-9 w-32 rounded-lg skeleton-shimmer" />
        <div className="space-y-2 pt-2">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-8 w-full rounded-lg skeleton-shimmer" />
          ))}
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-14 border-b border-[#E5E7EB] bg-white px-6 flex items-center justify-between">
          <div className="h-5 w-40 rounded skeleton-shimmer" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-24 rounded-lg skeleton-shimmer" />
            <div className="h-8 w-20 rounded-lg skeleton-shimmer" />
          </div>
        </div>
        <div className="p-6 max-w-6xl w-full mx-auto grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-4">
            <div className="h-6 w-36 rounded skeleton-shimmer" />
            <div className="h-10 w-full rounded-xl skeleton-shimmer" />
            <div className="h-32 w-full rounded-xl skeleton-shimmer" />
            <div className="h-11 w-full rounded-xl skeleton-shimmer" />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-xl border border-[#E5E7EB] bg-white p-4 skeleton-shimmer" />
              ))}
            </div>
            <div className="h-72 rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-3">
              <div className="h-5 w-40 rounded skeleton-shimmer" />
              <div className="h-14 w-full rounded-xl skeleton-shimmer" />
              <div className="h-14 w-full rounded-xl skeleton-shimmer" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
