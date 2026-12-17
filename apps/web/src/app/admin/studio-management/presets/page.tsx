"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";

interface Preset {
  id: string;
  name_en: string;
  name_km: string;
  genre: string;
  bpm_min: number;
  bpm_max: number;
  lyrics_template: string;
}

const EMPTY_PRESET: Preset = {
  id: "",
  name_en: "",
  name_km: "",
  genre: "",
  bpm_min: 80,
  bpm_max: 120,
  lyrics_template: "",
};

export default function StudioPresetsPage() {
  const { pushToast } = useToast();
  const [presets, setPresets] = useState<Preset[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items?: Array<{ key: string; value_json?: { items?: Preset[] } }> }>("/admin/settings");
      const row = (res.items || []).find((item) => item.key === "studio_presets");
      setPresets(Array.isArray(row?.value_json?.items) ? row!.value_json!.items! : []);
    } catch (err: any) {
      pushToast(err?.message || "Failed to load presets", "error");
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => { void load(); }, [load]);

  const update = (index: number, patch: Partial<Preset>) => {
    setPresets((current) => current.map((preset, i) => i === index ? { ...preset, ...patch } : preset));
  };

  const addPreset = () => {
    setPresets((current) => [...current, { ...EMPTY_PRESET, id: `preset-${Date.now()}` }]);
  };

  const removePreset = (index: number) => {
    setPresets((current) => current.filter((_, i) => i !== index));
  };

  const save = async () => {
    setSaving(true);
    try {
      await apiFetch("/admin/settings/studio_presets", {
        method: "PUT",
        body: JSON.stringify({
          value_json: { items: presets },
          description: "Studio presets and lyrics prompt templates",
        }),
      });
      pushToast("Presets saved", "success");
    } catch (err: any) {
      pushToast(err?.message || "Failed to save presets", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--vc-muted)]">Studio Settings</p>
            <h1 className="text-xl font-bold">Presets & Templates</h1>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={addPreset} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] px-3 text-xs font-semibold">
              <Plus className="h-3.5 w-3.5" />Add Preset
            </button>
            <button type="button" onClick={() => void save()} disabled={saving || loading} className="btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:opacity-50">
              <Save className="h-3.5 w-3.5" />Save
            </button>
          </div>
        </div>

        <section className="admin-panel overflow-hidden rounded-xl border border-[var(--vc-border)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-xs">
              <thead className="border-b border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[10px] uppercase tracking-wider text-[var(--vc-muted)]">
                <tr>
                  <th className="px-3 py-2.5">Name (EN)</th>
                  <th className="px-3 py-2.5">Name (KM)</th>
                  <th className="px-3 py-2.5">Genre</th>
                  <th className="px-3 py-2.5">BPM Min</th>
                  <th className="px-3 py-2.5">BPM Max</th>
                  <th className="px-3 py-2.5">Lyrics Prompt Template</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vc-border)]">
                {presets.map((preset, index) => (
                  <tr key={preset.id || index}>
                    <td className="p-2"><input value={preset.name_en} onChange={(e) => update(index, { name_en: e.target.value })} className="studio-input w-44" /></td>
                    <td className="p-2"><input value={preset.name_km} onChange={(e) => update(index, { name_km: e.target.value })} className="studio-input w-44" /></td>
                    <td className="p-2"><input value={preset.genre} onChange={(e) => update(index, { genre: e.target.value })} className="studio-input w-36" /></td>
                    <td className="p-2"><input type="number" value={preset.bpm_min} onChange={(e) => update(index, { bpm_min: Number(e.target.value) })} className="studio-input w-20" /></td>
                    <td className="p-2"><input type="number" value={preset.bpm_max} onChange={(e) => update(index, { bpm_max: Number(e.target.value) })} className="studio-input w-20" /></td>
                    <td className="p-2"><input value={preset.lyrics_template} onChange={(e) => update(index, { lyrics_template: e.target.value })} className="studio-input w-[360px]" /></td>
                    <td className="p-2 text-right"><button type="button" onClick={() => removePreset(index)} className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-rose-500/30 text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button></td>
                  </tr>
                ))}
                {presets.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-[var(--vc-muted)]">{loading ? "Loading..." : "No presets yet."}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
