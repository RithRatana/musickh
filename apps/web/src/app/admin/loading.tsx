import React from "react";

/**
 * Layout-matched dark loading skeleton for Admin Console routes.
 * Mirrors the exact 288px (w-72) sidebar, 56px header, and panel layout
 * so reloading any /admin/* page transitions smoothly with zero white flash or CLS.
 */
export default function AdminLoading() {
  return (
    <div data-admin-theme="dark" className="min-h-screen bg-[#080B1A] text-[#F5F3FF] flex">
      <aside className="hidden lg:flex w-72 flex-col border-r border-[#252D5C] bg-[#0D1126] p-3 gap-3 shrink-0">
        <div className="flex items-center justify-between pb-3 border-b border-[#252D5C]">
          <div className="h-7 w-32 rounded-lg skeleton-shimmer" />
          <div className="h-9 w-9 rounded-lg skeleton-shimmer" />
        </div>
        <div className="h-9 w-full rounded-lg skeleton-shimmer" />
        <div className="h-8 w-full rounded-lg skeleton-shimmer" />
        <div className="space-y-2 pt-1">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <div key={i} className="h-8 w-full rounded-lg skeleton-shimmer" />
          ))}
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-14 border-b border-[#252D5C] bg-[#0D1126] px-6 flex items-center justify-between">
          <div className="h-4 w-48 rounded skeleton-shimmer" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-36 rounded-lg skeleton-shimmer" />
            <div className="h-8 w-8 rounded-lg skeleton-shimmer" />
            <div className="h-8 w-8 rounded-lg skeleton-shimmer" />
            <div className="h-8 w-8 rounded-full skeleton-shimmer" />
          </div>
        </div>
        <div className="p-6 max-w-6xl w-full mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-3 w-40 rounded skeleton-shimmer" />
              <div className="h-7 w-64 rounded-lg skeleton-shimmer" />
            </div>
            <div className="h-8 w-28 rounded-lg skeleton-shimmer" />
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-xl border border-[#252D5C] bg-[#0B0F21] p-5 space-y-3">
                <div className="h-4 w-24 rounded skeleton-shimmer" />
                <div className="h-8 w-16 rounded skeleton-shimmer" />
                <div className="h-3 w-20 rounded skeleton-shimmer" />
              </div>
            ))}
          </div>
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="h-64 rounded-xl border border-[#252D5C] bg-[#0B0F21] p-6 space-y-3">
              <div className="h-5 w-40 rounded skeleton-shimmer" />
              <div className="h-10 w-full rounded-lg skeleton-shimmer" />
              <div className="h-10 w-full rounded-lg skeleton-shimmer" />
            </div>
            <div className="h-64 rounded-xl border border-[#252D5C] bg-[#0B0F21] p-6 space-y-3">
              <div className="h-5 w-44 rounded skeleton-shimmer" />
              <div className="h-10 w-full rounded-lg skeleton-shimmer" />
              <div className="h-10 w-full rounded-lg skeleton-shimmer" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
