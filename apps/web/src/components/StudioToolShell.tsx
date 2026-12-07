"use client";

import React from "react";
import { CheckCircle2, Clock } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface StudioToolShellProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  badgeText?: string;
  badgeTone?: "live" | "roadmap";
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function StudioToolShell({
  title,
  description,
  icon,
  badgeText,
  badgeTone = "live",
  actions,
  children,
}: StudioToolShellProps) {
  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-[#EC168C]/10 border border-[#EC168C]/20 text-[#EC168C] inline-flex items-center justify-center shrink-0">
                {icon}
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#171717]">{title}</h1>
              {badgeText && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    badgeTone === "live"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                      : "bg-[#FAFAFA] border-[#E5E7EB] text-[#737373]"
                  }`}
                >
                  {badgeTone === "live" ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <Clock className="h-3 w-3" />
                  )}
                  {badgeText}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#737373] max-w-3xl leading-relaxed">
              {description}
            </p>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>

        {children}
      </div>
    </AppShell>
  );
}
