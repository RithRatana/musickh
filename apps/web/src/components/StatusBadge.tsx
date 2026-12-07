"use client";

import React from "react";
import { useI18n } from "@/i18n/I18nProvider";

export function StatusBadge({
  status,
  progress,
}: {
  status: string;
  progress?: number;
  tone?: "studio" | "admin";
}) {
  const { t } = useI18n();

  const processingStyle = "bg-[#00B8CC]/10 text-[#008C9E] border-[#00B8CC]/30";
  const processingDot = "bg-[#00B8CC] animate-ping";
  const processingCore = "bg-[#00B8CC]";

  const styles: Record<string, { badge: string; dot: string }> = {
    queued: {
      badge: "bg-[#FAFAFA] text-[#737373] border-[#E5E7EB]",
      dot: "bg-[#A1A1AA]",
    },
    processing: {
      badge: processingStyle,
      dot: processingCore,
    },
    completed: {
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dot: "bg-emerald-500",
    },
    failed: {
      badge: "bg-rose-50 text-rose-700 border-rose-200",
      dot: "bg-rose-500",
    },
    cancelled: {
      badge: "bg-[#FAFAFA] text-[#737373] border-[#E5E7EB]",
      dot: "bg-[#A1A1AA]",
    },
  };

  const current = styles[status] || styles.queued;
  const translated = t(`common.${status}`);
  const label = translated !== `common.${status}` ? translated : status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold tracking-tight whitespace-nowrap ${current.badge}`}
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        {status === "processing" && (
          <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${processingDot}`} />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${current.dot}`} />
      </span>
      <span className="capitalize">{label}</span>
      {status === "processing" && typeof progress === "number" && (
        <span className="tabular-nums opacity-85">({progress}%)</span>
      )}
    </span>
  );
}
