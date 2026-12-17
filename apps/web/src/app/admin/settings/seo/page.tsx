"use client";

import React,{useCallback,useEffect,useState}from"react";
import {Save}from"lucide-react";
import {AdminShell}from"@/components/AdminShell";
import {useToast}from"@/components/ToastProvider";
import {apiFetch}from"@/lib/api";

export default function WebsiteSeoSettingsPage(){
 const{pushToast}=useToast();const[v,setV]=useState<Record<string,any>>({search_indexing:true});const[ saving,setSaving]=useState(false);
 const set=(k:string,x:any)=>setV(c=>({...c,[k]:x}));
 const load=useCallback(async()=>{try{const r=await apiFetch<{items?:Array<{key:string,value_json?:Record<string,any>}>}>("/admin/settings");setV((r.items||[]).find(x=>x.key==="website_seo")?.value_json||{search_indexing:true})}catch(e:any){pushToast(e?.message||"Failed to load","error")}},[pushToast]);
 useEffect(()=>{void load()},[load]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);try{await apiFetch("/admin/settings/website_seo",{method:"PUT",body:JSON.stringify({value_json:v})});pushToast("SEO settings saved","success")}catch(e:any){pushToast(e?.message||"Save failed","error")}finally{setSaving(false)}};
 return <AdminShell><form onSubmit={save} className="max-w-5xl space-y-4">
 <div className="flex items-center justify-between"><div><p className="text-[10px] uppercase text-[var(--vc-muted)]">Website Control Center</p><h1 className="text-xl font-bold">SEO & Analytics</h1></div><button disabled={saving} className="btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold"><Save className="h-3.5 w-3.5"/>Save</button></div>
 <section className="admin-panel rounded-xl border border-[var(--vc-border)] p-5 space-y-3">
 <div className="grid gap-3 md:grid-cols-2">
 {[
 ["meta_title","Meta title"],["meta_description_en","Meta description (EN)"],["meta_description_km","Meta description (KM)"],["og_image_url","OG share image URL"],["canonical_domain","Canonical domain"],["google_analytics_id","Google Analytics ID"],["google_tag_manager_id","Google Tag Manager ID"],
 ].map(([key,label])=><label key={key} className="space-y-1 text-xs"><span>{label}</span><input value={String(v[key]||"")} onChange={e=>set(key,e.target.value)} className="studio-input w-full"/></label>)}
 </div>
 <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={v.search_indexing!==false} onChange={e=>set("search_indexing",e.target.checked)} />Allow search indexing</label>
 </section>
 </form></AdminShell>
}
