"use client";

import React from "react";
import Link from "next/link";
import { Clock, Download, RefreshCw } from "lucide-react";

export interface AdminSubTabItem {
  id: string;
  label: string;
  href: string;
  active: boolean;
}

export interface AdminPageHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  isKm: boolean;
  lastUpdated?: string;
  loading?: boolean;
  onRefresh?: () => void;
  onExport?: () => void;
  actions?: React.ReactNode;
  subTabs?: AdminSubTabItem[];
}

export function AdminPageHeader({
  eyebrow,
  title,
  subtitle,
  isKm,
  lastUpdated,
  loading = false,
  onRefresh,
  onExport,
  actions,
  subTabs,
}: AdminPageHeaderProps) {
  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#EC168C]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            <span>{eyebrow}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#171717] mt-1">{title}</h1>
          {subtitle && <p className="text-xs text-[#737373] mt-1">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastUpdated && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-[#A1A1AA]">
              <Clock className="h-3 w-3 text-emerald-400" />
              <span>{isKm ? `ទើបធ្វើបច្ចុប្បន្នភាព ${lastUpdated}` : `Updated ${lastUpdated}`}</span>
            </span>
          )}
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isKm ? "ទាញយក JSON" : "Export"}</span>
            </button>
          )}
          {actions}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
            </button>
          )}
        </div>
      </div>

      {subTabs && subTabs.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {subTabs.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab.active
                  ? "border-[#EC168C]/40 bg-[#EC168C]/15 text-[#F472B6]"
                  : "border-[#E5E7EB] bg-transparent text-[#737373] hover:border-[#EC168C]/30 hover:text-[#171717]"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
