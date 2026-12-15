"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Bell,
  Check,
  CheckCircle2,
  Cpu,
  DatabaseBackup,
  DollarSign,
  Edit3,
  KeyRound,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Shield,
  Sliders,
  Trash2,
  UserCircle,
  Users,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { AdminSelect } from "@/components/AdminSelect";
import { AdminModal } from "@/components/admin/ui";

interface BaseProps {
  isKm: boolean;
  onRefresh: () => void;
  pushToast: (msg: string, type?: "success" | "error" | "info") => void;
}

export function AdminRolesModule({
  data,
  isKm,
  onRefresh,
  pushToast,
}: BaseProps & { data: any }) {
  // Unified Modal state (supports both "create" new role and "edit" existing role)
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [modalRole, setModalRole] = useState<any | null>(null);
  const [formSlug, setFormSlug] = useState("");
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formPerms, setFormPerms] = useState<Record<string, string[]>>({});
  const [customFeatureInput, setCustomFeatureInput] = useState("");
  const [saving, setSaving] = useState(false);

  const roles: any[] = data?.roles || [];
  const admins: any[] = data?.admin_accounts || [];
  const categories: string[] = data?.categories || [
    "dashboard",
    "users",
    "roles",
    "subscriptions",
    "finance",
    "ai_models",
    "gpu_workers",
    "jobs",
    "tools",
    "storage",
    "analytics",
    "security",
    "support",
    "settings",
    "backups",
  ];
  const actions: string[] = data?.actions || ["view", "create", "edit", "delete"];

  const openCreateModal = () => {
    setModalMode("create");
    setModalRole(null);
    setFormSlug("");
    setFormName("");
    setFormDesc("");
    setFormPerms({ dashboard: ["view"], analytics: ["view"] });
    setCustomFeatureInput("");
  };

  const openEditModal = (role: any) => {
    setModalMode("edit");
    setModalRole(role);
    setFormSlug(role.slug || "");
    setFormName(role.name || "");
    setFormDesc(role.description || "");
    const cloned: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(role.permissions || {})) {
      cloned[k] = Array.isArray(v) ? [...v] : ["view"];
    }
    setFormPerms(cloned);
    setCustomFeatureInput("");
  };

  const closeModal = () => {
    if (saving) return;
    setModalMode(null);
    setModalRole(null);
  };

  const toggleCategory = (category: string) => {
    setFormPerms((prev) => {
      const next = { ...prev };
      if (next[category]) {
        delete next[category];
      } else {
        next[category] = ["view"];
      }
      return next;
    });
  };

  const toggleAction = (category: string, action: string) => {
    setFormPerms((prev) => {
      const existing = prev[category] || [];
      const has = existing.includes(action);
      const updated = has ? existing.filter((a) => a !== action) : [...existing, action];
      const next = { ...prev };
      if (updated.length === 0) {
        delete next[category];
      } else {
        next[category] = updated;
      }
      return next;
    });
  };

  const addCustomFeature = () => {
    const normalized = customFeatureInput
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!normalized) return;
    setFormPerms((prev) => ({
      ...prev,
      [normalized]: prev[normalized] || ["view"],
    }));
    setCustomFeatureInput("");
  };

  const selectAllFeatures = () => {
    const next: Record<string, string[]> = {};
    for (const cat of categories) {
      next[cat] = [...actions];
    }
    setFormPerms(next);
  };

  const clearAllFeatures = () => {
    setFormPerms({});
  };

  const submitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = (modalMode === "edit" ? formSlug : formSlug)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!formName.trim() || !cleanSlug) {
      pushToast(
        isKm ? "សូមបញ្ចូលឈ្មោះតួនាទី និង slug ឱ្យត្រឹមត្រូវ" : "Role name and slug are required.",
        "error"
      );
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/admin/roles", {
        method: "POST",
        body: JSON.stringify({
          slug: cleanSlug,
          name: formName.trim(),
          description: formDesc.trim(),
          permissions: formPerms,
        }),
      });
      pushToast(
        modalMode === "create"
          ? isKm ? "បានបង្កើតតួនាទីថ្មីរួចរាល់" : "Custom RBAC role created!"
          : isKm ? "បានរក្សាទុកការកែប្រែតួនាទីរួចរាល់" : "Role & permissions saved!",
        "success"
      );
      setModalMode(null);
      setModalRole(null);
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "មិនអាចរក្សាទុកបានទេ" : "Failed to save role"), "error");
    } finally {
      setSaving(false);
    }
  };

  const deleteOrResetRole = async (role: any) => {
    const msg = role.is_system
      ? isKm
        ? `ស្ដារតួនាទី '${role.name}' ត្រឡប់ទៅការកំណត់ដើមវិញ?`
        : `Reset '${role.name}' back to default permissions?`
      : isKm
      ? `លុបតួនាទី '${role.name}' ចេញពីប្រព័ន្ធ?`
      : `Delete custom role '${role.name}'?`;
    if (!window.confirm(msg)) return;
    setSaving(true);
    try {
      await apiFetch(`/admin/roles/${encodeURIComponent(role.slug)}`, { method: "DELETE" });
      pushToast(
        role.is_system
          ? isKm ? "បានស្ដារតួនាទីទៅការកំណត់ដើម" : "Role reset to default."
          : isKm ? "បានលុបតួនាទីរួចរាល់" : "Custom role deleted.",
        "success"
      );
      setModalMode(null);
      setModalRole(null);
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Operation failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const assignRole = async (userId: string, roleSlug: string) => {
    if (
      !window.confirm(
        isKm
          ? `កំណត់តួនាទី '${roleSlug}' ឱ្យអ្នកគ្រប់គ្រងនេះ?`
          : `Assign RBAC role '${roleSlug}' to this administrator?`
      )
    )
      return;
    try {
      await apiFetch(`/admin/roles/assign/${userId}`, {
        method: "PUT",
        body: JSON.stringify({ role_slug: roleSlug }),
      });
      pushToast(isKm ? "បានកំណត់តួនាទីរួចរាល់" : "RBAC role assigned", "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Assignment failed", "error");
    }
  };

  const customCount = roles.filter((r) => !r.is_system).length;
  const customizedDefaultCount = roles.filter((r) => r.is_system && r.is_customized).length;
  const allModalCategories = Array.from(new Set([...categories, ...Object.keys(formPerms)]));
  const enabledFeatureCount = Object.keys(formPerms).length;

  return (
    <div className="space-y-6">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="admin-panel rounded-xl p-4">
          <div className="text-[11px] text-[#737373]">{isKm ? "តួនាទីសរុប" : "Total Roles"}</div>
          <div className="text-2xl font-extrabold text-[#171717] mt-1 tabular-nums">{roles.length}</div>
        </div>
        <div className="admin-panel rounded-xl p-4">
          <div className="text-[11px] text-[#737373]">{isKm ? "តួនាទីប្រព័ន្ធដើម" : "System Roles"}</div>
          <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1 tabular-nums">{roles.length - customCount}</div>
        </div>
        <div className="admin-panel rounded-xl p-4">
          <div className="text-[11px] text-[#737373]">{isKm ? "តួនាទីបង្កើត/កែថ្មី" : "Custom / Customized"}</div>
          <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1 tabular-nums">{customCount + customizedDefaultCount}</div>
        </div>
        <div className="admin-panel rounded-xl p-4">
          <div className="text-[11px] text-[#737373]">{isKm ? "គណនី Admin បានកំណត់" : "Assigned Admins"}</div>
          <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1 tabular-nums">{admins.length}</div>
        </div>
      </div>

      {/* Uniform Role Cards Grid */}
      <section className="admin-panel rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
              <KeyRound className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "តួនាទី និងសិទ្ធិប្រព័ន្ធ (RBAC Matrix)" : "Enterprise RBAC Roles"} ({roles.length})</span>
            </h2>
            <p className="text-xs text-[#737373] mt-0.5">
              {isKm ? "ចុចលើកាត ឬប៊ូតុងកែប្រែ ដើម្បីបើក Popup បន្ថែម ឬបន្ថយមុខងារ" : "Click any role card to open the popup and add or remove features."}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            {isKm ? "បង្កើតតួនាទីថ្មី" : "Create Role"}
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((r: any) => {
            const isSuper = r.slug === "super_admin";
            const assignedCount = admins.filter((a) => a.rbac_role === r.slug).length;
            const permKeys = Object.keys(r.permissions || {});
            const visibleKeys = permKeys.slice(0, 5);
            const overflowCount = Math.max(0, permKeys.length - visibleKeys.length);

            return (
              <div
                key={r.slug}
                onClick={() => {
                  if (!isSuper) openEditModal(r);
                }}
                className={`group flex h-full min-h-[196px] flex-col justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 transition-all ${
                  isSuper ? "cursor-default" : "cursor-pointer hover:border-[var(--vc-border-hover)]"
                }`}
              >
                <div className="space-y-2.5">
                  {/* Top Row: Title + Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-[#171717] truncate">{r.name}</h3>
                      <div className="font-mono text-[10px] text-[#737373] truncate">{r.slug}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        isSuper
                          ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]"
                          : r.is_customized
                          ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500"
                          : r.is_system
                          ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]"
                          : "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]"
                      }`}
                    >
                      {isSuper
                        ? "OWNER"
                        : r.is_customized
                        ? isKm ? "កែថ្មី" : "EDITED"
                        : r.is_system
                        ? "DEFAULT"
                        : "CUSTOM"}
                    </span>
                  </div>

                  {/* Description (fixed 2-line height for uniform cards) */}
                  <p className="text-xs text-[#737373] line-clamp-2 min-h-[32px]">
                    {r.description || (isKm ? "គ្មានការពិពណ៌នា" : "No description")}
                  </p>

                  {/* Compact Feature Pills */}
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {visibleKeys.map((cat) => (
                      <span
                        key={cat}
                        className="rounded-md bg-white border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-mono text-[#525252]"
                      >
                        {cat}
                      </span>
                    ))}
                    {overflowCount > 0 && (
                      <span className="rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--vc-muted)]">
                        +{overflowCount}
                      </span>
                    )}
                  </div>
                </div>

                {/* Uniform Card Footer */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
                  <div className="flex items-center gap-2 text-[11px] text-[#737373]">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Users className="h-3 w-3" /> {assignedCount}
                    </span>
                    <span>·</span>
                    <span>
                      {permKeys.length} {isKm ? "មុខងារ" : "features"}
                    </span>
                  </div>

                  {isSuper ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#737373]">
                      <Lock className="h-3 w-3" /> {isKm ? "ចាក់សោ" : "Locked"}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(r);
                      }}
                      className="btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    >
                      <Edit3 className="h-3 w-3" />
                      {isKm ? "កែប្រែ" : "Edit"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Administrator Role Assignments */}
      <section className="admin-panel rounded-xl p-6 space-y-3">
        <h3 className="font-bold text-sm text-[#171717]">{isKm ? "ការកំណត់តួនាទីអ្នកគ្រប់គ្រង" : "Administrator Role Assignments"}</h3>
        <div className="divide-y divide-[#E5E7EB] text-xs">
          {admins.map((a: any) => (
            <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#171717]">{a.email}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                    a.is_active
                      ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                      : "bg-[var(--vc-subcard)] text-rose-500"
                  }`}
                >
                  {a.is_active ? (isKm ? "សកម្ម" : "Active") : (isKm ? "ផ្អាក" : "Suspended")}
                </span>
              </div>
              <AdminSelect
                value={a.rbac_role}
                onChange={(next) => void assignRole(a.id, next)}
                size="sm"
                className="w-52"
                ariaLabel={isKm ? "តួនាទីអ្នកគ្រប់គ្រង" : "Administrator Role"}
                options={roles.map((r: any) => ({
                  value: r.slug,
                  label: r.name,
                  dot:
                    r.slug === "super_admin"
                      ? "bg-[var(--vc-text)]"
                      : r.slug === "admin"
                      ? "bg-[var(--vc-text)]"
                      : r.slug === "finance_admin"
                      ? "bg-[var(--vc-text)]"
                      : r.slug === "ai_ops_admin"
                      ? "bg-[var(--vc-text)]"
                      : r.slug === "security_admin"
                      ? "bg-[var(--vc-text)]"
                      : r.slug === "support_admin"
                      ? "bg-[var(--vc-text)]"
                      : "bg-zinc-400",
                }))}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Shared AdminModal for Creating / Editing Role & Adding / Removing Features */}
      <AdminModal
        open={Boolean(modalMode)}
        onClose={closeModal}
        onSubmit={submitModal}
        eyebrow={
          modalMode === "create"
            ? isKm ? "បង្កើតតួនាទីថ្មី" : "Create Custom Role"
            : isKm ? "កែប្រែតួនាទី និងមុខងារ" : "Edit Role & Permissions"
        }
        title={
          modalMode === "create"
            ? isKm ? "កំណត់ឈ្មោះ និងសិទ្ធិប្រើប្រាស់" : "Configure Role & Features"
            : `${modalRole?.name || formName} (${formSlug})`
        }
        footer={
          <>
            <div>
              {modalMode === "edit" && modalRole && (!modalRole.is_system || modalRole.is_customized) && (
                <button
                  type="button"
                  onClick={() => void deleteOrResetRole(modalRole)}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3 py-1.5 text-xs font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                >
                  {modalRole.is_system ? <RotateCcw className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                  {modalRole.is_system
                    ? isKm ? "ស្ដារទៅដើមវិញ" : "Reset Default"
                    : isKm ? "លុបតួនាទី" : "Delete Role"}
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
              >
                {isKm ? "បោះបង់" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving
                  ? isKm ? "កំពុងរក្សាទុក..." : "Saving..."
                  : isKm ? "រក្សាទុក" : "Save"}
              </button>
            </div>
          </>
        }
      >
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              {isKm ? "ឈ្មោះតួនាទី" : "Role Name"}
            </label>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder={isKm ? "ឧ. Music Ops Lead" : "e.g. Music Ops Lead"}
              className="w-full rounded-lg border border-[var(--vc-border)] bg-[#0D1126] px-3 py-2 text-xs text-white outline-none focus:border-[var(--vc-border-hover)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              {isKm ? "កូដតួនាទី (slug)" : "Role Slug"}
            </label>
            <input
              type="text"
              required
              disabled={modalMode === "edit"}
              value={formSlug}
              onChange={(e) => setFormSlug(e.target.value)}
              placeholder="music_ops_lead"
              className="w-full rounded-lg border border-[var(--vc-border)] bg-[#0D1126] px-3 py-2 text-xs font-mono text-white outline-none focus:border-[var(--vc-border-hover)] disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
            {isKm ? "ការពិពណ៌នា" : "Description"}
          </label>
          <input
            type="text"
            value={formDesc}
            onChange={(e) => setFormDesc(e.target.value)}
            placeholder={isKm ? "ពិពណ៌នាអំពីតួនាទី និងការទទួលខុសត្រូវ..." : "Describe this role's responsibilities..."}
            className="w-full rounded-lg border border-[var(--vc-border)] bg-[#0D1126] px-3 py-2 text-xs text-white outline-none focus:border-[var(--vc-border-hover)]"
          />
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-white">
              {isKm
                ? `បន្ថែម / បន្ថយមុខងារ (${enabledFeatureCount}/${allModalCategories.length})`
                : `Add / Remove Features (${enabledFeatureCount}/${allModalCategories.length})`}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={selectAllFeatures}
                className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 py-1 text-[11px] font-semibold text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)]"
              >
                {isKm ? "ជ្រើសទាំងអស់" : "Select All"}
              </button>
              <button
                type="button"
                onClick={clearAllFeatures}
                className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-white/10"
              >
                {isKm ? "ដកទាំងអស់" : "Clear All"}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customFeatureInput}
              onChange={(e) => setCustomFeatureInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomFeature();
                }
              }}
              placeholder={isKm ? "បន្ថែមមុខងារថ្មី (ឧ. voice_licensing)" : "Add custom feature key (e.g. voice_licensing)"}
              className="flex-1 rounded-lg border border-[var(--vc-border)] bg-[#0D1126] px-3 py-1.5 text-xs font-mono text-white outline-none focus:border-[var(--vc-border-hover)]"
            />
            <button
              type="button"
              onClick={addCustomFeature}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3 py-1.5 text-xs font-semibold text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)]"
            >
              <Plus className="h-3.5 w-3.5" /> {isKm ? "បន្ថែម" : "Add"}
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {allModalCategories.map((cat) => {
              const enabledActions = formPerms[cat] || [];
              const isEnabled = enabledActions.length > 0;
              return (
                <div
                  key={cat}
                  className={`rounded-xl border p-3 space-y-2 transition-colors ${
                    isEnabled
                      ? "border-[var(--vc-border)] bg-[var(--vc-text)]/[0.07]"
                      : "border-[var(--vc-border)] bg-[#0E0E13]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className="inline-flex items-center gap-2 text-xs font-mono font-bold text-white"
                    >
                      <span
                        className={`inline-flex h-4 w-4 items-center justify-center rounded-md border ${
                          isEnabled
                            ? "border-[var(--vc-border)] bg-[var(--vc-text)] text-white"
                            : "border-zinc-600"
                        }`}
                      >
                        {isEnabled && <Check className="h-3 w-3" />}
                      </span>
                      <span>{cat}</span>
                    </button>
                    <span className="text-[10px] text-zinc-400">
                      {enabledActions.length}/{actions.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {actions.map((act) => {
                      const actOn = enabledActions.includes(act);
                      return (
                        <button
                          key={act}
                          type="button"
                          onClick={() => toggleAction(cat, act)}
                          className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
                            actOn
                              ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)] border border-[var(--vc-border)]"
                              : "border border-[var(--vc-border)] bg-[var(--vc-card)] text-zinc-400 hover:text-white"
                          }`}
                        >
                          {act}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </AdminModal>
    </div>
  );
}

export function AdminWorkersModule({
  data,
  isKm,
  onRefresh,
  pushToast,
}: BaseProps & { data: any }) {
  const [showCreate, setShowCreate] = useState(false);
  const [workerId, setWorkerId] = useState("");
  const [workerName, setWorkerName] = useState("");
  const [hostRef, setHostRef] = useState("");
  const [workerProvider, setWorkerProvider] = useState("vast_ai");
  const [testing, setTesting] = useState(false);

  const primary = data?.primary_worker;
  const registered = data?.registered_workers || [];

  const isPrimaryOnline =
    String(primary?.status || "").toLowerCase() === "online" ||
    String(primary?.status || "").toLowerCase() === "healthy";
  const activeJobs = Number(primary?.active_jobs || 0);
  const maxJobs = Math.max(1, Number(primary?.max_concurrent_jobs || 1));
  const concurrencyPct = Math.min(100, Math.round((activeJobs / maxJobs) * 100));
  const dailySpend = Number(primary?.daily_spend_usd || 0);
  const dailyLimit = Math.max(0.01, Number(primary?.daily_spend_limit_usd || 25));
  const spendPct = Math.min(100, Math.round((dailySpend / dailyLimit) * 100));

  const runHeartbeat = async () => {
    setTesting(true);
    try {
      const res = await apiFetch<any>("/admin/workers/heartbeat", { method: "POST" });
      pushToast(
        res.is_mock
          ? "Dev Mock mode active (connect RunPod for production GPU heartbeat)"
          : res.online
          ? "GPU Worker heartbeat OK"
          : "GPU Worker offline / unreachable",
        res.online && !res.is_mock ? "success" : "info"
      );
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Heartbeat failed", "error");
    } finally {
      setTesting(false);
    }
  };

  const registerWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/workers", {
        method: "POST",
        body: JSON.stringify({
          worker_id: workerId,
          name: workerName,
          host_ref: hostRef,
          provider: workerProvider,
          status: "idle",
        }),
      });
      pushToast("GPU worker metadata registered", "success");
      setWorkerId("");
      setWorkerName("");
      setHostRef("");
      setShowCreate(false);
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Register worker failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      {primary && (
        <section className="admin-panel rounded-xl p-6 space-y-5">
          {/* Primary Worker Header */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className={`h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 ${
                  isPrimaryOnline
                    ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]"
                    : "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500"
                }`}
              >
                <Cpu className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-bold text-base text-[#171717] truncate">
                    {primary.name}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                      isPrimaryOnline
                        ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                        : "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isPrimaryOnline ? "bg-[var(--vc-text)] animate-pulse" : "bg-[var(--vc-text)]"
                      }`}
                    />
                    {isPrimaryOnline
                      ? isKm
                        ? "កំពុងដំណើរការ (ONLINE)"
                        : "ONLINE"
                      : String(primary.status || "OFFLINE").toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-[#737373] mt-1">
                  {isKm
                    ? "ម៉ាស៊ីន GPU មេដែលកំពុងភ្ជាប់ជាមួយ Studio សម្រាប់បំបែកភ្លេង Demucs, SoulX-SVC និង RVC v2"
                    : "Primary active GPU node serving Studio jobs (Demucs stem separation, SoulX-SVC & RVC v2)"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href="/admin/settings/integrations"
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 text-xs font-semibold text-[#171717] hover:border-[var(--vc-border-hover)] transition"
              >
                <span>{isKm ? "កំណត់ Vault GPU" : "Configure Vault"}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#737373]" />
              </Link>
              <button
                type="button"
                onClick={runHeartbeat}
                disabled={testing}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg btn-secondary px-3 text-xs font-semibold"
              >
                <RefreshCw className={`h-3.5 w-3.5 text-[var(--vc-muted)] ${testing ? "animate-spin" : ""}`} />
                <span>{isKm ? "តេស្តការតភ្ជាប់" : "Test Heartbeat"}</span>
              </button>
            </div>
          </div>

          {/* 4 Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#737373]">
                <span>{isKm ? "ស្ថានភាពតភ្ជាប់" : "Connection Status"}</span>
                <Activity className={`h-3.5 w-3.5 ${isPrimaryOnline ? "text-[var(--vc-muted)]" : "text-rose-500"}`} />
              </div>
              <div className={`text-lg font-extrabold ${isPrimaryOnline ? "text-[var(--vc-muted)]" : "text-rose-500"}`}>
                {isPrimaryOnline ? (isKm ? "ភ្ជាប់ល្អ" : "Online & Ready") : isKm ? "ដាច់ការតភ្ជាប់" : "Offline"}
              </div>
              <div className="text-[11px] text-[#737373]">
                {isPrimaryOnline
                  ? isKm
                    ? "រួចរាល់ទទួលការងារពី Studio"
                    : "Accepting live inference jobs"
                  : isKm
                  ? "សូមពិនិត្យ Vault ឬម៉ាស៊ីន GPU"
                  : "Check GPU host or Vault config"}
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex flex-col justify-between gap-2 min-w-0">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#737373]">
                <span>{isKm ? "ម៉ាស៊ីន GPU" : "GPU Hardware"}</span>
                <Cpu className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
              </div>
              <div className="text-base font-extrabold text-[#171717] truncate" title={String(primary.gpu_info || "")}>
                {primary.gpu_info || "—"}
              </div>
              <div className="text-[11px] text-[#737373]">
                {isKm ? "ដំណើរការលើ CUDA ពិត" : "Dedicated NVIDIA CUDA compute"}
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#737373]">
                <span>{isKm ? "ការងារកំពុងរត់" : "Active Concurrency"}</span>
                <Layers className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-lg font-extrabold text-[#171717] tabular-nums">
                  {activeJobs} / {maxJobs}
                </span>
                <span className="text-[11px] font-semibold text-[#737373] tabular-nums">
                  {concurrencyPct}%
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--vc-text)] transition-all"
                    style={{ width: `${Math.max(concurrencyPct, activeJobs > 0 ? 8 : 0)}%` }}
                  />
                </div>
                <div className="text-[11px] text-[#737373]">
                  {isKm ? `អាចបម្លែងព្រមគ្នាបាន ${maxJobs} បទ` : `Up to ${maxJobs} parallel jobs`}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#737373]">
                <span>{isKm ? "កម្រិតចំណាយប្រចាំថ្ងៃ" : "Daily Spend Cap"}</span>
                <DollarSign className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-lg font-extrabold text-[var(--vc-muted)] tabular-nums">
                  ${dailySpend.toFixed(2)}
                </span>
                <span className="text-[11px] font-medium text-[#737373] tabular-nums">
                  / ${dailyLimit.toFixed(2)}
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--vc-text)] transition-all"
                    style={{ width: `${spendPct}%` }}
                  />
                </div>
                <div className="text-[11px] text-[#737373]">
                  {isKm ? `ប្រើប្រាស់អស់ ${spendPct}% នៃកម្រិតថ្ងៃនេះ` : `${spendPct}% of daily budget used`}
                </div>
              </div>
            </div>
          </div>

          {/* Supported AI Engines Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3 text-xs">
            <span className="text-[11px] font-semibold text-[#737373]">
              {isKm ? "AI Models ដែលដំណើរការលើ GPU នេះ៖" : "AI Pipelines Served by This GPU:"}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: "Demucs htdemucs", desc: isKm ? "បំបែកភ្លេង" : "Stems" },
                { label: "SoulX-Singer-SVC", desc: isKm ? "ជម្រើស A (15s+)" : "Zero-Shot" },
                { label: "RVC v2 48kHz", desc: isKm ? "ជម្រើស B (.pth)" : "Trained Voices" },
              ].map((eng) => (
                <span
                  key={eng.label}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px]"
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${isPrimaryOnline ? "bg-[var(--vc-text)]" : "bg-zinc-400"}`} />
                  <span className="font-semibold text-[#171717]">{eng.label}</span>
                  <span className="text-[#737373]">· {eng.desc}</span>
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Secondary / Cluster Workers Card */}
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-sm text-[#171717] flex items-center gap-2">
              <Server className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>
                {isKm ? "ម៉ាស៊ីន GPU បន្ថែម (Multi-GPU Cluster)" : "Additional Cluster GPU Workers"} ({registered.length})
              </span>
            </h3>
            <p className="text-xs text-[#737373] mt-0.5">
              {isKm
                ? "សម្រាប់បន្ថែមម៉ាស៊ីន GPU ទី២ ឬទី៣ ពេលមានអ្នកប្រើច្រើន (មិនចាំបាច់បន្ថែមទេ បើម៉ាស៊ីនមេខាងលើគ្រប់គ្រាន់)"
                : "Optional extra GPU nodes for horizontal scaling when Studio traffic grows"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isKm ? "បន្ថែម Worker ថ្មី" : "Register Worker"}</span>
          </button>
        </div>

        <AdminModal
          open={showCreate}
          onClose={() => setShowCreate(false)}
          onSubmit={registerWorker}
          eyebrow={isKm ? "ហេដ្ឋារចនាសម្ព័ន្ធ GPU" : "GPU INFRASTRUCTURE"}
          title={isKm ? "ចុះបញ្ជី GPU Worker ថ្មី" : "Register GPU Worker Metadata"}
          footer={
            <div className="flex w-full justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
              >
                {isKm ? "បោះបង់" : "Cancel"}
              </button>
              <button
                type="submit"
                className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isKm ? "បន្ថែម Worker" : "Register Worker"}</span>
              </button>
            </div>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                {isKm ? "ក្រុមហ៊ុនផ្ដល់ GPU" : "Provider"}
              </label>
              <AdminSelect
                value={workerProvider}
                onChange={setWorkerProvider}
                ariaLabel="GPU Provider"
                options={[
                  { value: "vast_ai", label: "Vast.ai GPU Instance", dot: "bg-[var(--vc-text)]" },
                  { value: "runpod_pod", label: "RunPod Dedicated Pod", dot: "bg-[var(--vc-text)]" },
                  { value: "self_hosted", label: "Self-Hosted NVIDIA Server", dot: "bg-[var(--vc-text)]" },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Worker ID</label>
              <input type="text" required autoFocus value={workerId} onChange={(e) => setWorkerId(e.target.value)} placeholder="worker-rtx4090-02" className="w-full rounded-lg border border-[var(--vc-border)] bg-[#0D1126] px-3 py-2 text-xs font-mono text-white outline-none focus:border-[var(--vc-border-hover)]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">{isKm ? "ឈ្មោះ Worker" : "Worker Name"}</label>
              <input type="text" required value={workerName} onChange={(e) => setWorkerName(e.target.value)} placeholder="Vast.ai JP RTX 4090 #2" className="w-full rounded-lg border border-[var(--vc-border)] bg-[#0D1126] px-3 py-2 text-xs text-white outline-none focus:border-[var(--vc-border-hover)]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Host / Endpoint URL</label>
              <input type="text" required value={hostRef} onChange={(e) => setHostRef(e.target.value)} placeholder="http://175.155.64.164:19910" className="w-full rounded-lg border border-[var(--vc-border)] bg-[#0D1126] px-3 py-2 text-xs font-mono text-white outline-none focus:border-[var(--vc-border-hover)]" />
            </div>
          </div>
        </AdminModal>

        {registered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA] px-4 py-6 text-center space-y-1.5">
            <div className="text-xs font-semibold text-[#171717]">
              {isKm
                ? "មិនទាន់មានម៉ាស៊ីន GPU បន្ថែមទេ — កំពុងប្រើម៉ាស៊ីនមេខាងលើតែមួយ"
                : "No additional cluster workers registered"}
            </div>
            <p className="text-[11px] text-[#737373] max-w-md mx-auto">
              {isKm
                ? "ម៉ាស៊ីន Primary GPU Worker ខាងលើកំពុងដំណើរការការងារ Studio ទាំងអស់រួចរាល់ហើយ។ ចុច «+ បន្ថែម Worker ថ្មី» នៅពេលបងចង់បន្ថែមម៉ាស៊ីន GPU ទី២។"
                : "Your Primary GPU Worker above is already handling all Studio jobs. Register extra workers here only when scaling to multiple GPU servers."}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            {registered.map((w: any) => (
              <div
                key={w.worker_id}
                className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#171717] truncate">{w.name}</div>
                  <div className="font-mono text-[11px] text-[var(--vc-muted)] truncate mt-0.5">{w.host_ref}</div>
                </div>
                <span className="shrink-0 rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] text-[var(--vc-muted)] px-2.5 py-0.5 uppercase font-bold text-[10px]">
                  {w.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AdminSecurityCenterModule({
  data,
  isKm,
  onRefresh,
  pushToast,
}: BaseProps & { data: any }) {
  const revokeSession = async (id: string) => {
    if (!window.confirm("Revoke this active session immediately?")) return;
    try {
      await apiFetch(`/admin/security-center/sessions/${id}/revoke`, { method: "POST" });
      pushToast("Session revoked", "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Revoke failed", "error");
    }
  };

  const sessions = data?.active_sessions || [];
  const alerts = data?.alerts || [];

  return (
    <div className="space-y-6">
      {alerts.length > 0 && (
        <section className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-2 text-xs">
          <div className="font-bold text-rose-500">{isKm ? "ការព្រមានសុវត្ថិភាព" : "Active Security Alerts"}</div>
          {alerts.map((a: any, idx: number) => (
            <div key={idx} className="text-rose-500">
              [{a.severity.toUpperCase()}] {a.message}
            </div>
          ))}
        </section>
      )}

      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
          <Shield className="h-4 w-4 text-[var(--vc-muted)]" />
          <span>{isKm ? "សម័យប្រើប្រាស់សកម្ម (Active Sessions)" : "Active Platform Sessions"} ({sessions.length})</span>
        </h2>
        <div className="divide-y divide-[#E5E7EB] text-xs">
          {sessions.map((s: any) => (
            <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-[#171717]">
                  {s.user_email} <span className="uppercase text-[10px] text-[var(--vc-muted)] ml-1">{s.user_role}</span>
                </div>
                <div className="text-[#737373] truncate">
                  IP: {s.ip_address || "n/a"} • {new Date(s.created_at).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => revokeSession(s.id)}
                className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 py-1 font-semibold text-rose-500 hover:bg-[var(--vc-subcard)]"
              >
                Revoke
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminBackupModule({
  data,
  isKm,
  onRefresh,
  pushToast,
}: BaseProps & { data: any }) {
  const [creating, setCreating] = useState(false);
  const snapshots = data?.snapshots || [];

  const createSnapshot = async () => {
    if (!window.confirm("Create a verified platform metadata backup snapshot now?")) return;
    setCreating(true);
    try {
      const res = await apiFetch<any>("/admin/backups/metadata-snapshot", { method: "POST" });
      pushToast(`Snapshot ${res.snapshot_id} verified (SHA-256)`, "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Backup snapshot failed", "error");
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className="admin-panel rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
            <DatabaseBackup className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? "ការបម្រុងទុក និងស្តារឡើងវិញ" : "Backup & Disaster Recovery"}</span>
          </h2>
          <p className="text-xs text-[#737373] mt-0.5">{data?.database_pitr_provider}</p>
        </div>
        <button
          type="button"
          onClick={createSnapshot}
          disabled={creating}
          className="btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
        >
          <DatabaseBackup className="h-3.5 w-3.5" />
          <span>{creating ? "Creating..." : isKm ? "បង្កើត Metadata Snapshot" : "Create Verified Metadata Snapshot"}</span>
        </button>
      </div>

      {snapshots.length === 0 ? (
        <p className="text-xs text-[#737373] py-4">
          {isKm ? "មិនទាន់មាន Snapshot ដែលបានផ្ទៀងផ្ទាត់នៅឡើយទេ។" : "No verified metadata snapshots created yet."}
        </p>
      ) : (
        <div className="divide-y divide-[#E5E7EB] text-xs">
          {snapshots.map((s: any) => (
            <div key={s.snapshot_id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono font-bold text-[#171717]">{s.snapshot_id}</div>
                <div className="text-[#737373] font-mono text-[11px]">
                  SHA-256: {String(s.sha256 || "").slice(0, 20)}... • {s.size_bytes} bytes • {new Date(s.created_at).toLocaleString()}
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2 py-0.5 font-semibold text-[var(--vc-muted)]">
                <CheckCircle2 className="h-3 w-3" /> Verified
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AdminCommandCenterSection({
  flagsData,
  approvals,
  isKm,
  onRefresh,
  pushToast,
}: BaseProps & { flagsData: any; approvals: any[] }) {
  const [flagKey, setFlagKey] = useState("");
  const [maintMsg, setMaintMsg] = useState(flagsData?.maintenance_mode?.message || "Scheduled maintenance in progress.");
  const maintEnabled = Boolean(flagsData?.maintenance_mode?.enabled);

  const toggleMaintenance = async () => {
    const next = !maintEnabled;
    if (next && !window.confirm("Enable GLOBAL maintenance mode? Users will be blocked from starting new jobs.")) return;
    try {
      await apiFetch("/admin/maintenance-mode", {
        method: "PUT",
        body: JSON.stringify({ enabled: next, message: maintMsg }),
      });
      pushToast(`Maintenance mode ${next ? "ENABLED" : "DISABLED"}`, "info");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Maintenance update failed", "error");
    }
  };

  const addFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/admin/feature-flags/${encodeURIComponent(flagKey)}`, {
        method: "PUT",
        body: JSON.stringify({ enabled: true, description: `Admin flag ${flagKey}` }),
      });
      setFlagKey("");
      pushToast("Feature flag created", "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Flag update failed", "error");
    }
  };

  const decideApproval = async (id: string, status: "approved" | "rejected") => {
    try {
      await apiFetch(`/admin/approvals/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      pushToast(`Approval ${status}`, "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Decision failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-sm flex items-center gap-2 text-[#171717]">
            <Sliders className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? "Global Maintenance Mode & Feature Flags" : "Global Maintenance Mode & Feature Flags"}</span>
          </h3>
          <button
            type="button"
            onClick={toggleMaintenance}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              maintEnabled ? "bg-[var(--vc-text)] text-white border-[var(--vc-border)]" : "bg-white border-[#E5E7EB] text-[#171717]"
            }`}
          >
            {maintEnabled ? "Maintenance: ON" : "Maintenance: OFF"}
          </button>
        </div>
        <input
          type="text"
          value={maintMsg}
          onChange={(e) => setMaintMsg(e.target.value)}
          className="w-full rounded-lg admin-input px-3 py-2 text-xs"
          placeholder="Maintenance message..."
        />

        <form onSubmit={addFlag} className="flex gap-2">
          <input
            type="text"
            required
            value={flagKey}
            onChange={(e) => setFlagKey(e.target.value)}
            placeholder="feature_flag_key (e.g. khmer_stem_v2)"
            className="flex-1 rounded-lg admin-input px-3 py-2 text-xs font-mono"
          />
          <button type="submit" className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
            + Add Flag
          </button>
        </form>
        {(flagsData?.flags || []).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {(flagsData.flags || []).map((f: any) => (
              <span key={f.key} className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 text-xs font-mono">
                {f.key}: <strong className="text-[var(--vc-muted)]">{f.enabled ? "ON" : "OFF"}</strong>
              </span>
            ))}
          </div>
        )}
      </section>

      {approvals.length > 0 && (
        <section className="admin-panel rounded-xl p-6 space-y-3">
          <h3 className="font-bold text-sm text-[#171717]">Approval Workflow Queue ({approvals.length})</h3>
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {approvals.map((a: any) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-[#171717]">{a.action_type}</span> — {a.target} ({a.reason})
                </div>
                {a.status === "pending" ? (
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => decideApproval(a.id, "approved")} className="rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2 py-1 font-semibold text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)]">
                      Approve
                    </button>
                    <button type="button" onClick={() => decideApproval(a.id, "rejected")} className="rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2 py-1 font-semibold text-rose-500 hover:bg-[var(--vc-subcard)]">
                      <XCircle className="h-3 w-3 inline" /> Reject
                    </button>
                  </div>
                ) : (
                  <span className="uppercase font-bold text-[#737373]">{a.status}</span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function AdminPersonalSettingsModule({
  tab,
  profile,
  isKm,
  onRefresh,
  pushToast,
}: BaseProps & { tab: string; profile: any }) {
  const prefs = profile?.preferences || {};
  const [alertFailed, setAlertFailed] = useState<boolean>(prefs.alert_failed_jobs ?? true);
  const [alertSec, setAlertSec] = useState<boolean>(prefs.alert_security_events ?? true);
  const [alertAbuse, setAlertAbuse] = useState<boolean>(prefs.alert_abuse_reports ?? true);
  const [alertWorker, setAlertWorker] = useState<boolean>(prefs.alert_worker_offline ?? true);

  const savePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/me/preferences", {
        method: "PUT",
        body: JSON.stringify({
          alert_failed_jobs: alertFailed,
          alert_security_events: alertSec,
          alert_abuse_reports: alertAbuse,
          alert_worker_offline: alertWorker,
        }),
      });
      pushToast(isKm ? "បានរក្សាទុកការកំណត់ការជូនដំណឹង" : "Notification preferences saved!", "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Save failed", "error");
    }
  };

  if (tab === "profile") {
    return (
      <section className="admin-panel rounded-xl p-6 space-y-3 text-sm">
        <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
          <UserCircle className="h-4 w-4 text-[var(--vc-muted)]" />
          <span>{isKm ? "ប្រវត្តិរូបអ្នកគ្រប់គ្រង" : "Admin Profile"}</span>
        </h2>
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3">
            <div className="text-[#737373]">Email</div>
            <div className="font-semibold text-[#171717] mt-1">{profile?.email}</div>
          </div>
          <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3">
            <div className="text-[#737373]">Role</div>
            <div className="font-semibold text-[var(--vc-muted)] uppercase mt-1">{profile?.role}</div>
          </div>
        </div>
      </section>
    );
  }

  if (tab === "personal-security") {
    return (
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
          <Lock className="h-4 w-4 text-[var(--vc-muted)]" />
          <span>{isKm ? "សុវត្ថិភាពផ្ទាល់ខ្លួន និងសម័យសកម្ម" : "Personal Security & Active Sessions"}</span>
        </h2>
        <div className="divide-y divide-[#E5E7EB] text-xs">
          {(profile?.active_sessions || []).map((s: any) => (
            <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-[#171717] font-mono">{s.ip_address || "local"} — {s.user_agent}</span>
              <span className="text-[#737373]">{new Date(s.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={savePrefs} className="admin-panel rounded-xl p-6 space-y-4">
      <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
        <Bell className="h-4 w-4 text-[var(--vc-muted)]" />
        <span>{isKm ? "ការកំណត់ការជូនដំណឹង Admin" : "Admin Notification Preferences"}</span>
      </h2>
      <div className="space-y-2.5 text-xs">
        {[
          { label: "Failed AI Jobs Alerts", val: alertFailed, set: setAlertFailed },
          { label: "Security & Auth Alerts", val: alertSec, set: setAlertSec },
          { label: "New Abuse Reports", val: alertAbuse, set: setAlertAbuse },
          { label: "GPU Worker Offline Alerts", val: alertWorker, set: setAlertWorker },
        ].map((row) => (
          <label key={row.label} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3 cursor-pointer">
            <span className="font-medium text-[#171717]">{row.label}</span>
            <input type="checkbox" checked={row.val} onChange={(e) => row.set(e.target.checked)} className="accent-[#3B82F6] h-4 w-4" />
          </label>
        ))}
      </div>
      <button type="submit" className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
        {isKm ? "រក្សាទុកការកំណត់" : "Save Preferences"}
      </button>
    </form>
  );
}
