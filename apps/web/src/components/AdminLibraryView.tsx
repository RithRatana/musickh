"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Disc3,
  FileAudio,
  FolderKanban,
  HardDrive,
  ListMusic,
  RefreshCw,
  Save,
  Search,
  Sliders,
  Trash2,
  Upload,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export type AdminLibrarySection = "overview" | "songs" | "playlists" | "trash";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0.0 MB";
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminLibraryView({ section }: { section: AdminLibrarySection }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [overview, setOverview] = useState<any | null>(null);
  const [storage, setStorage] = useState<any | null>(null);
  const [cpConfig, setCpConfig] = useState<any | null>(null);
  const [maxUploadMb, setMaxUploadMb] = useState<number>(50);
  const [projectsEnabled, setProjectsEnabled] = useState<boolean>(true);
  const [favoritesEnabled, setFavoritesEnabled] = useState<boolean>(true);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | "generated" | "uploaded">("all");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, stRes, cpRes] = await Promise.all([
        apiFetch<any>("/admin/overview").catch(() => null),
        apiFetch<any>("/admin/storage?page_size=100").catch(() => null),
        apiFetch<any>("/admin/control-plane/config").catch(() => null),
      ]);
      setOverview(ovRes);
      setStorage(stRes);
      const cfg = cpRes?.config || null;
      setCpConfig(cfg);
      if (cfg) {
        setMaxUploadMb(Number(cfg.max_upload_mb ?? 50));
        setProjectsEnabled(cfg.feature_flags?.studio_projects !== false);
        setFavoritesEnabled(cfg.feature_flags?.studio_favorites !== false);
      }
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចផ្ទុកទិន្នន័យបណ្ណាល័យបានទេ" : "Failed to load library data"), "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const saveLibraryPolicy = async () => {
    if (!cpConfig) return;
    setSavingPolicy(true);
    try {
      const nextConfig = {
        ...cpConfig,
        max_upload_mb: maxUploadMb,
        feature_flags: {
          ...(cpConfig.feature_flags || {}),
          studio_projects: projectsEnabled,
          studio_favorites: favoritesEnabled,
        },
      };
      const res = await apiFetch<any>("/admin/control-plane/config", {
        method: "PUT",
        body: JSON.stringify({
          config: nextConfig,
          reason: "Admin updated Studio Library policy",
        }),
      });
      setCpConfig(res?.config || nextConfig);
      pushToast(isKm ? "បានរក្សាទុកគោលការណ៍បណ្ណាល័យជោគជ័យ" : "Library policy saved", "success");
    } catch (err: any) {
      pushToast(err.message || (isKm ? "រក្សាទុកបរាជ័យ" : "Save failed"), "error");
    } finally {
      setSavingPolicy(false);
    }
  };

  const deleteAsset = async (asset: any) => {
    if (!window.confirm(isKm ? `តើអ្នកប្រាកដចង់លុប "${asset.filename}" មែនទេ?` : `Soft-delete "${asset.filename}"?`)) {
      return;
    }
    try {
      await apiFetch(`/admin/storage/${asset.asset_type}/${asset.id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបឯកសារចូលធុងសំរាមជោគជ័យ" : "Asset soft-deleted", "success");
      void loadData();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "ការលុបបរាជ័យ" : "Delete failed"), "error");
    }
  };

  const assets: any[] = useMemo(() => storage?.items || [], [storage]);
  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((item) => {
      if (kindFilter !== "all" && item.asset_type !== kindFilter) return false;
      if (!q) return true;
      return (
        (item.filename || "").toLowerCase().includes(q) ||
        (item.role || "").toLowerCase().includes(q) ||
        (item.asset_type || "").toLowerCase().includes(q)
      );
    });
  }, [assets, kindFilter, search]);

  const headerMeta: Record<AdminLibrarySection, { titleKm: string; titleEn: string; descKm: string; descEn: string; Icon: React.ComponentType<{ className?: string }> }> = {
    overview: {
      titleKm: "ទិដ្ឋភាពទូទៅបណ្ណាល័យតន្ត្រី",
      titleEn: "Music Library Overview",
      descKm: "តាមដានបទចម្រៀង ឯកសារសំឡេង ទំហំផ្ទុក និងគោលការណ៍បណ្ណាល័យរបស់អ្នកប្រើទាំងអស់",
      descEn: "Monitor songs, audio assets, storage usage, and Studio library policies",
      Icon: Disc3,
    },
    songs: {
      titleKm: "ចម្រៀង និងឯកសារសំឡេងទាំងអស់",
      titleEn: "All Songs & Audio Files",
      descKm: "ស្វែងរក ត្រួតពិនិត្យ និងគ្រប់គ្រងឯកសារបទចម្រៀងដែលបាន Upload និងបង្កើតដោយ AI",
      descEn: "Search, inspect, and manage all uploaded and AI-generated audio files",
      Icon: FileAudio,
    },
    playlists: {
      titleKm: "បញ្ជីចម្រៀង និងគម្រោង",
      titleEn: "Playlists & Projects",
      descKm: "គ្រប់គ្រងមុខងារ បញ្ជីចម្រៀង, គម្រោង និងចូលចិត្តលើ Studio",
      descEn: "Control Playlists, Projects, and Favorites availability in Studio",
      Icon: ListMusic,
    },
    trash: {
      titleKm: "ធុងសំរាម និងការផ្ទុក",
      titleEn: "Trash & Storage Cleanup",
      descKm: "ត្រួតពិនិត្យទំហំផ្ទុក (Local / Cloudflare R2) និងសម្អាតឯកសារសំឡេងធំៗ",
      descEn: "Monitor Local / Cloudflare R2 storage and clean up audio files",
      Icon: Trash2,
    },
  };

  const { titleKm, titleEn, descKm, descEn, Icon: HeaderIcon } = headerMeta[section];

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center shrink-0">
              <HeaderIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
                {isKm ? "ការគ្រប់គ្រងបណ្ណាល័យតន្ត្រី" : "Music Library Management"}
              </p>
              <h1 className="text-xl font-bold text-[#171717]">{isKm ? titleKm : titleEn}</h1>
              <p className="text-xs text-[#737373] mt-0.5">{isKm ? descKm : descEn}</p>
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

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E7EB] pb-3">
          {(
            [
              { id: "overview", href: "/admin/library-management", km: "ទិដ្ឋភាពទូទៅ", en: "Overview" },
              { id: "songs", href: "/admin/library-management/songs", km: "ចម្រៀងទាំងអស់", en: "All Songs" },
              { id: "playlists", href: "/admin/library-management/playlists", km: "បញ្ជីចម្រៀង", en: "Playlists" },
              { id: "trash", href: "/admin/library-management/trash", km: "ធុងសំរាម & ការផ្ទុក", en: "Trash & Storage" },
            ] as const
          ).map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                section === tab.id
                  ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                  : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
              }`}
            >
              {isKm ? tab.km : tab.en}
            </Link>
          ))}
        </div>

        {/* KPI Bar (shown on Overview & Trash) */}
        {(section === "overview" || section === "trash") && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="admin-panel rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[#737373]">
                <span>{isKm ? "បទចម្រៀងសរុប" : "Total Songs"}</span>
                <Disc3 className="h-4 w-4 text-[var(--vc-muted)]" />
              </div>
              <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">
                {overview?.total_songs ?? 0}
              </div>
            </div>
            <div className="admin-panel rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[#737373]">
                <span>{isKm ? "ឯកសារ Upload" : "Uploaded Audio"}</span>
                <Upload className="h-4 w-4 text-[var(--vc-muted)]" />
              </div>
              <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">
                {storage?.uploaded_count ?? 0}
              </div>
            </div>
            <div className="admin-panel rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[#737373]">
                <span>{isKm ? "ឯកសារ AI Generated" : "AI Generated"}</span>
                <FileAudio className="h-4 w-4 text-[var(--vc-muted)]" />
              </div>
              <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">
                {storage?.generated_count ?? 0}
              </div>
            </div>
            <div className="admin-panel rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[#737373]">
                <span>{isKm ? "ទំហំផ្ទុកសរុប" : "Total Storage"}</span>
                <HardDrive className="h-4 w-4 text-rose-500" />
              </div>
              <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">
                {formatBytes(storage?.total_bytes ?? 0)}
              </div>
              <div className="text-[11px] text-[#737373] mt-0.5 uppercase">
                {storage?.storage_backend || "local"} · {storage?.bucket_name || "local_storage"}
              </div>
            </div>
          </div>
        )}

        {/* OVERVIEW: Policy Card + Quick Shortcuts */}
        {section === "overview" && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 admin-panel rounded-xl p-6 space-y-4">
              <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2 pb-3 border-b border-[#E5E7EB]">
                <Sliders className="h-4 w-4 text-[var(--vc-muted)]" />
                <span>{isKm ? "គោលការណ៍បណ្ណាល័យ និងការផ្ទុក" : "Library & Upload Policy"}</span>
              </h2>
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1.5">
                  {isKm ? "ទំហំ Upload អតិបរមា (MB)" : "Max Upload Size (MB)"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={maxUploadMb}
                  onChange={(e) => setMaxUploadMb(Number(e.target.value))}
                  className="w-full sm:w-52 h-9.5 rounded-lg admin-input px-3 text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs text-[#737373]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={projectsEnabled}
                    onChange={(e) => setProjectsEnabled(e.target.checked)}
                    className="accent-[#3B82F6]"
                  />
                  <span>{isKm ? "បើកមុខងារគម្រោង (Projects)" : "Enable Studio Projects"}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={favoritesEnabled}
                    onChange={(e) => setFavoritesEnabled(e.target.checked)}
                    className="accent-[#3B82F6]"
                  />
                  <span>{isKm ? "បើកមុខងារចូលចិត្ត (Favorites)" : "Enable Favorites"}</span>
                </label>
              </div>
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  disabled={savingPolicy || !cpConfig}
                  onClick={() => void saveLibraryPolicy()}
                  className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{savingPolicy ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុកគោលការណ៍" : "Save Policy"}</span>
                </button>
              </div>
            </section>

            <section className="lg:col-span-5 admin-panel rounded-xl p-6 space-y-3">
              <h2 className="font-bold text-sm text-[#171717] pb-2 border-b border-[#E5E7EB]">
                {isKm ? "ផ្លូវកាត់គ្រប់គ្រងបណ្ណាល័យ" : "Library Quick Actions"}
              </h2>
              {[
                { href: "/admin/library-management/songs", label: isKm ? "មើលចម្រៀង & ឯកសារទាំងអស់" : "Inspect All Songs & Files", Icon: FileAudio },
                { href: "/admin/library-management/playlists", label: isKm ? "គ្រប់គ្រងបញ្ជីចម្រៀង & គម្រោង" : "Manage Playlists & Projects", Icon: ListMusic },
                { href: "/admin/library-management/trash", label: isKm ? "សម្អាតធុងសំរាម & ទំហំផ្ទុក" : "Trash & Storage Cleanup", Icon: Trash2 },
              ].map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs font-semibold text-[#171717] hover:border-[var(--vc-border-hover)] transition"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-[var(--vc-muted)]" />
                    <span>{label}</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#737373]" />
                </Link>
              ))}
            </section>
          </div>
        )}

        {/* SONGS & TRASH: Real Asset Table with Search, Filter & Soft Delete */}
        {(section === "songs" || section === "trash") && (
          <section className="admin-panel rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                {(
                  [
                    { id: "all" as const, km: "ទាំងអស់", en: "All" },
                    { id: "generated" as const, km: "AI Generated", en: "AI Generated" },
                    { id: "uploaded" as const, km: "Uploaded", en: "Uploaded" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setKindFilter(tab.id)}
                    className={`rounded-lg border px-2.5 py-1 transition ${
                      kindFilter === tab.id
                        ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    {isKm ? tab.km : tab.en}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isKm ? "ស្វែងរកឈ្មោះឯកសារ..." : "Search filename..."}
                  className="w-full h-9 rounded-lg admin-input pl-8.5 pr-3 text-xs"
                />
              </div>
            </div>

            {filteredAssets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-8 text-center text-xs text-[#737373]">
                {isKm ? "មិនទាន់មានឯកសារសំឡេងក្នុងបណ្ណាល័យនៅឡើយទេ។" : "No audio assets in the library yet."}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredAssets.map((item) => (
                  <div
                    key={`${item.asset_type}-${item.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            item.asset_type === "generated"
                              ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                              : "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                          }`}
                        >
                          {item.asset_type}
                        </span>
                        <span className="font-semibold text-[#171717] truncate">{item.filename}</span>
                      </div>
                      <div className="text-[11px] text-[#737373] mt-0.5">
                        {item.role || "audio"} · {formatBytes(item.size_bytes)} ·{" "}
                        {item.created_at ? new Date(item.created_at).toLocaleString() : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteAsset(item)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 text-[11px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] transition shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{isKm ? "លុប" : "Delete"}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* PLAYLISTS: Feature Controls & Studio Menu Link */}
        {section === "playlists" && (
          <section className="admin-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-[var(--vc-muted)]" />
                <span>{isKm ? "គ្រប់គ្រងមុខងារបញ្ជីចម្រៀង និងគម្រោង" : "Playlists & Projects Feature Controls"}</span>
              </h2>
              <Link
                href="/admin/studio-management/navigation"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3 text-xs font-semibold text-[var(--vc-muted)] hover:opacity-90 transition"
              >
                <span>{isKm ? "បើក/បិទ ម៉ឺនុយបញ្ជីចម្រៀង" : "Toggle Playlists Menu"}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <label className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-[#171717]">{isKm ? "គម្រោង (Studio Projects)" : "Studio Projects"}</div>
                  <div className="text-[11px] text-[#737373] mt-0.5">
                    {isKm ? "អនុញ្ញាតឱ្យអ្នកប្រើរៀបចំបទចម្រៀងជាគម្រោង" : "Allow users to organize songs into projects"}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={projectsEnabled}
                  onChange={(e) => setProjectsEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#3B82F6]"
                />
              </label>

              <label className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-[#171717]">{isKm ? "បទចម្រៀងចូលចិត្ត (Favorites)" : "Favorites"}</div>
                  <div className="text-[11px] text-[#737373] mt-0.5">
                    {isKm ? "អនុញ្ញាតឱ្យអ្នកប្រើដាក់សញ្ញាបេះដូងរក្សាទុកបទ" : "Allow users to favorite tracks in their library"}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={favoritesEnabled}
                  onChange={(e) => setFavoritesEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#3B82F6]"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingPolicy || !cpConfig}
                onClick={() => void saveLibraryPolicy()}
                className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingPolicy ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុក" : "Save"}</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
