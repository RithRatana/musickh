"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  CreditCard,
  Database,
  Disc3,
  Download,
  KeyRound,
  Mic2,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminSelect } from "@/components/AdminSelect";
import { useAdminLiveStream } from "@/lib/use-admin-live-stream";
import {
  AdminAnalyticsModule,
  AdminPaymentsModule,
  AdminPlansModule,
  AdminStorageModule,
  AdminSupportModule,
  AdminToolsModule,
} from "@/components/AdminModules";
import {
  AdminBackupModule,
  AdminCommandCenterSection,
  AdminPersonalSettingsModule,
  AdminRolesModule,
  AdminSecurityCenterModule,
  AdminWorkersModule,
} from "@/components/AdminEnterpriseModules";
import { AdminAiProvidersModule, AdminMusicEnginesModule } from "@/components/AdminDualAiModules";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch, resolveFileUrl } from "@/lib/api";

type TrendMetricKey = "all" | "users" | "songs" | "jobs";

function formatStorageBytes(bytes: number): string {
  const b = Number(bytes) || 0;
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2)} GB`;
  if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toFixed(1)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${b} B`;
}

function getGrowthDelta(pair?: { current?: number; previous?: number }): {
  label: string;
  tone: "up" | "down" | "flat";
} {
  const curr = Number(pair?.current) || 0;
  const prev = Number(pair?.previous) || 0;
  if (prev === 0) {
    if (curr === 0) return { label: "0 (7d)", tone: "flat" };
    return { label: `+${curr} (7d)`, tone: "up" };
  }
  const pct = Math.round(((curr - prev) / prev) * 100);
  if (pct > 0) return { label: `+${pct}%`, tone: "up" };
  if (pct < 0) return { label: `${pct}%`, tone: "down" };
  return { label: "0%", tone: "flat" };
}

function PlatformAnalyticsChart({
  items,
  metric,
  isKm,
}: {
  items: Array<{ date: string; users: number; songs: number; jobs: number }>;
  metric: TrendMetricKey;
  isKm: boolean;
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const seriesDefs = [
    { key: "users" as const, label: isKm ? "អ្នកប្រើថ្មី" : "New Users", color: "#B026FF" },
    { key: "songs" as const, label: isKm ? "បទចម្រៀងថ្មី" : "Songs", color: "#B026FF" },
    { key: "jobs" as const, label: isKm ? "ការងារ AI" : "AI Jobs", color: "#B026FF" },
  ];
  const visibleSeries = metric === "all" ? seriesDefs : seriesDefs.filter((s) => s.key === metric);

  const maxVal = Math.max(
    1,
    ...items.flatMap((it) => visibleSeries.map((s) => Number(it[s.key]) || 0)),
  );
  const w = 720;
  const h = 195;
  const padX = 14;
  const padTop = 16;
  const padBottom = 24;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBottom;

  const getX = (idx: number) =>
    items.length <= 1 ? padX + plotW / 2 : padX + (idx / (items.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const activeItem = hoverIndex !== null ? items[hoverIndex] : items[items.length - 1];

  return (
    <div className="relative text-[#171717]">
      {/* Live Hover Readout Bar */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="font-mono text-[11px] font-medium text-[#737373]">
          {activeItem ? activeItem.date : "—"}
        </div>
        <div className="flex flex-wrap items-center gap-3 tabular-nums">
          {visibleSeries.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#171717]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
              <span className="text-[#737373] font-normal">{s.label}:</span>
              <span>{activeItem ? Number(activeItem[s.key] || 0).toLocaleString() : 0}</span>
            </span>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-48 sm:h-52 overflow-visible select-none"
        onMouseLeave={() => setHoverIndex(null)}
        onMouseMove={(e) => {
          if (!items.length) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const idx = Math.round(relX * (items.length - 1));
          setHoverIndex(idx);
        }}
      >
        <defs>
          {visibleSeries.map((s) => (
            <linearGradient key={s.key} id={`cf-grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.24" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
            </linearGradient>
          ))}
        </defs>

        {/* Theme-Adaptive Horizontal Gridlines + Y-axis labels */}
        {[0, 0.5, 1].map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          const tick = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.12"
                strokeWidth="1"
                strokeDasharray={ratio === 0 ? undefined : "3 3"}
              />
              <text x={padX} y={y - 4} fill="currentColor" fillOpacity="0.48" fontSize="9.5">
                {tick}
              </text>
            </g>
          );
        })}

        {/* Area + Line for each visible series */}
        {visibleSeries.map((s) => {
          const pts = items.map((it, idx) => `${getX(idx)},${getY(Number(it[s.key]) || 0)}`);
          if (!pts.length) return null;
          const firstX = getX(0);
          const lastX = getX(items.length - 1);
          const baseY = padTop + plotH;
          const areaPath = `M ${firstX},${baseY} L ${pts.join(" L ")} L ${lastX},${baseY} Z`;
          return (
            <g key={s.key}>
              <path d={areaPath} fill={`url(#cf-grad-${s.key})`} />
              {pts.length > 1 && (
                <polyline
                  points={pts.join(" ")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
          );
        })}

        {/* Hover Crosshair & Active Dots */}
        {hoverIndex !== null && items[hoverIndex] && (
          <g>
            <line
              x1={getX(hoverIndex)}
              y1={padTop}
              x2={getX(hoverIndex)}
              y2={padTop + plotH}
              stroke="currentColor"
              strokeOpacity="0.3"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {visibleSeries.map((s) => {
              const cx = getX(hoverIndex);
              const cy = getY(Number(items[hoverIndex][s.key]) || 0);
              return (
                <g key={s.key}>
                  <circle cx={cx} cy={cy} r="5.5" fill={s.color} fillOpacity="0.22" />
                  <circle cx={cx} cy={cy} r="3" fill={s.color} />
                </g>
              );
            })}
          </g>
        )}

        {/* X-axis start / mid / end labels */}
        {items.length > 0 && (
          <>
            <text x={padX} y={h - 4} fill="currentColor" fillOpacity="0.48" fontSize="9.5" textAnchor="start">
              {items[0]?.date}
            </text>
            {items.length > 2 && (
              <text x={w / 2} y={h - 4} fill="currentColor" fillOpacity="0.48" fontSize="9.5" textAnchor="middle">
                {items[Math.floor(items.length / 2)]?.date}
              </text>
            )}
            <text x={w - padX} y={h - 4} fill="currentColor" fillOpacity="0.48" fontSize="9.5" textAnchor="end">
              {items[items.length - 1]?.date}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

let cachedOverviewBundle: {
  overview: any;
  jobs: any[];
  auditLogs: any[];
  securityPosture: any;
  voiceModels: any[];
  users: any[];
  approvals: any[];
  trends: any;
  trendsDays: number;
  updatedAt: number;
} | null = null;

function AdminContent() {
  const { pushToast } = useToast();
  const { locale } = useI18n();
  const isKm = locale === "km";
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "overview";

  const [overview, setOverview] = useState<any>(() => cachedOverviewBundle?.overview ?? null);
  const [users, setUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("");
  const [voiceModels, setVoiceModels] = useState<any[]>([]);
  const [aiEngines, setAiEngines] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [jobTypeFilter, setJobTypeFilter] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState("");
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditActionFilter, setAuditActionFilter] = useState("");
  const [securityPosture, setSecurityPosture] = useState<any>(null);
  const [settings, setSettings] = useState<any[]>([]);
  const [integrations, setIntegrations] = useState<any[]>([]);
  const [plansData, setPlansData] = useState<{ plans: any[]; subscriptions: any[] }>({ plans: [], subscriptions: [] });
  const [paymentsData, setPaymentsData] = useState<any>(null);
  const [tools, setTools] = useState<any[]>([]);
  const [storageData, setStorageData] = useState<any>(null);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [supportData, setSupportData] = useState<any>(null);
  const [rolesData, setRolesData] = useState<any>(null);
  const [workersData, setWorkersData] = useState<any>(null);
  const [securityData, setSecurityData] = useState<any>(null);
  const [backupsData, setBackupsData] = useState<any>(null);
  const [flagsData, setFlagsData] = useState<any>(null);
  const [approvalsData, setApprovalsData] = useState<any[]>([]);
  const [adminProfile, setAdminProfile] = useState<any>(null);
  const [aiProvidersData, setAiProvidersData] = useState<any>(null);
  const [musicEnginesData, setMusicEnginesData] = useState<any>(null);
  const [studioRuntime, setStudioRuntime] = useState<any>(null);
  const [platformHealth, setPlatformHealth] = useState<any>(null);
  const [trendDays, setTrendDays] = useState(30);
  const [trendMetric, setTrendMetric] = useState<TrendMetricKey>("all");
  const [overviewTrends, setOverviewTrends] = useState<any>(null);
  const [trendsLoading, setTrendsLoading] = useState(false);

  const [refreshing, setRefreshing] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [activityTab, setActivityTab] = useState<"jobs" | "users" | "audit">("jobs");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState("");
  const { snapshot: sseSnapshot, connected: sseConnected } = useAdminLiveStream(autoRefresh && activeTab === "overview");

  useEffect(() => {
    if (!sseSnapshot) return;
    setLastUpdatedAt(new Date(sseSnapshot.timestamp));
    setOverview((prev: any) =>
      prev
        ? {
            ...prev,
            total_users: sseSnapshot.total_users,
            active_users: sseSnapshot.active_users,
            total_songs: sseSnapshot.total_songs,
            active_jobs: sseSnapshot.active_jobs,
            failed_jobs: sseSnapshot.failed_jobs,
          }
        : prev
    );
  }, [sseSnapshot]);

  const [staffEmail, setStaffEmail] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffPass, setStaffPass] = useState("");
  const [staffRole, setStaffRole] = useState("user");

  const [vmName, setVmName] = useState("");
  const [vmSlug, setVmSlug] = useState("");
  const [vmPath, setVmPath] = useState("models/rvc/");

  const loadAdmin = useCallback(async () => {
    setRefreshing(true);
    try {
      switch (activeTab) {
        case "overview": {
          if (cachedOverviewBundle) {
            setOverview(cachedOverviewBundle.overview);
            setJobs(cachedOverviewBundle.jobs);
            setAuditLogs(cachedOverviewBundle.auditLogs);
            setSecurityPosture(cachedOverviewBundle.securityPosture);
            setVoiceModels(cachedOverviewBundle.voiceModels);
            setUsers(cachedOverviewBundle.users);
            setApprovalsData(cachedOverviewBundle.approvals);
          }
          const ov = await apiFetch<any>("/admin/overview");
          setOverview(ov);
          setPlatformHealth({
            database: true,
            redis: ov?.infrastructure?.redis_online !== false,
          });
          setError("");
          setLastUpdatedAt(new Date());
          setRefreshing(false);

          const [jb, au, vm, us, ap] = await Promise.all([
            apiFetch<{ items: any[] }>("/admin/jobs?page_size=20").catch(() => ({ items: [] })),
            apiFetch<{ items: any[]; security_posture?: any }>("/admin/audit-logs?page_size=20").catch(() => ({ items: [], security_posture: undefined })),
            apiFetch<{ items: any[]; ai_engines?: any[] }>("/admin/voice-models").catch(() => ({ items: [] })),
            apiFetch<{ items: any[] }>("/admin/users?page_size=8").catch(() => ({ items: [] })),
            apiFetch<{ items: any[] }>("/admin/approvals").catch(() => ({ items: [] })),
          ]);
          setJobs(jb.items);
          setAuditLogs(au.items);
          setSecurityPosture(au.security_posture || null);
          setVoiceModels(vm.items || []);
          setUsers(us.items || []);
          setApprovalsData(ap.items || []);
          cachedOverviewBundle = {
            overview: ov,
            jobs: jb.items,
            auditLogs: au.items,
            securityPosture: au.security_posture || null,
            voiceModels: vm.items || [],
            users: us.items || [],
            approvals: ap.items || [],
            trends: cachedOverviewBundle?.trends ?? null,
            trendsDays: cachedOverviewBundle?.trendsDays ?? 30,
            updatedAt: Date.now(),
          };
          break;
        }
        case "staff": {
          const us = await apiFetch<{ items: any[] }>("/admin/users?page_size=100");
          setUsers(us.items);
          break;
        }
        case "plans": {
          const pl = await apiFetch<{ plans: any[]; subscriptions: any[] }>("/admin/plans");
          setPlansData(pl);
          break;
        }
        case "payments": {
          const pay = await apiFetch<any>("/admin/payments");
          setPaymentsData(pay);
          break;
        }
        case "voices": {
          const vm = await apiFetch<{ items: any[]; ai_engines?: any[] }>("/admin/voice-models");
          setVoiceModels(vm.items);
          setAiEngines(vm.ai_engines || []);
          break;
        }
        case "ai-providers": {
          const ap = await apiFetch<any>("/admin/ai/providers");
          setAiProvidersData(ap);
          break;
        }
        case "music-engines": {
          const me = await apiFetch<any>("/admin/music-engines");
          setMusicEnginesData(me);
          break;
        }
        case "jobs": {
          const jb = await apiFetch<{ items: any[] }>("/admin/jobs?page_size=100");
          setJobs(jb.items);
          break;
        }
        case "tools": {
          const tl = await apiFetch<{ items: any[] }>("/admin/tools");
          setTools(tl.items);
          break;
        }
        case "storage": {
          const sto = await apiFetch<any>("/admin/storage?page_size=50");
          setStorageData(sto);
          break;
        }
        case "analytics": {
          const an = await apiFetch<any>("/admin/analytics");
          setAnalyticsData(an);
          break;
        }
        case "audit": {
          const au = await apiFetch<{ items: any[]; security_posture?: any }>("/admin/audit-logs?page_size=100");
          setAuditLogs(au.items);
          setSecurityPosture(au.security_posture || null);
          break;
        }
        case "settings": {
          const [st, fl, ap] = await Promise.all([
            apiFetch<{ items: any[]; integrations?: any[] }>("/admin/settings"),
            apiFetch<any>("/admin/feature-flags"),
            apiFetch<{ items: any[] }>("/admin/approvals"),
          ]);
          setSettings(st.items);
          setIntegrations(st.integrations || []);
          setFlagsData(fl);
          setApprovalsData(ap.items || []);
          break;
        }
        case "support": {
          const sup = await apiFetch<any>("/admin/support-reports");
          setSupportData(sup);
          break;
        }
        case "roles": {
          const rl = await apiFetch<any>("/admin/roles");
          setRolesData(rl);
          break;
        }
        case "workers": {
          const wk = await apiFetch<any>("/admin/workers");
          setWorkersData(wk);
          break;
        }
        case "security": {
          const sc = await apiFetch<any>("/admin/security-center");
          setSecurityData(sc);
          break;
        }
        case "backups": {
          const bk = await apiFetch<any>("/admin/backups");
          setBackupsData(bk);
          break;
        }
        case "profile":
        case "personal-security":
        case "notifications-prefs": {
          const pr = await apiFetch<any>("/admin/me/profile");
          setAdminProfile(pr);
          break;
        }
        default: {
          const ov = await apiFetch<any>("/admin/overview");
          setOverview(ov);
          break;
        }
      }
      setError("");
      if (activeTab === "overview") setLastUpdatedAt(new Date());
    } catch (err: any) {
      setError(err.message || "Administrator access required.");
    } finally {
      setRefreshing(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  useEffect(() => {
    if (activeTab !== "overview" || !autoRefresh) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadAdmin();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [activeTab, autoRefresh, loadAdmin]);

  useEffect(() => {
    if (activeTab !== "overview") return;
    let current = true;
    if (cachedOverviewBundle?.trends && cachedOverviewBundle.trendsDays === trendDays) {
      setOverviewTrends(cachedOverviewBundle.trends);
    } else {
      setTrendsLoading(true);
    }
    apiFetch<any>(`/admin/overview/trends?days=${trendDays}`)
      .then((data) => {
        if (!current) return;
        setOverviewTrends(data);
        if (cachedOverviewBundle) {
          cachedOverviewBundle.trends = data;
          cachedOverviewBundle.trendsDays = trendDays;
        }
      })
      .catch(() => { if (current && !cachedOverviewBundle?.trends) setOverviewTrends(null); })
      .finally(() => { if (current) setTrendsLoading(false); });
    return () => { current = false; };
  }, [activeTab, trendDays, refreshTick]);



  const exportOverviewTrends = () => {
    if (!overviewTrends?.items?.length) return;
    const rows: (string | number)[][] = [
      ["date_utc", "new_users", "songs_created", "ai_jobs_created"],
      ...overviewTrends.items.map((item: any) => [item.date, item.users, item.songs, item.jobs]),
    ];
    const csv = rows.map((row) => row.map((cell: string | number) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `musickh-overview-${trendDays}d.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const createStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/users", {
        method: "POST",
        body: JSON.stringify({
          email: staffEmail,
          display_name: staffName,
          password: staffPass,
          role: staffRole,
          initial_credits: 500,
        }),
      });
      pushToast(isKm ? "បានបង្កើតគណនីថ្មី!" : "Account created!", "success");
      setStaffEmail("");
      setStaffName("");
      setStaffPass("");
      loadAdmin();
    } catch (err: any) {
      pushToast(err.message || "Create user failed", "error");
    }
  };

  const createVoiceModel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/voice-models", {
        method: "POST",
        body: JSON.stringify({
          name: vmName,
          slug: vmSlug,
          model_path: vmPath,
          language: "km/en",
          license_type: "authorized_original",
        }),
      });
      pushToast(isKm ? "បានបន្ថែមគំរូសំឡេង RVC ថ្មី!" : "Authorized voice model registered!", "success");
      setVmName("");
      setVmSlug("");
      setVmPath("models/rvc/");
      loadAdmin();
    } catch (err: any) {
      pushToast(err.message || "Failed to add voice model", "error");
    }
  };

  const toggleVoiceModel = async (id: string) => {
    try {
      await apiFetch(`/admin/voice-models/${id}/toggle`, { method: "PATCH" });
      loadAdmin();
    } catch (err: any) {
      pushToast(err.message || "Toggle failed", "error");
    }
  };

  const grantCredits = async (userId: string) => {
    try {
      await apiFetch(`/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ credit_delta: 100, reason: "Admin studio grant" }),
      });
      pushToast(isKm ? "បានបន្ថែម +100 Credits" : "Granted +100 Credits", "success");
      loadAdmin();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  const toggleUserActive = async (u: any) => {
    if (u.is_active && !window.confirm(`Suspend account ${u.email}?`)) return;
    try {
      await apiFetch(`/admin/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      pushToast(isKm ? "បានកែប្រែស្ថានភាពគណនី" : "Account status updated", "success");
      loadAdmin();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  const revokeSessions = async (u: any) => {
    if (!window.confirm(`Revoke all active sessions for ${u.email}?`)) return;
    try {
      const res = await apiFetch<{ revoked_count: number }>(`/admin/users/${u.id}/revoke-sessions`, {
        method: "POST",
      });
      pushToast(`Revoked ${res.revoked_count} active session(s)`, "info");
      loadAdmin();
    } catch (err: any) {
      pushToast(err.message || "Revoke failed", "error");
    }
  };

  const cancelAdminJob = async (j: any) => {
    if (!window.confirm(`Cancel ${j.job_type} job and refund user credits?`)) return;
    try {
      await apiFetch(`/admin/jobs/${j.job_type}/${j.id}/cancel`, { method: "POST" });
      pushToast(isKm ? "បានបោះបង់ការងារ និងបង្វិលក្រេឌីតវិញ" : "Job cancelled and refunded", "success");
      loadAdmin();
    } catch (err: any) {
      pushToast(err.message || "Cancel failed", "error");
    }
  };

  const filteredUsers = users.filter((u) => {
    if (userRoleFilter && u.role !== userRoleFilter) return false;
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return u.email.toLowerCase().includes(q) || (u.display_name || "").toLowerCase().includes(q);
  });

  const filteredJobs = jobs.filter((j) => {
    if (jobTypeFilter && j.job_type !== jobTypeFilter) return false;
    if (jobStatusFilter && j.status !== jobStatusFilter) return false;
    return true;
  });

  const filteredAuditLogs = auditLogs.filter((l) => {
    if (!auditActionFilter.trim()) return true;
    return (l.action || "").toLowerCase().includes(auditActionFilter.toLowerCase());
  });

  if (error) {
    return (
      <div className="rounded-xl border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 p-6 text-sm text-[#FF2BD6] flex items-center justify-between gap-4">
        <span>{error}</span>
        <button type="button" onClick={loadAdmin} className="rounded-lg border border-[#FF2BD6]/35 bg-white px-3 py-1.5 text-xs font-semibold">
          {isKm ? "ព្យាយាមម្ដងទៀត" : "Retry"}
        </button>
      </div>
    );
  }

  const tabHeadings: Record<string, { km: string; en: string }> = {
    overview: { km: "ទិដ្ឋភាពទូទៅប្រព័ន្ធ", en: "Platform Telemetry Overview" },
    analytics: { km: "វិភាគ និងរបាយការណ៍ប្រព័ន្ធ", en: "Analytics & Usage Reports" },
    staff: { km: "គ្រប់គ្រងអ្នកប្រើប្រាស់ និងបុគ្គលិក", en: "User & Staff Management" },
    roles: { km: "តួនាទី និងសិទ្ធិប្រព័ន្ធ (RBAC)", en: "Roles & Permissions (RBAC)" },
    plans: { km: "កញ្ចប់សេវាកម្ម និងការជាវ", en: "Subscriptions & Plans" },
    payments: { km: "ការទូទាត់ និងបញ្ជីក្រេឌីត", en: "Payments & Finance" },
    voices: { km: "គ្រប់គ្រងគំរូ AI និង RVC", en: "AI Model Management" },
    workers: { km: "គ្រប់គ្រង GPU Workers", en: "GPU Worker Operations Center" },
    jobs: { km: "ការងារប្រព័ន្ធ និងជួររង់ចាំ", en: "Job & Queue Management" },
    tools: { km: "គ្រប់គ្រងឧបករណ៍ Studio ទាំង ១០", en: "Official 10 Dashboard Tools" },
    storage: { km: "ផ្ទុកទិន្នន័យ និងមេឌៀ", en: "Storage & Media Management" },
    security: { km: "មជ្ឈមណ្ឌលសុវត្ថិភាព", en: "Security Operations Center" },
    audit: { km: "កំណត់ត្រា Audit Logs", en: "Security & Audit Logs" },
    settings: { km: "ការកំណត់ និងការភ្ជាប់ប្រព័ន្ធ", en: "System Settings, Integrations & Command Center" },
    backups: { km: "បម្រុងទុក និងស្តារឡើងវិញ", en: "Backup & Disaster Recovery" },
    support: { km: "ជំនួយ និងរបាយការណ៍បំពាន", en: "Support & Moderation" },
    profile: { km: "ប្រវត្តិរូបអ្នកគ្រប់គ្រង", en: "Admin Profile" },
    "personal-security": { km: "សុវត្ថិភាពផ្ទាល់ខ្លួន", en: "Personal Security" },
    "notifications-prefs": { km: "ការកំណត់ការជូនដំណឹង", en: "Notification Preferences" },
  };
  const currentHeading = tabHeadings[activeTab] || tabHeadings.overview;
  const attentionItems: { key: string; title: string; detail: string; href: string; critical?: boolean }[] = [];
  if ((overview?.failed_jobs || 0) > 0) {
    attentionItems.push({
      key: "failed-jobs",
      title: isKm ? "ការងារ AI បរាជ័យ" : "Failed AI jobs",
      detail: `${overview.failed_jobs} ${isKm ? "ការងារត្រូវពិនិត្យ" : "jobs need review"}`,
      href: "/admin/music-ops/failed-jobs",
      critical: true,
    });
  }
  if ((overview?.open_abuse_reports || 0) > 0) {
    attentionItems.push({
      key: "abuse-reports",
      title: isKm ? "របាយការណ៍បំពានកំពុងរង់ចាំ" : "Open abuse reports",
      detail: `${overview.open_abuse_reports} ${isKm ? "របាយការណ៍មិនទាន់ដោះស្រាយ" : "reports awaiting review"}`,
      href: "/admin/user-management/reports",
    });
  }
  if (platformHealth?.database === false) {
    attentionItems.push({ key: "database", title: "Database", detail: isKm ? "មិនអាចតភ្ជាប់បាន" : "Connection unavailable", href: "/admin/infrastructure/database-health", critical: true });
  }
  if (platformHealth?.redis === false) {
    attentionItems.push({ key: "queue", title: "Redis Queue", detail: isKm ? "ជួរការងារមិនឆ្លើយតប" : "Queue is not responding", href: "/admin/infrastructure/job-queue", critical: true });
  }
  if (studioRuntime?.config?.maintenance_mode) {
    attentionItems.push({ key: "maintenance", title: "Studio", detail: isKm ? "កំពុងបើករបៀបជួសជុល" : "Maintenance mode is enabled", href: "/admin/studio-management" });
  }

  return (
    <div key={refreshTick} className="space-y-6 cascade-children">
      {/* Executive Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B026FF]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#B026FF] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#B026FF]" />
            </span>
            MUSICKH AI • Enterprise-Level Management System
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#171717] mt-1">
            {isKm ? currentHeading.km : currentHeading.en}
          </h1>
          {activeTab === "overview" && (
            <p className="mt-1 max-w-2xl text-xs leading-5 text-[#9D97BC] sm:text-sm">
              {isKm
                ? "មជ្ឈមណ្ឌលបញ្ជារួមសម្រាប់ វេបសាយសាធារណៈ, MusicKH AI Studio និងប្រព័ន្ធ Admin Console ជាមួយទិន្នន័យផ្ទាល់។"
                : "Unified executive command center for Public Website, MusicKH AI Studio, and Admin Console live operations."}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {activeTab === "overview" && (
            <div className="hidden text-right sm:block">
              <div className="text-[10px] text-[#9D97BC] tabular-nums">
                {lastUpdatedAt
                  ? `${isKm ? "ធ្វើបច្ចុប្បន្នភាព" : "Updated"} ${lastUpdatedAt.toLocaleTimeString(isKm ? "km-KH" : "en-US", { hour: "2-digit", minute: "2-digit" })}`
                  : isKm ? "កំពុងទាញទិន្នន័យ..." : "Loading live data..."}
              </div>
              <button type="button" onClick={() => setAutoRefresh((value) => !value)} aria-pressed={autoRefresh} className={`mt-0.5 text-[10px] font-semibold ${autoRefresh ? "text-[#D896FF]" : "text-[#9D97BC]"}`}>
                {autoRefresh
                  ? sseConnected
                    ? isKm ? "● Live SSE · ផ្ទាល់" : "● Live SSE · Real-time"
                    : isKm ? "● Live · 60 វិ" : "● Live · 60s"
                  : isKm ? "ផ្អាក auto-refresh" : "Auto-refresh paused"}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setRefreshTick((t) => t + 1);
              void loadAdmin();
            }}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#171717] hover:bg-[#FAFAFA] hover:border-[#B026FF]/50 disabled:opacity-50 transition shadow-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#B026FF] ${refreshing ? "animate-spin" : ""}`} />
            <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* 1. Enterprise Overview Dashboard */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* Layer 1: Compact System Health Strip + Conditional Attention Alerts */}
          <section className="admin-panel rounded-xl p-3.5 sm:px-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/admin/infrastructure/database-health"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#525252] transition hover:border-[#B026FF]/40 hover:text-[#171717]"
                >
                  <Database className="h-3 w-3 text-[#737373]" />
                  <span>Database</span>
                  <span className={`h-1.5 w-1.5 rounded-full ${platformHealth?.database === false ? "bg-[#FF2BD6]" : "bg-[#B026FF]"}`} />
                  <span className={`font-semibold ${platformHealth?.database === false ? "text-[#FF2BD6]" : "text-[#B026FF]"}`}>
                    {platformHealth?.database === false ? "Offline" : "Online"}
                  </span>
                </Link>

                <Link
                  href="/admin/infrastructure/job-queue"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#525252] transition hover:border-[#B026FF]/40 hover:text-[#171717]"
                >
                  <Server className="h-3 w-3 text-[#737373]" />
                  <span>Redis</span>
                  <span className={`h-1.5 w-1.5 rounded-full ${overview?.infrastructure?.redis_online === false ? "bg-[#FF2BD6]" : "bg-[#B026FF]"}`} />
                  <span className={`font-semibold ${overview?.infrastructure?.redis_online === false ? "text-[#FF2BD6]" : "text-[#B026FF]"}`}>
                    {overview?.infrastructure?.redis_online === false ? "Offline" : "Online"}
                  </span>
                </Link>

                <Link
                  href="/admin/infrastructure/gpu-workers"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#525252] transition hover:border-[#B026FF]/40 hover:text-[#171717]"
                >
                  <Cpu className="h-3 w-3 text-[#737373]" />
                  <span>GPU</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      overview?.infrastructure?.is_mock_mode
                        ? "bg-[#FF2BD6]"
                        : overview?.infrastructure?.gpu_worker?.online
                          ? "bg-[#B026FF]"
                          : "bg-[#FF2BD6]"
                    }`}
                  />
                  <span className="font-semibold text-[#B026FF]">
                    {overview?.infrastructure?.is_mock_mode
                      ? "Dev Mock"
                      : overview?.infrastructure?.gpu_worker?.online
                        ? "Online"
                        : "Offline"}
                  </span>
                </Link>

                <Link
                  href="/admin/studio-management"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#525252] transition hover:border-[#B026FF]/40 hover:text-[#171717]"
                >
                  <Sparkles className="h-3 w-3 text-[#B026FF]" />
                  <span>Studio</span>
                  <span className={`h-1.5 w-1.5 rounded-full ${studioRuntime?.config?.maintenance_mode ? "bg-[#FF2BD6]" : "bg-[#B026FF]"}`} />
                  <span className={`font-semibold ${studioRuntime?.config?.maintenance_mode ? "text-[#FF2BD6]" : "text-[#B026FF]"}`}>
                    {studioRuntime?.config?.maintenance_mode
                      ? (isKm ? "ជួសជុល" : "Maintenance")
                      : (isKm ? "ដំណើរការ" : "Live")}
                  </span>
                </Link>
              </div>

              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                {attentionItems.length === 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#B026FF]/35 bg-[#B026FF]/12 px-2.5 py-0.5 text-[#B026FF]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isKm ? "ប្រព័ន្ធទាំងអស់ដំណើរការធម្មតា" : "All systems operational"}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-2.5 py-0.5 text-[#FF2BD6]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {attentionItems.length} {isKm ? "បញ្ហាត្រូវពិនិត្យ" : "needs attention"}
                  </span>
                )}
              </div>
            </div>

            {attentionItems.length > 0 && (
              <div className="grid gap-2 border-t border-[#E5E7EB] pt-3 sm:grid-cols-2 lg:grid-cols-3">
                {attentionItems.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 transition ${
                      item.critical
                        ? "border-[#FF2BD6]/35 bg-[#FF2BD6]/14 hover:opacity-90"
                        : "border-[#FF2BD6]/35 bg-[#FF2BD6]/14 hover:opacity-90"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className={`block truncate text-xs font-semibold ${item.critical ? "text-[#FF2BD6]" : "text-[#FF2BD6]"}`}>
                        {item.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-[#737373]">{item.detail}</span>
                    </span>
                    <ArrowUpRight className={`h-3.5 w-3.5 shrink-0 ${item.critical ? "text-[#FF2BD6]" : "text-[#FF2BD6]"}`} />
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Layer 2: Executive KPI Cards (Zero Layout Shift Skeleton + Real 7D Growth Deltas) */}
          {!overview ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((idx) => (
                <div key={idx} className="admin-panel rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="h-3.5 w-24 rounded skeleton-shimmer" />
                    <div className="h-8 w-8 rounded-lg skeleton-shimmer" />
                  </div>
                  <div className="h-8 w-28 rounded skeleton-shimmer" />
                  <div className="h-3 w-full rounded skeleton-shimmer" />
                </div>
              ))}
            </div>
          ) : (
            (() => {
              const userDelta = getGrowthDelta(overview.growth_7d?.users);
              const songDelta = getGrowthDelta(overview.growth_7d?.songs);
              const jobDelta = getGrowthDelta(overview.growth_7d?.jobs);
              const activeRatio = overview.total_users
                ? Math.min(100, Math.round((overview.active_users / overview.total_users) * 100))
                : 0;
              const renderDeltaPill = (delta: { label: string; tone: "up" | "down" | "flat" }) => (
                <span
                  className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    delta.tone === "up"
                      ? "bg-[#B026FF]/12 text-[#B026FF] border border-[#B026FF]/35"
                      : delta.tone === "down"
                        ? "bg-[#FF2BD6]/14 text-[#FF2BD6] border border-[#FF2BD6]/35"
                        : "bg-[#FAFAFA] text-[#737373] border border-[#E5E7EB]"
                  }`}
                >
                  {delta.tone === "up" && <TrendingUp className="h-2.5 w-2.5" />}
                  {delta.tone === "down" && <TrendingDown className="h-2.5 w-2.5" />}
                  {delta.label}
                </span>
              );

              return (
                <div className="cascade-drop grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* KPI 1: Studio Users */}
                  <Link href="/admin/user-management/all" className="admin-panel rounded-xl p-5 hover:border-[#B026FF]/50 transition group">
                    <div className="flex items-center justify-between text-xs font-medium text-[#737373]">
                      <span>{isKm ? "អ្នកប្រើប្រាស់ Studio" : "Studio Users"}</span>
                      <span className="h-8 w-8 rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/25 flex items-center justify-center text-[#B026FF]">
                        <Users className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="text-3xl font-extrabold text-[#171717] tabular-nums">
                        {Number(overview.total_users || 0).toLocaleString()}
                      </span>
                      {renderDeltaPill(userDelta)}
                    </div>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#FAFAFA] border border-[#E5E7EB]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#B026FF] to-[#D896FF]"
                        style={{ width: `${activeRatio}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-[#737373]">
                      <span>
                        {overview.active_users} {isKm ? "សកម្ម" : "active"} ({activeRatio}%)
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#737373] group-hover:text-[#B026FF] transition" />
                    </div>
                  </Link>

                  {/* KPI 2: Revenue & Subscriptions */}
                  <Link href="/admin/finance/revenue" className="admin-panel rounded-xl p-5 hover:border-[#B026FF]/35 transition group">
                    <div className="flex items-center justify-between text-xs font-medium text-[#737373]">
                      <span>{isKm ? "ចំណូល & ការជាវសកម្ម" : "Revenue & Plans"}</span>
                      <span className="h-8 w-8 rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/35 flex items-center justify-center text-[#B026FF]">
                        <CreditCard className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="text-3xl font-extrabold text-[#171717] tabular-nums">
                        ${Number(overview.total_revenue_usd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-1.5 py-0.5 text-[10px] font-semibold text-[#525252] tabular-nums">
                        {Number(overview.active_subscriptions || 0)} {isKm ? "ការជាវ" : "plans"}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-[11px] text-[#737373] tabular-nums">
                      <span>
                        {isKm ? "ក្រេឌីតបានប្រើ" : "Burned"}: <strong className="text-[#171717]">{Number(overview.credits_lifetime_spent || 0).toLocaleString()}</strong>
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#737373] group-hover:text-[#B026FF] transition" />
                    </div>
                  </Link>

                  {/* KPI 3: Tracks & Storage */}
                  <Link href="/admin/library-management/songs" className="admin-panel rounded-xl p-5 hover:border-[#B026FF]/50 transition group">
                    <div className="flex items-center justify-between text-xs font-medium text-[#737373]">
                      <span>{isKm ? "បទចម្រៀង & ការផ្ទុក" : "Tracks & Storage"}</span>
                      <span className="h-8 w-8 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/25 flex items-center justify-center text-[#B026FF]">
                        <Disc3 className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="text-3xl font-extrabold text-[#171717] tabular-nums">
                        {Number(overview.total_songs || 0).toLocaleString()}
                      </span>
                      {renderDeltaPill(songDelta)}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-[11px] text-[#737373]">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <strong className="text-[#171717]">{formatStorageBytes(overview.storage_total_bytes)}</strong>
                        <span className="rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-1.5 py-px text-[10px] font-semibold uppercase text-[#525252]">
                          {overview.infrastructure?.storage_backend || "local"}
                        </span>
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#737373] group-hover:text-[#B026FF] transition" />
                    </div>
                  </Link>

                  {/* KPI 4: AI Jobs & Queue */}
                  <Link href="/admin/music-ops/jobs" className="admin-panel rounded-xl p-5 hover:border-[#B026FF]/50 transition group">
                    <div className="flex items-center justify-between text-xs font-medium text-[#737373]">
                      <span>{isKm ? "ការងារ AI សរុប" : "AI Jobs & Queue"}</span>
                      <span className="h-8 w-8 rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/25 flex items-center justify-center text-[#B026FF]">
                        <Activity className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="text-3xl font-extrabold text-[#171717] tabular-nums">
                        {Number(overview.total_jobs || 0).toLocaleString()}
                      </span>
                      {renderDeltaPill(jobDelta)}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-[10px] tabular-nums">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="rounded-md border border-[#B026FF]/35 bg-[#B026FF]/12 px-1.5 py-0.5 font-semibold text-[#B026FF]">
                          {overview.active_jobs} {isKm ? "កំពុងរត់" : "active"}
                        </span>
                        {Number(overview.failed_jobs || 0) > 0 && (
                          <span className="rounded-md border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-1.5 py-0.5 font-semibold text-[#FF2BD6]">
                            {overview.failed_jobs} {isKm ? "បរាជ័យ" : "failed"}
                          </span>
                        )}
                        <span className="text-[#737373]">
                          M:{overview.jobs_breakdown?.music ?? 0} · V:{overview.jobs_breakdown?.rvc ?? 0} · S:{overview.jobs_breakdown?.separation ?? 0}
                        </span>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#737373] group-hover:text-[#B026FF] transition" />
                    </div>
                  </Link>
                </div>
              );
            })()
          )}

          {/* Layer 3: Full-Width Theme-Adaptive Multi-Series Analytics Panel */}
          <section className="admin-panel rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="text-sm font-bold text-[#171717]">
                  {isKm ? "វិភាគចរាចរណ៍ & សកម្មភាពវេទិកា" : "Platform Traffic & Creation Analytics"}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#737373]">
                  {isKm ? "ដាក់ Mouse លើក្រាហ្វដើម្បីមើលតួលេខតាមថ្ងៃនីមួយៗ · UTC" : "Hover anywhere on the chart to inspect exact daily metrics · UTC"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-0.5">
                  {(
                    [
                      ["all", isKm ? "ទាំងអស់" : "All"],
                      ["users", isKm ? "អ្នកប្រើ" : "Users"],
                      ["songs", isKm ? "ចម្រៀង" : "Songs"],
                      ["jobs", "AI Jobs"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTrendMetric(key)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        trendMetric === key
                          ? "bg-[#B026FF] text-white"
                          : "text-[#737373] hover:text-[#171717]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-0.5">
                  {[7, 30, 90].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setTrendDays(days)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        trendDays === days
                          ? "bg-white text-[#171717] border border-[#E5E7EB]"
                          : "text-[#737373] hover:text-[#171717]"
                      }`}
                    >
                      {days}D
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={exportOverviewTrends}
                  disabled={!overviewTrends?.items?.length}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg btn-secondary px-2.5 text-[11px] font-semibold disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5 text-[#B026FF]" /> CSV
                </button>
              </div>
            </div>

            {trendsLoading && !overviewTrends ? (
              <div className="p-5">
                <div className="h-52 rounded-xl skeleton-shimmer" />
              </div>
            ) : !overviewTrends ? (
              <p className="p-6 text-center text-xs text-[#737373]">
                {isKm ? "មិនអាចទាញទិន្នន័យនិន្នាការបានទេ។ សូមព្យាយាមផ្ទុកឡើងវិញ។" : "Trend data is unavailable. Try refreshing the overview."}
              </p>
            ) : (
              <div className="grid lg:grid-cols-[1fr_240px] divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7EB]">
                <div className="p-4 sm:p-5">
                  <PlatformAnalyticsChart
                    items={overviewTrends.items || []}
                    metric={trendMetric}
                    isKm={isKm}
                  />
                </div>
                <aside className="p-4 sm:p-5 flex flex-col justify-between gap-3">
                  {[
                    { key: "users", label: isKm ? "អ្នកប្រើថ្មី" : "New Users", color: "text-[#B026FF]" },
                    { key: "songs", label: isKm ? "បទចម្រៀងថ្មី" : "Songs Created", color: "text-[#B026FF]" },
                    { key: "jobs", label: isKm ? "ការងារ AI សរុប" : "AI Jobs", color: "text-[#B026FF]" },
                  ].map(({ key, label, color }) => {
                    const values = (overviewTrends.items || []).map((item: any) => Number(item[key]) || 0);
                    const total = Number(overviewTrends.totals?.[key]) || 0;
                    const peak = values.length ? Math.max(...values) : 0;
                    const avg = values.length ? (total / values.length).toFixed(1) : "0.0";
                    return (
                      <div key={key} className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2.5">
                        <div className="flex items-center justify-between text-[11px] text-[#737373]">
                          <span>{label}</span>
                          <span className="font-mono text-[10px]">{trendDays}D</span>
                        </div>
                        <div className={`mt-1 text-xl font-extrabold tabular-nums ${color}`}>
                          {total.toLocaleString()}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px] text-[#737373] tabular-nums">
                          <span>Peak: <strong className="text-[#171717]">{peak}</strong>/d</span>
                          <span>Avg: <strong className="text-[#171717]">{avg}</strong>/d</span>
                        </div>
                      </div>
                    );
                  })}
                </aside>
              </div>
            )}
          </section>

          {/* Layer 4: Unified Live Activity Workspace (2/3) + Voice Models & Quick Controls (1/3) */}
          <div className="grid lg:grid-cols-3 gap-5">
            <section className="admin-panel rounded-xl p-4 sm:p-5 lg:col-span-2 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E5E7EB] pb-3">
                <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-0.5 gap-0.5">
                  {([
                    ["jobs", isKm ? "ការងារ AI ថ្មីៗ" : "Recent AI Jobs", jobs.length],
                    ["users", isKm ? "អ្នកប្រើប្រាស់ថ្មីៗ" : "Recent Users", users.length],
                    ["audit", isKm ? "សវនកម្មសុវត្ថិភាព" : "Security Audit", auditLogs.length],
                  ] as const).map(([key, label, count]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActivityTab(key)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                        activityTab === key
                          ? "bg-[#B026FF] text-white"
                          : "text-[#737373] hover:text-[#171717]"
                      }`}
                    >
                      <span>{label}</span>
                      <span
                        className={`rounded-md px-1.5 py-px text-[10px] tabular-nums ${
                          activityTab === key ? "bg-white/20 text-white" : "bg-white text-[#737373] border border-[#E5E7EB]"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  ))}
                </div>

                <Link
                  href={
                    activityTab === "jobs"
                      ? "/admin/music-ops/jobs"
                      : activityTab === "users"
                        ? "/admin/user-management/all"
                        : "/admin/security/events"
                  }
                  className="text-xs font-semibold text-[#B026FF] hover:underline"
                >
                  {isKm ? "មើលទាំងអស់ →" : "View all →"}
                </Link>
              </div>

              <div className="mt-3 flex-1">
                {activityTab === "jobs" && (
                  jobs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-10 text-center text-xs text-[#737373]">
                      {isKm ? "មិនទាន់មានការងារ AI កត់ត្រានៅឡើយទេ។" : "No AI jobs recorded yet."}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {jobs.slice(0, 7).map((j) => (
                        <div
                          key={j.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="rounded-md bg-[#B026FF]/12 border border-[#B026FF]/25 px-2 py-0.5 text-[10px] font-bold uppercase text-[#B026FF] shrink-0">
                              {j.job_type}
                            </span>
                            <span className="font-medium text-[#171717] truncate">
                              {j.title || String(j.id).slice(0, 12)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <StatusBadge status={j.status} progress={j.progress} tone="admin" />
                            {(j.status === "queued" || j.status === "processing") && (
                              <button
                                type="button"
                                onClick={() => cancelAdminJob(j)}
                                title={isKm ? "បោះបង់ការងារ" : "Cancel job"}
                                className="rounded-md border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 p-1 text-[#FF2BD6] hover:bg-[#FF2BD6]/14 transition"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                )}

                {activityTab === "users" && (
                  users.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-10 text-center text-xs text-[#737373]">
                      {isKm ? "មិនទាន់មានអ្នកប្រើប្រាស់ទេ។" : "No users found."}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {users.slice(0, 7).map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#171717] truncate">{u.display_name || u.email}</div>
                            <div className="text-[11px] text-[#737373] truncate">{u.email}</div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-[11px] font-semibold text-[#B026FF] tabular-nums">
                              {Number(u.credits_balance || 0).toLocaleString()} cr
                            </span>
                            <span className="rounded-md border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#525252]">
                              {u.role}
                            </span>
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                                u.is_active
                                  ? "border-[#B026FF]/35 bg-[#B026FF]/12 text-[#B026FF]"
                                  : "border-[#FF2BD6]/35 bg-[#FF2BD6]/14 text-[#FF2BD6]"
                              }`}
                            >
                              {u.is_active ? (isKm ? "សកម្ម" : "Active") : (isKm ? "ផ្អាក" : "Suspended")}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                )}

                {activityTab === "audit" && (
                  auditLogs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-10 text-center text-xs text-[#737373]">
                      {isKm ? "មិនទាន់មានកំណត់ត្រាសុវត្ថិភាពទេ។" : "No audit events yet."}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {auditLogs.slice(0, 7).map((l) => (
                        <div
                          key={l.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-semibold text-[#B026FF] truncate">{l.action}</span>
                            {l.target_type && (
                              <span className="rounded-md border border-[#E5E7EB] bg-white px-1.5 py-px text-[10px] uppercase text-[#737373] shrink-0">
                                {l.target_type}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#737373] tabular-nums shrink-0">
                            {new Date(l.created_at).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </div>
            </section>

            {/* Right Column: Live Voice Models Toggle + Compact Quick Launchpad */}
            <div className="space-y-5">
              <section className="admin-panel rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
                    <Mic2 className="h-4 w-4 text-[#B026FF]" />
                    <span>{isKm ? "គំរូសំឡេង RVC" : "Voice Models"}</span>
                  </h2>
                  <Link href="/admin/music-ops/voices" className="text-xs font-semibold text-[#B026FF] hover:underline">
                    {voiceModels.length} →
                  </Link>
                </div>
                {voiceModels.length === 0 ? (
                  <p className="text-xs text-[#737373] py-4 text-center">
                    {isKm ? "មិនទាន់មានគំរូសំឡេងទេ។" : "No voice models configured."}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {voiceModels.slice(0, 5).map((vm) => (
                      <div
                        key={vm.id}
                        className="flex items-center justify-between gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#171717] truncate">{vm.name}</div>
                          <div className="text-[10px] text-[#737373] uppercase truncate">{vm.language || "km"}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleVoiceModel(vm.id)}
                          className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                            vm.is_active
                              ? "border-[#B026FF]/35 bg-[#B026FF]/12 text-[#B026FF] hover:opacity-85"
                              : "border-[#E5E7EB] bg-white text-[#737373] hover:text-[#171717]"
                          }`}
                        >
                          {vm.is_active ? (isKm ? "សកម្ម" : "Active") : (isKm ? "បានបិទ" : "Disabled")}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="admin-panel rounded-xl p-4 space-y-2.5">
                <h2 className="font-bold text-sm text-[#171717]">
                  {isKm ? "ផ្លូវកាត់គ្រប់គ្រង" : "Quick Controls"}
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { href: "/admin/studio-management", label: isKm ? "គ្រប់គ្រង Studio" : "Studio Control", Icon: Settings },
                    { href: "/admin/subscriptions/plans", label: isKm ? "គម្រោង & តម្លៃ" : "Plans & Pricing", Icon: CreditCard },
                    { href: "/admin/ai-providers", label: isKm ? "សេវាកម្ម AI" : "AI Providers", Icon: Sparkles },
                    { href: "/admin/infrastructure/gpu-workers", label: "GPU Workers", Icon: Cpu },
                    { href: "/admin/admin-accounts", label: isKm ? "គណនី Admin" : "Admins", Icon: ShieldCheck },
                    { href: "/admin/security/events", label: isKm ? "សវនកម្ម" : "Audit Logs", Icon: ShieldAlert },
                  ].map(({ href, label, Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-2 text-[11px] font-semibold text-[#171717] transition hover:border-[#B026FF]/45"
                    >
                      <Icon className="h-3.5 w-3.5 text-[#B026FF] shrink-0" />
                      <span className="truncate">{label}</span>
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* 2. User Management */}
      {activeTab === "staff" && (
        <section className="admin-panel rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
              <Users className="h-4 w-4 text-[#B026FF]" />
              <span>{isKm ? "បញ្ជីអ្នកប្រើប្រាស់" : "Provision & Manage Users"} ({filteredUsers.length})</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <AdminSelect
                value={userRoleFilter}
                onChange={setUserRoleFilter}
                className="w-36"
                ariaLabel="Filter by Role"
                options={[
                  { value: "", label: "All Roles" },
                  { value: "user", label: "User" },
                  { value: "admin", label: "Admin" },
                ]}
              />
              <div className="relative w-full sm:w-56">
                <Search className="h-4 w-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={isKm ? "ស្វែងរក Email ឬឈ្មោះ..." : "Search email or name..."}
                  className="w-full h-9 rounded-lg admin-input pl-9 pr-3 text-xs"
                />
              </div>
            </div>
          </div>

          <form onSubmit={createStaff} className="grid sm:grid-cols-5 gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
            <input type="text" required value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder={isKm ? "ឈ្មោះ" : "Display Name"} className="rounded-lg admin-input px-3 py-2 text-xs" />
            <input type="email" required value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="user@musickh.com" className="rounded-lg admin-input px-3 py-2 text-xs" />
            <input type="password" required minLength={8} value={staffPass} onChange={(e) => setStaffPass(e.target.value)} placeholder="Password (8+)" className="rounded-lg admin-input px-3 py-2 text-xs" />
            <AdminSelect
              value={staffRole}
              onChange={setStaffRole}
              ariaLabel="Account Role"
              options={[
                { value: "user", label: "User" },
                { value: "admin", label: "Admin" },
              ]}
            />
            <button type="submit" className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold px-4 py-2 text-xs">
              <UserPlus className="h-3.5 w-3.5" />
              <span>{isKm ? "បង្កើតគណនី" : "Add User"}</span>
            </button>
          </form>

          <div className="overflow-x-auto studio-scroll">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#E5E7EB] text-[11px] uppercase tracking-wider text-[#737373]">
                <tr>
                  <th className="py-3 pr-4">Account</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">Credits</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#FAFAFA] transition">
                    <td className="py-3.5 pr-4">
                      <div className="font-medium text-[#171717]">{u.email}</div>
                      {u.display_name && <div className="text-xs text-[#737373]">{u.display_name}</div>}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold uppercase ${u.role === "admin" ? "bg-[#B026FF]/12 border-[#B026FF]/25 text-[#B026FF]" : "bg-[#FAFAFA] border-[#E5E7EB] text-[#737373]"}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 font-bold text-[#B026FF] tabular-nums">{u.credits_balance.toLocaleString()}</td>
                    <td className="py-3.5 pr-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${u.is_active ? "bg-[#B026FF]/12 border-[#B026FF]/35 text-[#B026FF]" : "bg-[#FF2BD6]/14 border-[#FF2BD6]/35 text-[#FF2BD6]"}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${u.is_active ? "bg-[#B026FF]" : "bg-[#FF2BD6]"}`} />
                        {u.is_active ? "Active" : "Suspended"}
                      </span>
                    </td>
                    <td className="py-3.5 text-right space-x-1.5 whitespace-nowrap">
                      <button type="button" onClick={() => grantCredits(u.id)} className="rounded-lg border border-[#B026FF]/30 bg-[#B026FF]/10 px-2.5 py-1 text-xs font-semibold text-[#B026FF] hover:bg-[#B026FF]/20 transition">
                        +100
                      </button>
                      <button type="button" onClick={() => revokeSessions(u)} title="Revoke sessions" className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-semibold text-[#525252] hover:text-[#171717] transition">
                        <KeyRound className="h-3 w-3" />
                      </button>
                      <button type="button" onClick={() => toggleUserActive(u)} className="rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-2.5 py-1 text-xs font-semibold text-[#FF2BD6] hover:bg-[#FF2BD6]/14 transition">
                        {u.is_active ? "Suspend" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 3. Subscriptions & Plans */}
      {activeTab === "plans" && (
        <AdminPlansModule
          plans={plansData.plans}
          subscriptions={plansData.subscriptions}
          isKm={isKm}
          onRefresh={loadAdmin}
          pushToast={pushToast}
        />
      )}

      {/* 4. Payments & Transactions */}
      {activeTab === "payments" && <AdminPaymentsModule data={paymentsData} isKm={isKm} />}

      {/* 5. AI Model Management */}
      {activeTab === "voices" && (
        <div className="space-y-6">
          <section className="admin-panel rounded-xl p-6 space-y-4">
            <h2 className="font-bold text-base text-[#171717]">
              {isKm ? "ស្ថានភាពម៉ាស៊ីន AI (Core Inference Engines)" : "Core AI Inference Engines"}
            </h2>
            <div className="grid sm:grid-cols-3 gap-3.5">
              {aiEngines.map((e) => (
                <div key={e.id} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-1.5">
                  <div className="font-bold text-sm text-[#171717]">{e.name}</div>
                  <div className="text-xs text-[#737373]">Provider: {e.provider}</div>
                  <span className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${e.status === "connected" ? "bg-[#B026FF]/12 border-[#B026FF]/35 text-[#B026FF]" : e.status === "mock_dev" ? "bg-[#B026FF]/10 border-[#B026FF]/30 text-[#B026FF]" : "bg-[#FF2BD6]/14 border-[#FF2BD6]/35 text-[#FF2BD6]"}`}>
                    {e.status}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="admin-panel rounded-xl p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
                <Mic2 className="h-4 w-4 text-[#B026FF]" />
                <span>{isKm ? "ចុះឈ្មោះគំរូសំឡេង RVC" : "Authorized RVC Voice Models"}</span>
              </h2>
              <span className="text-xs text-[#737373] tabular-nums">{voiceModels.length} models</span>
            </div>

            <form onSubmit={createVoiceModel} className="grid sm:grid-cols-4 gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
              <input type="text" required value={vmName} onChange={(e) => setVmName(e.target.value)} placeholder={isKm ? "ឈ្មោះសំឡេង" : "Model Name"} className="rounded-lg admin-input px-3 py-2 text-xs" />
              <input type="text" required value={vmSlug} onChange={(e) => setVmSlug(e.target.value)} placeholder="slug (studio-singer-a)" className="rounded-lg admin-input px-3 py-2 text-xs font-mono" />
              <input type="text" required value={vmPath} onChange={(e) => setVmPath(e.target.value)} placeholder="models/rvc/singer.pth" className="rounded-lg admin-input px-3 py-2 text-xs font-mono" />
              <button type="submit" className="btn-primary rounded-lg font-semibold px-4 py-2 text-xs">
                + {isKm ? "បន្ថែមគំរូសំឡេង" : "Register Model"}
              </button>
            </form>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {voiceModels.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#171717] truncate">{m.name}</div>
                    <div className="font-mono text-xs text-[#B026FF] truncate mt-0.5">{m.model_path}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleVoiceModel(m.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition shrink-0 ${
                      m.is_active ? "bg-[#B026FF]/12 border-[#B026FF]/35 text-[#B026FF] hover:bg-[#B026FF]/12" : "bg-white border-[#E5E7EB] text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    {m.is_active ? "Active" : "Disabled"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 6. Job & Queue Management */}
      {activeTab === "jobs" && (
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
              <Server className="h-4 w-4 text-[#B026FF]" />
              <span>{isKm ? "ការងារប្រព័ន្ធទាំងអស់" : "All Studio & Worker Jobs"} ({filteredJobs.length})</span>
            </h2>
            <div className="flex items-center gap-2">
              <AdminSelect
                value={jobTypeFilter}
                onChange={setJobTypeFilter}
                size="sm"
                className="w-36"
                ariaLabel="Engine Filter"
                options={[
                  { value: "", label: "All Engines" },
                  { value: "music", label: "Music" },
                  { value: "rvc", label: "RVC" },
                  { value: "separation", label: "Separation" },
                ]}
              />
              <AdminSelect
                value={jobStatusFilter}
                onChange={setJobStatusFilter}
                size="sm"
                className="w-36"
                ariaLabel="Status Filter"
                options={[
                  { value: "", label: "All Statuses" },
                  { value: "queued", label: "Queued", dot: "bg-[#B026FF]" },
                  { value: "processing", label: "Processing", dot: "bg-[#FF2BD6]" },
                  { value: "completed", label: "Completed", dot: "bg-[#B026FF]" },
                  { value: "failed", label: "Failed", dot: "bg-[#FF2BD6]" },
                  { value: "cancelled", label: "Cancelled", dot: "bg-zinc-400" },
                ]}
              />
            </div>
          </div>
          {filteredJobs.length === 0 ? (
            <p className="text-sm text-[#737373]">No jobs match current filters.</p>
          ) : (
            <div className="space-y-2">
              {filteredJobs.map((j) => (
                <div key={j.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3 text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/20 px-2.5 py-0.5 text-xs font-bold uppercase text-[#B026FF]">
                      {j.job_type}
                    </span>
                    <span className="text-[#171717] font-medium truncate">{j.title || j.id}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={j.status} progress={j.progress} tone="admin" />
                    {(j.status === "queued" || j.status === "processing") && (
                      <button
                        type="button"
                        onClick={() => cancelAdminJob(j)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-2.5 py-1 text-xs font-semibold text-[#FF2BD6] hover:bg-[#FF2BD6]/14"
                      >
                        <XCircle className="h-3 w-3" /> Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 7. Tools Management (All 10 Official Tools) */}
      {activeTab === "tools" && (
        <AdminToolsModule tools={tools} isKm={isKm} onRefresh={loadAdmin} pushToast={pushToast} />
      )}

      {/* 8. Storage & Media Management */}
      {activeTab === "storage" && (
        <AdminStorageModule storage={storageData} isKm={isKm} onRefresh={loadAdmin} pushToast={pushToast} />
      )}

      {/* 9. Analytics & Reports */}
      {activeTab === "analytics" && <AdminAnalyticsModule analytics={analyticsData} isKm={isKm} />}

      {/* 10. Security & Audit Logs */}
      {activeTab === "audit" && (
        <div className="space-y-6">
          {securityPosture && (
            <div className="grid sm:grid-cols-4 gap-3.5 text-xs">
              <div className="admin-panel rounded-xl p-4">
                <div className="text-[#737373]">Active Sessions</div>
                <div className="text-2xl font-extrabold text-[#171717] mt-1 tabular-nums">{securityPosture.active_sessions}</div>
              </div>
              <div className="admin-panel rounded-xl p-4">
                <div className="text-[#737373]">Admin Cookie</div>
                <div className="font-bold text-[#B026FF] mt-1">Host-Only HttpOnly</div>
              </div>
              <div className="admin-panel rounded-xl p-4">
                <div className="text-[#737373]">SameSite Policy</div>
                <div className="font-bold text-[#171717] mt-1 uppercase">{securityPosture.cookie_samesite}</div>
              </div>
              <div className="admin-panel rounded-xl p-4">
                <div className="text-[#737373]">Production Mock Guard</div>
                <div className="font-bold text-[#B026FF] mt-1">Enforced (503)</div>
              </div>
            </div>
          )}

          <section className="admin-panel rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
                <ShieldAlert className="h-4 w-4 text-[#B026FF]" />
                <span>Security Audit Logs ({filteredAuditLogs.length})</span>
              </h2>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  placeholder={isKm ? "ស្វែងរក action..." : "Filter by action..."}
                  className="h-8 w-48 rounded-lg admin-input px-3 text-xs"
                />
                <a
                  href={resolveFileUrl("/api/v1/admin/audit-logs/export")}
                  download="musickh_audit_logs.csv"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg btn-secondary px-3 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5 text-[#B026FF]" /> CSV
                </a>
              </div>
            </div>
            <div className="divide-y divide-[#E5E7EB] text-xs">
              {filteredAuditLogs.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-semibold text-[#B026FF] truncate">{l.action}</span>
                    {l.target_type && (
                      <span className="rounded-md bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 text-[10px] uppercase text-[#737373]">
                        {l.target_type}
                      </span>
                    )}
                  </div>
                  <span className="text-[#737373] tabular-nums shrink-0">{new Date(l.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 11. System Settings, Integrations & Command Center */}
      {activeTab === "settings" && (
        <div className="space-y-6">
          <AdminCommandCenterSection
            flagsData={flagsData}
            approvals={approvalsData}
            isKm={isKm}
            onRefresh={loadAdmin}
            pushToast={pushToast}
          />

          <section className="admin-panel rounded-xl p-6 space-y-4">
            <h2 className="font-bold text-base text-[#171717]">
              {isKm ? "ស្ថានភាពការភ្ជាប់សេវាកម្ម (Non-Secret Status)" : "Platform Integrations Status"}
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {integrations.map((item) => (
                <div key={item.name} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 space-y-1">
                  <div className="font-semibold text-xs text-[#171717]">{item.name}</div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#737373]">{item.mode}</span>
                    <span className={`font-bold ${item.configured ? "text-[#B026FF]" : "text-[#737373]"}`}>
                      {item.configured ? "Configured" : "Not Set"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="admin-panel rounded-xl p-6 space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
              <Settings className="h-4 w-4 text-[#B026FF]" />
              <span>{isKm ? "ការកំណត់ប្រព័ន្ធ (System Settings)" : "System Runtime Settings"}</span>
            </h2>
            <div className="grid md:grid-cols-2 gap-3.5 text-sm">
              {settings.map((s) => (
                <div key={s.key} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-2">
                  <div className="font-mono font-bold text-xs text-[#B026FF]">{s.key}</div>
                  {s.description && <div className="text-xs text-[#737373]">{s.description}</div>}
                  <pre className="rounded-lg bg-white border border-[#E5E7EB] p-2.5 font-mono text-xs text-[#171717] overflow-x-auto">
                    {JSON.stringify(s.value_json, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 12. Support & Moderation */}
      {activeTab === "support" && (
        <AdminSupportModule supportData={supportData} isKm={isKm} onRefresh={loadAdmin} pushToast={pushToast} />
      )}

      {/* 13. Roles & Permissions (RBAC) */}
      {activeTab === "roles" && (
        <AdminRolesModule data={rolesData} isKm={isKm} onRefresh={loadAdmin} pushToast={pushToast} />
      )}

      {/* 14. GPU Worker Management */}
      {activeTab === "workers" && (
        <AdminWorkersModule data={workersData} isKm={isKm} onRefresh={loadAdmin} pushToast={pushToast} />
      )}

      {/* 15. Security Center */}
      {activeTab === "security" && (
        <AdminSecurityCenterModule data={securityData} isKm={isKm} onRefresh={loadAdmin} pushToast={pushToast} />
      )}

      {/* 16. Backup & Recovery */}
      {activeTab === "backups" && (
        <AdminBackupModule data={backupsData} isKm={isKm} onRefresh={loadAdmin} pushToast={pushToast} />
      )}

      {/* Dual AI Architecture: Assistant Providers vs Music Engines */}
      {activeTab === "ai-providers" && (
        <AdminAiProvidersModule data={aiProvidersData} isKm={isKm} onRefresh={loadAdmin} pushToast={pushToast} />
      )}
      {activeTab === "music-engines" && (
        <AdminMusicEnginesModule data={musicEnginesData} isKm={isKm} onRefresh={loadAdmin} pushToast={pushToast} />
      )}

      {/* Admin Settings: Profile, Personal Security, Notification Preferences */}
      {(activeTab === "profile" || activeTab === "personal-security" || activeTab === "notifications-prefs") && (
        <AdminPersonalSettingsModule
          tab={activeTab}
          profile={adminProfile}
          isKm={isKm}
          onRefresh={loadAdmin}
          pushToast={pushToast}
        />
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminShell>
      <Suspense fallback={<div className="text-sm text-[#737373]">Loading admin console...</div>}>
        <AdminContent />
      </Suspense>
    </AdminShell>
  );
}
