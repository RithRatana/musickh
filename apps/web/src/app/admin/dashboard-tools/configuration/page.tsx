"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, History, RefreshCw, RotateCcw, Save, ShieldCheck, Sliders } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminSelect } from "@/components/AdminSelect";
import { apiFetch } from "@/lib/api";

interface ToolPolicy {
  availability: "enabled" | "disabled" | "coming_soon";
  enabled: boolean;
  maintenance: boolean;
  credit_cost: number;
  max_duration_seconds: number;
  default_engine: string;
  allowed_roles: string[];
}

interface ControlPlaneConfig {
  maintenance_mode: boolean;
  maintenance_message: string;
  max_upload_mb: number;
  max_concurrent_jobs: number;
  feature_flags: Record<string, boolean>;
  tools: Record<string, ToolPolicy>;
}

interface VersionEntry {
  version: number;
  changed_by: string;
  reason: string;
  created_at: string;
}

interface ControlPlaneResponse {
  version: number;
  updated_at: string | null;
  config: ControlPlaneConfig;
  history: VersionEntry[];
}

const AVAILABILITY_OPTIONS: Array<{
  value: ToolPolicy["availability"];
  label: string;
  dot: string;
  pill: string;
}> = [
  {
    value: "enabled",
    label: "Enable",
    dot: "bg-[var(--vc-text)]",
    pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]",
  },
  {
    value: "coming_soon",
    label: "Coming Soon",
    dot: "bg-[var(--vc-text)]",
    pill: "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500",
  },
  {
    value: "disabled",
    label: "Disable",
    dot: "bg-zinc-500",
    pill: "border-zinc-500/35 bg-zinc-500/15 text-zinc-400",
  },
];

function AvailabilityDropdown({
  value,
  ariaLabel,
  onChange,
}: {
  value: ToolPolicy["availability"];
  ariaLabel: string;
  onChange: (next: ToolPolicy["availability"]) => void;
}) {
  return (
    <AdminSelect
      value={value}
      options={AVAILABILITY_OPTIONS}
      ariaLabel={ariaLabel}
      size="xs"
      className="w-[126px]"
      minMenuWidth={144}
      onChange={(next) => onChange(next as ToolPolicy["availability"])}
    />
  );
}

export default function AdminToolConfigurationPage() {
  const [state, setState] = useState<ControlPlaneResponse | null>(null);
  const [draft, setDraft] = useState<ControlPlaneConfig | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ControlPlaneResponse>("/admin/control-plane/config");
      setState(res);
      setDraft(res.config);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load control plane configuration");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const updateTool = (toolId: string, patch: Partial<ToolPolicy>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tools: {
          ...prev.tools,
          [toolId]: { ...prev.tools[toolId], ...patch },
        },
      };
    });
  };

  const setAvailability = (toolId: string, availability: ToolPolicy["availability"]) => {
    updateTool(toolId, { availability, enabled: availability === "enabled" });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (reason.trim().length < 3) {
      setError("Please provide a short change reason (at least 3 characters) for audit logging.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<ControlPlaneResponse>("/admin/control-plane/config", {
        method: "PUT",
        body: JSON.stringify({ config: draft, reason: reason.trim() }),
      });
      setState(res);
      setDraft(res.config);
      setReason("");
      setNotice(`Published Control Plane v${res.version} and recorded immutable audit log.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save configuration");
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async (targetVersion: number) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<ControlPlaneResponse>(
        `/admin/control-plane/config/rollback/${targetVersion}?reason=${encodeURIComponent("Admin UI rollback")}`,
        { method: "POST" }
      );
      setState(res);
      setDraft(res.config);
      setNotice(`Rolled back to v${targetVersion} (published as v${res.version}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rollback failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--vc-muted)]">
              Central Control Plane
            </p>
            <h1 className="text-xl font-bold mt-1">Studio Tool & Runtime Policy Configuration</h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Manage all 15 Studio tools, credit costs, duration limits, maintenance mode, and versioned rollbacks without code deployments.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {state && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold tabular-nums">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                Active v{state.version}
              </span>
            )}
            <button
              type="button"
              onClick={loadConfig}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-medium hover:bg-black/5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-4 py-3 text-xs text-rose-500 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-4 py-3 text-xs text-[var(--vc-muted)] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {loading || !draft ? (
          <div className="rounded-xl border border-[var(--border-subtle)] p-10 text-center text-xs text-[var(--text-muted)]">
            Loading control plane configuration...
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Global Operational Controls */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Sliders className="h-4 w-4 text-[var(--vc-muted)]" />
                <span>Global Studio Operational Limits</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs font-medium">
                  <span>Global Maintenance Mode</span>
                  <input
                    type="checkbox"
                    checked={draft.maintenance_mode}
                    onChange={(e) => setDraft({ ...draft, maintenance_mode: e.target.checked })}
                  />
                </label>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--text-muted)]">Max Upload Size (MB)</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={draft.max_upload_mb}
                    onChange={(e) => setDraft({ ...draft, max_upload_mb: Number(e.target.value) })}
                    className="w-full h-9 rounded-lg border border-[var(--border-subtle)] px-3 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--text-muted)]">Max Concurrent Jobs / User</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={draft.max_concurrent_jobs}
                    onChange={(e) => setDraft({ ...draft, max_concurrent_jobs: Number(e.target.value) })}
                    className="w-full h-9 rounded-lg border border-[var(--border-subtle)] px-3 text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[var(--text-muted)]">Maintenance Banner Message</label>
                <input
                  type="text"
                  maxLength={400}
                  value={draft.maintenance_message}
                  onChange={(e) => setDraft({ ...draft, maintenance_message: e.target.value })}
                  placeholder="Optional message shown when maintenance mode is active"
                  className="w-full h-9 rounded-lg border border-[var(--border-subtle)] px-3 text-xs"
                />
              </div>
            </div>

            {/* Per-Tool Registry Table */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-visible">
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] text-sm font-bold">
                Studio Tool Registry ({Object.keys(draft.tools).length} Tools)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-2.5">Tool ID</th>
                      <th className="px-4 py-2.5">Availability</th>
                      <th className="px-4 py-2.5">Maintenance</th>
                      <th className="px-4 py-2.5">Credit Cost</th>
                      <th className="px-4 py-2.5">Max Duration (s)</th>
                      <th className="px-4 py-2.5">Engine Adapter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {Object.entries(draft.tools).map(([toolId, cfg]) => (
                      <tr key={toolId}>
                        <td className="px-4 py-2.5 font-mono font-semibold">{toolId}</td>
                        <td className="px-4 py-2.5">
                          <AvailabilityDropdown
                            value={cfg.availability || (cfg.enabled ? "enabled" : "disabled")}
                            ariaLabel={`Availability for ${toolId}`}
                            onChange={(next) => setAvailability(toolId, next)}
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            type="checkbox"
                            checked={cfg.maintenance}
                            onChange={(e) => updateTool(toolId, { maintenance: e.target.checked })}
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            value={cfg.credit_cost}
                            onChange={(e) => updateTool(toolId, { credit_cost: Number(e.target.value) })}
                            className="w-20 h-8 rounded-md border border-[var(--border-subtle)] px-2 text-xs tabular-nums"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            type="number"
                            min={10}
                            max={3600}
                            value={cfg.max_duration_seconds}
                            onChange={(e) => updateTool(toolId, { max_duration_seconds: Number(e.target.value) })}
                            className="w-24 h-8 rounded-md border border-[var(--border-subtle)] px-2 text-xs tabular-nums"
                          />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--text-muted)]">
                          {cfg.default_engine}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Audit Reason & Publish Bar */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="text"
                required
                minLength={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Required audit reason (e.g., Adjust vocal separation cost to 5 credits)"
                className="flex-1 h-9 rounded-lg border border-[var(--border-subtle)] px-3 text-xs"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg btn-primary px-4 text-xs font-semibold shrink-0 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? "Publishing..." : "Save & Publish Version"}</span>
              </button>
            </div>
          </form>
        )}

        {/* Version History & Rollback */}
        {state && state.history.length > 0 && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center gap-2 text-sm font-bold">
              <History className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>Configuration Version History & Rollback</span>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {[...state.history].reverse().map((h) => (
                <div key={h.version} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono font-bold mr-2">v{h.version}</span>
                    <span className="font-medium">{h.reason}</span>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {h.changed_by} • {new Date(h.created_at).toLocaleString()}
                    </div>
                  </div>
                  {h.version !== state.version && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleRollback(h.version)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-[11px] font-semibold hover:bg-black/5 shrink-0"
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
      </div>
    </AdminShell>
  );
}
