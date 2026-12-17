"use client";

import React,{useCallback,useEffect,useState}from"react";
import {Save}from"lucide-react";
import {AdminShell}from"@/components/AdminShell";
import {useToast}from"@/components/ToastProvider";
import {apiFetch}from"@/lib/api";

export default function WebsiteMaintenancePage(){
 const{pushToast}=useToast();const[v,setV]=useState<Record<string,any>>({maintenance_mode:false,public_registration:true,guest_preview:true,admin_bypass:true});const[saving,setSaving]=useState(false);
 const set=(k:string,x:any)=>setV(c=>({...c,[k]:x}));
 const load=useCallback(async()=>{try{const r=await apiFetch<{items?:Array<{key:string,value_json?:Record<string,any>}>}>("/admin/settings");setV((r.items||[]).find(x=>x.key==="website_maintenance")?.value_json||{maintenance_mode:false,public_registration:true,guest_preview:true,admin_bypass:true})}catch(e:any){pushToast(e?.message||"Failed to load","error")}},[pushToast]);
 useEffect(()=>{void load()},[load]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);try{await apiFetch("/admin/settings/website_maintenance",{method:"PUT",body:JSON.stringify({value_json:v})});pushToast("Maintenance settings saved","success")}catch(e:any){pushToast(e?.message||"Save failed","error")}finally{setSaving(false)}};
 return <AdminShell><form onSubmit={save} className="max-w-5xl space-y-4">
 <div className="flex items-center justify-between"><div><p className="text-[10px] uppercase text-[var(--vc-muted)]">Website Control Center</p><h1 className="text-xl font-bold">Maintenance & Access</h1></div><button disabled={saving} className="btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold"><Save className="h-3.5 w-3.5"/>Save</button></div>
 <section className="admin-panel rounded-xl border border-[var(--vc-border)] p-5 space-y-4">
 <div className="grid gap-2 md:grid-cols-2">
 {[
 ["maintenance_mode","Global Maintenance Mode"],["public_registration","Public Registration"],["guest_preview","Guest Preview"],["admin_bypass","Admin Bypass"],
 ].map(([key,label])=> <label key={key} className="flex items-center gap-2 rounded-lg border border-[var(--vc-border)] px-3 py-2 text-xs"><input type="checkbox" checked={v[key]!==false} onChange={e=>set(key,e.target.checked)} />{label}</label>)}
 </div>
 <div className="grid gap-3 md:grid-cols-2">
 <label className="space-y-1 text-xs"><span>Maintenance message (EN)</span><textarea value={v.maintenance_message_en||""} onChange={e=>set("maintenance_message_en",e.target.value)} className="studio-input w-full min-h-24"/></label>
 <label className="space-y-1 text-xs"><span>Maintenance message (KM)</span><textarea value={v.maintenance_message_km||""} onChange={e=>set("maintenance_message_km",e.target.value)} className="studio-input w-full min-h-24"/></label>
 </div>
 </section>
 </form></AdminShell>
}
