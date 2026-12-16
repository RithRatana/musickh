import React from "react";
import {
  AudioLines,
  AudioWaveform,
  Clock,
  Coins,
  Compass,
  Crown,
  ExternalLink,
  Folder,
  Headphones,
  Heart,
  House,
  Image as ImageIcon,
  Library,
  Languages,
  Layers,
  LayoutDashboard,
  ListMusic,
  Mic2,
  Music2,
  PenLine,
  Radio,
  Repeat,
  Bell,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Sun,
  Volume2,
  Wand2,
  LifeBuoy,
  UserRound,
} from "lucide-react";

export type StudioNavStatus = "ACTIVE" | "COMING_SOON" | "BETA" | "MAINTENANCE" | "DISABLED";

export interface StudioNavNode {
  id: string;
  menu_key: string;
  parent_id: string | null;
  label_en: string;
  label_km: string;
  description_en: string;
  description_km: string;
  icon: string;
  route_path: string | null;
  is_external: boolean;
  display_order: number;
  is_visible: boolean;
  visibility_scope: "authenticated" | "role" | "plan" | "feature";
  status: StudioNavStatus;
  status_label_en?: string;
  status_label_km?: string;
  clickable?: boolean;
  required_feature_key: string | null;
  required_permission: string | null;
  required_plan: string | null;
  allowed_roles: string[];
  is_archived?: boolean;
  children?: StudioNavNode[];
}

export interface StudioNavigationResponse {
  version: number;
  published_at: string | null;
  status_labels: Record<StudioNavStatus, { en: string; km: string }>;
  items: StudioNavNode[];
}

export interface RouteAccessCheck {
  allowed: boolean;
  status: StudioNavStatus;
  menu_key: string | null;
  label_en?: string;
  label_km?: string;
  reason?: string | null;
}

export const STUDIO_NAV_ICON_MAP: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  LayoutDashboard,
  House,
  Sparkles,
  PenLine,
  Music2,
  AudioLines,
  Repeat,
  Image: ImageIcon,
  Library,
  Languages,
  Folder,
  Heart,
  Clock,
  ListMusic,
  Coins,
  Crown,
  Settings,
  ShieldCheck,
  Mic2,
  AudioWaveform,
  Sliders,
  Trash2,
  Wand2,
  Compass,
  Radio,
  Bell,
  Layers,
  Headphones,
  LifeBuoy,
  Sun,
  Volume2,
  UserRound,
  ExternalLink,
};

export function resolveStudioNavIcon(iconName?: string | null): React.ComponentType<{ className?: string; strokeWidth?: number }> {
  if (!iconName) return LayoutDashboard;
  return STUDIO_NAV_ICON_MAP[iconName] || LayoutDashboard;
}

export function getLocalizedNavLabel(
  item: { label_en: string; label_km?: string | null },
  locale: string
): string {
  if (locale === "km") {
    const km = (item.label_km || "").trim();
    if (km) return km;
  }
  return (item.label_en || "").trim();
}

export function getLocalizedStatusLabel(
  status: StudioNavStatus,
  locale: string,
  item?: { status_label_en?: string; status_label_km?: string }
): string {
  if (locale === "km") {
    if (item?.status_label_km) return item.status_label_km;
    const kmMap: Record<StudioNavStatus, string> = {
      ACTIVE: "សកម្ម",
      COMING_SOON: "ឆាប់ៗនេះ",
      BETA: "សាកល្បង",
      MAINTENANCE: "កំពុងថែទាំ",
      DISABLED: "បានបិទ",
    };
    return kmMap[status] || status;
  }
  if (item?.status_label_en) return item.status_label_en;
  const enMap: Record<StudioNavStatus, string> = {
    ACTIVE: "Active",
    COMING_SOON: "Coming Soon",
    BETA: "Beta",
    MAINTENANCE: "Maintenance",
    DISABLED: "Disabled",
  };
  return enMap[status] || status;
}
