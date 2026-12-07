/**
 * @musickh/ui — Shared browser-safe design tokens, Khmer/English typography helpers,
 * and status presentation specs for MusicKH AI.
 *
 * Does NOT duplicate React components living in apps/web/src/components/.
 */

import type { JobStatus, Locale } from "../../types/src/index.ts";

export interface ThemePalette {
  canvas: string;
  surface: string;
  elevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accentPink: string;
  accentCyan: string;
}

export const LIGHT_THEME_TOKENS: Readonly<ThemePalette> = Object.freeze({
  canvas: "#FAFAFA",
  surface: "#FFFFFF",
  elevated: "#F5F5F5",
  border: "#E5E7EB",
  textPrimary: "#171717",
  textSecondary: "#737373",
  accentPink: "#EC168C",
  accentCyan: "#00B8CC",
});

export const DARK_THEME_TOKENS: Readonly<ThemePalette> = Object.freeze({
  canvas: "#050506",
  surface: "#0B0B0E",
  elevated: "#121216",
  border: "#1E1E24",
  textPrimary: "#FAFAFA",
  textSecondary: "#A1A1AA",
  accentPink: "#EC168C",
  accentCyan: "#22D3EE",
});

export interface LocalizedText {
  km: string;
  en: string;
}

export function pickLocalizedText(locale: Locale, text: LocalizedText): string {
  return locale === "km" ? text.km : text.en;
}

export interface JobStatusBadgeSpec {
  status: JobStatus;
  label: LocalizedText;
  tone: "neutral" | "info" | "success" | "danger" | "warning";
}

export const JOB_STATUS_SPECS: Readonly<Record<JobStatus, JobStatusBadgeSpec>> = Object.freeze({
  queued: {
    status: "queued",
    label: { km: "កំពុងរង់ចាំ", en: "Queued" },
    tone: "neutral",
  },
  processing: {
    status: "processing",
    label: { km: "កំពុងដំណើរការ", en: "Processing" },
    tone: "info",
  },
  completed: {
    status: "completed",
    label: { km: "បានបញ្ចប់", en: "Completed" },
    tone: "success",
  },
  failed: {
    status: "failed",
    label: { km: "បរាជ័យ", en: "Failed" },
    tone: "danger",
  },
  cancelled: {
    status: "cancelled",
    label: { km: "បានបោះបង់", en: "Cancelled" },
    tone: "warning",
  },
});

export function getJobStatusLabel(status: JobStatus, locale: Locale): string {
  return pickLocalizedText(locale, JOB_STATUS_SPECS[status].label);
}
