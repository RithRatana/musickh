"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Save } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";

const SECTIONS = ["features","pricing","discover","community","faq","testimonials"];

export default function WebsiteHomepageSettingsPage() {
  const { pushToast } = useToast();
  const [v,setV]=useState<Record<string,any>>({show_sections:{}});
  const [saving,setSaving]=useState(false);
  const set=(key:string,value:any)=>setV(c=>({...c,[key]:value}));
  const load=useCallback(async()=>{try{const r=await apiFetch<{items?:Array<{key:string,value_json?:Record<string,any>}>}>("/admin/settings");setV((r.items||[]).find(x=>x.key==="website_homepage")?.value_json||{show_sections:{}});}catch(e:any){pushToast(e?.message||"Failed to load","error");}},[pushToast]);
  useEffect(()=>{void load()},[load]);
  const save=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);try{await apiFetch("/admin/settings/website_homepage",{method:"PUT",body:JSON.stringify({value_json:v})});pushToast("Homepage settings saved","success")}catch(e:any){pushToast(e?.message||"Save failed","error")}finally{setSaving(false)}};
  const toggles=v.show_sections||{};
  return <AdminShell><form onSubmit={save} className="max-w-5xl space-y-4">
    <div className="flex items-center justify-between"><div><p className="text-[10px] uppercase text-[var(--vc-muted)]">Website Control Center</p><h1 className="text-xl font-bold">Homepage & Content</h1></div><button disabled={saving} className="btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold"><Save className="h-3.5 w-3.5"/>Save</button></div>
    <section className="admin-panel rounded-xl border border-[var(--vc-border)] p-5 space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        {[
          ["hero_headline_en","Hero headline (EN)"],["hero_subheadline_en","Hero subheadline (EN)"],["hero_headline_km","Hero headline (KM)"],["hero_subheadline_km","Hero subheadline (KM)"],["cta_label_en","Primary CTA label (EN)"],["cta_url","Primary CTA URL"],["cta_label_km","Primary CTA label (KM)"],
        ].map(([key,label])=> <label key={key} className="space-y-1 text-xs"><span>{label}</span><input value={String(v[key]||"")} onChange={e=>set(key,e.target.value)} className="studio-input w-full"/></label>)}
      </div>
      <div className="grid gap-2 md:grid-cols-3">
        {SECTIONS.map((key)=><label key={key} className="flex items-center gap-2 rounded-lg border border-[var(--vc-border)] px-3 py-2 text-xs capitalize"><input type="checkbox" checked={toggles[key] !== false} onChange={e=>setV(c=>({...c,show_sections:{...(c.show_sections||{}),[key]:e.target.checked}}))}/>{key}</label>)}
      </div>
    </section>
  </form></AdminShell>;
}
