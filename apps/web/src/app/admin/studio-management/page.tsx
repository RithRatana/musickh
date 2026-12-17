"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Cpu,
  Flag,
  Layers,
  LayoutGrid,
  Power,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

const STUDIO_FLAG_LABELS: Record<string, { km: string; en: string; descKm: string; descEn: string }> = {
  studio_quick_search: {
    km: "ប្រអប់ស្វែងរករហ័ស (⌘K)",
    en: "Quick Search (⌘K)",
    descKm: "បង្ហាញប្រអប់ស្វែងរករហ័សលើ Top Bar របស់ Studio",
    descEn: "Show quick command search bar in Studio top bar",
  },
  studio_projects: {
    km: "គម្រោង Studio (Projects)",
    en: "Studio Projects",
    descKm: "អនុញ្ញាតឱ្យអ្នកប្រើបង្កើត និងរៀបចំគម្រោងចម្រៀង",
    descEn: "Allow users to create and organize music projects",
  },
  studio_favorites: {
    km: "ចម្រៀងចូលចិត្ត (Favorites)",
    en: "Track Favorites",
    descKm: "អនុញ្ញាតឱ្យអ្នកប្រើដាក់សញ្ញាបេះដូងរក្សាទុកបទចម្រៀង",
    descEn: "Allow users to favorite generated tracks",
  },
};

const CORE_TOOLS_SUMMARY = [
  { key: "ai_music_generator", slug: "music-generator", km: "ការបង្កើតចម្រៀង", en: "AI Music Generator" },
  { key: "lyrics_generator", slug: "lyrics", km: "ការបង្កើតទំនុកច្រៀង", en: "AI Lyrics Generator" },
  { key: "voice_conversion", slug: "voice-conversion", km: "ការបំម្លែងសម្លេង", en: "AI Voice Conversion" },
  { key: "vocal_separation", slug: "stem-separation", km: "ការសម្រួលសម្លេង", en: "Audio Enhancement" },
] as const;

export default function AdminStudioControlCenterPage() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [cpVersion, setCpVersion] = useState<number>(1);
  const [cpConfig, setCpConfig] = useState<any | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState("");
  const [maxUploadMb, setMaxUploadMb] = useState(50);
  const [maxConcurrentJobs, setMaxConcurrentJobs] = useState(2);
  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({});
  const [overview, setOverview] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cpRes, ovRes] = await Promise.all([
        apiFetch<any>("/admin/control-plane/config"),
        apiFetch<any>("/admin/overview").catch(() => null),
      ]);
      const cfg = cpRes?.config || null;
      setCpVersion(Number(cpRes?.version ?? 1));
      setCpConfig(cfg);
      setOverview(ovRes);
      if (cfg) {
        setMaintenanceMode(Boolean(cfg.maintenance_mode));
        setMaintenanceMessage(cfg.maintenance_message || "");
        setMaxUploadMb(Number(cfg.max_upload_mb ?? 50));
        setMaxConcurrentJobs(Number(cfg.max_concurrent_jobs ?? 2));
        setFeatureFlags(cfg.feature_flags || {});
      }
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចផ្ទុកការកំណត់ Studio បានទេ" : "Failed to load Studio config"), "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const saveStudioControl = async (override?: Partial<{
    maintenance_mode: boolean;
    maintenance_message: string;
    max_upload_mb: number;
    max_concurrent_jobs: number;
    feature_flags: Record<string, boolean>;
  }>, reasonText?: string) => {
    if (!cpConfig) return;
    setSaving(true);
    try {
      const nextConfig = {
        ...cpConfig,
        maintenance_mode: override?.maintenance_mode ?? maintenanceMode,
        maintenance_message: override?.maintenance_message ?? maintenanceMessage,
        max_upload_mb: override?.max_upload_mb ?? maxUploadMb,
        max_concurrent_jobs: override?.max_concurrent_jobs ?? maxConcurrentJobs,
        feature_flags: override?.feature_flags ?? featureFlags,
      };
      const res = await apiFetch<any>("/admin/control-plane/config", {
        method: "PUT",
        body: JSON.stringify({
          config: nextConfig,
          reason: reasonText || "Admin updated global Studio Control Center settings",
        }),
      });
      setCpVersion(Number(res?.version ?? cpVersion + 1));
      setCpConfig(res?.config || nextConfig);
      if (override?.maintenance_mode !== undefined) setMaintenanceMode(override.maintenance_mode);
      if (override?.feature_flags) setFeatureFlags(override.feature_flags);
      pushToast(isKm ? "បានអាប់ដេតការគ្រប់គ្រង Studio ទាំងមូលជោគជ័យ" : "Studio Control Center updated", "success");
    } catch (err: any) {
      pushToast(err.message || (isKm ? "រក្សាទុកបរាជ័យ" : "Save failed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = (key: string) => {
    const nextFlags = { ...featureFlags, [key]: !featureFlags[key] };
    void saveStudioControl({ feature_flags: nextFlags }, `Admin toggled Studio flag ${key}`);
  };

  const flagKeys = Array.from(new Set([...Object.keys(STUDIO_FLAG_LABELS), ...Object.keys(featureFlags)]));
  const activeToolsCount = CORE_TOOLS_SUMMARY.filter((t) => cpConfig?.tools?.[t.key]?.availability === "enabled").length;

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center shrink-0">
              <LayoutGrid className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
                {isKm ? `មជ្ឈមណ្ឌលគ្រប់គ្រងស្ទូឌីយោ · v${cpVersion}` : `Studio Master Control Plane · v${cpVersion}`}
              </p>
              <h1 className="text-xl font-bold text-[#171717]">
                {isKm ? "គ្រប់គ្រង Studio ទាំងមូល" : "Master Studio Control Center"}
              </h1>
              <p className="text-xs text-[#737373] mt-0.5">
                {isKm
                  ? "បើក/បិទរបៀបថែទាំ, កំណត់ដែនកំណត់ប្រព័ន្ធ, Feature Flags, ម៉ឺនុយ និងឧបករណ៍ Studio ទាំងអស់ពីកន្លែងតែមួយ"
                  : "Control global maintenance, system limits, UI feature flags, menus, and all Studio tools in one place"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#171717] hover:bg-[#FAFAFA] transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
          </button>
        </div>

        {/* KPI Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ស្ថានភាព Studio" : "Studio Status"}</div>
            <div className={`text-lg font-extrabold mt-1.5 ${maintenanceMode ? "text-rose-500" : "text-[var(--vc-muted)]"}`}>
              {maintenanceMode ? (isKm ? "កំពុងថែទាំ" : "Maintenance") : isKm ? "កំពុងដំណើរការ" : "Live"}
            </div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ឧបករណ៍សកម្ម" : "Active Tools"}</div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1 tabular-nums">
              {activeToolsCount} / {CORE_TOOLS_SUMMARY.length}
            </div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ទំហំ Upload អតិបរមា" : "Max Upload"}</div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1 tabular-nums">{maxUploadMb} MB</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "ការងារស្របគ្នាអតិបរមា" : "Max Concurrent Jobs"}</div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1 tabular-nums">
              {maxConcurrentJobs} {isKm ? "ការងារ" : "jobs"}
            </div>
          </div>
        </div>

        {/* Master Maintenance Mode + Global Limits */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 admin-panel rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-9 w-9 rounded-xl border inline-flex items-center justify-center ${
                    maintenanceMode
                      ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500"
                      : "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]"
                  }`}
                >
                  <Power className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-bold text-sm text-[#171717]">
                    {isKm ? "របៀបថែទាំ Studio ទាំងមូល (Maintenance Mode)" : "Global Studio Maintenance Mode"}
                  </h2>
                  <p className="text-[11px] text-[#737373]">
                    {isKm ? "បង្ហាញផ្ទាំងជូនដំណឹងថែទាំលើគ្រប់ទំព័រ Studio ភ្លាមៗ" : "Display maintenance banner across all Studio pages immediately"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={saving || !cpConfig}
                onClick={() =>
                  void saveStudioControl(
                    { maintenance_mode: !maintenanceMode },
                    !maintenanceMode ? "Admin enabled Studio maintenance mode" : "Admin disabled Studio maintenance mode",
                  )
                }
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                  maintenanceMode
                    ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500 hover:bg-[var(--vc-subcard)]"
                    : "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)]"
                }`}
              >
                {maintenanceMode ? (isKm ? "បិទរបៀបថែទាំ (បើក Studio)" : "Disable Maintenance") : isKm ? "បើករបៀបថែទាំ" : "Enable Maintenance"}
              </button>
            </div>

            {maintenanceMode && (
              <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-2.5 text-xs text-rose-500 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{isKm ? "Studio កំពុងបង្ហាញផ្ទាំងថែទាំដល់អ្នកប្រើប្រាស់ទាំងអស់។" : "Maintenance banner is currently live in Studio."}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#737373] mb-1.5">
                {isKm ? "សារជូនដំណឹងពេលថែទាំ (Maintenance Banner Message)" : "Maintenance Banner Message"}
              </label>
              <input
                type="text"
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                placeholder={isKm ? "ប្រព័ន្ធកំពុងធ្វើបច្ចុប្បន្នភាព សូមត្រឡប់មកវិញបន្តិចទៀត..." : "Scheduled Studio maintenance in progress..."}
                className="w-full h-9.5 rounded-lg admin-input px-3 text-xs"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5E7EB]">
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1.5">
                  {isKm ? "ទំហំ Upload អតិបរមា (MB)" : "Max Audio Upload (MB)"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={maxUploadMb}
                  onChange={(e) => setMaxUploadMb(Number(e.target.value))}
                  className="w-full h-9.5 rounded-lg admin-input px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1.5">
                  {isKm ? "ការងារស្របគ្នាអតិបរមា / អ្នកប្រើ" : "Max Concurrent Jobs / User"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={maxConcurrentJobs}
                  onChange={(e) => setMaxConcurrentJobs(Number(e.target.value))}
                  className="w-full h-9.5 rounded-lg admin-input px-3 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving || !cpConfig}
                onClick={() => void saveStudioControl()}
                className="btn-primary inline-flex h-9.5 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុកការកំណត់ Studio" : "Save Studio Settings"}</span>
              </button>
            </div>
          </section>

          {/* Studio UI Feature Switches */}
          <section className="lg:col-span-5 admin-panel rounded-xl p-6 space-y-4">
            <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2 pb-3 border-b border-[#E5E7EB]">
              <Flag className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "បើក/បិទ មុខងារលើ Studio UI" : "Studio UI Feature Switches"}</span>
            </h2>
            <div className="space-y-2.5">
              {flagKeys.map((key) => {
                const label = STUDIO_FLAG_LABELS[key];
                const on = featureFlags[key] !== false;
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#171717] truncate">
                        {label ? (isKm ? label.km : label.en) : key}
                      </div>
                      {label && (
                        <div className="text-[11px] text-[#737373] truncate mt-0.5">
                          {isKm ? label.descKm : label.descEn}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={saving || !cpConfig}
                      onClick={() => toggleFlag(key)}
                      className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        on
                          ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                          : "border-[#E5E7EB] bg-white text-[#737373]"
                      }`}
                    >
                      {on ? (isKm ? "បើក" : "ON") : isKm ? "បិទ" : "OFF"}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Quick Navigation to All Studio Control Modules */}
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
            <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "ម៉ូឌុលគ្រប់គ្រង Studio ទាំងអស់" : "All Studio Control Modules"}</span>
            </h2>
            <span className="text-[11px] text-[#737373]">
              {overview?.infrastructure?.redis_online ? "Queue Online" : "Queue Offline"}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { href: "/admin/studio-management/navigation", km: "គ្រប់គ្រងម៉ឺនុយ Studio", en: "Studio Navigation Builder", descKm: "អូសប្តូរលំដាប់ កែឈ្មោះ Icon & Publish", descEn: "Drag-and-drop menus, labels, icons & publish", Icon: LayoutGrid },
              { href: "/studio-production-tools", km: "ឧបករណ៍ផលិតកម្មស្ទូឌីយោ", en: "Studio Production Tools", descKm: "បើក/បិទ ក្រេឌីត និងសិទ្ធិប្រើប្រាស់សម្រាប់ Tool ទាំងអស់", descEn: "Status, credits, limits & role access for all Studio tools", Icon: Layers },
              { href: "/admin/dashboard-tools/configuration", km: "Control Plane & Rollback", en: "Config & Version Rollback", descKm: "ប្រវត្តិកែប្រែ និងស្ដារ version ចាស់វិញ", descEn: "Version history & 1-click rollback", Icon: Sliders },
              { href: "/admin/infrastructure/gpu-workers", km: "ម៉ាស៊ីន GPU Workers", en: "GPU Inference Workers", descKm: "ភ្ជាប់ Vast.ai / RunPod GPU ពិត", descEn: "Connect live Vast.ai / RunPod GPU", Icon: Cpu },
            ].map(({ href, km, en, descKm, descEn, Icon }) => (
              <Link
                key={href}
                href={href}
                className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-2 hover:border-[var(--vc-border-hover)] transition group"
              >
                <div className="flex items-center justify-between">
                  <span className="h-8 w-8 rounded-lg bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center">
                    <Icon className="h-4 w-4" />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[#737373] group-hover:text-[var(--vc-muted)] transition" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#171717]">{isKm ? km : en}</div>
                  <div className="text-[11px] text-[#737373] mt-0.5">{isKm ? descKm : descEn}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
