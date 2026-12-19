"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import { AdminSelect } from "@/components/AdminSelect";
import {
  getLocalizedNavLabel,
  getLocalizedStatusLabel,
  resolveStudioNavIcon,
  type StudioNavNode,
  type StudioNavStatus,
} from "@/lib/studio-nav-icons";

interface NavVersionSummary {
  version: number;
  is_published: boolean;
  change_summary: string;
  published_by: string | null;
  created_at: string | null;
  item_count: number;
}

interface AdminNavState {
  published_version: number;
  published_at: string | null;
  has_unpublished_changes: boolean;
  items: StudioNavNode[];
  tree: StudioNavNode[];
  allowed_icons: string[];
  valid_statuses: StudioNavStatus[];
  valid_visibility_scopes: Array<"authenticated" | "role" | "plan" | "feature">;
  status_labels: Record<StudioNavStatus, { en: string; km: string }>;
  versions: NavVersionSummary[];
}

interface PreviewResponse {
  simulated_role: string;
  simulated_plan: string;
  items: StudioNavNode[];
}

const STATUS_BADGE_CLASS: Record<StudioNavStatus, string> = {
  ACTIVE: "bg-[var(--vc-subcard)] text-[var(--vc-muted)] border-[var(--vc-border)]",
  COMING_SOON: "bg-[var(--vc-subcard)] text-rose-500 border-[var(--vc-border)]",
  BETA: "bg-[var(--vc-subcard)] text-[var(--vc-muted)] border-[var(--vc-border)]",
  MAINTENANCE: "bg-[var(--vc-subcard)] text-rose-500 border-[var(--vc-border)]",
  DISABLED: "bg-zinc-500/15 text-zinc-400 border-zinc-500/35",
};

const STATUS_DOT_CLASS: Record<string, string> = {
  ALL: "bg-[var(--vc-text)]",
  ACTIVE: "bg-[var(--vc-text)]",
  COMING_SOON: "bg-[var(--vc-text)]",
  BETA: "bg-[var(--vc-text)]",
  MAINTENANCE: "bg-[var(--vc-text)]",
  DISABLED: "bg-zinc-500",
};

function formatStatusLabel(st: string) {
  if (st === "ALL") return "All Statuses";
  return st
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

function CustomStatusDropdown({
  value,
  options,
  disabled,
  onChange,
  variant = "row",
}: {
  value: string;
  options: string[];
  disabled?: boolean;
  onChange: (next: string) => void;
  variant?: "filter" | "row";
}) {
  return (
    <AdminSelect
      value={value}
      disabled={disabled}
      size={variant === "filter" ? "sm" : "xs"}
      className={variant === "filter" ? "w-36" : "w-[116px]"}
      minMenuWidth={156}
      onChange={onChange}
      options={options.map((opt) => ({
        value: opt,
        label: formatStatusLabel(opt),
        dot: STATUS_DOT_CLASS[opt] || "bg-zinc-400",
        pill:
          variant === "row"
            ? STATUS_BADGE_CLASS[opt as StudioNavStatus] || "border-zinc-700 bg-zinc-900 text-zinc-300"
            : undefined,
      }))}
    />
  );
}

function CustomOptionDropdown({
  value,
  options,
  onChange,
}: {
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (next: string) => void;
}) {
  return (
    <AdminSelect
      value={value}
      options={options}
      size="xs"
      className="flex-1 min-w-0"
      minMenuWidth={136}
      onChange={onChange}
    />
  );
}

const EMPTY_FORM = {
  id: "",
  menu_key: "",
  parent_id: "",
  label_en: "",
  label_km: "",
  description_en: "",
  description_km: "",
  icon: "Sparkles",
  route_path: "",
  is_external: false,
  display_order: 80,
  is_visible: true,
  visibility_scope: "authenticated" as "authenticated" | "role" | "plan" | "feature",
  status: "COMING_SOON" as StudioNavStatus,
  required_feature_key: "",
  required_permission: "",
  required_plan: "",
  allowed_roles: ["user", "admin"],
};

export function AdminStudioNavigationManager() {
  const { pushToast } = useToast();
  const [state, setState] = useState<AdminNavState | null>(null);
  const [loading, setLoading] = useState(true);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Preview state
  const [previewOpen, setPreviewOpen] = useState(true);
  const [previewLocale, setPreviewLocale] = useState<"en" | "km">("en");
  const [previewRole, setPreviewRole] = useState<"user" | "admin">("user");
  const [previewPlan, setPreviewPlan] = useState("free");
  const [previewData, setPreviewData] = useState<PreviewResponse | null>(null);

  // Create/Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Publish & Rollback modal state
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishSummary, setPublishSummary] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);

  // Drag & Drop state
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      try {
        const data = await apiFetch<AdminNavState>(
          `/admin/studio-navigation?include_archived=${includeArchived}`
        );
        setState(data);
      } catch (err: any) {
        const settings = await apiFetch<{ items?: Array<{ key: string; value_json?: any }> }>("/admin/settings").catch(() => ({ items: [] }));
        const row = (settings.items || []).find((item) => item.key === "studio_navigation");
        setState((row?.value_json as AdminNavState) || { items: [], published_version: 0, draft_version: 0, published_at: null, drafts: [] });
      }
    } catch (err: any) {
      pushToast("Studio navigation backend is unavailable; showing saved/static defaults.", "info");
    } finally {
      setLoading(false);
    }
  }, [includeArchived, pushToast]);

  const loadPreview = useCallback(async () => {
    try {
      const data = await apiFetch<PreviewResponse>(
        `/admin/studio-navigation/preview?role=${previewRole}&plan=${encodeURIComponent(previewPlan)}`
      );
      setPreviewData(data);
    } catch {
      // ignore preview error
    }
  }, [previewRole, previewPlan]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    if (previewOpen && state) {
      loadPreview();
    }
  }, [previewOpen, state, loadPreview]);

  const rootItems = useMemo(
    () => (state?.items || []).filter((i) => !i.parent_id && !i.is_archived),
    [state]
  );

  const filteredItems = useMemo(() => {
    const items = state?.items || [];
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.menu_key.toLowerCase().includes(q) ||
        item.label_en.toLowerCase().includes(q) ||
        item.label_km.toLowerCase().includes(q) ||
        (item.route_path || "").toLowerCase().includes(q)
      );
    });
  }, [state, search, statusFilter]);

  const openCreateModal = (parentId = "") => {
    setIsEditing(false);
    setForm({
      ...EMPTY_FORM,
      parent_id: parentId,
      display_order: (state?.items.length || 0) * 10 + 10,
    });
    setEditorOpen(true);
  };

  const openEditModal = (item: StudioNavNode) => {
    setIsEditing(true);
    setForm({
      id: item.id,
      menu_key: item.menu_key,
      parent_id: item.parent_id || "",
      label_en: item.label_en,
      label_km: item.label_km,
      description_en: item.description_en || "",
      description_km: item.description_km || "",
      icon: item.icon || "LayoutDashboard",
      route_path: item.route_path || "",
      is_external: Boolean(item.is_external),
      display_order: item.display_order,
      is_visible: item.is_visible,
      visibility_scope: item.visibility_scope || "authenticated",
      status: item.status,
      required_feature_key: item.required_feature_key || "",
      required_permission: item.required_permission || "",
      required_plan: item.required_plan || "",
      allowed_roles: item.allowed_roles || ["user", "admin"],
    });
    setEditorOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        parent_id: form.parent_id || null,
        label_en: form.label_en.trim(),
        label_km: form.label_km.trim(),
        description_en: form.description_en.trim(),
        description_km: form.description_km.trim(),
        icon: form.icon,
        route_path: form.route_path.trim() || null,
        is_external: form.is_external,
        display_order: Number(form.display_order) || 0,
        is_visible: form.is_visible,
        visibility_scope: form.visibility_scope,
        status: form.status,
        required_feature_key: form.required_feature_key.trim() || null,
        required_permission: form.required_permission.trim() || null,
        required_plan: form.required_plan.trim() || null,
        allowed_roles: form.allowed_roles,
      };
      if (isEditing) {
        await apiFetch(`/admin/studio-navigation/items/${form.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        pushToast("Navigation item updated in draft.", "success");
      } else {
        await apiFetch("/admin/studio-navigation/items", {
          method: "POST",
          body: JSON.stringify({ ...payload, menu_key: form.menu_key.trim().toLowerCase() }),
        });
        pushToast("Navigation item created in draft.", "success");
      }
      setEditorOpen(false);
      await loadState();
    } catch (err: any) {
      pushToast("Navigation draft persistence requires the Studio Navigation backend.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (item: StudioNavNode, nextStatus: StudioNavStatus) => {
    try {
      await apiFetch(`/admin/studio-navigation/items/${item.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      pushToast(`${item.label_en} → ${nextStatus} (draft)`, "success");
      await loadState();
    } catch (err: any) {
      pushToast("Navigation status is managed by the Studio Navigation backend.", "info");
    }
  };

  const handleToggleVisibility = async (item: StudioNavNode) => {
    try {
      await apiFetch(`/admin/studio-navigation/items/${item.id}/visibility`, {
        method: "PATCH",
        body: JSON.stringify({ is_visible: !item.is_visible }),
      });
      pushToast(
        `${item.label_en} ${!item.is_visible ? "shown" : "hidden"} in draft`,
        "success"
      );
      await loadState();
    } catch (err: any) {
      pushToast("Navigation visibility is managed by the Studio Navigation backend.", "info");
    }
  };

  const handleArchiveToggle = async (item: StudioNavNode) => {
    const restore = Boolean(item.is_archived);
    if (
      !restore &&
      !window.confirm(
        `Archive "${item.label_en}" (${item.menu_key})? It will be hidden and set to DISABLED until restored.`
      )
    ) {
      return;
    }
    try {
      await apiFetch(
        `/admin/studio-navigation/items/${item.id}?restore=${restore}`,
        { method: "DELETE" }
      );
      pushToast(restore ? "Item restored to draft." : "Item safely archived.", "success");
      await loadState();
    } catch (err: any) {
      pushToast("Archive operation requires the Studio Navigation backend.", "info");
    }
  };

  const persistSiblingOrder = async (siblings: StudioNavNode[]) => {
    try {
      await apiFetch("/admin/studio-navigation/reorder", {
        method: "POST",
        body: JSON.stringify({
          items: siblings.map((s, idx) => ({
            id: s.id,
            parent_id: s.parent_id,
            display_order: (idx + 1) * 10,
          })),
        }),
      });
      pushToast("Menu order updated in draft.", "success");
      await loadState();
    } catch (err: any) {
      pushToast("Reorder requires the Studio Navigation backend.", "info");
    }
  };

  const moveItem = async (item: StudioNavNode, direction: -1 | 1) => {
    const siblings = (state?.items || [])
      .filter((x) => !x.is_archived && x.parent_id === item.parent_id)
      .sort((a, b) => a.display_order - b.display_order);
    const idx = siblings.findIndex((s) => s.id === item.id);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= siblings.length) return;
    const reordered = [...siblings];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    await persistSiblingOrder(reordered);
  };

  const handleDropOnItem = async (target: StudioNavNode) => {
    if (!draggedId || draggedId === target.id || !state) return;
    const dragged = state.items.find((i) => i.id === draggedId);
    setDraggedId(null);
    if (!dragged || dragged.parent_id !== target.parent_id) {
      pushToast("Drag and drop reorders items within the same menu level.", "info");
      return;
    }
    const siblings = state.items
      .filter((x) => !x.is_archived && x.parent_id === target.parent_id)
      .sort((a, b) => a.display_order - b.display_order);
    const fromIdx = siblings.findIndex((s) => s.id === dragged.id);
    const toIdx = siblings.findIndex((s) => s.id === target.id);
    if (fromIdx < 0 || toIdx < 0) return;
    const reordered = [...siblings];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    await persistSiblingOrder(reordered);
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await apiFetch("/admin/studio-navigation/publish", {
        method: "POST",
        body: JSON.stringify({
          change_summary: publishSummary.trim() || "Published Studio navigation update",
        }),
      });
      pushToast("Studio navigation published! Live Studio now reflects the new version.", "success");
      setPublishModalOpen(false);
      setPublishSummary("");
      await loadState();
    } catch (err: any) {
      pushToast("Publish requires the Studio Navigation backend.", "info");
    } finally {
      setPublishing(false);
    }
  };

  const handleRollback = async (version: number) => {
    const reason = window.prompt(
      `Super Admin Confirmation: Roll back live Studio navigation to v${version}? Enter audit reason:`,
      `Rollback to v${version}`
    );
    if (!reason || reason.trim().length < 3) return;
    try {
      await apiFetch(
        `/admin/studio-navigation/rollback/${version}?reason=${encodeURIComponent(reason.trim())}`,
        { method: "POST" }
      );
      pushToast(`Rolled back and published snapshot from v${version}.`, "success");
      await loadState();
    } catch (err: any) {
      pushToast("Rollback requires the Studio Navigation backend.", "info");
    }
  };

  const parentNameMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const item of state?.items || []) {
      m[item.id] = item.label_en;
    }
    return m;
  }, [state]);

  return (
    <div className="space-y-6">
      {/* Header & Action Bar */}
      <div className="admin-panel rounded-xl p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-bold text-zinc-100">Studio Navigation Management</h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-semibold text-[var(--vc-muted)]">
              <CheckCircle2 className="h-3 w-3" />
              Live v{state?.published_version ?? "—"}
            </span>
            {state?.has_unpublished_changes && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-semibold text-rose-500">
                <Clock className="h-3 w-3" />
                Draft
              </span>
            )}
          </div>
          <p className="text-[11px] text-zinc-400 truncate">
            Dynamically manage User Studio menus, submenus, EN/KH labels, icons, ordering, visibility, and rollout statuses.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 px-2.5 text-[11px] font-semibold text-zinc-100 whitespace-nowrap transition"
          >
            <Eye className="h-3.5 w-3.5" />
            {previewOpen ? "Hide Preview" : "Preview"}
          </button>
          <button
            type="button"
            onClick={() => setVersionsOpen((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 px-2.5 text-[11px] font-semibold text-zinc-100 whitespace-nowrap transition"
          >
            <History className="h-3.5 w-3.5" />
            Versions ({state?.versions.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => openCreateModal("")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] hover:bg-[var(--vc-subcard)] px-2.5 text-[11px] font-semibold text-rose-500 whitespace-nowrap transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Item
          </button>
          <button
            type="button"
            onClick={() => setPublishModalOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--vc-text)] hover:bg-[#8A12D6] px-3 text-[11px] font-semibold text-[var(--vc-canvas)] whitespace-nowrap shadow-sm transition"
          >
            <Send className="h-3.5 w-3.5" />
            Publish
          </button>
        </div>
      </div>

      {/* Version History & Super Admin Rollback Drawer */}
      {versionsOpen && state && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
              <History className="h-4 w-4 text-rose-500" />
              Published Version History (Super Admin Rollback)
            </h2>
            <button
              type="button"
              onClick={() => setVersionsOpen(false)}
              className="text-zinc-400 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="divide-y divide-zinc-800">
            {state.versions.map((ver) => (
              <div key={ver.version} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-zinc-100">v{ver.version}</span>
                    {ver.is_published && (
                      <span className="rounded-md bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--vc-muted)]">
                        LIVE
                      </span>
                    )}
                    <span className="text-zinc-400">{ver.item_count} items</span>
                  </div>
                  <div className="text-zinc-400 mt-0.5">{ver.change_summary}</div>
                </div>
                {!ver.is_published && (
                  <button
                    type="button"
                    onClick={() => handleRollback(ver.version)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] hover:bg-[var(--vc-subcard)] px-2.5 py-1.5 text-[11px] font-semibold text-rose-500 transition"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Rollback
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split: Navigation Table + Live Studio Sidebar Preview */}
      <div className={`grid gap-4 items-start ${previewOpen ? "grid-cols-1 lg:grid-cols-[1fr_275px]" : "grid-cols-1"}`}>
        {/* Left: Searchable, Drag-and-Drop Navigation Registry */}
        <div className="admin-panel rounded-xl overflow-visible min-w-0">
          <div className="p-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu key, label, or route..."
                className="w-full h-8 rounded-lg border border-zinc-700 bg-zinc-950 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[var(--vc-border-hover)]"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <CustomStatusDropdown
                variant="filter"
                value={statusFilter}
                options={["ALL", ...(state?.valid_statuses || [])]}
                onChange={(next) => setStatusFilter(next)}
              />
              <label className="inline-flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(e) => setIncludeArchived(e.target.checked)}
                  className="rounded-md border-zinc-700"
                />
                Archived
              </label>
              <button
                type="button"
                onClick={loadState}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-400 hover:text-zinc-100"
                title="Refresh"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-zinc-400">Loading navigation registry...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 bg-zinc-950/60 text-[10px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-2.5 py-2.5 w-[86px]">Order</th>
                    <th className="px-2.5 py-2.5">Menu (EN / KH)</th>
                    <th className="px-2.5 py-2.5 w-[155px]">Route</th>
                    <th className="px-2.5 py-2.5 w-[108px]">Status</th>
                    <th className="px-2.5 py-2.5 text-right w-[104px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80">
                  {filteredItems.map((item) => {
                    const Icon = resolveStudioNavIcon(item.icon);
                    return (
                      <tr
                        key={item.id}
                        draggable={!item.is_archived}
                        onDragStart={() => setDraggedId(item.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropOnItem(item)}
                        className={`hover:bg-zinc-800/40 transition-colors ${
                          item.is_archived ? "opacity-50" : ""
                        }`}
                      >
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <div className="flex items-center gap-0.5 text-zinc-500">
                            <GripVertical className="h-3.5 w-3.5 cursor-grab" />
                            <button
                              type="button"
                              onClick={() => moveItem(item, -1)}
                              className="p-0.5 hover:text-zinc-100"
                              title="Move up"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItem(item, 1)}
                              className="p-0.5 hover:text-zinc-100"
                              title="Move down"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <span className="font-mono text-[10px] text-zinc-500 ml-0.5 tabular-nums">
                              {item.display_order}
                            </span>
                          </div>
                        </td>
                        <td className="px-2.5 py-2 max-w-[240px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="h-7 w-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center shrink-0">
                              <Icon className="h-3.5 w-3.5 text-rose-500" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-zinc-100 truncate">
                                {item.label_en}
                                <span className="ml-1 font-normal text-zinc-400">
                                  / {item.label_km}
                                </span>
                              </div>
                              <div className="font-mono text-[10px] text-zinc-500 truncate">
                                {item.menu_key}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2.5 py-2 max-w-[155px]">
                          <div className="font-mono text-[10px] text-zinc-300 truncate" title={item.route_path || ""}>
                            {item.route_path || <span className="text-zinc-500">(Group)</span>}
                          </div>
                          {item.parent_id && (
                            <div className="text-[10px] text-zinc-500 truncate">
                              ↳ {parentNameMap[item.parent_id] || "—"}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2">
                          <CustomStatusDropdown
                            variant="row"
                            value={item.status}
                            disabled={Boolean(item.is_archived)}
                            options={state?.valid_statuses || []}
                            onChange={(next) => handleQuickStatus(item, next as StudioNavStatus)}
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleVisibility(item)}
                              title={item.is_visible ? "Hide from Studio" : "Show in Studio"}
                              className="p-1.5 rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-300 hover:text-white"
                            >
                              {item.is_visible ? (
                                <Eye className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5 text-zinc-500" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title="Edit item"
                              className="p-1.5 rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-300 hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleArchiveToggle(item)}
                              title={item.is_archived ? "Restore item" : "Archive item"}
                              className="p-1.5 rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-400 hover:text-rose-500"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Authentic Studio Sidebar Live Draft Preview */}
        {previewOpen && (
          <div className="admin-panel rounded-xl bg-[#0D1126] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Studio Sidebar Preview
                </h2>
                <p className="text-[11px] text-zinc-500">Draft preview before publishing</p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewLocale("en")}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                    previewLocale === "en" ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]" : "bg-zinc-900 text-zinc-400"
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLocale("km")}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                    previewLocale === "km" ? "bg-[var(--vc-text)] text-[var(--vc-canvas)]" : "bg-zinc-900 text-zinc-400"
                  }`}
                >
                  KH
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <CustomOptionDropdown
                value={previewRole}
                options={[
                  { value: "user", label: "Role: Studio User" },
                  { value: "admin", label: "Role: Admin" },
                ]}
                onChange={(next) => setPreviewRole(next as "user" | "admin")}
              />
              <CustomOptionDropdown
                value={previewPlan}
                options={[
                  { value: "free", label: "Plan: Free" },
                  { value: "pro", label: "Plan: Pro" },
                  { value: "studio", label: "Plan: Studio" },
                ]}
                onChange={(next) => setPreviewPlan(next)}
              />
            </div>

            <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-canvas)] p-3 space-y-1">
              {(previewData?.items || []).map((root) => {
                const RootIcon = resolveStudioNavIcon(root.icon);
                const children = root.children || [];
                return (
                  <div key={`prev-${root.id}`} className="space-y-0.5">
                    <div
                      className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs ${
                        root.clickable === false
                          ? "text-[#564F7A]"
                          : "text-[#D4D4D8] bg-[var(--vc-card)]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <RootIcon className="h-3.5 w-3.5 shrink-0 text-[var(--vc-muted)]" />
                        <span className="truncate font-medium">
                          {getLocalizedNavLabel(root, previewLocale)}
                        </span>
                      </span>
                      {children.length > 0 ? (
                        <ChevronDown className="h-3 w-3 text-[#71717A]" />
                      ) : root.status !== "ACTIVE" ? (
                        <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#A1A1AA]">
                          {getLocalizedStatusLabel(root.status, previewLocale, root)}
                        </span>
                      ) : null}
                    </div>
                    {children.length > 0 && (
                      <div className="pl-5 space-y-0.5">
                        {children.map((child) => {
                          const ChildIcon = resolveStudioNavIcon(child.icon);
                          return (
                            <div
                              key={`prev-c-${child.id}`}
                              className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-[11px] ${
                                child.clickable === false ? "text-[#564F7A]" : "text-[#A1A1AA]"
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">
                                  {getLocalizedNavLabel(child, previewLocale)}
                                </span>
                              </span>
                              {child.status !== "ACTIVE" && (
                                <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] px-1.5 py-0.5 text-[9px] uppercase">
                                  {getLocalizedStatusLabel(child.status, previewLocale, child)}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditorOpen(false);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            onSubmit={handleSaveForm}
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto sm:overflow-visible rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="text-sm font-bold text-[#ededed]">
                {isEditing ? `Edit Menu Item (${form.menu_key})` : "Create Studio Menu Item"}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Menu Key (stable slug)</label>
                <input
                  required
                  disabled={isEditing}
                  value={form.menu_key}
                  onChange={(e) => setForm({ ...form, menu_key: e.target.value })}
                  placeholder="e.g. ai_mastering"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Parent Menu (optional)</label>
                <AdminSelect
                  value={form.parent_id}
                  onChange={(next) => setForm({ ...form, parent_id: next })}
                  ariaLabel="Parent Menu"
                  options={[
                    { value: "", label: "None (Top-level Main Menu)" },
                    ...rootItems
                      .filter((r) => r.id !== form.id)
                      .map((r) => ({ value: r.id, label: `${r.label_en} (${r.menu_key})` })),
                  ]}
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">English Label</label>
                <input
                  required
                  value={form.label_en}
                  onChange={(e) => setForm({ ...form, label_en: e.target.value })}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Khmer Label (ភាសាខ្មែរ)</label>
                <input
                  required
                  value={form.label_km}
                  onChange={(e) => setForm({ ...form, label_km: e.target.value })}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Route Path or Approved HTTPS URL</label>
                <input
                  value={form.route_path}
                  onChange={(e) => setForm({ ...form, route_path: e.target.value })}
                  placeholder="/create or https://docs.musickh.com"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 mb-1">Status</label>
                  <AdminSelect
                    value={form.status}
                    onChange={(next) => setForm({ ...form, status: next as StudioNavStatus })}
                    ariaLabel="Status"
                    options={(state?.valid_statuses || []).map((st) => ({
                      value: st,
                      label: st,
                    }))}
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Order</label>
                  <input
                    type="number"
                    value={form.display_order}
                    onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-zinc-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Visibility Scope</label>
                <AdminSelect
                  value={form.visibility_scope}
                  onChange={(next) =>
                    setForm({
                      ...form,
                      visibility_scope: next as "authenticated" | "role" | "plan" | "feature",
                    })
                  }
                  ariaLabel="Visibility Scope"
                  options={[
                    { value: "authenticated", label: "All Authenticated Studio Users" },
                    { value: "role", label: "Role-Based" },
                    { value: "plan", label: "Subscription Plan-Based" },
                    { value: "feature", label: "Feature-Access-Based" },
                  ]}
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Required Feature Key (optional)</label>
                <input
                  value={form.required_feature_key}
                  onChange={(e) => setForm({ ...form, required_feature_key: e.target.value })}
                  placeholder="e.g. ai_music_generator"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="block text-zinc-400">Lucide Icon</label>
              <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl border border-zinc-800 bg-zinc-900/60">
                {(state?.allowed_icons || []).map((iconName) => {
                  const Ic = resolveStudioNavIcon(iconName);
                  return (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setForm({ ...form, icon: iconName })}
                      title={iconName}
                      className={`h-8 rounded-lg flex items-center justify-center border transition ${
                        form.icon === iconName
                          ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white"
                      }`}
                    >
                      <Ic className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-1.5 text-zinc-300">
                <input
                  type="checkbox"
                  checked={form.is_visible}
                  onChange={(e) => setForm({ ...form, is_visible: e.target.checked })}
                />
                Visible in Studio
              </label>
              <label className="inline-flex items-center gap-1.5 text-zinc-300">
                <input
                  type="checkbox"
                  checked={form.is_external}
                  onChange={(e) => setForm({ ...form, is_external: e.target.checked })}
                />
                Approved External URL
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0f0f10] px-4 text-xs font-semibold text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ededed] hover:bg-white px-4 text-xs font-semibold text-[#000000] transition disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? "Saving..." : "Save to Draft"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Publish Confirmation Modal */}
      {publishModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPublishModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <ShieldAlert className="h-4 w-4" />
                <h2 className="text-sm font-bold text-[#ededed]">Publish Navigation to Live Studio</h2>
              </div>
              <button
                type="button"
                onClick={() => setPublishModalOpen(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#a1a1aa]">
              Publishing immediately updates User Studio navigation and backend feature-status enforcement for all users without requiring a frontend rebuild. Every publish is recorded in Admin Audit Logs.
            </p>
            <div>
              <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">Change Summary (Audit Log)</label>
              <input
                type="text"
                value={publishSummary}
                onChange={(e) => setPublishSummary(e.target.value)}
                placeholder="e.g. Mark Song Extension as Beta"
                className="admin-input w-full rounded-lg px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setPublishModalOpen(false)}
                className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0f0f10] px-4 text-xs font-semibold text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublish}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ededed] hover:bg-white px-4 text-xs font-semibold text-[#000000] transition disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {publishing ? "Publishing..." : "Confirm & Publish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
