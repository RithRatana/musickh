"use client";

import React,{useCallback,useEffect,useState}from"react";
import {Save}from"lucide-react";
import {AdminShell}from"@/components/AdminShell";
import {useToast}from"@/components/ToastProvider";
import {apiFetch}from"@/lib/api";

export default function AdminAnnouncementsPage(){
 const{pushToast}=useToast();const[v,setV]=useState<Record<string,any>>({enabled:false,target:"both",type:"info"});const[saving,setSaving]=useState(false);
 const set=(k:string,x:any)=>setV(c=>({...c,[k]:x}));
 const load=useCallback(async()=>{try{const r=await apiFetch<{items?:Array<{key:string,value_json?:Record<string,any>}>}>("/admin/settings");setV((r.items||[]).find(x=>x.key==="website_announcements")?.value_json||{enabled:false,target:"both",type:"info"})}catch(e:any){pushToast(e?.message||"Failed to load","error")}},[pushToast]);
 useEffect(()=>{void load()},[load]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);try{await apiFetch("/admin/settings/website_announcements",{method:"PUT",body:JSON.stringify({value_json:v})});pushToast("Announcement saved","success")}catch(e:any){pushToast(e?.message||"Save failed","error")}finally{setSaving(false)}};
 return <AdminShell><form onSubmit={save} className="max-w-5xl space-y-4">
 <div className="flex items-center justify-between"><div><p className="text-[10px] uppercase text-[var(--vc-muted)]">Website Control Center</p><h1 className="text-xl font-bold">Announcements</h1></div><button disabled={saving} className="btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold"><Save className="h-3.5 w-3.5"/>Save</button></div>
 <section className="admin-panel rounded-xl border border-[var(--vc-border)] p-5 space-y-3">
 <div className="grid gap-3 md:grid-cols-2">
 <label className="space-y-1 text-xs"><span>Banner text (EN)</span><input value={v.text_en||""} onChange={e=>set("text_en",e.target.value)} className="studio-input w-full"/></label>
 <label className="space-y-1 text-xs"><span>Banner text (KM)</span><input value={v.text_km||""} onChange={e=>set("text_km",e.target.value)} className="studio-input w-full"/></label>
 <label className="space-y-1 text-xs"><span>Link URL</span><input value={v.link_url||""} onChange={e=>set("link_url",e.target.value)} className="studio-input w-full"/></label>
 <label className="space-y-1 text-xs"><span>Banner type</span><select value={v.type||"info"} onChange={e=>set("type",e.target.value)} className="studio-input w-full"><option value="info">info</option><option value="warning">warning</option><option value="promo">promo</option></select></label>
 <label className="space-y-1 text-xs"><span>Target</span><select value={v.target||"both"} onChange={e=>set("target",e.target.value)} className="studio-input w-full"><option value="musickh.com">musickh.com</option><option value="studio.musickh.com">studio.musickh.com</option><option value="both">both</option></select></label>
 <label className="flex items-center gap-2 text-xs pt-5"><input type="checkbox" checked={v.enabled===true} onChange={e=>set("enabled",e.target.checked)} />Enable banner</label>
 </div>
 </section>
 </form></AdminShell>
}
