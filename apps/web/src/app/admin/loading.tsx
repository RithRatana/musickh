import React from "react";

/**
 * Layout-matched loading skeleton for Admin Console routes.
 * Respects html[data-admin-theme-pref] so Dark and Light modes never flash on reload.
 */
export default function AdminLoading() {
  return (
    <div className="admin-loading-shell min-h-screen flex">
      <aside className="admin-loading-sidebar hidden lg:flex w-72 flex-col border-r p-3 gap-3 shrink-0">
        <div className="admin-loading-divider h-[50px] flex items-center justify-between pb-3 border-b px-1">
          <div className="h-8 w-36 rounded-lg skeleton-shimmer" />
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
        <div className="admin-loading-header h-14 border-b px-6 flex items-center justify-between">
          <div className="h-4 w-48 rounded skeleton-shimmer" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-24 rounded-lg skeleton-shimmer" />
            <div className="h-8 w-8 rounded-lg skeleton-shimmer" />
            <div className="h-8 w-8 rounded-lg skeleton-shimmer" />
            <div className="h-8 w-8 rounded-lg skeleton-shimmer" />
          </div>
        </div>
        <div className="p-6 w-full space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="admin-loading-card rounded-lg border p-4 space-y-2.5">
                <div className="h-3.5 w-24 rounded skeleton-shimmer" />
                <div className="h-7 w-16 rounded skeleton-shimmer" />
              </div>
            ))}
          </div>
          <div className="grid lg:grid-cols-2 gap-3">
            <div className="admin-loading-card h-56 rounded-lg border p-5 space-y-3">
              <div className="h-4 w-40 rounded skeleton-shimmer" />
              <div className="h-9 w-full rounded-lg skeleton-shimmer" />
              <div className="h-9 w-full rounded-lg skeleton-shimmer" />
            </div>
            <div className="admin-loading-card h-56 rounded-lg border p-5 space-y-3">
              <div className="h-4 w-44 rounded skeleton-shimmer" />
              <div className="h-9 w-full rounded-lg skeleton-shimmer" />
              <div className="h-9 w-full rounded-lg skeleton-shimmer" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
