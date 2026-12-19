"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Mic2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { AdminSelect } from "@/components/AdminSelect";

export default function AdminVoiceModelsPage() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [models, setModels] = useState<any[]>([]);
  const [engines, setEngines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [language, setLanguage] = useState("km");
  const [licenseType, setLicenseType] = useState("licensed_commercial");
  const [modelPath, setModelPath] = useState("models/rvc/");
  const [indexPath, setIndexPath] = useState("models/rvc/");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: any[]; ai_engines?: any[] }>("/admin/voice-models");
      setModels(res.items || []);
      setEngines(res.ai_engines || []);
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចផ្ទុកបញ្ជីគំរូសំឡេងបានទេ" : "Failed to load voice models"), "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!showCreate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowCreate(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreate]);

  const handleSlugChange = (val: string) => {
    const clean = val.toLowerCase().replace(/[^a-z0-9-_]/g, "-");
    setSlug(clean);
    if (clean) {
      setModelPath(`models/rvc/${clean}.pth`);
      setIndexPath(`models/rvc/${clean}.index`);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetch("/admin/voice-models", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          language,
          license_type: licenseType,
          model_path: modelPath.trim(),
          index_path: indexPath.trim() || null,
          description: description.trim() || null,
        }),
      });
      pushToast(isKm ? "បានបន្ថែមគំរូសំឡេងថ្មីជោគជ័យ" : "Voice model registered", "success");
      setName("");
      setSlug("");
      setModelPath("models/rvc/");
      setIndexPath("models/rvc/");
      setDescription("");
      setShowCreate(false);
      void loadData();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "ការបន្ថែមបរាជ័យ" : "Create failed"), "error");
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (vm: any, nextStatus: string) => {
    try {
      await apiFetch(`/admin/voice-models/${vm.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      const labelMap: Record<string, string> = isKm
        ? {
            active: `បានបើកគំរូសំឡេង "${vm.name}"`,
            maintenance: `បានដាក់ "${vm.name}" ជា កំពុងជួសជុល`,
            disabled: `បានបិទគំរូសំឡេង "${vm.name}"`,
          }
        : {
            active: `Enabled "${vm.name}"`,
            maintenance: `Set "${vm.name}" to Maintenance`,
            disabled: `Disabled "${vm.name}"`,
          };
      pushToast(labelMap[nextStatus] || "Status updated", "success");
      void loadData();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចប្ដូរស្ថានភាពបានទេ" : "Status update failed"), "error");
    }
  };

  const getVoiceStatus = (m: any): "active" | "maintenance" | "disabled" => {
    if (m.availability_status === "maintenance") return "maintenance";
    if (m.availability_status === "disabled") return "disabled";
    return m.is_active ? "active" : "disabled";
  };

  const filtered = models.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (m.name || "").toLowerCase().includes(q) ||
      (m.slug || "").toLowerCase().includes(q) ||
      (m.owner_name || "").toLowerCase().includes(q) ||
      (m.language || "").toLowerCase().includes(q)
    );
  });

  const activeCount = models.filter((m) => getVoiceStatus(m) === "active").length;
  const maintenanceCount = models.filter((m) => getVoiceStatus(m) === "maintenance").length;
  const disabledCount = models.filter((m) => getVoiceStatus(m) === "disabled").length;

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] inline-flex items-center justify-center shrink-0">
              <Mic2 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
                {isKm ? "ប្រតិបត្តិការតន្ត្រី · RVC Voice Library" : "Music Operations · RVC Voice Library"}
              </p>
              <h1 className="text-xl font-bold text-[#171717]">
                {isKm ? "ការគ្រប់គ្រងគំរូសំឡេងច្រៀង" : "Voice & Vocal Models Management"}
              </h1>
              <p className="text-xs text-[#737373] mt-0.5">
                {isKm
                  ? "បន្ថែម បើក/បិទ និងគ្រប់គ្រងឯកសារ .pth / .index សម្រាប់មុខងារបំម្លែងសម្លេង"
                  : "Register, toggle, and manage RVC .pth / .index models for Singing Voice Conversion"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#171717] hover:bg-[#FAFAFA] transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isKm ? "បន្ថែមគំរូសំឡេង" : "Add Voice Model"}</span>
            </button>
          </div>
        </div>

        {/* KPI Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "គំរូសំឡេងសរុប" : "Total Voice Models"}</div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1.5 tabular-nums">{models.length}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">{isKm ? "កំពុងសកម្មលើ Studio" : "Active on Studio"}</div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1.5 tabular-nums">{activeCount}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-xs text-[#737373]">
              {isKm ? "កំពុងជួសជុល / បានបិទ" : "Maintenance / Disabled"}
            </div>
            <div className="flex items-baseline gap-2 mt-1.5 tabular-nums">
              <span className="text-2xl font-extrabold text-rose-500">{maintenanceCount}</span>
              <span className="text-xs text-[#737373]">/</span>
              <span className="text-2xl font-extrabold text-[#737373]">{disabledCount}</span>
            </div>
          </div>
          <Link href="/admin/infrastructure/gpu-workers" className="admin-panel rounded-xl p-4 hover:border-[var(--vc-border-hover)] transition group">
            <div className="flex items-center justify-between text-xs text-[#737373]">
              <span>{isKm ? "GPU Inference" : "GPU Inference"}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-bold text-[var(--vc-muted)]">
              <Cpu className="h-4 w-4" />
              <span>
                {engines.some((e) => e.status === "connected")
                  ? isKm ? "បានភ្ជាប់ GPU ពិត" : "GPU Connected"
                  : isKm ? "មិនទាន់ភ្ជាប់ GPU" : "Not Connected"}
              </span>
            </div>
          </Link>
        </div>

        {/* Add Voice Model Modal Popup */}
        {showCreate && (
          <div
            className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowCreate(false);
            }}
          >
            <form
              role="dialog"
              aria-modal="true"
              aria-label={isKm ? "ចុះឈ្មោះគំរូសំឡេង RVC ថ្មី" : "Register New RVC Voice Model"}
              onSubmit={handleCreate}
              className="modal-panel admin-panel w-full max-w-2xl rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 space-y-3.5 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa]">
                    <Plus className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-bold text-sm text-[#ededed]">
                      {isKm ? "ចុះឈ្មោះគំរូសំឡេង RVC ថ្មី" : "Register New RVC Voice Model"}
                    </h2>
                    <p className="text-[11px] text-[#71717a]">
                      {isKm
                        ? "បញ្ចូលព័ត៌មាន និងទីតាំងឯកសារ .pth / .index"
                        : "Enter model metadata and .pth / .index file paths"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  aria-label={isKm ? "បិទ" : "Close"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] hover:border-white/[0.22] hover:text-white transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ឈ្មោះគំរូសំឡេង" : "Voice Model Name"}</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isKm ? "ឧ. ស៊ីន ស៊ីសាមុត" : "e.g. Sinn Sisamouth"}
                    className="w-full h-9.5 rounded-lg admin-input px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">Slug (ID)</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={slug}
                    onChange={(e) => handleSlugChange(e.target.value)}
                    placeholder="sinn-sisamouth"
                    className="w-full h-9.5 rounded-lg admin-input px-3 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ភាសា" : "Language"}</label>
                  <AdminSelect
                    value={language}
                    onChange={setLanguage}
                    ariaLabel={isKm ? "ភាសា" : "Language"}
                    options={[
                      { value: "km", label: "KM (ខ្មែរ)" },
                      { value: "km/en", label: "KM/EN" },
                      { value: "en", label: "EN" },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "អាជ្ញាប័ណ្ណ" : "License Type"}</label>
                  <AdminSelect
                    value={licenseType}
                    onChange={setLicenseType}
                    ariaLabel={isKm ? "អាជ្ញាប័ណ្ណ" : "License Type"}
                    options={[
                      { value: "licensed_commercial", label: isKm ? "អាជ្ញាប័ណ្ណផ្លូវការ (Licensed)" : "Licensed Commercial" },
                      { value: "authorized_original", label: isKm ? "មានការអនុញ្ញាត (Authorized)" : "Authorized Original" },
                      { value: "studio_internal", label: isKm ? "ស្ទូឌីយោផ្ទៃក្នុង (Internal)" : "Studio Internal" },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">Model Path (.pth)</label>
                  <input
                    type="text"
                    required
                    value={modelPath}
                    onChange={(e) => setModelPath(e.target.value)}
                    className="w-full h-9.5 rounded-lg admin-input px-3 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">Index Path (.index)</label>
                  <input
                    type="text"
                    value={indexPath}
                    onChange={(e) => setIndexPath(e.target.value)}
                    className="w-full h-9.5 rounded-lg admin-input px-3 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ការពិពណ៌នា" : "Description"}</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={isKm ? "ព័ត៌មានអំពីគំរូសំឡេង និងសិទ្ធិប្រើប្រាស់..." : "Voice model notes & licensing..."}
                  className="w-full h-9.5 rounded-lg admin-input px-3 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0f0f10] px-4 text-xs font-semibold text-[#a1a1aa] hover:border-white/[0.22] hover:text-white transition"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ededed] hover:bg-white px-4 text-xs font-semibold text-[#000000] transition disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{creating ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុកគំរូសំឡេង" : "Register Model"}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Voice Models Grid */}
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "បញ្ជីគំរូសំឡេងទាំងអស់" : "Registered Voice Models"} ({filtered.length})</span>
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isKm ? "ស្វែងរកគំរូសំឡេង..." : "Search voice models..."}
                className="w-full h-9 rounded-lg admin-input pl-8.5 pr-3 text-xs"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-8 text-center text-xs text-[#737373]">
              {isKm ? "មិនទាន់មានគំរូសំឡេងទេ។" : "No voice models found."}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3.5">
              {filtered.map((vm) => {
                const voiceStatus = getVoiceStatus(vm);
                return (
                <div
                  key={vm.id}
                  className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-10 w-10 rounded-xl border inline-flex items-center justify-center shrink-0 ${
                          voiceStatus === "active"
                            ? "bg-[var(--vc-text)] border-[var(--vc-border)] text-white"
                            : voiceStatus === "maintenance"
                            ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500"
                            : "bg-white border-[#E5E7EB] text-[#737373]"
                        }`}
                      >
                        <Mic2 className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#171717] truncate">{vm.name}</span>
                          <span className="rounded-md bg-white border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--vc-muted)] shrink-0">
                            {vm.language || "km"}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#737373] truncate mt-0.5">
                          {vm.owner_name || "Galaxy Navatra"} · {vm.slug}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 w-[142px]">
                      <AdminSelect
                        size="sm"
                        minMenuWidth={172}
                        value={voiceStatus}
                        ariaLabel={isKm ? `ស្ថានភាព ${vm.name}` : `${vm.name} status`}
                        onChange={(next) => void handleStatusChange(vm, next)}
                        options={[
                          {
                            value: "active",
                            label: isKm ? "បើកប្រើ" : "Active",
                            dot: "bg-[var(--vc-text)]",
                            pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]",
                          },
                          {
                            value: "maintenance",
                            label: isKm ? "កំពុងជួសជុល" : "Maintenance",
                            dot: "bg-[var(--vc-text)]",
                            pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500",
                          },
                          {
                            value: "disabled",
                            label: isKm ? "បិទ" : "Disabled",
                            dot: "bg-zinc-400",
                            pill: "border-zinc-500/35 bg-zinc-500/10 text-zinc-400",
                          },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[11px] font-mono text-[#737373] space-y-0.5">
                    <div className="truncate">pth: {vm.model_path || "—"}</div>
                    {vm.index_path && <div className="truncate">idx: {vm.index_path}</div>}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
