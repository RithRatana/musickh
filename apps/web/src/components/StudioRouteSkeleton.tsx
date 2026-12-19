import React from "react";

/**
 * Lightweight instant-response loading skeleton for Studio route transitions (<50ms).
 * Renders inside AppShell so the sidebar and topbar remain mounted and steady.
 */
export function StudioRouteSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-busy="true" aria-label="Loading Studio workspace">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-6 w-48 rounded-lg bg-[#161C3D]" />
          <div className="h-3.5 w-72 rounded-md bg-[#121733]" />
        </div>
        <div className="h-9 w-28 rounded-lg bg-[#161C3D]" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-2xl border border-[#252D5C]/60 bg-[#0F142C] p-5 space-y-4">
          <div className="h-4 w-32 rounded bg-[#1A2147]" />
          <div className="h-24 w-full rounded-xl bg-[#151B3A]" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-10 rounded-xl bg-[#151B3A]" />
            <div className="h-10 rounded-xl bg-[#151B3A]" />
          </div>
          <div className="h-11 w-full rounded-xl bg-[#241B4B]" />
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-[#252D5C]/60 bg-[#0F142C] p-5 space-y-3">
          <div className="h-4 w-40 rounded bg-[#1A2147]" />
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-14 w-full rounded-xl bg-[#151B3A]" />
          ))}
        </div>
      </div>
    </div>
  );
}
