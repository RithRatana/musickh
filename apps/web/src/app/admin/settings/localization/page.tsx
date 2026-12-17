"use client";

import React,{useCallback,useEffect,useState}from"react";
import {Save}from"lucide-react";
import {AdminShell}from"@/components/AdminShell";
import {useToast}from"@/components/ToastProvider";
import {apiFetch}from"@/lib/api";

export default function WebsiteLocalizationPage(){
 const{pushToast}=useToast();const[v,setV]=useState<Record<string,any>>({default_language:"km",enabled_languages:{km:true,en:true},timezone:"Asia/Phnom_Penh",currency:"USD"});const[saving,setSaving]=useState(false);
 const set=(k:string,x:any)=>setV(c=>({...c,[k]:x}));
 const load=useCallback(async()=>{try{const r=await apiFetch<{items?:Array<{key:string,value_json?:Record<string,any>}>}>("/admin/settings");setV((r.items||[]).find(x=>x.key==="website_localization")?.value_json||{default_language:"km",enabled_languages:{km:true,en:true},timezone:"Asia/Phnom_Penh",currency:"USD"})}catch(e:any){pushToast(e?.message||"Failed to load","error")}},[pushToast]);
 useEffect(()=>{void load()},[load]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);try{await apiFetch("/admin/settings/website_localization",{method:"PUT",body:JSON.stringify({value_json:v})});pushToast("Localization settings saved","success")}catch(e:any){pushToast(e?.message||"Save failed","error")}finally{setSaving(false)}};
 const enabled=v.enabled_languages||{};
 return <AdminShell><form onSubmit={save} className="max-w-5xl space-y-4">
 <div className="flex items-center justify-between"><div><p className="text-[10px] uppercase text-[var(--vc-muted)]">Website Control Center</p><h1 className="text-xl font-bold">Localization</h1></div><button disabled={saving} className="btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold"><Save className="h-3.5 w-3.5"/>Save</button></div>
 <section className="admin-panel rounded-xl border border-[var(--vc-border)] p-5 space-y-3">
 <div className="grid gap-3 md:grid-cols-3">
 <label className="space-y-1 text-xs"><span>Default language</span><select value={v.default_language||"km"} onChange={e=>set("default_language",e.target.value)} className="studio-input w-full"><option value="km">km</option><option value="en">en</option></select></label>
 <label className="space-y-1 text-xs"><span>Timezone</span><input value={v.timezone||""} onChange={e=>set("timezone",e.target.value)} className="studio-input w-full"/></label>
 <label className="space-y-1 text-xs"><span>Currency display</span><select value={v.currency||"USD"} onChange={e=>set("currency",e.target.value)} className="studio-input w-full"><option>USD</option><option>KHR</option></select></label>
 </div>
 <div className="flex gap-4 text-xs">{["km","en"].map(l=><label key={l} className="flex items-center gap-2"><input type="checkbox" checked={enabled[l]!==false} onChange={e=>setV(c=>({...c,enabled_languages:{...(c.enabled_languages||{}),[l]:e.target.checked}}))}/>{l}</label>)}</div>
 </section>
 </form></AdminShell>
}
