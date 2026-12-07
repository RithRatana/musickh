"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";

export type AdminBadgeTone = "success" | "warn" | "error" | "info" | "neutral" | "accent";

export interface AdminStatusBadgeProps {
  label: string;
  tone?: AdminBadgeTone;
  showIcon?: boolean;
  className?: string;
}

const TONE_STYLES: Record<AdminBadgeTone, string> = {
  success: "border-emerald-500/35 bg-emerald-500/10 text-emerald-400",
  warn: "border-amber-500/35 bg-amber-500/10 text-amber-400",
  error: "border-rose-500/35 bg-rose-500/10 text-rose-400",
  info: "border-[#00B8CC]/35 bg-[#00B8CC]/10 text-[#00B8CC]",
  accent: "border-[#EC168C]/35 bg-[#EC168C]/15 text-[#F472B6]",
  neutral: "border-[#E5E7EB] bg-white/5 text-[#A1A1AA]",
};

export function AdminStatusBadge({
  label,
  tone = "neutral",
  showIcon = false,
  className = "",
}: AdminStatusBadgeProps) {
  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "warn"
      ? AlertTriangle
      : tone === "error"
      ? XCircle
      : Info;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide shrink-0 ${TONE_STYLES[tone]} ${className}`}
    >
      {showIcon && <Icon className="h-3 w-3 shrink-0" />}
      <span>{label}</span>
    </span>
  );
}
