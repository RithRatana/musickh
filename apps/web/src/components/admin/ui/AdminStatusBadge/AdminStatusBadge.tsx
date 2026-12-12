"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import styles from "./AdminStatusBadge.module.css";

export type AdminBadgeTone = "success" | "warn" | "error" | "info" | "neutral" | "accent";

export interface AdminStatusBadgeProps {
  label: string;
  tone?: AdminBadgeTone;
  showIcon?: boolean;
  className?: string;
}

const TONE_CLASS: Record<AdminBadgeTone, string> = {
  success: styles.success,
  warn: styles.warn,
  error: styles.error,
  info: styles.info,
  accent: styles.accent,
  neutral: styles.neutral,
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
    <span className={`${styles.badge} ${TONE_CLASS[tone]} ${className}`}>
      {showIcon && <Icon className="h-3 w-3 shrink-0" />}
      <span>{label}</span>
    </span>
  );
}
