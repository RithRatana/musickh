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
import dashStyles from "./AdminDashboard.module.css";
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
    { key: "users" as const, label: isKm ? "អ្នកប្រើថ្មី" : "New Users", color: "#3B82F6" },
    { key: "songs" as const, label: isKm ? "បទចម្រៀងថ្មី" : "Songs", color: "#3B82F6" },
    { key: "jobs" as const, label: isKm ? "ការងារ AI" : "AI Jobs", color: "#3B82F6" },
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
  const [testingGpu, setTestingGpu] = useState(false);
  const [gpuProbe, setGpuProbe] = useState<{ healthy: boolean; ready: boolean; worker_url?: string; detail?: string } | null>(null);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);

  const handleTestGpuConnection = useCallback(async () => {
    setTestingGpu(true);
    try {
      const res = await apiFetch<{ healthy: boolean; ready: boolean; worker_url?: string; detail?: string }>(
        "/admin/extended/integrations-vault/test-gpu",
        { method: "POST", body: JSON.stringify({}) }
      );
      setGpuProbe(res);
      pushToast(
        res.healthy && res.ready
          ? isKm
            ? "ការតភ្ជាប់ម៉ាស៊ីន GPU ដំណើរការល្អ"
            : "GPU Worker connected and ready."
          : isKm
            ? "ការពិនិត្យម៉ាស៊ីន GPU បរាជ័យ"
            : res.detail || "GPU Worker check failed.",
        res.healthy && res.ready ? "success" : "error"
      );
    } catch (err: any) {
      pushToast(
        isKm ? "មិនអាចពិនិត្យម៉ាស៊ីន GPU បានទេ" : err?.message || "Failed to probe GPU Worker",
        "error"
      );
    } finally {
      setTestingGpu(false);
    }
  }, [isKm, pushToast]);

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

  const handleRetryJob = useCallback(async (jobId: string) => {
    setRetryingJobId(jobId);
    try {
      await apiFetch(`/admin/jobs/${jobId}/retry`, { method: "POST" });
      pushToast(isKm ? "បានបញ្ជូនការងារសាកល្បងម្ដងទៀត" : "Job queued for retry.", "success");
      void loadAdmin();
    } catch (err: any) {
      pushToast(err?.message || "Failed to retry job", "error");
    } finally {
      setRetryingJobId(null);
    }
  }, [isKm, pushToast, loadAdmin]);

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
      <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-6 text-sm text-rose-500 flex items-center justify-between gap-4">
        <span>{error}</span>
        <button type="button" onClick={loadAdmin} className="rounded-lg border border-[var(--vc-border)] bg-white px-3 py-1.5 text-xs font-semibold">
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
    <div key={refreshTick} className="space-y-6">
      {/* Executive Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A1A1AA]">
            <span className="relative flex h-2 w-2">
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            {isKm ? "MUSICKH AI • ប្រព័ន្ធគ្រប់គ្រងកម្រិតសហគ្រាស" : "MUSICKH AI • Enterprise-Level Management System"}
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
              <button type="button" onClick={() => setAutoRefresh((value) => !value)} aria-pressed={autoRefresh} className={`mt-0.5 text-[10px] font-semibold ${autoRefresh ? "text-[var(--vc-muted)]" : "text-[#9D97BC]"}`}>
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
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#171717] hover:bg-[#FAFAFA] hover:border-[var(--vc-border-hover)] disabled:opacity-50 transition shadow-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[var(--vc-muted)] ${refreshing ? "animate-spin" : ""}`} />
            <span>{isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* 1. Enterprise Overview Dashboard (Vercel x Cloudflare Style) */}
      {activeTab === "overview" && (() => {
        const totalUsers = Number(overview?.total_users ?? users.length ?? 0);
        const pendingCount = Number(overview?.pending_approvals ?? approvalsData.length ?? 0);
        const activeJobsCount = Number(overview?.active_jobs ?? 0);
        const failedJobsCount = Number(overview?.failed_jobs ?? 0);
        const completedJobsCount = Math.max(0, jobs.filter((j) => j.status === "completed").length);
        const denom = completedJobsCount + failedJobsCount;
        const successRate = denom > 0 ? Math.round((completedJobsCount / denom) * 100) : 100;
        const gpuWorker = overview?.infrastructure?.gpu_worker;
        const isMock = Boolean(overview?.infrastructure?.is_mock_mode);
        const gpuOnline = Boolean(gpuWorker?.online) && !isMock;
        const gpuLatency = typeof gpuWorker?.latency_ms === "number" ? `${gpuWorker.latency_ms} ms` : gpuOnline ? "OK" : "—";
        const gpuVram = gpuWorker?.vram_gb ? `${gpuWorker.vram_gb} GB` : "—";
        const r2Configured = Boolean(overview?.infrastructure?.r2_configured ?? false);
        const totalSongs = Number(overview?.total_songs ?? 0);

        const trendItems: Array<{ date?: string; users?: number; songs?: number; jobs?: number }> = (overviewTrends?.items || []).slice(-14);
        const maxThroughput = Math.max(1, ...trendItems.map((it) => Math.max(Number(it.jobs) || 0, Number(it.songs) || 0)));
        const chartW = 680;
        const chartH = 148;
        const padX = 10;
        const padY = 14;
        const plotW = chartW - padX * 2;
        const plotH = chartH - padY * 2;
        const getX = (i: number) => (trendItems.length <= 1 ? padX + plotW / 2 : padX + (i / (trendItems.length - 1)) * plotW);
        const getY = (v: number) => padY + plotH - (v / maxThroughput) * plotH;
        const successPts = trendItems.map((it, i) => `${getX(i)},${getY(Number(it.jobs) || 0)}`).join(" ");
        const songsPts = trendItems.map((it, i) => `${getX(i)},${getY(Number(it.songs) || 0)}`).join(" ");
        const areaPts = trendItems.length > 0
          ? `${getX(0)},${padY + plotH} ${successPts} ${getX(trendItems.length - 1)},${padY + plotH}`
          : "";

        const stackNodes = [
          { label: "Web (Next.js)", ok: true, metric: "200 OK" },
          { label: "API (FastAPI + Java)", ok: true, metric: "Online" },
          { label: "Customer / Admin DB", ok: platformHealth?.database !== false, metric: platformHealth?.database === false ? "Down" : "Neon PG" },
          { label: "Redis Cache", ok: overview?.infrastructure?.redis_online !== false, metric: overview?.infrastructure?.redis_online === false ? "Offline" : "Connected" },
          { label: "GPU Worker", ok: gpuOnline, metric: isMock ? "Mock" : gpuOnline ? gpuLatency : "Standby" },
          { label: "R2 Storage", ok: r2Configured, metric: r2Configured ? "Synced" : "Unconfigured" },
        ];

        return (
          <div className="space-y-4">
            {/* Row 1: 4 Compact KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Link href="/users" className={`${dashStyles.vcCard} p-4 block`}>
                <div className="flex items-center justify-between text-[11px] font-medium text-[var(--vc-muted)]">
                  <span>{isKm ? "អ្នកប្រើប្រាស់ & រង់ចាំអនុម័ត" : "Users & Pending"}</span>
                  <Users className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                </div>
                <div className={`mt-2 flex items-baseline gap-2 ${dashStyles.monoMetric}`}>
                  <span className="text-2xl font-semibold text-[var(--vc-text-strong,var(--vc-text))]">{totalUsers}</span>
                  <span className={`text-xs ${pendingCount > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                    {pendingCount} {isKm ? "រង់ចាំ" : "pending"}
                  </span>
                </div>
              </Link>

              <Link href="/admin/music-ops/jobs" className={`${dashStyles.vcCard} p-4 block`}>
                <div className="flex items-center justify-between text-[11px] font-medium text-[var(--vc-muted)]">
                  <span>{isKm ? "ការងារ & អត្រាជោគជ័យ" : "Jobs & Success Rate"}</span>
                  <Activity className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                </div>
                <div className={`mt-2 flex items-baseline gap-2 ${dashStyles.monoMetric}`}>
                  <span className="text-2xl font-semibold text-[var(--vc-text-strong,var(--vc-text))]">{activeJobsCount}</span>
                  <span className="text-xs text-emerald-400">{successRate}% ok</span>
                  {failedJobsCount > 0 && <span className="text-xs text-rose-400">{failedJobsCount} err</span>}
                </div>
              </Link>

              <Link href="/admin/infrastructure/gpu-workers" className={`${dashStyles.vcCard} p-4 block`}>
                <div className="flex items-center justify-between text-[11px] font-medium text-[var(--vc-muted)]">
                  <span>{isKm ? "GPU Worker Latency" : "GPU Worker Latency"}</span>
                  <Cpu className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                </div>
                <div className={`mt-2 flex items-baseline gap-2 ${dashStyles.monoMetric}`}>
                  <span className="text-2xl font-semibold text-[var(--vc-text-strong,var(--vc-text))]">{gpuLatency}</span>
                  <span className="text-xs text-[var(--vc-muted)]">VRAM {gpuVram}</span>
                </div>
              </Link>

              <Link href="/admin/credit-management" className={`${dashStyles.vcCard} p-4 block`}>
                <div className="flex items-center justify-between text-[11px] font-medium text-[var(--vc-muted)]">
                  <span>{isKm ? "R2 Storage & បទចម្រៀង" : "R2 Storage & Tracks"}</span>
                  <Database className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                </div>
                <div className={`mt-2 flex items-baseline gap-2 ${dashStyles.monoMetric}`}>
                  <span className="text-2xl font-semibold text-[var(--vc-text-strong,var(--vc-text))]">{totalSongs}</span>
                  <span className="text-xs text-sky-400">{r2Configured ? "R2 Active" : "Local"}</span>
                </div>
              </Link>
            </div>

            {/* Row 2: 2-Column Infra Matrix */}
            <div className="grid gap-3 lg:grid-cols-12">
              {/* Left: Live Stack Health */}
              <section className={`${dashStyles.vcCard} lg:col-span-7 p-4 space-y-3`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                    {isKm ? "ស្ថានភាព Stack ផ្ទាល់ (Web → API → DB → Redis → GPU → R2)" : "Live Stack Health (Web → API → DB → Redis → GPU → R2)"}
                  </h2>
                  <span className={`text-[11px] ${dashStyles.monoMetric} text-emerald-400`}>
                    {stackNodes.filter((n) => n.ok).length}/{stackNodes.length} nominal
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {stackNodes.map((node) => (
                    <div key={node.label} className={`${dashStyles.vcSubCard} px-3 py-2.5 flex items-center justify-between gap-2`}>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${node.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                        <span className="text-xs font-medium text-[var(--vc-text)] truncate">{node.label}</span>
                      </div>
                      <span className={`text-[11px] text-[var(--vc-muted)] shrink-0 ${dashStyles.monoMetric}`}>{node.metric}</span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Right: Active GPU Worker Quick Status */}
              <section className={`${dashStyles.vcCard} lg:col-span-5 p-4 flex flex-col justify-between gap-3`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                      {isKm ? "Active GPU Worker" : "Active GPU Worker"}
                    </div>
                    <div className={`mt-1 text-xs text-[var(--vc-muted)] truncate max-w-[280px] ${dashStyles.monoMetric}`}>
                      {gpuProbe?.worker_url || gpuWorker?.url || "vault_integration:runpod_gpu"}
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 py-0.5 text-[11px] ${dashStyles.monoMetric}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${gpuProbe ? (gpuProbe.healthy && gpuProbe.ready ? "bg-emerald-500" : "bg-rose-500") : gpuOnline ? "bg-emerald-500" : "bg-amber-400"}`} />
                    {gpuProbe ? (gpuProbe.healthy && gpuProbe.ready ? "Ready" : "Error") : gpuOnline ? "Online" : "Standby"}
                  </span>
                </div>

                {gpuProbe?.detail && (
                  <div className={`text-[11px] ${dashStyles.monoMetric} ${gpuProbe.healthy && gpuProbe.ready ? "text-emerald-400" : "text-rose-400"} truncate`}>
                    {gpuProbe.detail}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={testingGpu}
                    onClick={() => void handleTestGpuConnection()}
                    className={`${dashStyles.vcBtn} h-8 px-3 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50`}
                  >
                    <CheckCircle2 className={`h-3.5 w-3.5 ${testingGpu ? "animate-pulse text-amber-400" : "text-emerald-400"}`} />
                    <span>{testingGpu ? (isKm ? "កំពុងតេស្ត..." : "Testing...") : "Test /health & /ready"}</span>
                  </button>
                  <Link
                    href="/admin/settings/integrations"
                    className={`${dashStyles.vcBtn} h-8 px-3 text-xs font-medium inline-flex items-center gap-1.5`}
                  >
                    <Settings className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
                    <span>{isKm ? "កែក្នុង Vault" : "Edit in Vault"}</span>
                  </Link>
                </div>
              </section>
            </div>

            {/* Row 3: Cloudflare-Style Thin Line/Area Chart (Job Throughput) */}
            <section className={`${dashStyles.vcCard} p-4 space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                    {isKm ? "ល្បឿនការងារ AI (Job Throughput · 14 ថ្ងៃ)" : "Job Throughput (Jobs vs Songs · 14d)"}
                  </h2>
                </div>
                <div className={`flex items-center gap-4 text-[11px] ${dashStyles.monoMetric}`}>
                  <span className="inline-flex items-center gap-1.5 text-[var(--vc-text)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                    Jobs ({trendItems.reduce((a, b) => a + (Number(b.jobs) || 0), 0)})
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--vc-muted)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Songs ({trendItems.reduce((a, b) => a + (Number(b.songs) || 0), 0)})
                  </span>
                </div>
              </div>
              {trendItems.length === 0 ? (
                <div className={`h-32 flex items-center justify-center text-xs text-[var(--vc-muted)] ${dashStyles.monoMetric}`}>
                  {isKm ? "មិនទាន់មានទិន្នន័យ Throughput ទេ" : "No throughput telemetry points yet."}
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-36 min-w-[460px]">
                    <line x1={padX} y1={padY + plotH / 2} x2={chartW - padX} y2={padY + plotH / 2} stroke="#262626" strokeDasharray="3 3" />
                    <line x1={padX} y1={padY + plotH} x2={chartW - padX} y2={padY + plotH} stroke="#262626" />
                    {areaPts && <polygon points={areaPts} fill="rgba(56, 189, 248, 0.08)" />}
                    <polyline fill="none" stroke="#38BDF8" strokeWidth="1.75" points={successPts} />
                    <polyline fill="none" stroke="#34D399" strokeWidth="1.5" strokeDasharray="4 3" points={songsPts} />
                  </svg>
                </div>
              )}
            </section>

            {/* Row 4: Live Jobs Stream + Recent Admin Audit Trail */}
            <div className="grid gap-3 lg:grid-cols-12">
              {/* Live Jobs Stream */}
              <section className={`${dashStyles.vcCard} lg:col-span-6 p-4 space-y-3`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                    {isKm ? "ការងារផ្ទាល់ (Live Jobs Stream)" : "Live Jobs Stream"}
                  </h2>
                  <Link href="/admin/music-ops/jobs" className="text-[11px] font-medium text-[var(--vc-muted)] hover:text-white inline-flex items-center gap-1">
                    <span>{isKm ? "មើលទាំងអស់" : "View all"}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--vc-border)] text-[10px] uppercase tracking-wider text-[var(--vc-muted)]">
                        <th className="pb-2 font-medium">Job ID</th>
                        <th className="pb-2 font-medium">Type</th>
                        <th className="pb-2 font-medium">Status</th>
                        <th className="pb-2 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--vc-border)]">
                      {jobs.slice(0, 6).map((j) => {
                        const st = String(j.status || "").toLowerCase();
                        const dotCls =
                          st === "completed" ? "bg-emerald-500" : st === "failed" ? "bg-rose-500" : "bg-amber-400";
                        return (
                          <tr key={j.id} className="hover:bg-[var(--vc-subcard)]">
                            <td className={`py-2 pr-2 text-[var(--vc-text)] ${dashStyles.monoMetric}`}>
                              {String(j.id).slice(0, 8)}
                            </td>
                            <td className="py-2 pr-2 text-[var(--vc-muted)] truncate max-w-[120px]">{j.job_type || j.title || "music"}</td>
                            <td className={`py-2 pr-2 ${dashStyles.monoMetric}`}>
                              <span className="inline-flex items-center gap-1.5 text-[var(--vc-text)]">
                                <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
                                {st || "queued"}
                              </span>
                            </td>
                            <td className="py-2 text-right">
                              {st === "failed" ? (
                                <button
                                  type="button"
                                  disabled={retryingJobId === j.id}
                                  onClick={() => void handleRetryJob(j.id)}
                                  className="text-[11px] font-medium text-sky-400 hover:underline disabled:opacity-50"
                                >
                                  {retryingJobId === j.id ? "..." : "Retry"}
                                </button>
                              ) : (
                                <Link href="/admin/music-ops/jobs" className="text-[11px] font-medium text-[var(--vc-muted)] hover:text-white">
                                  Inspect
                                </Link>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {jobs.length === 0 && (
                        <tr>
                          <td colSpan={4} className={`py-6 text-center text-[var(--vc-muted)] ${dashStyles.monoMetric}`}>
                            {isKm ? "មិនទាន់មានការងារទេ" : "No recent jobs."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Recent Admin Audit Trail */}
              <section className={`${dashStyles.vcCard} lg:col-span-6 p-4 space-y-3`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                    {isKm ? "កំណត់ត្រា Admin ថ្មីៗ (Audit Trail)" : "Recent Admin Audit Trail"}
                  </h2>
                  <Link href="/admin-management/activity-logs" className="text-[11px] font-medium text-[var(--vc-muted)] hover:text-white inline-flex items-center gap-1">
                    <span>{isKm ? "មើលទាំងអស់" : "View all"}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--vc-border)] text-[10px] uppercase tracking-wider text-[var(--vc-muted)]">
                        <th className="pb-2 font-medium">Time</th>
                        <th className="pb-2 font-medium">Action</th>
                        <th className="pb-2 font-medium text-right">Target</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--vc-border)]">
                      {auditLogs.slice(0, 6).map((a, idx) => (
                        <tr key={a.id || idx} className="hover:bg-[var(--vc-subcard)]">
                          <td className={`py-2 pr-2 text-[var(--vc-muted)] whitespace-nowrap ${dashStyles.monoMetric}`}>
                            {a.created_at ? new Date(a.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}
                          </td>
                          <td className={`py-2 pr-2 text-[var(--vc-text)] truncate max-w-[180px] ${dashStyles.monoMetric}`}>
                            {a.action || "admin.event"}
                          </td>
                          <td className={`py-2 text-right text-[var(--vc-muted)] truncate max-w-[120px] ${dashStyles.monoMetric}`}>
                            {a.target_id || a.target_type || "—"}
                          </td>
                        </tr>
                      ))}
                      {auditLogs.length === 0 && (
                        <tr>
                          <td colSpan={3} className={`py-6 text-center text-[var(--vc-muted)] ${dashStyles.monoMetric}`}>
                            {isKm ? "មិនទាន់មានកំណត់ត្រាទេ" : "No audit logs recorded yet."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        );
      })()}

      {/* 2. User Management */}
      {activeTab === "staff" && (
        <section className="admin-panel rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
              <Users className="h-4 w-4 text-[var(--vc-muted)]" />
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
                      <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold uppercase ${u.role === "admin" ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" : "bg-[#FAFAFA] border-[#E5E7EB] text-[#737373]"}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 font-bold text-[var(--vc-muted)] tabular-nums">{u.credits_balance.toLocaleString()}</td>
                    <td className="py-3.5 pr-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${u.is_active ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" : "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500"}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${u.is_active ? "bg-[var(--vc-text)]" : "bg-[var(--vc-text)]"}`} />
                        {u.is_active ? "Active" : "Suspended"}
                      </span>
                    </td>
                    <td className="py-3.5 text-right space-x-1.5 whitespace-nowrap">
                      <button type="button" onClick={() => grantCredits(u.id)} className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 py-1 text-xs font-semibold text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)] transition">
                        +100
                      </button>
                      <button type="button" onClick={() => revokeSessions(u)} title="Revoke sessions" className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-semibold text-[#525252] hover:text-[#171717] transition">
                        <KeyRound className="h-3 w-3" />
                      </button>
                      <button type="button" onClick={() => toggleUserActive(u)} className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 py-1 text-xs font-semibold text-rose-500 hover:bg-[var(--vc-subcard)] transition">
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
                  <span className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${e.status === "connected" ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" : e.status === "mock_dev" ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)]" : "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-rose-500"}`}>
                    {e.status}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="admin-panel rounded-xl p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
                <Mic2 className="h-4 w-4 text-[var(--vc-muted)]" />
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
                    <div className="font-mono text-xs text-[var(--vc-muted)] truncate mt-0.5">{m.model_path}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleVoiceModel(m.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition shrink-0 ${
                      m.is_active ? "bg-[var(--vc-subcard)] border-[var(--vc-border)] text-[var(--vc-muted)] hover:bg-[var(--vc-subcard)]" : "bg-white border-[#E5E7EB] text-[#737373] hover:text-[#171717]"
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
              <Server className="h-4 w-4 text-[var(--vc-muted)]" />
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
                  { value: "queued", label: "Queued", dot: "bg-[var(--vc-text)]" },
                  { value: "processing", label: "Processing", dot: "bg-[var(--vc-text)]" },
                  { value: "completed", label: "Completed", dot: "bg-[var(--vc-text)]" },
                  { value: "failed", label: "Failed", dot: "bg-[var(--vc-text)]" },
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
                    <span className="rounded-lg bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2.5 py-0.5 text-xs font-bold uppercase text-[var(--vc-muted)]">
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
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2.5 py-1 text-xs font-semibold text-rose-500 hover:bg-[var(--vc-subcard)]"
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
                <div className="font-bold text-[var(--vc-muted)] mt-1">Host-Only HttpOnly</div>
              </div>
              <div className="admin-panel rounded-xl p-4">
                <div className="text-[#737373]">SameSite Policy</div>
                <div className="font-bold text-[#171717] mt-1 uppercase">{securityPosture.cookie_samesite}</div>
              </div>
              <div className="admin-panel rounded-xl p-4">
                <div className="text-[#737373]">Production Mock Guard</div>
                <div className="font-bold text-[var(--vc-muted)] mt-1">Enforced (503)</div>
              </div>
            </div>
          )}

          <section className="admin-panel rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
                <ShieldAlert className="h-4 w-4 text-[var(--vc-muted)]" />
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
                  <Download className="h-3.5 w-3.5 text-[var(--vc-muted)]" /> CSV
                </a>
              </div>
            </div>
            <div className="divide-y divide-[#E5E7EB] text-xs">
              {filteredAuditLogs.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-semibold text-[var(--vc-muted)] truncate">{l.action}</span>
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
                    <span className={`font-bold ${item.configured ? "text-[var(--vc-muted)]" : "text-[#737373]"}`}>
                      {item.configured ? "Configured" : "Not Set"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="admin-panel rounded-xl p-6 space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2 text-[#171717]">
              <Settings className="h-4 w-4 text-[var(--vc-muted)]" />
              <span>{isKm ? "ការកំណត់ប្រព័ន្ធ (System Settings)" : "System Runtime Settings"}</span>
            </h2>
            <div className="grid md:grid-cols-2 gap-3.5 text-sm">
              {settings.map((s) => (
                <div key={s.key} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-2">
                  <div className="font-mono font-bold text-xs text-[var(--vc-muted)]">{s.key}</div>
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
