"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Edit3, Eye, EyeOff, History, ListTree, Search, ShieldAlert } from "lucide-react";
import { AdminKpiCard } from "@/components/admin/ui/AdminKpiCard/AdminKpiCard";
import { AdminModal } from "@/components/admin/ui/AdminModal/AdminModal";
import { AdminPageHeader } from "@/components/admin/ui/AdminPageHeader/AdminPageHeader";
import { AdminStatusBadge } from "@/components/admin/ui/AdminStatusBadge/AdminStatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { adminApiFetch } from "@/lib/api";
import type { JavaNavGroupDto, JavaNavItemDto } from "@/lib/admin-navigation";
import styles from "./AdminMenuManager.module.css";

interface NavAuditLog {
  id: string;
  adminId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
  createdAt: string;
}

type EditTarget =
  | { kind: "group"; group: JavaNavGroupDto }
  | { kind: "item"; item: JavaNavItemDto };

export function AdminMenuManager() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [groups, setGroups] = useState<JavaNavGroupDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<NavAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"groups" | "audit">("groups");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);

  const [formSortOrder, setFormSortOrder] = useState("1");
  const [formActive, setFormActive] = useState(true);
  const [formLabelKm, setFormLabelKm] = useState("");
  const [formLabelEn, setFormLabelEn] = useState("");
  const [formDescKm, setFormDescKm] = useState("");
  const [formDescEn, setFormDescEn] = useState("");
  const [formRoute, setFormRoute] = useState("");
  const [formPermission, setFormPermission] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [groupRows, logRows] = await Promise.all([
        adminApiFetch<JavaNavGroupDto[]>("/admin/navigation/groups"),
        adminApiFetch<NavAuditLog[]>("/admin/navigation/audit-logs").catch(() => []),
      ]);
      setGroups(Array.isArray(groupRows) ? groupRows : []);
      setAuditLogs(Array.isArray(logRows) ? logRows : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load Admin navigation configuration.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) => {
      const km = g.translations?.km?.label?.toLowerCase() || "";
      const en = g.translations?.en?.label?.toLowerCase() || "";
      const itemMatch = (g.items || []).some(
        (i) =>
          i.itemKey.toLowerCase().includes(q) ||
          i.route.toLowerCase().includes(q) ||
          (i.translations?.km?.label?.toLowerCase() || "").includes(q) ||
          (i.translations?.en?.label?.toLowerCase() || "").includes(q)
      );
      return g.groupKey.toLowerCase().includes(q) || km.includes(q) || en.includes(q) || itemMatch;
    });
  }, [groups, search]);

  const activeGroupCount = useMemo(() => groups.filter((g) => g.isActive).length, [groups]);
  const totalItemsCount = useMemo(
    () => groups.reduce((sum, g) => sum + (g.items?.length || 0), 0),
    [groups]
  );

  const openEditGroup = (group: JavaNavGroupDto) => {
    setFormSortOrder(String(group.sortOrder));
    setFormActive(group.isActive);
    setFormLabelKm(group.translations?.km?.label || "");
    setFormLabelEn(group.translations?.en?.label || "");
    setFormDescKm(group.translations?.km?.description || "");
    setFormDescEn(group.translations?.en?.description || "");
    setEditTarget({ kind: "group", group });
  };

  const openEditItem = (item: JavaNavItemDto) => {
    setFormSortOrder(String(item.sortOrder));
    setFormActive(item.isActive);
    setFormLabelKm(item.translations?.km?.label || "");
    setFormLabelEn(item.translations?.en?.label || "");
    setFormDescKm(item.translations?.km?.description || "");
    setFormDescEn(item.translations?.en?.description || "");
    setFormRoute(item.route);
    setFormPermission(item.requiredPermission || "");
    setEditTarget({ kind: "item", item });
  };

  const toggleGroupVisibility = async (group: JavaNavGroupDto) => {
    setSavingId(group.id);
    try {
      await adminApiFetch(`/admin/navigation/groups/${group.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !group.isActive }),
      });
      pushToast(isKm ? "បានធ្វើបច្ចុប្បន្នភាពស្ថានភាពក្រុមម៉ឺនុយ។" : "Updated menu group visibility.", "success");
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to update group.", "error");
    } finally {
      setSavingId(null);
    }
  };

  const toggleItemVisibility = async (item: JavaNavItemDto) => {
    setSavingId(item.id);
    try {
      await adminApiFetch(`/admin/navigation/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      pushToast(isKm ? "បានធ្វើបច្ចុប្បន្នភាពស្ថានភាពម៉ឺនុយរង។" : "Updated submenu visibility.", "success");
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to update submenu item.", "error");
    } finally {
      setSavingId(null);
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const sortOrder = Math.max(1, Math.min(999, Number(formSortOrder) || 1));
    const targetId = editTarget.kind === "group" ? editTarget.group.id : editTarget.item.id;
    setSavingId(targetId);
    try {
      if (editTarget.kind === "group") {
        await adminApiFetch(`/admin/navigation/groups/${targetId}`, {
          method: "PATCH",
          body: JSON.stringify({
            sortOrder,
            isActive: formActive,
            labelKm: formLabelKm,
            labelEn: formLabelEn,
            descriptionKm: formDescKm,
            descriptionEn: formDescEn,
          }),
        });
      } else {
        await adminApiFetch(`/admin/navigation/items/${targetId}`, {
          method: "PATCH",
          body: JSON.stringify({
            sortOrder,
            isActive: formActive,
            route: formRoute,
            requiredPermission: formPermission,
            labelKm: formLabelKm,
            labelEn: formLabelEn,
            descriptionKm: formDescKm,
            descriptionEn: formDescEn,
          }),
        });
      }
      pushToast(isKm ? "បានរក្សាទុកការកំណត់ម៉ឺនុយរួចរាល់។" : "Saved navigation configuration.", "success");
      setEditTarget(null);
      await loadData();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to save configuration.", "error");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className={styles.container}>
      <AdminPageHeader
        eyebrow={isKm ? "ការគ្រប់គ្រងម៉ឺនុយ Admin" : "Admin Menu Control"}
        title={isKm ? "គ្រប់គ្រងម៉ឺនុយ Admin ៣០ ក្រុម" : "30-Group Admin Menu Management"}
        subtitle={
          isKm
            ? "គ្រប់គ្រងស្លាកភាសាខ្មែរ/អង់គ្លេស លំដាប់ ការបង្ហាញ និងម៉ឺនុយរងពីមូលដ្ឋានទិន្នន័យ Java Admin"
            : "Manage bilingual Khmer/English labels, sort order, visibility, and submenu configuration backed by Java Admin PostgreSQL."
        }
        isKm={isKm}
        loading={loading}
        onRefresh={() => void loadData()}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <AdminKpiCard label={isKm ? "ក្រុមសរុប" : "Total Groups"} value={groups.length} icon={ListTree} />
        <AdminKpiCard label={isKm ? "ក្រុមកំពុងបង្ហាញ" : "Active Groups"} value={activeGroupCount} tone="text-[var(--vc-muted)]" />
        <AdminKpiCard label={isKm ? "ម៉ឺនុយរងសរុប" : "Submenu Items"} value={totalItemsCount} />
        <AdminKpiCard label={isKm ? "កំណត់ត្រាសវនកម្ម" : "Audit Events"} value={auditLogs.length} icon={History} />
      </div>

      <div className={styles.toolbar}>
        <div className={styles.tabRow}>
          <button
            type="button"
            onClick={() => setActiveTab("groups")}
            className={`${styles.tabBtn} ${activeTab === "groups" ? styles.tabBtnActive : ""}`}
          >
            {isKm ? "ក្រុមម៉ឺនុយ (៣០)" : "Menu Groups (30)"}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("audit")}
            className={`${styles.tabBtn} ${activeTab === "audit" ? styles.tabBtnActive : ""}`}
          >
            {isKm ? "កំណត់ត្រាផ្លាស់ប្តូរ" : "Audit Logs"}
          </button>
        </div>

        {activeTab === "groups" && (
          <div className={styles.searchWrap}>
            <Search className={styles.searchIcon} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isKm ? "ស្វែងរកក្រុម ឬផ្លូវ..." : "Search groups, items, or routes..."}
              className={styles.searchInput}
            />
          </div>
        )}
      </div>

      {error && (
        <div className="admin-panel rounded-xl p-4 border border-[var(--vc-border)] bg-[var(--vc-subcard)] flex items-center gap-3">
          <ShieldAlert className="h-5 w-5 text-rose-500 shrink-0" />
          <span className="text-[#F5F3FF]">{error}</span>
        </div>
      )}

      {activeTab === "groups" ? (
        <div className="space-y-3">
          {filteredGroups.map((group) => {
            const isExpanded = Boolean(expanded[group.id]);
            const title = isKm
              ? group.translations?.km?.label || group.translations?.en?.label || group.groupKey
              : group.translations?.en?.label || group.groupKey;
            const altTitle = isKm
              ? group.translations?.en?.label || group.groupKey
              : group.translations?.km?.label || group.groupKey;

            return (
              <section key={group.id} className={styles.groupCard}>
                <div className={styles.groupHeader}>
                  <div className={styles.groupMeta}>
                    <button
                      type="button"
                      onClick={() => setExpanded((prev) => ({ ...prev, [group.id]: !isExpanded }))}
                      aria-expanded={isExpanded}
                      className="btn-secondary inline-flex items-center justify-center p-1.5"
                    >
                      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                    <span className={styles.orderBadge}>{String(group.sortOrder).padStart(2, "0")}</span>
                    <div className="min-w-0">
                      <div className={styles.groupTitle}>{title}</div>
                      <div className={styles.groupSub}>
                        {altTitle} · {group.groupKey} · {(group.items || []).length}{" "}
                        {isKm ? "ម៉ឺនុយរង" : "items"}
                      </div>
                    </div>
                  </div>

                  <div className={styles.actions}>
                    <AdminStatusBadge
                      tone={group.isActive ? "success" : "neutral"}
                      label={group.isActive ? (isKm ? "សកម្ម" : "Active") : isKm ? "លាក់" : "Hidden"}
                    />
                    <button
                      type="button"
                      disabled={savingId === group.id}
                      onClick={() => void toggleGroupVisibility(group)}
                      className="btn-secondary inline-flex items-center gap-1.5"
                    >
                      {group.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{group.isActive ? (isKm ? "លាក់" : "Hide") : isKm ? "បង្ហាញ" : "Show"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditGroup(group)}
                      className="btn-primary inline-flex items-center gap-1.5"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{isKm ? "កែសម្រួល" : "Edit"}</span>
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className={styles.itemsList}>
                    {(group.items || []).map((item) => {
                      const itemTitle = isKm
                        ? item.translations?.km?.label || item.translations?.en?.label || item.itemKey
                        : item.translations?.en?.label || item.itemKey;
                      return (
                        <div key={item.id} className={styles.itemRow}>
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text-primary)]">
                              #{item.sortOrder} · {itemTitle}
                            </div>
                            <div className={styles.itemRoute}>
                              {item.route}
                              {item.requiredPermission ? ` · perm: ${item.requiredPermission}` : ""}
                            </div>
                          </div>
                          <div className={styles.actions}>
                            <AdminStatusBadge
                              tone={item.isActive ? "success" : "neutral"}
                              label={item.isActive ? (isKm ? "សកម្ម" : "Active") : isKm ? "លាក់" : "Hidden"}
                            />
                            <button
                              type="button"
                              disabled={savingId === item.id}
                              onClick={() => void toggleItemVisibility(item)}
                              className="btn-secondary"
                            >
                              {item.isActive ? (isKm ? "លាក់" : "Hide") : isKm ? "បង្ហាញ" : "Show"}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditItem(item)}
                              className="btn-secondary"
                            >
                              {isKm ? "កែសម្រួល" : "Edit"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="admin-panel rounded-xl overflow-x-auto p-4">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <th className="py-2 pr-4">{isKm ? "សកម្មភាព" : "Action"}</th>
                <th className="py-2 pr-4">{isKm ? "ប្រភេទ" : "Resource"}</th>
                <th className="py-2 pr-4">{isKm ? "ព័ត៌មានលម្អិត" : "Details"}</th>
                <th className="py-2">{isKm ? "ពេលវេលា" : "Timestamp"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4 font-semibold text-[var(--vc-muted)]">{log.action}</td>
                  <td className="py-2.5 pr-4">{log.resourceType}</td>
                  <td className="py-2.5 pr-4 text-[var(--text-secondary)]">{log.details}</td>
                  <td className="py-2.5 font-mono text-[var(--text-secondary)]">
                    {log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        eyebrow={isKm ? "កែសម្រួលម៉ឺនុយ" : "Edit Navigation"}
        title={
          editTarget?.kind === "group"
            ? `${isKm ? "ក្រុម" : "Group"}: ${editTarget.group.groupKey}`
            : editTarget?.kind === "item"
              ? `${isKm ? "ម៉ឺនុយរង" : "Item"}: ${editTarget.item.itemKey}`
              : ""
        }
        footer={
          <>
            <button type="button" onClick={() => setEditTarget(null)} className="btn-secondary">
              {isKm ? "បោះបង់" : "Cancel"}
            </button>
            <button
              type="submit"
              form="admin-nav-edit-form"
              disabled={Boolean(savingId)}
              className="btn-primary"
            >
              {isKm ? "រក្សាទុក" : "Save Changes"}
            </button>
          </>
        }
      >
        <form id="admin-nav-edit-form" onSubmit={(e) => void saveEdit(e)} className={styles.formGrid}>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={styles.fieldLabel}>{isKm ? "លំដាប់" : "Sort Order"}</label>
              <input
                type="number"
                min={1}
                max={999}
                value={formSortOrder}
                onChange={(e) => setFormSortOrder(e.target.value)}
                className={styles.fieldInput}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                />
                <span>{isKm ? "បង្ហាញក្នុង Sidebar" : "Visible in Sidebar"}</span>
              </label>
            </div>
          </div>

          <div>
            <label className={styles.fieldLabel}>{isKm ? "ឈ្មោះភាសាខ្មែរ (km)" : "Khmer Label (km)"}</label>
            <input
              value={formLabelKm}
              onChange={(e) => setFormLabelKm(e.target.value)}
              className={styles.fieldInput}
              required
            />
          </div>

          <div>
            <label className={styles.fieldLabel}>{isKm ? "ឈ្មោះភាសាអង់គ្លេស (en)" : "English Label (en)"}</label>
            <input
              value={formLabelEn}
              onChange={(e) => setFormLabelEn(e.target.value)}
              className={styles.fieldInput}
              required
            />
          </div>

          {editTarget?.kind === "item" && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={styles.fieldLabel}>{isKm ? "ផ្លូវ (Route)" : "Route"}</label>
                <input
                  value={formRoute}
                  onChange={(e) => setFormRoute(e.target.value)}
                  className={styles.fieldInput}
                  required
                />
              </div>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "សិទ្ធិ (Permission)" : "Required Permission"}</label>
                <input
                  value={formPermission}
                  onChange={(e) => setFormPermission(e.target.value)}
                  className={styles.fieldInput}
                />
              </div>
            </div>
          )}

          <div>
            <label className={styles.fieldLabel}>{isKm ? "ការពិពណ៌នា (km)" : "Khmer Description (km)"}</label>
            <input
              value={formDescKm}
              onChange={(e) => setFormDescKm(e.target.value)}
              className={styles.fieldInput}
            />
          </div>

          <div>
            <label className={styles.fieldLabel}>{isKm ? "ការពិពណ៌នា (en)" : "English Description (en)"}</label>
            <input
              value={formDescEn}
              onChange={(e) => setFormDescEn(e.target.value)}
              className={styles.fieldInput}
            />
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
