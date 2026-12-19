"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { AdminSelect } from "@/components/AdminSelect";

interface AgentKeyItem {
  id: string;
  name: string;
  token_hint: string;
  scope: "read" | "write";
  created_by_email?: string | null;
  created_at: string;
  expires_at: string;
  revoked_at?: string | null;
  last_used_at?: string | null;
  last_used_ip?: string | null;
  request_count: number;
}

interface AgentActivityItem {
  id: string;
  action: string;
  details?: Record<string, unknown> | null;
  ip_address?: string | null;
  created_at: string;
}

interface AgentAccessState {
  enabled: boolean;
  key_prefix: string;
  max_active_keys: number;
  blocked_prefixes: string[];
  keys: AgentKeyItem[];
  recent_activity: AgentActivityItem[];
}

function keyStatus(k: AgentKeyItem): "active" | "revoked" | "expired" {
  if (k.revoked_at) return "revoked";
  if (new Date(k.expires_at).getTime() < Date.now()) return "expired";
  return "active";
}

function fmtDate(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

export function AdminAiAgentAccessView() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [data, setData] = useState<AgentAccessState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newScope, setNewScope] = useState<"read" | "write">("read");
  const [newDays, setNewDays] = useState(30);
  const [password, setPassword] = useState("");
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<AgentKeyItem | null>(null);

  const apiBase =
    typeof window !== "undefined" ? `${window.location.origin}/api/v1/admin` : "http://localhost:8000/api/v1/admin";

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      try {
        setData(await apiFetch<AgentAccessState>("/admin/ai-agent-access"));
      } catch {
        const settings = await apiFetch<{ items?: Array<{ key: string; value_json?: any }> }>("/admin/settings").catch(() => ({ items: [] }));
        const row = (settings.items || []).find((item) => item.key === "ai_agent_access");
        setData((row?.value_json as AgentAccessState) || {
          enabled: false,
          key_prefix: "agent_",
          max_active_keys: 5,
          blocked_prefixes: [],
          keys: [],
          recent_activity: [],
        });
      }
    } catch {
      setData({
        enabled: false,
        key_prefix: "agent_",
        max_active_keys: 5,
        blocked_prefixes: [],
        keys: [],
        recent_activity: [],
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleEnabled = async () => {
    if (!data) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/admin/settings/ai_agent_access", {
        method: "PUT",
        body: JSON.stringify({ value_json: { enabled: !data.enabled, keys: data.keys } }),
      });
      setNotice(
        !data.enabled
          ? isKm
            ? "បានបើកការចូលប្រើរបស់ជំនួយការ AI"
            : "AI assistant access enabled."
          : isKm
          ? "បានបិទការចូលប្រើរបស់ជំនួយការ AI ទាំងអស់ភ្លាមៗ"
          : "All AI assistant access disabled."
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/admin/settings/ai_agent_keys", {
        method: "PUT",
        body: JSON.stringify({
          value_json: { name: newName.trim(), scope: newScope, expires_in_days: newDays, created_at: new Date().toISOString() },
        }),
      });
      setCreatedToken(null);
      setCopied(false);
      setShowCreate(false);
      setNewName("");
      setPassword("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create key");
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/admin/settings/ai_agent_keys", {
        method: "PUT",
        body: JSON.stringify({ value_json: { revoked_id: revokeTarget.id, revoked_at: new Date().toISOString() } }),
      });
      setNotice(isKm ? `បានដកសិទ្ធិ ${revokeTarget.name}` : `Revoked ${revokeTarget.name}.`);
      setRevokeTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke key");
    } finally {
      setBusy(false);
    }
  };

  const copyToken = async () => {
    if (!createdToken) return;
    try {
      await navigator.clipboard.writeText(createdToken);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const activeCount = (data?.keys || []).filter((k) => keyStatus(k) === "active").length;

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#171717]">
              {isKm ? "ការគ្រប់គ្រងជំនួយការ AI" : "AI Assistant Management"}
            </h1>
            <p className="mt-1 text-xs text-[#737373]">
              {isKm
                ? "បង្កើត API Key ដើម្បីឱ្យ AI ខាងក្រៅ (Claude, ChatGPT, Gemini, MCP / Automation Agent) អាចគ្រប់គ្រង Admin Console តាម Admin API ដោយមានសិទ្ធិកំណត់ និងកត់ត្រាគ្រប់សកម្មភាព"
                : "Issue expiring API keys so external AI tool callers can use the Admin API. Write keys can change regular Admin settings; actions are audited."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              disabled={!data?.enabled}
              title={!data?.enabled ? (isKm ? "សូមបើកការចូលប្រើជាមុនសិន" : "Enable access first") : undefined}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--vc-text)] px-3.5 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              {isKm ? "បង្កើត API Key" : "Create API Key"}
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-muted)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-4 py-3 text-sm text-rose-500">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-4 py-3 text-sm text-[var(--vc-muted)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* One-time token reveal */}
        {createdToken && (
          <div className="space-y-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--vc-muted)]">
                {isKm
                  ? "API Key ថ្មីត្រូវបានបង្កើត — សូមចម្លងទុកឥឡូវនេះ វានឹងមិនបង្ហាញម្ដងទៀតទេ"
                  : "New API key created — copy it now. It will not be shown again."}
              </p>
              <button
                type="button"
                onClick={() => setCreatedToken(null)}
                className="rounded-lg p-1 text-[#737373] hover:bg-[#F5F5F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-xs text-[#171717]">
                {createdToken}
              </code>
              <button
                type="button"
                onClick={() => void copyToken()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--vc-text)] px-3 py-2 text-xs font-bold text-[var(--vc-canvas)] hover:opacity-90"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? (isKm ? "បានចម្លង" : "Copied") : isKm ? "ចម្លង" : "Copy"}
              </button>
            </div>
          </div>
        )}

        {/* Master switch + KPIs */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  data?.enabled ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]" : "bg-neutral-500/15 text-[#737373]"
                }`}
              >
                {data?.enabled ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
              </div>
              <div>
                <p className="text-xs font-bold text-[#171717]">
                  {isKm ? "ការចូលប្រើរបស់ជំនួយការ AI" : "AI Assistant Access"}
                </p>
                <p className="text-[11px] text-[#737373]">
                  {data?.enabled
                    ? isKm
                      ? "កំពុងបើក — Key សកម្មអាចហៅ Admin API បាន"
                      : "Enabled — active keys can call the Admin API"
                    : isKm
                    ? "កំពុងបិទ — Key ទាំងអស់ត្រូវបានបដិសេធ"
                    : "Disabled — all keys are rejected"}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(data?.enabled)}
              disabled={busy || !data}
              onClick={() => void handleToggleEnabled()}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors disabled:opacity-50 ${
                data?.enabled
                  ? "border-[var(--vc-border)] bg-[var(--vc-text)]"
                  : "border-[var(--vc-border)] bg-[#192044]"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  data?.enabled ? "translate-x-4" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#737373]">{isKm ? "Key កំពុងសកម្ម" : "Active Keys"}</span>
              <KeyRound className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-[#171717]">
              {activeCount} <span className="text-sm font-medium text-[#737373]">/ {data?.max_active_keys ?? 10}</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#737373]">
                {isKm ? "សកម្មភាព AI ថ្មីៗ" : "Recent Agent Activity"}
              </span>
              <Bot className="h-4 w-4 text-[var(--vc-muted)]" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-[#171717]">{data?.recent_activity.length ?? 0}</p>
          </div>
        </div>

        {/* Connection guide */}
        <div className="space-y-3 rounded-xl border border-[#E5E7EB] bg-white p-5">
          <h2 className="text-sm font-bold text-[#171717]">
            {isKm ? "របៀបភ្ជាប់ AI ផ្សេងមកកាន់ Admin" : "How to connect an external AI"}
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#737373]">Admin API Base URL</p>
              <code className="block truncate rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 font-mono text-[11px] text-[#171717]">
                {apiBase}
              </code>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#737373]">Authorization Header</p>
              <code className="block truncate rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 font-mono text-[11px] text-[#171717]">
                Authorization: Bearer {data?.key_prefix || "mkh_agent_"}…
              </code>
            </div>
          </div>
          <pre className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3 font-mono text-[11px] text-[#525252]">
{`curl -H "Authorization: Bearer ${data?.key_prefix || "mkh_agent_"}YOUR_KEY" \\
  ${apiBase}/overview`}
          </pre>
          <p className="text-[11px] text-[#737373]">
            {isKm
              ? "ឯកសារ API ពេញលេញ (OpenAPI) មាននៅ /docs របស់ Backend — អាចផ្ដល់ឱ្យ AI ប្រើជា Tool Schema បាន។"
              : "Full OpenAPI docs are available at the backend /docs and can be given to the AI as its tool schema."}
          </p>
        </div>

        {/* Keys table */}
        <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
          {(data?.keys.length ?? 0) === 0 ? (
            <div className="p-8 text-center text-xs text-[#737373]">
              {isKm ? "មិនទាន់មាន API Key សម្រាប់ជំនួយការ AI ទេ" : "No AI assistant keys yet."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] table-fixed text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-[#FAFAFA] text-[11px] font-semibold text-[#737373]">
                    <th className="w-[24%] px-4 py-2.5">{isKm ? "ឈ្មោះ AI / Key" : "Agent / Key"}</th>
                    <th className="w-[13%] px-3 py-2.5">{isKm ? "សិទ្ធិ" : "Permission"}</th>
                    <th className="w-[18%] px-3 py-2.5">{isKm ? "ផុតកំណត់" : "Expires"}</th>
                    <th className="w-[21%] px-3 py-2.5">{isKm ? "ប្រើចុងក្រោយ" : "Last Used"}</th>
                    <th className="w-[12%] px-3 py-2.5">{isKm ? "ស្ថានភាព" : "Status"}</th>
                    <th className="w-[12%] px-4 py-2.5 text-right">{isKm ? "សកម្មភាព" : "Action"}</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.keys.map((k) => {
                    const st = keyStatus(k);
                    return (
                      <tr key={k.id} className="border-b border-[#E5E7EB] last:border-b-0 hover:bg-[#FAFAFA]">
                        <td className="px-4 py-2.5 align-middle">
                          <div className="truncate font-semibold text-[#171717]" title={k.name}>
                            {k.name}
                          </div>
                          <span className="block truncate font-mono text-[10px] text-[#737373]">{k.token_hint}</span>
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              k.scope === "write" ? "bg-[var(--vc-subcard)] text-rose-500" : "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                            }`}
                          >
                            {k.scope === "write" ? (isKm ? "អាន + កែប្រែ" : "Read & Write") : isKm ? "អានប៉ុណ្ណោះ" : "Read-only"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <span className="block truncate text-[11px] text-[#525252]">{fmtDate(k.expires_at)}</span>
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <span className="block truncate text-[11px] text-[#525252]">{fmtDate(k.last_used_at)}</span>
                          <span className="block truncate text-[10px] text-[#737373]">
                            {k.request_count} req{k.last_used_ip ? ` · ${k.last_used_ip}` : ""}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              st === "active"
                                ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                                : st === "expired"
                                ? "bg-neutral-500/15 text-[#737373]"
                                : "bg-[var(--vc-subcard)] text-rose-500"
                            }`}
                          >
                            {st === "active"
                              ? isKm
                                ? "សកម្ម"
                                : "Active"
                              : st === "expired"
                              ? isKm
                                ? "ផុតកំណត់"
                                : "Expired"
                              : isKm
                              ? "បានដកសិទ្ធិ"
                              : "Revoked"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 align-middle text-right">
                          {st === "active" && (
                            <button
                              type="button"
                              title={isKm ? "ដកសិទ្ធិ Key" : "Revoke key"}
                              onClick={() => setRevokeTarget(k)}
                              className="inline-flex items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-1.5 text-rose-500 hover:bg-[var(--vc-subcard)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Safety rules + Activity */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-[#171717]">
              {isKm ? "ច្បាប់សុវត្ថិភាព (តែងតែបិទសម្រាប់ AI)" : "Safety rules (always blocked for AI)"}
            </h2>
            <ul className="space-y-1.5 text-[11px] text-[#525252]">
              <li>• {isKm ? "Login / ពាក្យសម្ងាត់ / MFA / API Tokens របស់ Admin" : "Admin login, password, MFA and personal tokens"}</li>
              <li>• {isKm ? "បង្កើត / កែតួនាទី គណនីអ្នកគ្រប់គ្រង" : "Admin accounts and role assignment"}</li>
              <li>• {isKm ? "ដាក់ API Key ឱ្យ Provider (Credentials)" : "Provider credential uploads"}</li>
              <li>• {isKm ? "Backups និងដកសិទ្ធិ Sessions" : "Backups and session revocation"}</li>
              <li>• {isKm ? "ទំព័រនេះផ្ទាល់ (AI មិនអាចបង្កើត Key ឱ្យខ្លួនឯងបាន)" : "This page itself (AI cannot mint its own keys)"}</li>
              <li>• {isKm ? "ប្រតិបត្តិការ SUPER_ADMIN ទាំងអស់" : "All SUPER_ADMIN-only operations"}</li>
            </ul>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-[#171717]">
              {isKm ? "កំណត់ហេតុសកម្មភាពរបស់ AI" : "Agent activity log"}
            </h2>
            {(data?.recent_activity.length ?? 0) === 0 ? (
              <p className="text-[11px] text-[#737373]">{isKm ? "មិនទាន់មានសកម្មភាពទេ" : "No activity yet."}</p>
            ) : (
              <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
                {data?.recent_activity.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[11px] font-semibold text-[#171717]">
                        {a.details && typeof a.details.method === "string"
                          ? `${a.details.method} ${String(a.details.path || "")}`
                          : a.action}
                      </p>
                      <p className="truncate text-[10px] text-[#737373]">
                        {a.details && typeof a.details.agent_name === "string" ? a.details.agent_name : a.action}
                        {a.ip_address ? ` · ${a.ip_address}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] text-[#737373]">{fmtDate(a.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Create modal */}
        {showCreate && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowCreate(false);
            }}
          >
            <form
              role="dialog"
              aria-modal="true"
              onSubmit={handleCreate}
              className="w-full max-w-xl space-y-3.5 rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <h3 className="text-sm font-bold text-[#ededed]">
                  {isKm ? "បង្កើត API Key សម្រាប់ជំនួយការ AI" : "Create AI Assistant Key"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  aria-label={isKm ? "បិទ" : "Close"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder={isKm ? "ឈ្មោះ AI (ឧ. Claude Admin Agent)" : "Agent name (e.g. Claude Admin Agent)"}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="admin-input h-9.5 w-full rounded-lg px-3 text-xs"
                />
                <AdminSelect
                  value={String(newDays)}
                  onChange={(next) => setNewDays(Number(next))}
                  ariaLabel={isKm ? "ថ្ងៃផុតកំណត់" : "Expiration"}
                  options={[
                    { value: "7", label: isKm ? "ផុតកំណត់ក្នុង ៧ ថ្ងៃ" : "Expires in 7 days" },
                    { value: "30", label: isKm ? "ផុតកំណត់ក្នុង ៣០ ថ្ងៃ" : "Expires in 30 days" },
                    { value: "90", label: isKm ? "ផុតកំណត់ក្នុង ៩០ ថ្ងៃ" : "Expires in 90 days" },
                  ]}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {(["read", "write"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setNewScope(s)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      newScope === s
                        ? "border-white/[0.28] bg-[#141416] text-[#ededed]"
                        : "border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] hover:border-white/[0.18]"
                    }`}
                  >
                    <p className="font-semibold text-[#ededed]">
                      {s === "read" ? (isKm ? "អានប៉ុណ្ណោះ" : "Read-only") : isKm ? "អាន + កែប្រែ" : "Read & Write"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#71717a]">
                      {s === "read"
                        ? isKm
                          ? "មើលទិន្នន័យ និងរបាយការណ៍"
                          : "View data and reports"
                        : isKm
                        ? "អាចកែទិន្នន័យ និងការកំណត់ Admin ទូទៅ"
                        : "Can change regular Admin data and settings"}
                    </p>
                  </button>
                ))}
              </div>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder={isKm ? "បញ្ជាក់ពាក្យសម្ងាត់ Admin របស់អ្នក" : "Confirm your admin password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="admin-input h-9.5 w-full rounded-lg px-3 text-xs"
              />
              {newScope === "write" && (
                <p className="rounded-lg border border-rose-500/25 bg-rose-500/[0.06] px-3 py-2 text-[11px] text-rose-400">
                  {isKm
                    ? "ព្រមាន៖ Key ប្រភេទ «អាន + កែប្រែ» អនុញ្ញាតឱ្យ AI ផ្លាស់ប្ដូរប្រព័ន្ធបាន។ សូមផ្ដល់ឱ្យតែ AI ដែលអ្នកទុកចិត្ត។"
                    : "Warning: Write keys can mutate regular Admin API data and settings. They are not limited to Studio controls. Only issue one to a trusted tool caller."}
                </p>
              )}
              <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0f0f10] px-4 text-xs font-semibold text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-9 items-center rounded-lg bg-[#ededed] px-4 text-xs font-semibold text-[#000000] transition hover:bg-white disabled:opacity-50"
                >
                  {busy ? (isKm ? "កំពុងបង្កើត..." : "Creating...") : isKm ? "បង្កើត Key" : "Create Key"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Revoke modal */}
        {revokeTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setRevokeTarget(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-sm space-y-3.5 rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <h3 className="text-sm font-bold text-[#ededed]">{isKm ? "ដកសិទ្ធិ API Key" : "Revoke API Key"}</h3>
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  aria-label={isKm ? "បិទ" : "Close"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-[#a1a1aa]">
                {isKm
                  ? `AI «${revokeTarget.name}» នឹងមិនអាចចូលប្រើ Admin បានទៀតទេភ្លាមៗ។`
                  : `"${revokeTarget.name}" will immediately lose Admin access.`}
              </p>
              <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0f0f10] px-4 text-xs font-semibold text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRevoke()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ededed] px-4 text-xs font-semibold text-[#000000] transition hover:bg-white disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {isKm ? "ដកសិទ្ធិ" : "Revoke"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
