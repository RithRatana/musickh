"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Database,
  Download,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import {
  ADMIN_SIDEBAR_GROUPS,
  findAdminNavByPath,
  getAdminGroupLabel,
  getAdminItemLabel,
} from "@/lib/admin-navigation";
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
  AdminRolesModule,
  AdminSecurityCenterModule,
  AdminWorkersModule,
} from "@/components/AdminEnterpriseModules";
import { AdminAiProvidersModule, AdminMusicEnginesModule } from "@/components/AdminDualAiModules";
import { AdminSelect } from "@/components/AdminSelect";
import { renderSpecializedAdminView } from "@/components/AdminSpecializedViews";

interface AdminPageShellProps {
  routePath: string;
  pageKey: string;
}

export function AdminDedicatedPage({ routePath, pageKey }: AdminPageShellProps) {
  return (
    <AdminShell>
      <AdminDedicatedPageInner routePath={routePath} pageKey={pageKey} />
    </AdminShell>
  );
}

interface ConsolidatedTab {
  key: string;
  labelEn: string;
  labelKm: string;
}

const CONSOLIDATED_TABS: Record<string, readonly ConsolidatedTab[]> = {
  "khmer-benchmark": [
    { key: "khmer-benchmark", labelEn: "Khmer Benchmark", labelKm: "វាយតម្លៃភាសាខ្មែរ" },
    { key: "engine-testing", labelEn: "Engine Testing", labelKm: "តេស្តម៉ាស៊ីន AI" },
  ],
  "engine-testing": [
    { key: "khmer-benchmark", labelEn: "Khmer Benchmark", labelKm: "វាយតម្លៃភាសាខ្មែរ" },
    { key: "engine-testing", labelEn: "Engine Testing", labelKm: "តេស្តម៉ាស៊ីន AI" },
  ],
  "credit-packages": [
    { key: "credit-packages", labelEn: "Credit Packages", labelKm: "កញ្ចប់ក្រេឌីត" },
    { key: "ai-usage-costs", labelEn: "AI Usage & Costs", labelKm: "ការប្រើប្រាស់ និងថ្លៃ AI" },
  ],
  "ai-usage-costs": [
    { key: "credit-packages", labelEn: "Credit Packages", labelKm: "កញ្ចប់ក្រេឌីត" },
    { key: "ai-usage-costs", labelEn: "AI Usage & Costs", labelKm: "ការប្រើប្រាស់ និងថ្លៃ AI" },
  ],
  "platform-analytics": [
    { key: "platform-analytics", labelEn: "Platform", labelKm: "ប្រព័ន្ធសរុប" },
    { key: "user-analytics", labelEn: "Users", labelKm: "អ្នកប្រើប្រាស់" },
    { key: "music-analytics", labelEn: "Music", labelKm: "បទចម្រៀង" },
    { key: "revenue-analytics", labelEn: "Revenue", labelKm: "ចំណូល" },
    { key: "export-reports", labelEn: "Export Reports (JSON/CSV)", labelKm: "នាំចេញរបាយការណ៍" },
  ],
  "user-analytics": [
    { key: "platform-analytics", labelEn: "Platform", labelKm: "ប្រព័ន្ធសរុប" },
    { key: "user-analytics", labelEn: "Users", labelKm: "អ្នកប្រើប្រាស់" },
    { key: "music-analytics", labelEn: "Music", labelKm: "បទចម្រៀង" },
    { key: "revenue-analytics", labelEn: "Revenue", labelKm: "ចំណូល" },
    { key: "export-reports", labelEn: "Export Reports (JSON/CSV)", labelKm: "នាំចេញរបាយការណ៍" },
  ],
  "music-analytics": [
    { key: "platform-analytics", labelEn: "Platform", labelKm: "ប្រព័ន្ធសរុប" },
    { key: "user-analytics", labelEn: "Users", labelKm: "អ្នកប្រើប្រាស់" },
    { key: "music-analytics", labelEn: "Music", labelKm: "បទចម្រៀង" },
    { key: "revenue-analytics", labelEn: "Revenue", labelKm: "ចំណូល" },
    { key: "export-reports", labelEn: "Export Reports (JSON/CSV)", labelKm: "នាំចេញរបាយការណ៍" },
  ],
  "revenue-analytics": [
    { key: "platform-analytics", labelEn: "Platform", labelKm: "ប្រព័ន្ធសរុប" },
    { key: "user-analytics", labelEn: "Users", labelKm: "អ្នកប្រើប្រាស់" },
    { key: "music-analytics", labelEn: "Music", labelKm: "បទចម្រៀង" },
    { key: "revenue-analytics", labelEn: "Revenue", labelKm: "ចំណូល" },
    { key: "export-reports", labelEn: "Export Reports (JSON/CSV)", labelKm: "នាំចេញរបាយការណ៍" },
  ],
  "export-reports": [
    { key: "platform-analytics", labelEn: "Platform", labelKm: "ប្រព័ន្ធសរុប" },
    { key: "user-analytics", labelEn: "Users", labelKm: "អ្នកប្រើប្រាស់" },
    { key: "music-analytics", labelEn: "Music", labelKm: "បទចម្រៀង" },
    { key: "revenue-analytics", labelEn: "Revenue", labelKm: "ចំណូល" },
    { key: "export-reports", labelEn: "Export Reports (JSON/CSV)", labelKm: "នាំចេញរបាយការណ៍" },
  ],
  "support-tickets": [
    { key: "support-tickets", labelEn: "Support Tickets", labelKm: "សំបុត្រជំនួយ" },
    { key: "support-user-reports", labelEn: "User Reports", labelKm: "របាយការណ៍អ្នកប្រើ" },
    { key: "community-management", labelEn: "Community Moderation", labelKm: "គ្រប់គ្រងសហគមន៍" },
  ],
  "support-user-reports": [
    { key: "support-tickets", labelEn: "Support Tickets", labelKm: "សំបុត្រជំនួយ" },
    { key: "support-user-reports", labelEn: "User Reports", labelKm: "របាយការណ៍អ្នកប្រើ" },
    { key: "community-management", labelEn: "Community Moderation", labelKm: "គ្រប់គ្រងសហគមន៍" },
  ],
  "community-management": [
    { key: "support-tickets", labelEn: "Support Tickets", labelKm: "សំបុត្រជំនួយ" },
    { key: "support-user-reports", labelEn: "User Reports", labelKm: "របាយការណ៍អ្នកប្រើ" },
    { key: "community-management", labelEn: "Community Moderation", labelKm: "គ្រប់គ្រងសហគមន៍" },
  ],
  "gpu-workers": [
    { key: "gpu-workers", labelEn: "GPU Workers", labelKm: "ម៉ាស៊ីន GPU" },
    { key: "worker-monitoring", labelEn: "Monitoring", labelKm: "តាមដាន" },
  ],
  "worker-monitoring": [
    { key: "gpu-workers", labelEn: "GPU Workers", labelKm: "ម៉ាស៊ីន GPU" },
    { key: "worker-monitoring", labelEn: "Monitoring", labelKm: "តាមដាន" },
  ],
  "security-overview": [
    { key: "security-overview", labelEn: "Security Overview", labelKm: "ទិដ្ឋភាពសុវត្ថិភាព" },
    { key: "login-mfa", labelEn: "Login & MFA", labelKm: "ការចូល និង MFA" },
    { key: "api-keys-secrets", labelEn: "API Keys & Secrets", labelKm: "កូនសោ API និងលេខសម្ងាត់" },
    { key: "admin-sessions", labelEn: "Admin Sessions", labelKm: "សម័យចូលប្រើ" },
    { key: "admin-audit-logs", labelEn: "Audit Logs", labelKm: "កំណត់ត្រាសវនកម្ម" },
  ],
  "login-mfa": [
    { key: "security-overview", labelEn: "Security Overview", labelKm: "ទិដ្ឋភាពសុវត្ថិភាព" },
    { key: "login-mfa", labelEn: "Login & MFA", labelKm: "ការចូល និង MFA" },
    { key: "api-keys-secrets", labelEn: "API Keys & Secrets", labelKm: "កូនសោ API និងលេខសម្ងាត់" },
    { key: "admin-sessions", labelEn: "Admin Sessions", labelKm: "សម័យចូលប្រើ" },
    { key: "admin-audit-logs", labelEn: "Audit Logs", labelKm: "កំណត់ត្រាសវនកម្ម" },
  ],
  "api-keys-secrets": [
    { key: "security-overview", labelEn: "Security Overview", labelKm: "ទិដ្ឋភាពសុវត្ថិភាព" },
    { key: "login-mfa", labelEn: "Login & MFA", labelKm: "ការចូល និង MFA" },
    { key: "api-keys-secrets", labelEn: "API Keys & Secrets", labelKm: "កូនសោ API និងលេខសម្ងាត់" },
    { key: "admin-sessions", labelEn: "Admin Sessions", labelKm: "សម័យចូលប្រើ" },
    { key: "admin-audit-logs", labelEn: "Audit Logs", labelKm: "កំណត់ត្រាសវនកម្ម" },
  ],
  "admin-sessions": [
    { key: "security-overview", labelEn: "Security Overview", labelKm: "ទិដ្ឋភាពសុវត្ថិភាព" },
    { key: "login-mfa", labelEn: "Login & MFA", labelKm: "ការចូល និង MFA" },
    { key: "api-keys-secrets", labelEn: "API Keys & Secrets", labelKm: "កូនសោ API និងលេខសម្ងាត់" },
    { key: "admin-sessions", labelEn: "Admin Sessions", labelKm: "សម័យចូលប្រើ" },
    { key: "admin-audit-logs", labelEn: "Audit Logs", labelKm: "កំណត់ត្រាសវនកម្ម" },
  ],
  "admin-audit-logs": [
    { key: "security-overview", labelEn: "Security Overview", labelKm: "ទិដ្ឋភាពសុវត្ថិភាព" },
    { key: "login-mfa", labelEn: "Login & MFA", labelKm: "ការចូល និង MFA" },
    { key: "api-keys-secrets", labelEn: "API Keys & Secrets", labelKm: "កូនសោ API និងលេខសម្ងាត់" },
    { key: "admin-sessions", labelEn: "Admin Sessions", labelKm: "សម័យចូលប្រើ" },
    { key: "admin-audit-logs", labelEn: "Audit Logs", labelKm: "កំណត់ត្រាសវនកម្ម" },
  ],
  "system-health-checks": [
    { key: "system-health-checks", labelEn: "System Health Checks", labelKm: "ពិនិត្យសុខភាពប្រព័ន្ធ" },
    { key: "database-backups", labelEn: "Database Backups", labelKm: "បម្រុងទុក DB" },
    { key: "recovery-history", labelEn: "Recovery History", labelKm: "ប្រវត្តិស្ដារប្រព័ន្ធ" },
  ],
  "database-backups": [
    { key: "system-health-checks", labelEn: "System Health Checks", labelKm: "ពិនិត្យសុខភាពប្រព័ន្ធ" },
    { key: "database-backups", labelEn: "Database Backups", labelKm: "បម្រុងទុក DB" },
    { key: "recovery-history", labelEn: "Recovery History", labelKm: "ប្រវត្តិស្ដារប្រព័ន្ធ" },
  ],
  "recovery-history": [
    { key: "system-health-checks", labelEn: "System Health Checks", labelKm: "ពិនិត្យសុខភាពប្រព័ន្ធ" },
    { key: "database-backups", labelEn: "Database Backups", labelKm: "បម្រុងទុក DB" },
    { key: "recovery-history", labelEn: "Recovery History", labelKm: "ប្រវត្តិស្ដារប្រព័ន្ធ" },
  ],
};

function AdminDedicatedPageInner({ routePath, pageKey: initialPageKey }: AdminPageShellProps) {
  const [pageKey, setPageKey] = useState(initialPageKey);
  useEffect(() => {
    setPageKey(initialPageKey);
  }, [initialPageKey]);

  const nav = findAdminNavByPath(routePath);
  const { pushToast } = useToast();
  const { locale } = useI18n();
  const isKm = locale === "km";
  const [data, setData] = useState<any>(null);
  const [extra, setExtra] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [tableSearch, setTableSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "warning">("all");
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [testingGpu, setTestingGpu] = useState(false);

  const consolidatedTabs = CONSOLIDATED_TABS[pageKey] || CONSOLIDATED_TABS[initialPageKey];

  const handleTestGpuConnection = useCallback(async () => {
    setTestingGpu(true);
    try {
      const res = await apiFetch<{
        healthy?: boolean;
        ready?: boolean;
        worker_url?: string;
        detail?: string;
      }>("/admin/extended/integrations-vault/test-gpu", {
        method: "POST",
        body: JSON.stringify({}),
      });
      if (res.healthy && res.ready) {
        pushToast(
          isKm
            ? `ម៉ាស៊ីន GPU ដំណើរការល្អ៖ ${res.worker_url || ""}`
            : `GPU Worker healthy: ${res.worker_url || ""}`,
          "success"
        );
      } else {
        pushToast(
          res.detail ||
            (isKm ? "ម៉ាស៊ីន GPU មិនទាន់រួចរាល់" : "GPU Worker not ready"),
          "error"
        );
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Failed to test GPU Worker connection", "error");
    } finally {
      setTestingGpu(false);
    }
  }, [isKm, pushToast]);

  const siblingGroup = useMemo(
    () => (nav ? ADMIN_SIDEBAR_GROUPS.find((g) => g.id === nav.groupId) : undefined),
    [nav]
  );

  const exportJsonSnapshot = useCallback(
    (payload: unknown, filenamePrefix: string) => {
      try {
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `musickh-${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        pushToast(isKm ? "បានទាញយកឯកសារ JSON រួចរាល់" : "Exported JSON snapshot.", "success");
      } catch {
        pushToast(isKm ? "មិនអាចទាញយកឯកសារបានទេ" : "Failed to export JSON.", "error");
      }
    },
    [isKm, pushToast]
  );

  // Interactive form state (used on Invite Admin, Add User, Credits, Collections, etc.)
  const [showAddModal, setShowAddModal] = useState(false);
  const [f1, setF1] = useState("");
  const [f2, setF2] = useState("");
  const [f3, setF3] = useState("");
  const [f4, setF4] = useState("100");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      switch (pageKey) {
        // 1. Dashboard
        case "system-overview": {
          const [ov, dbh, sys] = await Promise.all([
            apiFetch<any>("/admin/overview"),
            apiFetch<any>("/admin/extended/database-health"),
            apiFetch<any>("/admin/extended/system-resources"),
          ]);
          setData({ overview: ov, dbHealth: dbh, resources: sys });
          break;
        }
        case "notifications-alerts":
          setData(await apiFetch<any>("/admin/notifications"));
          break;

        // 2. Admin Account Management (strictly role='admin' ONLY)
        case "admin-overview":
          setData(await apiFetch<any>("/admin/admin-accounts/overview"));
          break;
        case "all-admins":
        case "admin-mfa":
          setData(await apiFetch<any>(`/admin/admin-accounts${query ? `?q=${encodeURIComponent(query)}` : ""}`));
          break;
        case "invite-admin":
          setData(await apiFetch<any>("/admin/admin-accounts/invitations"));
          break;
        case "admin-roles":
        case "admin-permissions":
          setData(await apiFetch<any>("/admin/roles"));
          break;
        case "admin-security":
          setData(await apiFetch<any>("/admin/security-center"));
          break;
        case "admin-sessions":
          setData(await apiFetch<any>("/admin/admin-accounts/sessions"));
          break;
        case "admin-login-history":
          setData(await apiFetch<any>("/admin/admin-accounts/login-history"));
          break;
        case "admin-activity-logs":
        case "admin-audit-logs":
          setData(await apiFetch<any>("/admin/audit-logs?page_size=100"));
          break;

        // 3. User Management (strictly role='user' ONLY)
        case "user-overview":
          setData(await apiFetch<any>("/admin/user-management/overview"));
          break;
        case "all-users":
        case "add-user":
        case "user-registration":
        case "user-verification":
        case "user-status":
        case "user-roles":
          setData(await apiFetch<any>(`/admin/user-management/users${query ? `?q=${encodeURIComponent(query)}` : ""}`));
          break;
        case "deleted-users":
          setData(await apiFetch<any>("/admin/user-management/users?deleted=true"));
          break;
        case "user-subscriptions":
        case "plans-pricing":
        case "subscription-management":
        case "subscription-history":
          setData(await apiFetch<any>("/admin/plans"));
          break;
        case "user-credits":
        case "credit-packages": {
          const [ledger, usersRes] = await Promise.all([
            apiFetch<any>("/admin/user-management/credits"),
            apiFetch<any>("/admin/user-management/users"),
          ]);
          setData(ledger);
          setExtra(usersRes);
          break;
        }
        case "user-transactions":
        case "transactions":
        case "payment-providers":
        case "invoices":
        case "revenue-reports":
        case "refund-management":
        case "financial-settings":
          setData(await apiFetch<any>("/admin/payments"));
          break;
        case "user-music-library":
          setData(await apiFetch<any>("/admin/user-management/songs"));
          break;
        case "music-generation-history":
        case "music-gen-jobs":
        case "generation-queue":
        case "audio-processing":
        case "failed-jobs":
        case "infra-job-queue":
          setData(await apiFetch<any>("/admin/jobs?page_size=100"));
          break;
        case "ai-usage-history":
        case "ai-usage-costs":
        case "agent-orchestrator":
        case "ai-analytics":
          setData(await apiFetch<any>("/admin/extended/ai-usage"));
          break;
        case "user-activity":
          setData(await apiFetch<any>("/admin/audit-logs?page_size=100"));
          break;
        case "user-sessions":
          setData(await apiFetch<any>("/admin/user-management/sessions"));
          break;
        case "user-reports":
        case "user-support-history":
        case "music-moderation":
        case "support-tickets":
        case "support-user-reports":
        case "community-management":
          setData(await apiFetch<any>("/admin/support-reports"));
          break;
        case "user-restrictions": {
          const [res, usersRes] = await Promise.all([
            apiFetch<any>("/admin/user-management/restrictions"),
            apiFetch<any>("/admin/user-management/users"),
          ]);
          setData(res);
          setExtra(usersRes);
          break;
        }
        case "account-deletion-requests":
          setData(await apiFetch<any>("/admin/extended/collections/deletion_requests"));
          break;

        // 4. Promotions
        case "promotions-coupons":
          setData(await apiFetch<any>("/admin/extended/collections/promotions"));
          break;

        // 5. AI Management
        case "ai-agents":
          setData(await apiFetch<any>(`/admin/ai/agents${query ? `?q=${encodeURIComponent(query)}` : ""}`));
          break;
        case "ai-assistant-providers":
          setData(await apiFetch<any>("/admin/ai/providers"));
          break;
        case "ai-models":
          setData(await apiFetch<any>("/admin/ai/models"));
          break;
        case "tools-skills":
        case "workflow-builder":
        case "knowledge-memory":
          setData(await apiFetch<any>("/admin/extended/ai-registry-extras"));
          break;

        // 6. AI Music Engines
        case "music-engine-mgmt":
        case "engine-providers":
        case "engine-model-registry":
        case "engine-configuration":
        case "engine-capabilities":
        case "engine-testing":
        case "engine-health":
          setData(await apiFetch<any>("/admin/music-engines"));
          break;
        case "khmer-benchmark": {
          const [bench, engines] = await Promise.all([
            apiFetch<any>("/admin/extended/collections/khmer_benchmark"),
            apiFetch<any>("/admin/music-engines"),
          ]);
          setData(bench);
          setExtra(engines);
          break;
        }

        // 7. Music Operations & Storage
        case "voice-vocal-mgmt":
          setData(await apiFetch<any>("/admin/voice-models"));
          break;
        case "music-library":
        case "storage-management":
          setData(await apiFetch<any>("/admin/storage?page_size=50"));
          break;

        // 8. Dashboard Tools
        case "tools-management":
        case "tool-configuration":
          setData(await apiFetch<any>("/admin/tools"));
          break;
        case "feature-controls":
        case "feature-flags":
        case "maintenance-mode": {
          const [fl, ap] = await Promise.all([
            apiFetch<any>("/admin/feature-flags"),
            apiFetch<any>("/admin/approvals"),
          ]);
          setData({ flags: fl, approvals: ap.items || [] });
          break;
        }
        case "tool-usage-analytics":
        case "platform-analytics":
        case "user-analytics":
        case "music-analytics":
        case "revenue-analytics":
        case "export-reports":
          setData(await apiFetch<any>("/admin/analytics"));
          break;

        // 9. Infrastructure
        case "gpu-workers":
        case "worker-monitoring":
          setData(await apiFetch<any>("/admin/workers"));
          break;
        case "database-health":
          setData(await apiFetch<any>("/admin/extended/database-health"));
          break;
        case "cloud-services":
        case "general-settings":
        case "language-localization":
        case "email-notifications":
        case "integrations-webhooks":
          setData(await apiFetch<any>("/admin/settings"));
          break;
        case "system-resources":
          setData(await apiFetch<any>("/admin/extended/system-resources"));
          break;

        // 12. Security Center
        case "security-overview":
        case "login-mfa":
        case "access-control":
        case "risk-detection":
        case "security-events":
          setData(await apiFetch<any>("/admin/security-center"));
          break;
        case "api-keys-secrets": {
          const [ap, me] = await Promise.all([
            apiFetch<any>("/admin/ai/providers"),
            apiFetch<any>("/admin/music-engines"),
          ]);
          setData({ assistants: ap.items || [], engines: me.items || [] });
          break;
        }

        // 13. Support & Community
        case "announcements":
          setData(await apiFetch<any>("/admin/extended/collections/announcements"));
          break;
        case "help-center":
          setData(await apiFetch<any>("/admin/extended/collections/help_articles"));
          break;

        // 15. Backup & Recovery
        case "database-backups":
        case "backup-history":
        case "recovery-history":
          setData(await apiFetch<any>("/admin/backups"));
          break;
        case "system-health-checks": {
          const [ov, dbh, sys] = await Promise.all([
            apiFetch<any>("/admin/overview"),
            apiFetch<any>("/admin/extended/database-health"),
            apiFetch<any>("/admin/extended/system-resources"),
          ]);
          setData({ overview: ov, dbHealth: dbh, resources: sys });
          break;
        }

        default:
          setData(await apiFetch<any>("/admin/overview"));
      }
      setLastUpdated(
        new Date().toLocaleTimeString(isKm ? "km-KH" : "en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } catch (err: any) {
      setError(err.message || "Failed to load module data.");
    } finally {
      setLoading(false);
    }
  }, [isKm, pageKey, query]);

  const clearNotifications = async () => {
    try {
      const result = await apiFetch<{ cleared: number }>("/admin/notifications", { method: "DELETE" });
      await load();
      pushToast(
        isKm ? `បានសម្អាតការជូនដំណឹង ${result.cleared} រួចរាល់` : `Cleared ${result.cleared} notification(s).`,
        "success"
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : isKm ? "មិនអាចសម្អាតការជូនដំណឹងបានទេ" : "Could not clear notifications.", "error");
    }
  };

  useEffect(() => {
    load();
  }, [load]);

  const header = (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--vc-muted)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--vc-text)] shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            <span>{nav ? getAdminGroupLabel(nav.groupId, nav.groupLabel, isKm) : isKm ? "ផ្ទាំងគ្រប់គ្រង" : "Admin Console"}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#171717] mt-1">
            {nav
              ? getAdminItemLabel(nav.id, nav.label, isKm)
              : getAdminItemLabel(
                  pageKey,
                  pageKey
                    .split("-")
                    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
                    .join(" "),
                  isKm
                )}
          </h1>
          {nav?.description && !isKm && <p className="text-xs text-[#737373] mt-1">{nav.description}</p>}
          {nav && isKm && (
            <p className="text-xs text-[#737373] mt-1">
              {getAdminGroupLabel(nav.groupId, nav.groupLabel, true)} • {getAdminItemLabel(nav.id, nav.label, true)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {lastUpdated && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-[#A1A1AA]">
              <Clock className="h-3 w-3 text-[var(--vc-muted)]" />
              <span>{isKm ? `ទើបធ្វើបច្ចុប្បន្នភាព ${lastUpdated}` : `Updated ${lastUpdated}`}</span>
            </span>
          )}
          {data && (
            <button
              type="button"
              onClick={() => exportJsonSnapshot(data, pageKey)}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
              title={isKm ? "ទាញយក" : "Export"}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isKm ? "ទាញយក" : "Export"}</span>
            </button>
          )}
          {pageKey === "notifications-alerts" && (data?.alerts?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => void clearNotifications()}
              disabled={loading}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {isKm ? "សម្អាតទាំងអស់" : "Clear all"}
            </button>
          )}
          {(pageKey === "gpu-workers" || pageKey === "worker-monitoring") && (
            <button
              type="button"
              onClick={() => void handleTestGpuConnection()}
              disabled={testingGpu}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
            >
              <CheckCircle2 className={`h-3.5 w-3.5 ${testingGpu ? "animate-pulse text-amber-400" : "text-emerald-400"}`} />
              {testingGpu
                ? isKm ? "កំពុងពិនិត្យ..." : "Testing..."
                : isKm ? "ពិនិត្យស្ថានភាព" : "Test Connection"}
            </button>
          )}
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
          </button>
        </div>
      </div>

      {consolidatedTabs ? (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist">
          {consolidatedTabs.map((tab) => {
            const active = tab.key === pageKey;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPageKey(tab.key)}
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                    : "border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:border-[var(--vc-border-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                {isKm ? tab.labelKm : tab.labelEn}
              </button>
            );
          })}
        </div>
      ) : siblingGroup && siblingGroup.items.length > 1 ? (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {siblingGroup.items.map((item) => {
            const active = item.href === routePath;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                    : "border-[#E5E7EB] bg-transparent text-[#737373] hover:border-[var(--vc-border-hover)] hover:text-[#171717]"
                }`}
              >
                {getAdminItemLabel(item.id, item.label, isKm)}
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  if (loading && !data) {
    return (
      <div className="space-y-5">
        {header}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="admin-panel rounded-xl p-4 space-y-2.5">
              <div className="h-3 w-24 rounded skeleton-shimmer" />
              <div className="h-7 w-16 rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
        <div className="admin-panel rounded-xl p-6 space-y-3">
          <div className="h-5 w-48 rounded skeleton-shimmer" />
          <div className="h-12 w-full rounded-lg skeleton-shimmer" />
          <div className="h-12 w-full rounded-lg skeleton-shimmer" />
          <div className="h-12 w-full rounded-lg skeleton-shimmer" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        {header}
        <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-rose-500">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={load} className="btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold">
            {isKm ? "សាកល្បងម្តងទៀត" : "Retry"}
          </button>
        </div>
      </div>
    );
  }

  // Dedicated distinct enterprise views (ensures zero repeated/duplicate screens across sidebar pages)
  const specialized = renderSpecializedAdminView({
    pageKey,
    data,
    isKm,
    onExport: exportJsonSnapshot,
  });
  if (specialized) {
    return (
      <div>
        {header}
        {specialized}
      </div>
    );
  }

  // Delegate rich existing modules directly
  if (pageKey === "ai-assistant-providers") {
    return <div>{header}<AdminAiProvidersModule data={data} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["music-engine-mgmt", "engine-providers", "engine-model-registry", "engine-configuration", "engine-capabilities", "engine-testing", "engine-health"].includes(pageKey)) {
    return <div>{header}<AdminMusicEnginesModule data={data} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["plans-pricing", "subscription-management", "subscription-history", "user-subscriptions"].includes(pageKey)) {
    return <div>{header}<AdminPlansModule plans={data?.plans || []} subscriptions={data?.subscriptions || []} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["transactions", "user-transactions", "payment-providers", "invoices", "revenue-reports", "refund-management", "financial-settings"].includes(pageKey)) {
    return <div>{header}<AdminPaymentsModule data={data} isKm={isKm} /></div>;
  }
  if (["tools-management", "tool-configuration"].includes(pageKey)) {
    return <div>{header}<AdminToolsModule tools={data?.items || []} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["music-library", "storage-management"].includes(pageKey)) {
    return <div>{header}<AdminStorageModule storage={data} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["platform-analytics", "user-analytics", "music-analytics", "revenue-analytics", "tool-usage-analytics"].includes(pageKey)) {
    return <div>{header}<AdminAnalyticsModule analytics={data} isKm={isKm} /></div>;
  }
  if (["user-reports", "user-support-history", "music-moderation", "support-tickets", "support-user-reports", "community-management"].includes(pageKey)) {
    return <div>{header}<AdminSupportModule supportData={data} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["admin-roles", "admin-permissions"].includes(pageKey)) {
    return <div>{header}<AdminRolesModule data={data} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["gpu-workers", "worker-monitoring"].includes(pageKey)) {
    return <div>{header}<AdminWorkersModule data={data} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["admin-security", "security-overview", "login-mfa", "access-control", "risk-detection", "security-events"].includes(pageKey)) {
    return <div>{header}<AdminSecurityCenterModule data={data} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["database-backups", "backup-history", "recovery-history"].includes(pageKey)) {
    return <div>{header}<AdminBackupModule data={data} isKm={isKm} onRefresh={load} pushToast={pushToast} /></div>;
  }
  if (["feature-controls", "feature-flags", "maintenance-mode"].includes(pageKey)) {
    return (
      <div>
        {header}
        <AdminCommandCenterSection
          flagsData={data?.flags}
          approvals={data?.approvals || []}
          isKm={isKm}
          onRefresh={load}
          pushToast={pushToast}
        />
      </div>
    );
  }

  // Dedicated Admin Accounts pages
  if (pageKey === "admin-overview") {
    return (
      <div>
        {header}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ["Total Admins", data.total_admins],
            ["Super Admins", data.super_admins],
            ["MFA Enrolled", data.mfa_enabled_admins],
            ["Active Admin Sessions", data.active_admin_sessions],
          ].map(([k, v]) => (
            <div key={String(k)} className="admin-panel rounded-xl p-5">
              <div className="text-xs text-[#737373]">{k}</div>
              <div className="text-3xl font-extrabold text-[#171717] mt-2 tabular-nums">{v}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (pageKey === "all-admins" || pageKey === "admin-mfa") {
    const toggleAdminStatus = async (a: any) => {
      try {
        await apiFetch(`/admin/admin-accounts/${a.id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ is_active: !a.is_active }),
        });
        pushToast("Admin status updated.", "success");
        load();
      } catch (err: any) {
        pushToast(err.message || "Action requires SUPER_ADMIN.", "error");
      }
    };
    return (
      <div>
        {header}
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="relative max-w-xs w-full">
              <Search className="h-3.5 w-3.5 text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search admins..." className="admin-input w-full rounded-lg pl-8 pr-3 py-1.5 text-xs" />
            </div>
            <span className="text-xs text-[#737373]">{data.total} internal admins (customers excluded)</span>
          </div>
          <div className="space-y-2">
            {(data.items || []).map((a: any) => (
              <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 text-xs">
                <div>
                  <div className="font-bold text-[#171717]">{a.email} <span className="ml-1.5 rounded-md bg-[var(--vc-subcard)] border border-[var(--vc-border)] px-2 py-0.5 text-[10px] uppercase text-[var(--vc-muted)]">{a.rbac_role}</span></div>
                  <div className="text-[#737373] mt-0.5">{a.display_name} · MFA: {a.mfa_enabled ? "Enabled" : "Not Enabled"}</div>
                </div>
                <button type="button" onClick={() => toggleAdminStatus(a)} className="btn-secondary rounded-lg px-2.5 py-1 text-xs font-semibold">
                  {a.is_active ? "Suspend" : "Activate"}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (pageKey === "invite-admin") {
    const sendInvite = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiFetch("/admin/admin-accounts/invitations", {
          method: "POST",
          body: JSON.stringify({ email: f1, rbac_role: f2 || "admin", note: f3 }),
        });
        setF1("");
        setF3("");
        pushToast("Admin invitation recorded.", "success");
        load();
      } catch (err: any) {
        pushToast(err.message || "Invitation failed", "error");
      }
    };
    const revokeInvite = async (id: string) => {
      try {
        await apiFetch(`/admin/admin-accounts/invitations/${id}`, { method: "DELETE" });
        pushToast("Invitation revoked.", "info");
        load();
      } catch (err: any) {
        pushToast(err.message || "Revoke failed", "error");
      }
    };
    return (
      <div>
        {header}
        <section className="admin-panel rounded-xl p-6 space-y-5">
          {!data.smtp_configured && (
            <div className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3.5 py-2.5 text-xs text-rose-500">
              SMTP Email Delivery: <strong>Not Configured</strong>. Invitations are stored securely in the database & audit log without sending external emails.
            </div>
          )}
          <form onSubmit={sendInvite} className="grid sm:grid-cols-4 gap-2.5">
            <input type="email" required value={f1} onChange={(e) => setF1(e.target.value)} placeholder="admin@domain.com" className="admin-input rounded-lg px-3 py-2 text-xs" />
            <AdminSelect
              value={f2 || "admin"}
              onChange={setF2}
              ariaLabel="Invite Role"
              options={[
                { value: "admin", label: "ADMIN", dot: "bg-[var(--vc-text)]" },
                { value: "ai_ops_admin", label: "AI Ops Admin", dot: "bg-[var(--vc-text)]" },
                { value: "finance_admin", label: "Finance Admin", dot: "bg-[var(--vc-text)]" },
                { value: "support_admin", label: "Support Admin", dot: "bg-[var(--vc-text)]" },
                { value: "security_admin", label: "Security Admin", dot: "bg-[var(--vc-text)]" },
                { value: "readonly_analyst", label: "Read-only Analyst", dot: "bg-zinc-400" },
              ]}
            />
            <input value={f3} onChange={(e) => setF3(e.target.value)} placeholder="Internal note" className="admin-input rounded-lg px-3 py-2 text-xs" />
            <button type="submit" className="btn-primary rounded-lg px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5"><Plus className="h-3.5 w-3.5" /> Invite Admin</button>
          </form>
          <div className="space-y-2">
            {(data.items || []).length === 0 ? (
              <p className="text-xs text-[#737373]">No pending admin invitations.</p>
            ) : (
              (data.items || []).map((inv: any) => (
                <div key={inv.id} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-[#171717]">{inv.email}</span>
                    <span className="ml-2 text-[#737373] uppercase">{inv.rbac_role}</span>
                  </div>
                  <button type="button" onClick={() => revokeInvite(inv.id)} className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-1.5 text-rose-500 hover:bg-[var(--vc-subcard)]"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    );
  }

  // Dedicated User Management pages (Customers ONLY)
  if (pageKey === "user-overview") {
    return (
      <div>
        {header}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            ["Total Customers", data.total_users],
            ["Active", data.active_users],
            ["Suspended", data.suspended_users],
            ["Verified", data.verified_users],
            ["Customer Tracks", data.total_user_songs],
          ].map(([k, v]) => (
            <div key={String(k)} className="admin-panel rounded-xl p-5">
              <div className="text-xs text-[#737373]">{k}</div>
              <div className="text-2xl font-extrabold text-[#171717] mt-2 tabular-nums">{v}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (["all-users", "add-user", "user-registration", "user-verification", "user-status", "user-roles", "deleted-users"].includes(pageKey)) {
    const createCustomer = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiFetch("/admin/user-management/users", {
          method: "POST",
          body: JSON.stringify({ email: f1, display_name: f2, password: f3, initial_credits: Number(f4 || 100) }),
        });
        setF1("");
        setF2("");
        setF3("");
        pushToast("Customer account created (role='user').", "success");
        load();
      } catch (err: any) {
        pushToast(err.message || "Create failed", "error");
      }
    };
    const toggleStatus = async (u: any) => {
      await apiFetch(`/admin/user-management/users/${u.id}/status`, { method: "PATCH", body: JSON.stringify({ is_active: !u.is_active }) });
      pushToast("Customer status updated.", "success");
      load();
    };
    const toggleVerify = async (u: any) => {
      await apiFetch(`/admin/user-management/users/${u.id}/verify`, { method: "PATCH" });
      pushToast("Verification updated.", "success");
      load();
    };
    return (
      <div>
        {header}
        <section className="admin-panel rounded-xl p-4 space-y-3">
          {pageKey === "add-user" && (
            <form onSubmit={createCustomer} className="grid sm:grid-cols-5 gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
              <input type="email" required value={f1} onChange={(e) => setF1(e.target.value)} placeholder="customer@email.com" className="admin-input rounded-lg px-2.5 py-2 text-xs" />
              <input required value={f2} onChange={(e) => setF2(e.target.value)} placeholder="Display Name" className="admin-input rounded-lg px-2.5 py-2 text-xs" />
              <input type="password" required minLength={8} value={f3} onChange={(e) => setF3(e.target.value)} placeholder="Password (8+)" className="admin-input rounded-lg px-2.5 py-2 text-xs" />
              <input type="number" min={0} value={f4} onChange={(e) => setF4(e.target.value)} placeholder="Credits" className="admin-input rounded-lg px-2.5 py-2 text-xs" />
              <button type="submit" className="btn-primary rounded-lg px-3 py-2 text-xs font-semibold">Add Customer</button>
            </form>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="relative max-w-xs w-full">
              <Search className="h-3.5 w-3.5 text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customers..." className="admin-input w-full rounded-lg pl-8 pr-3 py-1.5 text-xs" />
            </div>
            <span className="text-xs text-[#737373]">{data.total} customers (Admin accounts strictly excluded)</span>
          </div>
          {(data.items || []).length === 0 ? (
            <p className="text-xs text-[#737373] py-4">No matching customer accounts found.</p>
          ) : (
            <div className="space-y-2">
              {(data.items || []).map((u: any) => (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold text-[#171717]">
                      <span className="truncate">{u.display_name || u.email}</span>
                      <span className="text-[10px] font-medium text-[#737373]">{u.email}</span>
                      <span className="text-[10px] font-semibold text-[var(--vc-muted)]">{Number(u.credits_balance || 0).toLocaleString()} cr</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#737373]">{u.is_active ? "Active" : "Suspended"} · {u.is_verified ? "Verified" : "Unverified"}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => toggleVerify(u)} className="btn-secondary rounded-md px-2 py-1 text-[10px] font-semibold">
                      {u.is_verified ? "Unverify" : "Verify"}
                    </button>
                    <button type="button" onClick={() => toggleStatus(u)} className="btn-secondary rounded-md px-2 py-1 text-[10px] font-semibold">
                      {u.is_active ? "Suspend" : "Restore"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Database Health & System Resources & Health Checks
  if (pageKey === "database-health" || pageKey === "system-resources" || pageKey === "system-overview" || pageKey === "system-health-checks") {
    return (
      <div>
        {header}
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#171717]">
            <Database className="h-4 w-4 text-[var(--vc-muted)]" />
            <span>Live Infrastructure Telemetry</span>
          </div>
          <pre className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-xs font-mono overflow-x-auto">
            {JSON.stringify(data, null, 2)}
          </pre>
        </section>
      </div>
    );
  }

  // Export Reports
  if (pageKey === "export-reports") {
    return (
      <div className="space-y-5">
        {header}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="admin-panel rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-[#171717]">
                {isKm ? "កំណត់ហេតុសវនកម្ម (CSV)" : "Audit Logs (CSV)"}
              </div>
              <p className="text-[11px] text-[#737373] mt-1">
                {isKm
                  ? "ទាញយកកំណត់ហេតុសកម្មភាព Admin ជាទម្រង់ CSV សម្រាប់ Excel / Sheets"
                  : "Export immutable Admin audit trail as CSV for spreadsheet analysis."}
              </p>
            </div>
            <a href="/api/v1/admin/audit-logs/export?format=csv" download className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
              <Download className="h-3.5 w-3.5" /> {isKm ? "ទាញយក CSV" : "Download CSV"}
            </a>
          </div>
          <div className="admin-panel rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-[#171717]">
                {isKm ? "កំណត់ហេតុសវនកម្ម (JSON)" : "Audit Logs (JSON)"}
              </div>
              <p className="text-[11px] text-[#737373] mt-1">
                {isKm
                  ? "ទាញយកកំណត់ហេតុសកម្មភាពជាទម្រង់ JSON សម្រាប់ប្រព័ន្ធសវនកម្ម"
                  : "Export structured JSON audit log feed for compliance tooling."}
              </p>
            </div>
            <a href="/api/v1/admin/audit-logs/export?format=json" download className="btn-secondary rounded-lg px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
              <Download className="h-3.5 w-3.5" /> {isKm ? "ទាញយក" : "Export"}
            </a>
          </div>
          <div className="admin-panel rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-[#171717]">
                {isKm ? "របាយការណ៍វិភាគវេទិកា (JSON)" : "Platform Analytics Snapshot"}
              </div>
              <p className="text-[11px] text-[#737373] mt-1">
                {isKm
                  ? "ទាញយកស្ថិតិអ្នកប្រើប្រាស់ ចម្រៀង និងប្រតិបត្តិការបច្ចុប្បន្ន"
                  : "Download live platform users, music jobs, and revenue metrics."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => exportJsonSnapshot(data, "analytics-report")}
              className="btn-secondary rounded-lg px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5" /> {isKm ? "ទាញយករបាយការណ៍" : "Export Snapshot"}
            </button>
          </div>
        </div>
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <AdminAnalyticsModule analytics={data} isKm={isKm} />
        </section>
      </div>
    );
  }

  // API Keys & Secrets Inventory (masked hints ONLY)
  if (pageKey === "api-keys-secrets") {
    const assistants: any[] = data.assistants || [];
    const engines: any[] = data.engines || [];
    const totalKeys = assistants.length + engines.length;
    const configuredKeys =
      assistants.filter((p) => p.has_api_key).length +
      engines.filter((e) => e.has_api_key || e.engine_kind === "ace_step_local").length;
    const missingKeys = Math.max(0, totalKeys - configuredKeys);

    return (
      <div className="space-y-5">
        {header}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="admin-panel rounded-xl p-4">
            <div className="text-[11px] text-[#737373]">{isKm ? "សេវា AI សរុប" : "Total Providers"}</div>
            <div className="text-2xl font-extrabold text-[#171717] mt-1">{totalKeys}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-[11px] text-[#737373]">{isKm ? "បានភ្ជាប់ Key រួច" : "Configured Keys"}</div>
            <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1">{configuredKeys}</div>
          </div>
          <div className="admin-panel rounded-xl p-4">
            <div className="text-[11px] text-[#737373]">{isKm ? "មិនទាន់កំណត់" : "Not Configured"}</div>
            <div className="text-2xl font-extrabold text-rose-500 mt-1">{missingKeys}</div>
          </div>
          <div className="admin-panel rounded-xl p-4 flex flex-col justify-between">
            <div className="text-[11px] text-[#737373]">{isKm ? "គ្រប់គ្រង Keys សុវត្ថិភាព" : "Manage Vault"}</div>
            <Link
              href="/admin/settings/integrations"
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--vc-muted)] hover:underline"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {isKm ? "បើក Integrations Vault" : "Open Integrations Vault"}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="admin-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-sm text-[#171717]">
                {isKm ? "API Keys ជំនួយការ AI (Encrypted)" : "AI Assistant Provider Secrets (Encrypted at Rest)"}
              </h2>
              <Link href="/admin/ai-providers" className="text-[11px] font-semibold text-[var(--vc-muted)] hover:underline">
                {isKm ? "គ្រប់គ្រង →" : "Manage →"}
              </Link>
            </div>
            {assistants.length === 0 ? (
              <p className="text-xs text-[#737373] py-4">{isKm ? "មិនទាន់មានសេវាកម្ម AI ទេ។" : "No assistant providers registered."}</p>
            ) : (
              assistants.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#171717]">{p.name}</span>
                  <span className={`font-mono text-[11px] ${p.has_api_key ? "text-[var(--vc-muted)]" : "text-[#737373]"}`}>
                    {p.has_api_key ? p.key_hint : isKm ? "មិនទាន់កំណត់" : "Not Configured"}
                  </span>
                </div>
              ))
            )}
          </section>
          <section className="admin-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-sm text-[#171717]">
                {isKm ? "API Keys ម៉ាស៊ីនផលិតតន្ត្រី (Encrypted)" : "AI Music Engine Secrets (Encrypted at Rest)"}
              </h2>
              <Link href="/admin/ai-providers/music-ai" className="text-[11px] font-semibold text-[var(--vc-muted)] hover:underline">
                {isKm ? "គ្រប់គ្រង →" : "Manage →"}
              </Link>
            </div>
            {engines.length === 0 ? (
              <p className="text-xs text-[#737373] py-4">{isKm ? "មិនទាន់មានម៉ាស៊ីនតន្ត្រីទេ។" : "No music engines registered."}</p>
            ) : (
              engines.map((e: any) => (
                <div key={e.id} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#171717]">{e.name}</span>
                  <span className={`font-mono text-[11px] ${e.has_api_key || e.engine_kind === "ace_step_local" ? "text-[var(--vc-muted)]" : "text-[#737373]"}`}>
                    {e.engine_kind === "ace_step_local"
                      ? isKm ? "Local Worker Secret" : "Local Worker Secret"
                      : e.has_api_key
                      ? e.key_hint
                      : isKm ? "មិនទាន់កំណត់" : "Not Configured"}
                  </span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    );
  }

  // Khmer Singing Benchmark & Namespaced Collections (Promotions, Announcements, Help Center, Deletion Requests)
  if (["promotions-coupons", "announcements", "help-center", "khmer-benchmark", "account-deletion-requests"].includes(pageKey)) {
    const nsMap: Record<string, string> = {
      "promotions-coupons": "promotions",
      announcements: "announcements",
      "help-center": "help_articles",
      "khmer-benchmark": "khmer_benchmark",
      "account-deletion-requests": "deletion_requests",
    };
    const ns = nsMap[pageKey];
    const allEntries: any[] = data.items || [];
    const filteredEntries = allEntries.filter((item) => {
      if (!tableSearch.trim()) return true;
      const q = tableSearch.toLowerCase();
      return (
        String(item.title || "").toLowerCase().includes(q) ||
        String(item.slug || "").toLowerCase().includes(q) ||
        String(item.description || "").toLowerCase().includes(q)
      );
    });
    const addEntry = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiFetch(`/admin/extended/collections/${ns}`, {
          method: "POST",
          body: JSON.stringify({ slug: f1, title: f2, description: f3 }),
        });
        setF1("");
        setF2("");
        setF3("");
        setShowAddModal(false);
        pushToast(isKm ? "បានរក្សាទុកទិន្នន័យរួចរាល់" : "Record saved to database.", "success");
        load();
      } catch (err: any) {
        pushToast(err.message || (isKm ? "មិនអាចរក្សាទុកបានទេ" : "Failed to save"), "error");
      }
    };
    return (
      <div className="space-y-5">
        {header}
        <section className="admin-panel rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171717]">
              <CheckCircle2 className="h-4 w-4 text-[var(--vc-muted)]" />
              {isKm ? `កំណត់ត្រាសរុប (${allEntries.length})` : `Total Records (${allEntries.length})`}
            </span>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]" />
                <input
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder={isKm ? "ស្វែងរកកំណត់ត្រា..." : "Filter records..."}
                  className="admin-input w-full rounded-lg pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="btn-primary inline-flex h-8.5 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold shrink-0"
              >
                <Plus className="h-3.5 w-3.5" /> {isKm ? "បន្ថែមថ្មី" : "Add Entry"}
              </button>
            </div>
          </div>

          {showAddModal && (
            <div
              className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-xs"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setShowAddModal(false);
              }}
            >
              <form
                role="dialog"
                aria-modal="true"
                aria-label={isKm ? "បន្ថែមកំណត់ត្រាថ្មី" : "Add New Record"}
                onSubmit={addEntry}
                className="modal-panel admin-panel w-full max-w-xl rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-5 space-y-3.5 shadow-2xl"
              >
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                  <h3 className="font-bold text-sm text-[#ededed] flex items-center gap-2">
                    <Plus className="h-4 w-4 text-[#a1a1aa]" />
                    <span>{isKm ? "បន្ថែមកំណត់ត្រាថ្មី" : "Add New Record"}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    aria-label={isKm ? "បិទ" : "Close"}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "កូដ / Slug" : "Unique Slug"}</label>
                    <input required autoFocus value={f1} onChange={(e) => setF1(e.target.value)} placeholder={isKm ? "ឧ. promo-2026" : "unique-slug"} className="w-full admin-input rounded-lg px-3 py-2 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ចំណងជើង" : "Title"}</label>
                    <input required value={f2} onChange={(e) => setF2(e.target.value)} placeholder={isKm ? "ចំណងជើង" : "Title"} className="w-full admin-input rounded-lg px-3 py-2 text-xs" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#a1a1aa] mb-1">{isKm ? "ការពិពណ៌នា / កំណត់ចំណាំ" : "Description / Notes"}</label>
                    <input value={f3} onChange={(e) => setF3(e.target.value)} placeholder={isKm ? "ការពិពណ៌នា / កំណត់ចំណាំ" : "Description / Notes"} className="w-full admin-input rounded-lg px-3 py-2 text-xs" />
                  </div>
                </div>
                <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
                  <button type="button" onClick={() => setShowAddModal(false)} className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0f0f10] px-4 text-xs font-semibold text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-white">
                    {isKm ? "បោះបង់" : "Cancel"}
                  </button>
                  <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ededed] px-4 text-xs font-semibold text-[#000000] transition hover:bg-white">
                    <Plus className="h-3.5 w-3.5" /> {isKm ? "បន្ថែមថ្មី" : "Add Entry"}
                  </button>
                </div>
              </form>
            </div>
          )}
          {filteredEntries.length === 0 ? (
            <p className="text-xs text-[#737373] py-6 text-center">
              {allEntries.length === 0
                ? isKm ? "មិនទាន់មានកំណត់ត្រានៅឡើយទេ។ សូមបន្ថែមថ្មីខាងលើ។" : "No records yet. Add your first entry above."
                : isKm ? "រកមិនឃើញកំណត់ត្រាដែលត្រូវនឹងពាក្យស្វែងរកទេ។" : "No records match your search filter."}
            </p>
          ) : (
            <div className="space-y-2">
              {filteredEntries.map((item: any) => (
                <div key={item.id} className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3 text-xs flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[#171717]">
                      {item.title} <span className="font-mono text-[11px] text-[#737373] ml-1">({item.slug})</span>
                    </div>
                    {item.description && <div className="text-[#737373] mt-1">{item.description}</div>}
                  </div>
                  <span className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--vc-muted)] shrink-0">
                    {isKm ? "សកម្ម" : "Active"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Enterprise Live Data Explorer for specialized operational pages
  const listItems: any[] =
    data?.items || data?.alerts || data?.ledger || data?.tools || data?.workflows || data?.knowledge || [];

  const getItemBadge = (item: any) =>
    String(
      item.status ||
        (item.enabled !== undefined
          ? item.enabled
            ? "enabled"
            : "disabled"
          : item.severity || item.role || "recorded")
    );

  const isWarningBadge = (badge: string) => {
    const b = badge.toLowerCase();
    return ["failed", "error", "warning", "high", "critical", "disabled", "suspended", "revoked", "pending"].some((w) =>
      b.includes(w)
    );
  };

  const warningCount = listItems.filter((item) => isWarningBadge(getItemBadge(item))).length;
  const healthyCount = listItems.length - warningCount;

  const filteredList = listItems.filter((item) => {
    const badge = getItemBadge(item);
    if (statusFilter === "warning" && !isWarningBadge(badge)) return false;
    if (statusFilter === "active" && isWarningBadge(badge)) return false;
    if (!tableSearch.trim()) return true;
    const q = tableSearch.toLowerCase();
    const hay = [
      item.name,
      item.display_name,
      item.title,
      item.action,
      item.email,
      item.key,
      item.provider_slug,
      item.id,
      item.description,
      item.message,
      item.model_id,
      item.ip_address,
      item.job_type,
      item.category,
      item.owner_email,
      badge,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });

  return (
    <div className="space-y-5">
      {header}
      <div className="grid grid-cols-3 gap-3">
        <div className="admin-panel rounded-xl p-4">
          <div className="text-[11px] text-[#737373]">{isKm ? "កំណត់ត្រាសរុប" : "Total Records"}</div>
          <div className="text-2xl font-extrabold text-[#171717] mt-1">{listItems.length}</div>
        </div>
        <div className="admin-panel rounded-xl p-4">
          <div className="text-[11px] text-[#737373]">{isKm ? "ដំណើរការធម្មតា / សកម្ម" : "Active / Healthy"}</div>
          <div className="text-2xl font-extrabold text-[var(--vc-muted)] mt-1">{healthyCount}</div>
        </div>
        <div className="admin-panel rounded-xl p-4">
          <div className="text-[11px] text-[#737373]">{isKm ? "ត្រូវយកចិត្តទុកដាក់" : "Needs Attention"}</div>
          <div className={`text-2xl font-extrabold mt-1 ${warningCount > 0 ? "text-rose-500" : "text-[#737373]"}`}>
            {warningCount}
          </div>
        </div>
      </div>

      <section className="admin-panel rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", isKm ? `ទាំងអស់ (${listItems.length})` : `All (${listItems.length})`],
                ["active", isKm ? `សកម្ម (${healthyCount})` : `Active (${healthyCount})`],
                ["warning", isKm ? `ព្រមាន (${warningCount})` : `Alerts (${warningCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  statusFilter === key
                    ? "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                    : "border-[#E5E7EB] text-[#737373] hover:text-[#171717]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]" />
            <input
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder={isKm ? "ស្វែងរកក្នុងតារាង..." : "Search records..."}
              className="admin-input w-full rounded-lg pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {filteredList.length === 0 ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-8 text-center text-xs text-[#737373]">
            <ShieldAlert className="h-5 w-5 mx-auto mb-2 text-[#A1A1AA]" />
            {listItems.length === 0
              ? isKm
                ? "មិនទាន់មានទិន្នន័យកត់ត្រាសម្រាប់ផ្នែកនេះនៅឡើយទេ។"
                : "No real records recorded yet for this module."
              : isKm
              ? "រកមិនឃើញទិន្នន័យដែលត្រូវនឹងតម្រងស្វែងរកទេ។"
              : "No records match the current search or status filter."}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[var(--vc-border)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                  <th className="w-10 px-3 py-2 text-center">#</th>
                  <th className="px-3 py-2">{isKm ? "ឈ្មោះ / សកម្មភាព" : "Name / Action"}</th>
                  <th className="px-3 py-2">{isKm ? "ប្រភេទ / ព័ត៌មាន" : "Type / Detail"}</th>
                  <th className="w-28 px-3 py-2 whitespace-nowrap">{isKm ? "កាលបរិច្ឆេទ" : "Date"}</th>
                  <th className="w-28 px-3 py-2 text-right">{isKm ? "ស្ថានភាព" : "Status"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vc-border)]">
                {filteredList.slice(0, 80).map((item: any, idx: number) => {
                  const badge = getItemBadge(item);
                  const warn = isWarningBadge(badge);
                  const title = item.name || item.display_name || item.title || item.action || item.email || item.key || item.provider_slug || item.id;
                  const detail = item.description || item.message || item.model_id || item.ip_address || item.job_type || item.category || item.owner_email || item.domain || "—";
                  return (
                    <tr
                      key={item.id || item.key || item.slug || idx}
                      className="hover:bg-[var(--vc-hover)] transition-colors"
                    >
                      <td className="px-3 py-2 text-center font-mono text-[11px] text-[var(--vc-muted)] tabular-nums">{idx + 1}</td>
                      <td className="px-3 py-2 font-medium text-[var(--vc-text)] max-w-[320px] truncate" title={String(title)}>{title}</td>
                      <td className="px-3 py-2 text-[11px] text-[var(--vc-muted)] max-w-[240px] truncate" title={String(detail)}>{detail}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[var(--vc-muted)] whitespace-nowrap tabular-nums">
                        {item.created_at ? new Date(item.created_at).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            warn
                              ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
                              : "border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                          }`}
                        >
                          {badge}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
