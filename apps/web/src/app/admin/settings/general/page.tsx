"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Save } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";

export default function AdminGeneralSettingsPage() {
  const { pushToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [v, setV] = useState<Record<string, any>>({});
  const set = (key: string, value: any) => setV((c) => ({ ...c, [key]: value }));

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ items?: Array<{ key: string; value_json?: Record<string, any> }> }>("/admin/settings");
      setV((res.items || []).find((x) => x.key === "website_general")?.value_json || {});
    } catch (err: any) { pushToast(err?.message || "Failed to load settings", "error"); }
  }, [pushToast]);
  useEffect(() => { void load(); }, [load]);

  return (
    <AdminShell>
      <form onSubmit={async (e) => { e.preventDefault(); setSaving(true); try { await apiFetch("/admin/settings/website_general", { method: "PUT", body: JSON.stringify({ value_json: v }) }); pushToast("Website settings saved", "success"); } catch (err:any) { pushToast(err?.message || "Save failed", "error"); } finally { setSaving(false); } }} className="max-w-5xl space-y-4">
        <div className="flex items-center justify-between"><div><p className="text-[10px] uppercase tracking-wider text-[var(--vc-muted)]">Website Control Center</p><h1 className="text-xl font-bold">General & Branding</h1></div><button disabled={saving} className="btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold"><Save className="h-3.5 w-3.5" />Save</button></div>
        <section className="admin-panel rounded-xl border border-[var(--vc-border)] p-5">
          <div className="grid gap-3 md:grid-cols-2">
            {[
              ["site_name","Site name"],["tagline_en","Tagline (EN)"],["tagline_km","Tagline (KM)"],["logo_url","Logo URL"],["favicon_url","Favicon URL"],["support_email","Support email"],["facebook_url","Facebook"],["telegram_url","Telegram"],["youtube_url","YouTube"],["tiktok_url","TikTok"],["copyright_text","Footer copyright text"],
            ].map(([key,label]) => (
              <label key={key} className="space-y-1 text-xs"><span>{label}</span><input value={String(v[key] || "")} onChange={(e) => set(key,e.target.value)} className="studio-input w-full" /></label>
            ))}
          </div>
        </section>
      </form>
    </AdminShell>
  );
}
