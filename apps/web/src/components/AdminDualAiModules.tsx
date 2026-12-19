"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  KeyRound,
  Music2,
  Plus,
  PlugZap,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { AdminSelect } from "@/components/AdminSelect";

interface ModuleProps {
  data: any;
  isKm: boolean;
  onRefresh: () => void;
  pushToast: (msg: string, type?: "success" | "error" | "info") => void;
}

const KHMER_STATUS_LABELS: Record<string, { km: string; en: string; cls: string }> = {
  untested: { km: "មិនទាន់សាកល្បង", en: "Untested", cls: "bg-[#FAFAFA] border-[#E5E7EB] text-[#737373]" },
  testing: { km: "កំពុងសាកល្បង", en: "Testing", cls: "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500" },
  verified: { km: "បានផ្ទៀងផ្ទាត់ខ្មែរ", en: "Khmer Verified", cls: "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" },
  failed: { km: "មិនជាប់", en: "Failed", cls: "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500" },
  unsupported: { km: "មិនគាំទ្រសំឡេងច្រៀង", en: "Unsupported", cls: "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500" },
};

export function AdminAiProvidersModule({ data, isKm, onRefresh, pushToast }: ModuleProps) {
  const items: any[] = data?.items || [];
  const [showCreate, setShowCreate] = useState(false);
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("openai");
  const [baseUrl, setBaseUrl] = useState("");
  const [defaultModel, setDefaultModel] = useState("");

  useEffect(() => {
    if (!showCreate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowCreate(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreate]);

  const addProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/ai/providers", {
        method: "POST",
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          name: name.trim(),
          provider_kind: kind,
          api_base_url: baseUrl.trim() || null,
          default_model_id: defaultModel.trim() || null,
        }),
      });
      setSlug("");
      setName("");
      setBaseUrl("");
      setDefaultModel("");
      setShowCreate(false);
      pushToast(isKm ? "បានបន្ថែម AI Assistant Provider ថ្មី!" : "AI Assistant provider added!", "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Failed to add provider", "error");
    }
  };

  const saveKey = async (id: string) => {
    const apiKey = (keyDrafts[id] || "").trim();
    if (apiKey.length < 8) {
      pushToast(isKm ? "សូមបញ្ចូល API Key យ៉ាងតិច ៨ តួអក្សរ" : "API key must be at least 8 characters.", "error");
      return;
    }
    try {
      await apiFetch(`/admin/ai/providers/${id}/credentials`, {
        method: "POST",
        body: JSON.stringify({ api_key: apiKey }),
      });
      setKeyDrafts((prev) => ({ ...prev, [id]: "" }));
      pushToast(isKm ? "បានអ៊ិនគ្រីប និងរក្សាទុក API Key ដោយសុវត្ថិភាព!" : "API key encrypted & stored.", "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Failed to store key", "error");
    }
  };

  const testConn = async (id: string) => {
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>(`/admin/ai/providers/${id}/test-connection`, {
        method: "POST",
      });
      pushToast(res.message, res.ok ? "success" : "error");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Connection test failed", "error");
    }
  };

  const toggleEnabled = async (p: any) => {
    try {
      await apiFetch(`/admin/ai/providers/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: !p.enabled }),
      });
      pushToast(isKm ? "បានធ្វើបច្ចុប្បន្នភាពស្ថានភាព Provider" : "Provider status updated.", "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  const deleteProvider = async (p: any) => {
    try {
      await apiFetch(`/admin/ai/providers/${p.id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុប Provider" : "Provider removed.", "info");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Delete failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
              <Sparkles className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "AI Assistant Providers (ទំនុកច្រៀង · បកប្រែ · វិភាគ · ជជែក AI)" : "AI Assistant Providers (Lyrics · Translation · Analysis · Chat)"}</span>
            </h2>
            <p className="text-xs text-[#737373] mt-0.5">
              {isKm
                ? "គ្រប់គ្រង OpenAI, Gemini, Claude, Groq, DeepSeek, OpenRouter ដោយដាច់ឡែកពីម៉ាស៊ីនបង្កើតតន្ត្រី។ API Keys ត្រូវបានអ៊ិនគ្រីបនៅ Server ជានិច្ច។"
                : "Managed independently from AI Music Engines. API keys are encrypted at rest on the server and never returned to the browser."}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#737373] tabular-nums">{items.length} providers</span>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isKm ? "បន្ថែម Provider" : "Add Provider"}</span>
            </button>
          </div>
        </div>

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
              aria-label={isKm ? "បន្ថែម AI Assistant Provider ថ្មី" : "Add AI Assistant Provider"}
              onSubmit={addProvider}
              className="modal-panel admin-panel w-full max-w-2xl rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 space-y-3.5 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <h3 className="font-bold text-sm text-[#ededed] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#a1a1aa]" />
                  <span>{isKm ? "បន្ថែម AI Assistant Provider ថ្មី" : "Add AI Assistant Provider"}</span>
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
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">Slug</label>
                  <input value={slug} onChange={(e) => setSlug(e.target.value)} required autoFocus placeholder="e.g. mistral" className="w-full admin-input rounded-lg px-3 py-2 text-xs font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ឈ្មោះបង្ហាញ" : "Display Name"}</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Display Name" className="w-full admin-input rounded-lg px-3 py-2 text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ប្រភេទ Provider" : "Provider Kind"}</label>
                  <AdminSelect
                    value={kind}
                    onChange={setKind}
                    ariaLabel="Provider Kind"
                    options={[
                      { value: "openai", label: "OpenAI" },
                      { value: "google_gemini", label: "Google Gemini" },
                      { value: "anthropic", label: "Anthropic Claude" },
                      { value: "groq", label: "Groq" },
                      { value: "deepseek", label: "DeepSeek" },
                      { value: "openrouter", label: "OpenRouter" },
                      { value: "local_llm", label: "Local LLM" },
                      { value: "custom", label: "Custom" },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">API Base URL</label>
                  <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" className="w-full admin-input rounded-lg px-3 py-2 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">Default Model ID</label>
                  <input value={defaultModel} onChange={(e) => setDefaultModel(e.target.value)} placeholder="gpt-4o / gemini-2.5-flash" className="w-full admin-input rounded-lg px-3 py-2 text-xs" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
                <button type="button" onClick={() => setShowCreate(false)} className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0f0f10] px-4 text-xs font-semibold text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white">
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ededed] px-4 text-xs font-semibold text-[#000000] transition hover:bg-white">
                  <Plus className="h-3.5 w-3.5" /> {isKm ? "បន្ថែម" : "Add Provider"}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          {items.map((p) => (
            <div key={p.id} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-[#171717]">{p.name}</span>
                    <span className="rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--vc-muted)]">
                      {p.provider_kind}
                    </span>
                    <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${p.enabled ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" : "bg-white border-[#E5E7EB] text-[#737373]"}`}>
                      {p.enabled ? "Enabled" : p.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#737373] truncate mt-1">
                    {p.default_model_id || "No default model"} · {p.api_base_url || "No endpoint"}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleEnabled(p)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      p.enabled
                        ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500"
                        : "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                    }`}
                  >
                    {p.enabled ? (isKm ? "បិទ" : "Disable") : (isKm ? "បើក" : "Enable")}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProvider(p)}
                    title={isKm ? "លុប" : "Delete"}
                    className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#737373] hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#737373]">
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="h-3 w-3 text-[var(--vc-muted)]" />
                  {p.has_api_key ? `Encrypted: ${p.key_hint}` : isKm ? "មិនទាន់មាន API Key" : "No API Key stored"}
                </span>
                <span className="tabular-nums">
                  {p.request_limit_per_minute} req/m · ${p.monthly_budget_usd}/mo
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="password"
                  autoComplete="new-password"
                  value={keyDrafts[p.id] || ""}
                  onChange={(e) => setKeyDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  placeholder={isKm ? "បញ្ចូល API Key ថ្មី (អ៊ិនគ្រីបនៅ Server)..." : "Enter new API key (encrypted at rest)..."}
                  className="admin-input flex-1 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => saveKey(p.id)}
                  className="btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-semibold shrink-0"
                >
                  {isKm ? "រក្សា Key" : "Save Key"}
                </button>
                <button
                  type="button"
                  onClick={() => testConn(p.id)}
                  className="btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  <PlugZap className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                  {isKm ? "តេស្ត" : "Test"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminMusicEnginesModule({ data, isKm, onRefresh, pushToast }: ModuleProps) {
  const items: any[] = data?.items || [];
  const budget = data?.budget || { global_cap_usd: 10, spent_usd: 0, remaining_usd: 10, utilization_pct: 0, alert_level: "normal" };
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});

  const saveKey = async (id: string) => {
    const apiKey = (keyDrafts[id] || "").trim();
    if (apiKey.length < 8) {
      pushToast(isKm ? "សូមបញ្ចូល API Key យ៉ាងតិច ៨ តួអក្សរ" : "API key must be at least 8 characters.", "error");
      return;
    }
    try {
      await apiFetch(`/admin/music-engines/${id}/credentials`, {
        method: "POST",
        body: JSON.stringify({ api_key: apiKey }),
      });
      setKeyDrafts((prev) => ({ ...prev, [id]: "" }));
      pushToast(isKm ? "បានអ៊ិនគ្រីប API Key ម៉ាស៊ីនតន្ត្រី!" : "Music engine API key encrypted & stored.", "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Failed to store credentials", "error");
    }
  };

  const patchEngine = async (id: string, body: Record<string, unknown>, okMsg: string) => {
    try {
      await apiFetch(`/admin/music-engines/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      pushToast(okMsg, "success");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  const testEngine = async (id: string) => {
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>(`/admin/music-engines/${id}/test-connection`, {
        method: "POST",
      });
      pushToast(res.message, res.ok ? "success" : "error");
      onRefresh();
    } catch (err: any) {
      pushToast(err.message || "Connection test failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      {/* Hard USD 10.00 Testing Budget Guard */}
      <section className="admin-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--vc-muted)] flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{isKm ? "ដែនកំណត់ថវិកាសាកល្បង API ខាងក្រៅ (Hard Cap)" : "External Music API Hard Testing Budget Cap"}</span>
          </div>
          <div className="text-sm text-[#737373]">
            {isKm
              ? "ACE-Step Local ឥតគិតថ្លៃ API ($0.00)។ ម៉ាស៊ីនខាងក្រៅត្រូវបានការពារដោយកម្រិតអតិបរមា $10.00។"
              : "Local ACE-Step costs $0.00 external API spend. Paid external APIs are hard-capped at $10.00."}
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs tabular-nums">
          <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2">
            <div className="text-[10px] text-[#737373] uppercase">{isKm ? "បានប្រើ" : "Spent"}</div>
            <div className="text-base font-bold text-[#171717]">${Number(budget.spent_usd).toFixed(2)}</div>
          </div>
          <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2">
            <div className="text-[10px] text-[#737373] uppercase">{isKm ? "នៅសល់" : "Remaining"}</div>
            <div className="text-base font-bold text-[var(--vc-muted)]">${Number(budget.remaining_usd).toFixed(2)} / ${Number(budget.global_cap_usd).toFixed(2)}</div>
          </div>
        </div>
      </section>

      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
            <Music2 className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>{isKm ? "ម៉ាស៊ីនបង្កើតតន្ត្រី AI (ACE-Step · Lyria · Eleven Music · Stability)" : "AI Music Generation Engines (ACE-Step · Lyria · Eleven Music · Stability)"}</span>
          </h2>
          <span className="text-xs text-[#737373] tabular-nums">{items.length} engines</span>
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          {items.map((e) => {
            const caps = e.capabilities || {};
            const khMeta = KHMER_STATUS_LABELS[caps.khmer_singing_status || "untested"] || KHMER_STATUS_LABELS.untested;
            return (
              <div key={e.id} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#171717]">{e.name}</span>
                      {e.is_primary && (
                        <span className="rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--vc-muted)]">
                          Primary
                        </span>
                      )}
                      <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${e.enabled ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" : "bg-white border-[#E5E7EB] text-[#737373]"}`}>
                        {e.enabled ? `Enabled · ${e.status}` : e.status}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[#737373] mt-1">
                      {e.default_model_id || e.slug} · {e.credits_per_generation} credits · ~${Number(e.estimated_cost_usd).toFixed(2)}/song
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!e.is_primary && e.enabled && (
                      <button
                        type="button"
                        onClick={() => patchEngine(e.id, { is_primary: true }, "Primary engine updated.")}
                        className="btn-secondary rounded-lg px-2 py-1 text-[11px] font-semibold"
                      >
                        {isKm ? "កំណត់ជាចម្បង" : "Set Primary"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => patchEngine(e.id, { enabled: !e.enabled }, "Engine status updated.")}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                        e.enabled
                          ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-rose-500"
                          : "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                      }`}
                    >
                      {e.enabled ? (isKm ? "បិទ" : "Disable") : (isKm ? "បើក" : "Enable")}
                    </button>
                  </div>
                </div>

                {/* Capability Pills */}
                <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                  <span className={`rounded-md border px-2 py-0.5 ${caps.vocals ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" : "bg-white border-[#E5E7EB] text-[#737373]"}`}>
                    {caps.vocals ? "✓ Vocals" : "✗ Instrumental Only"}
                  </span>
                  {caps.male_vocal && <span className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[#525252]">Male</span>}
                  {caps.female_vocal && <span className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[#525252]">Female</span>}
                  {caps.lyrics && <span className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[#525252]">Lyrics</span>}
                  <span className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[#525252]">Max {caps.max_duration_seconds}s</span>
                  <span className={`rounded-md border px-2 py-0.5 ${khMeta.cls}`}>
                    KH: {isKm ? khMeta.km : khMeta.en}
                  </span>
                </div>

                {/* Khmer Singing Benchmark Status + Studio User Access + Fallback Control */}
                <div className="grid sm:grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5">
                    <span className="text-[#737373] inline-flex items-center gap-1 truncate">
                      <Cpu className="h-3.5 w-3.5 text-[var(--vc-muted)] shrink-0" />
                      <span>{isKm ? "ច្រៀងខ្មែរ:" : "Khmer:"}</span>
                    </span>
                    <AdminSelect
                      value={caps.khmer_singing_status || "untested"}
                      disabled={!caps.vocals}
                      size="xs"
                      className="w-32"
                      ariaLabel="Khmer Singing Status"
                      onChange={(next) =>
                        patchEngine(e.id, { khmer_singing_status: next }, "Khmer singing status updated.")
                      }
                      options={[
                        { value: "untested", label: "Untested", dot: "bg-zinc-400" },
                        { value: "testing", label: "Testing", dot: "bg-[var(--vc-text)]" },
                        { value: "verified", label: "Verified", dot: "bg-[var(--vc-text)]" },
                        { value: "failed", label: "Failed", dot: "bg-[var(--vc-text)]" },
                        { value: "unsupported", label: "Unsupported", dot: "bg-zinc-500" },
                      ]}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5">
                    <span className="text-[#737373] truncate">{isKm ? "បង្ហាញក្នុង Studio:" : "Studio Access:"}</span>
                    <button
                      type="button"
                      onClick={() =>
                        patchEngine(e.id, { user_selectable: !e.user_selectable }, "Studio access updated.")
                      }
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold border ${
                        e.user_selectable
                          ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]"
                          : "bg-[#FAFAFA] border-[#E5E7EB] text-[#737373]"
                      }`}
                    >
                      {e.user_selectable ? (isKm ? "អនុញ្ញាត" : "Allowed") : isKm ? "លាក់" : "Hidden"}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#737373]">{isKm ? "ម៉ាស៊ីនបម្រុង (Fallback):" : "Fallback Engine:"}</span>
                  <AdminSelect
                    value={e.fallback_engine_id || ""}
                    size="sm"
                    className="w-48"
                    ariaLabel="Fallback Engine"
                    onChange={(next) =>
                      patchEngine(e.id, { fallback_engine_id: next || "" }, "Fallback engine updated.")
                    }
                    options={[
                      { value: "", label: isKm ? "គ្មាន" : "None" },
                      ...items
                        .filter((other) => other.id !== e.id)
                        .map((other) => ({ value: other.id, label: other.name })),
                    ]}
                  />
                </div>

                {/* Encrypted Credentials & Connection Test */}
                <div className="flex items-center justify-between text-[11px] text-[#737373]">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className={`h-3 w-3 ${e.has_api_key || e.engine_kind === "ace_step_local" ? "text-[var(--vc-muted)]" : "text-[#A1A1AA]"}`} />
                    {e.engine_kind === "ace_step_local"
                      ? isKm ? "Local Worker (គ្មានថ្លៃ API ខាងក្រៅ)" : "Local Worker ($0 external API)"
                      : e.has_api_key
                      ? `Encrypted Key: ${e.key_hint}`
                      : isKm ? "មិនទាន់មាន API Key" : "No API Key stored"}
                  </span>
                  <span className="tabular-nums">
                    ${Number(e.spent_usd).toFixed(2)} / ${Number(e.monthly_budget_usd).toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {e.engine_kind !== "ace_step_local" && (
                    <>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={keyDrafts[e.id] || ""}
                        onChange={(ev) => setKeyDrafts((prev) => ({ ...prev, [e.id]: ev.target.value }))}
                        placeholder={isKm ? "បញ្ចូល API Key (អ៊ិនគ្រីបនៅ Server)..." : "Enter API key (encrypted at rest)..."}
                        className="admin-input flex-1 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => saveKey(e.id)}
                        className="btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-semibold shrink-0"
                      >
                        {isKm ? "រក្សា Key" : "Save Key"}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => testEngine(e.id)}
                    className="btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <PlugZap className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                    {isKm ? "តេស្តការភ្ជាប់" : "Test Connection"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
