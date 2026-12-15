"use client";

import React from "react";
import Link from "next/link";
import { Clock, Download, RefreshCw } from "lucide-react";
import styles from "./AdminPageHeader.module.css";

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
          <div className={styles.eyebrow}>
            <span className={styles.pulseDot} />
            <span>{eyebrow}</span>
          </div>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastUpdated && (
            <span className={styles.updatedPill}>
              <Clock className="h-3 w-3 text-[var(--vc-muted)]" />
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
              className={`${styles.subTab} ${tab.active ? styles.subTabActive : ""}`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
