"use client";

import React, { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { AdminMenuManager } from "@/components/admin/AdminMenuManager";
import { AdminStudioNavigationManager } from "@/components/AdminStudioNavigationManager";
import { useI18n } from "@/i18n/I18nProvider";

export default function AdminStudioNavigationPage() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const [surface, setSurface] = useState<"admin" | "studio">("admin");

  return (
    <AdminShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
          <button
            type="button"
            onClick={() => setSurface("admin")}
            className={surface === "admin" ? "btn-primary" : "btn-secondary"}
          >
            {isKm ? "ម៉ឺនុយ Admin (៣០ ក្រុម)" : "Admin Main Menu (30 Groups)"}
          </button>
          <button
            type="button"
            onClick={() => setSurface("studio")}
            className={surface === "studio" ? "btn-primary" : "btn-secondary"}
          >
            {isKm ? "ម៉ឺនុយ Studio" : "Studio Navigation"}
          </button>
        </div>

        {surface === "admin" ? <AdminMenuManager /> : <AdminStudioNavigationManager />}
      </div>
    </AdminShell>
  );
}
