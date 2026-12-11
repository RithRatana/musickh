/**
 * @musickh/ui — Shared browser-safe design tokens, Khmer/English typography helpers,
 * and status presentation specs for MusicKH AI.
 *
 * Neon Purple × Magenta × Midnight Navy Design System:
 *   - Midnight Navy:     #080B1A
 *   - Neon Royal Purple: #B026FF
 *   - Neon Magenta:      #FF2BD6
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
  midnightNavy: string;
  neonPurple: string;
  neonMagenta: string;
}

export const NEON_BRAND_TOKENS = Object.freeze({
  midnightNavy: "#080B1A",
  midnightSurface: "#0D1126",
  midnightPanel: "#121733",
  midnightElevated: "#192044",
  neonPurple: "#B026FF",
  neonPurpleHover: "#C24DFF",
  neonPurpleDeep: "#8A12D6",
  neonPurpleLight: "#D896FF",
  neonMagenta: "#FF2BD6",
  neonMagentaHover: "#FF5CE0",
  neonMagentaDeep: "#D114AD",
  neonMagentaLight: "#FF8CE8",
  textPrimary: "#F5F3FF",
  textSecondary: "#B8B3D1",
  borderSubtle: "#252D5C",
  borderPurple: "rgba(176, 38, 255, 0.34)",
  borderMagenta: "rgba(255, 43, 214, 0.34)",
});

export const LIGHT_THEME_TOKENS: Readonly<ThemePalette> = Object.freeze({
  canvas: "#F8F7FF",
  surface: "#FFFFFF",
  elevated: "#F1EEFF",
  border: "#DDD6F3",
  textPrimary: "#080B1A",
  textSecondary: "#3B355C",
  accentPink: "#FF2BD6",
  accentCyan: "#B026FF",
  midnightNavy: "#080B1A",
  neonPurple: "#B026FF",
  neonMagenta: "#FF2BD6",
});

export const DARK_THEME_TOKENS: Readonly<ThemePalette> = Object.freeze({
  canvas: "#080B1A",
  surface: "#121733",
  elevated: "#192044",
  border: "#252D5C",
  textPrimary: "#F5F3FF",
  textSecondary: "#B8B3D1",
  accentPink: "#FF2BD6",
  accentCyan: "#B026FF",
  midnightNavy: "#080B1A",
  neonPurple: "#B026FF",
  neonMagenta: "#FF2BD6",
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
