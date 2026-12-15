"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Clock3, MonitorSmartphone, RefreshCw, ShieldCheck, ShieldOff } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

type UserSecurityData = {
  summary: {
    customers: number;
    active_sessions: number;
    logins_last_24h: number;
    unverified_customers: number;
  };
  active_sessions: Array<{
    id: string;
    user_id: string;
    email: string;
    display_name: string;
    ip_address: string;
    user_agent: string;
    created_at: string;
    expires_at: string;
  }>;
  recent_auth_events: Array<{
    id: string;
    user_id: string;
    email: string;
    display_name: string;
    action: string;
    ip_address: string;
    created_at: string;
  }>;
};

function formatDate(value: string, isKm: boolean) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(isKm ? "km-KH" : "en-US", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function AdminUserSecurityCenter() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();
  const [data, setData] = useState<UserSecurityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await apiFetch<UserSecurityData>("/admin/user-management/security-center"));
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចផ្ទុកទិន្នន័យសុវត្ថិភាពបានទេ" : "Could not load security data", "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast]);

  useEffect(() => { void load(); }, [load]);

  const revokeSession = async (sessionId: string, email: string) => {
    const confirmed = window.confirm(isKm ? `បិទសម័យចូលប្រើរបស់ ${email} មែនទេ?` : `Revoke this active session for ${email}?`);
    if (!confirmed) return;
    setRevoking(sessionId);
    try {
      await apiFetch(`/admin/user-management/security-center/sessions/${sessionId}/revoke`, { method: "POST" });
      pushToast(isKm ? "បានបិទសម័យចូលប្រើរួចរាល់" : "Customer session revoked", "success");
      await load();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចបិទសម័យបានទេ" : "Could not revoke session", "error");
    } finally {
      setRevoking(null);
    }
  };

  const summary = data?.summary;
  return (
    <AdminShell>
      <div key={refreshTick} className="space-y-5 cascade-children">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vc-muted)]">{isKm ? "សុវត្ថិភាពគណនី Studio · role=user" : "STUDIO USER ACCOUNTS · role=user"}</p>
            <h1 className="mt-1 text-xl font-bold text-[#F4F4F5]">{isKm ? "មជ្ឈមណ្ឌលសុវត្ថិភាពអ្នកប្រើប្រាស់" : "Studio User Security Center"}</h1>
            <p className="mt-1 text-xs text-[#A1A1AA]">{isKm ? "តាមដានសម័យចូលប្រើ និងប្រវត្តិផ្ទៀងផ្ទាត់របស់អ្នកប្រើ Studio។" : "Review Studio customer sessions and recorded sign-in activity."}</p>
          </div>
          <button type="button" onClick={() => { setRefreshTick((t) => t + 1); void load(); }} disabled={loading} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-[11px] font-semibold text-[#D4D4D8] hover:border-[var(--vc-border-hover)] disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 text-[var(--vc-muted)] ${loading ? "animate-spin" : ""}`} />{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
          </button>
        </header>

        <div className="cascade-drop grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            { label: isKm ? "អ្នកប្រើ Studio" : "Studio customers", value: summary?.customers ?? 0, Icon: ShieldCheck, color: "text-[var(--vc-muted)]" },
            { label: isKm ? "សម័យកំពុងប្រើ" : "Active sessions", value: summary?.active_sessions ?? 0, Icon: MonitorSmartphone, color: "text-[var(--vc-muted)]" },
            { label: isKm ? "ការចូលក្នុង ២៤ ម៉ោង" : "Logins · 24 hours", value: summary?.logins_last_24h ?? 0, Icon: Activity, color: "text-[var(--vc-muted)]" },
            { label: isKm ? "មិនទាន់ផ្ទៀងផ្ទាត់" : "Unverified accounts", value: summary?.unverified_customers ?? 0, Icon: Clock3, color: "text-rose-500" },
          ].map(({ label, value, Icon, color }) => (
            <section key={label} className="admin-panel rounded-xl p-3.5">
              <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">{label}<Icon className={`h-4 w-4 ${color}`} /></div>
              <div className={`mt-1.5 text-xl font-bold tabular-nums ${color}`}>{loading ? "—" : Number(value).toLocaleString()}</div>
            </section>
          ))}
        </div>

        <div className="grid gap-4 2xl:grid-cols-[1.1fr_0.9fr]">
          <section className="admin-panel overflow-hidden rounded-xl">
            <div className="flex items-center justify-between border-b border-[var(--vc-border)] px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white"><MonitorSmartphone className="h-4 w-4 text-[var(--vc-muted)]" />{isKm ? "សម័យចូលប្រើសកម្ម" : "Active customer sessions"}</h2>
              <span className="text-[10px] text-[#A1A1AA]">{summary?.active_sessions ?? 0}</span>
            </div>
            {loading ? <p className="p-6 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p> : data?.active_sessions.length ? (
              <div className="divide-y divide-[var(--vc-border)]">
                {data.active_sessions.map((session) => (
                  <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">{session.display_name}</div>
                      <div className="truncate text-[10px] text-[#A1A1AA]">{session.email} · {session.ip_address}</div>
                      <div className="mt-0.5 max-w-2xl truncate text-[10px] text-[#71717A]" title={session.user_agent}>{session.user_agent}</div>
                      <div className="mt-0.5 text-[10px] text-[#A1A1AA]">{isKm ? "ចូល" : "Started"} {formatDate(session.created_at, isKm)} · {isKm ? "ផុតកំណត់" : "Expires"} {formatDate(session.expires_at, isKm)}</div>
                    </div>
                    <button type="button" onClick={() => void revokeSession(session.id, session.email)} disabled={revoking === session.id} className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[var(--vc-border)] px-2 text-[10px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] disabled:opacity-50">
                      <ShieldOff className="h-3 w-3" />{revoking === session.id ? (isKm ? "កំពុងបិទ..." : "Revoking...") : (isKm ? "បិទសម័យ" : "Revoke")}
                    </button>
                  </div>
                ))}
              </div>
            ) : <p className="px-4 py-8 text-center text-xs text-[#A1A1AA]">{isKm ? "មិនមានសម័យចូលប្រើសកម្មទេ។" : "No active Studio customer sessions."}</p>}
          </section>

          <section className="admin-panel overflow-hidden rounded-xl">
            <div className="border-b border-[var(--vc-border)] px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white"><Activity className="h-4 w-4 text-[var(--vc-muted)]" />{isKm ? "ប្រវត្តិចូលប្រើថ្មីៗ" : "Recent authentication activity"}</h2>
            </div>
            {loading ? <p className="p-6 text-center text-xs text-[#A1A1AA]">{isKm ? "កំពុងផ្ទុក..." : "Loading..."}</p> : data?.recent_auth_events.length ? (
              <div className="divide-y divide-[var(--vc-border)]">
                {data.recent_auth_events.map((event) => (
                  <div key={event.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[10px]">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white">{event.display_name} <span className="font-normal text-[#A1A1AA]">· {event.email}</span></div>
                      <div className="mt-0.5 font-mono text-[var(--vc-muted)]">{event.action} <span className="text-[#71717A]">· {event.ip_address}</span></div>
                    </div>
                    <time className="shrink-0 text-[#A1A1AA]">{formatDate(event.created_at, isKm)}</time>
                  </div>
                ))}
              </div>
            ) : <p className="px-4 py-8 text-center text-xs text-[#A1A1AA]">{isKm ? "មិនមានសកម្មភាពចូលប្រើទេ។" : "No authentication activity recorded."}</p>}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
