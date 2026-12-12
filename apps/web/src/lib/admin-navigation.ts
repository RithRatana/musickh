export type AdminGroupIconKey =
  | "executive-dashboard"
  | "user-management"
  | "admin-rbac"
  | "ai-governance"
  | "ai-model-registry"
  | "ai-providers"
  | "music-generation"
  | "voice-conversion"
  | "vocal-separation"
  | "instrumental-generation"
  | "remix-extension"
  | "mixing-mastering"
  | "audio-processing"
  | "audio-quality"
  | "music-ops"
  | "studio-features"
  | "music-library"
  | "copyright-licensing"
  | "credits-usage"
  | "plans-subscriptions"
  | "analytics-bi"
  | "support-feedback"
  | "website-content"
  | "developer-api"
  | "infrastructure"
  | "gpu-compute"
  | "database-storage"
  | "security-compliance"
  | "monitoring-incidents"
  | "system-config-dr";

export type AdminNavDomain = "admin-console" | "studio" | "website" | "owner-only";

export interface AdminNavDomainInfo {
  id: AdminNavDomain;
  label: string;
  labelKm: string;
  superAdminOnly?: boolean;
}

export const ADMIN_NAV_DOMAINS: readonly AdminNavDomainInfo[] = [
  { id: "admin-console", label: "Command & Governance", labelKm: "មជ្ឈមណ្ឌលបញ្ជា និងអភិបាលកិច្ច" },
  { id: "studio", label: "AI & Music Studio", labelKm: "ស្ទូឌីយោ AI និងតន្ត្រី" },
  { id: "website", label: "Business & Platform", labelKm: "អាជីវកម្ម និងប្រព័ន្ធ" },
  { id: "owner-only", label: "Infrastructure & DR", labelKm: "ហេដ្ឋារចនាសម្ព័ន្ធ និងសង្គ្រោះ", superAdminOnly: true },
];

export interface AdminNavItem {
  id: string;
  label: string;
  labelKm?: string;
  href: string;
  description: string;
  descriptionKm?: string;
  badge?: string;
  superAdminOnly?: boolean;
  requiredPermission?: string | null;
  sortOrder?: number;
  parentId?: string | null;
}

export interface AdminNavGroup {
  id: string;
  label: string;
  labelKm?: string;
  icon: AdminGroupIconKey;
  domain?: AdminNavDomain;
  superAdminOnly?: boolean;
  sortOrder?: number;
  items: readonly AdminNavItem[];
}

export interface JavaNavTranslationDto {
  locale: string;
  label: string;
  description: string;
}

export interface JavaNavItemDto {
  id: string;
  groupId: string;
  itemKey: string;
  parentId: string | null;
  route: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  requiredPermission: string | null;
  translations: Record<string, JavaNavTranslationDto>;
}

export interface JavaNavGroupDto {
  id: string;
  groupKey: string;
  sortOrder: number;
  icon: string;
  isActive: boolean;
  translations: Record<string, JavaNavTranslationDto>;
  items: JavaNavItemDto[];
}

/**
 * Canonical 30-Group Enterprise Admin Main Menu.
 * Matches V9__admin_navigation_menu_30_groups.sql and routes strictly to verified pages.
 */
export const ADMIN_SIDEBAR_GROUPS: readonly AdminNavGroup[] = [
  {
    id: "executive-dashboard",
    label: "Executive Dashboard",
    icon: "executive-dashboard",
    domain: "admin-console",
    items: [
      { id: "overview", label: "Overview", href: "/dashboard", description: "Real-time platform telemetry, users, songs, jobs, and runtime health." },
      { id: "system-statistics", label: "System Statistics", href: "/dashboard/system-statistics", description: "Database health, system resources, and platform KPIs." },
      { id: "user-activity", label: "User Activity", href: "/dashboard/user-activity", description: "Customer activity metrics, logins, and usage sessions." },
      { id: "ai-service-status", label: "AI Service Status", href: "/dashboard/ai-service-status", description: "Live status of AI providers, inference engines, and models." },
      { id: "server-status", label: "Server Status", href: "/dashboard/server-status", description: "Runtime health of backend services, workers, and infrastructure." },
      { id: "recent-activities", label: "Recent Activities", href: "/dashboard/recent-activities", description: "Recent administrative actions and operational audit events." },
    ],
  },
  {
    id: "user-management",
    label: "User & Customer Management",
    icon: "user-management",
    domain: "admin-console",
    items: [
      { id: "user-list", label: "User List", href: "/users", description: "Complete directory of Studio customer accounts, approval status, and credits." },
      { id: "pending-approvals", label: "Pending Approvals", href: "/users/pending-approvals", description: "Review, approve, or reject new customer registrations." },
      { id: "user-profiles", label: "User Profiles", href: "/users/profiles", description: "Inspect detailed customer profile metadata and usage." },
      { id: "account-management", label: "Account Management", href: "/users/accounts", description: "Manage customer account lifecycle, suspension, and status." },
      { id: "verified-accounts", label: "Verified Accounts", href: "/users/verified", description: "Customer accounts that have been verified and approved." },
      { id: "suspended-accounts", label: "Suspended Accounts", href: "/users/suspended", description: "Suspended or rejected customer accounts requiring review." },
      { id: "user-activity-history", label: "User Activity History", href: "/users/activity", description: "Audit trail of customer authentication and operational activity." },
      { id: "devices-sessions", label: "Devices & Sessions", href: "/users/sessions", description: "Inspect and revoke active customer device sessions." },
    ],
  },
  {
    id: "admin-rbac",
    label: "Admin & RBAC Management",
    icon: "admin-rbac",
    domain: "admin-console",
    items: [
      { id: "admin-list", label: "Admin List", href: "/admin-management", description: "Directory of internal Admin Console operators and MFA posture." },
      { id: "create-admin", label: "Create Admin", href: "/admin-management/create", description: "Create or invite internal Admin accounts with mandatory MFA." },
      { id: "role-management", label: "Role Management", href: "/admin-management/roles", description: "Manage Admin RBAC roles and privilege boundaries." },
      { id: "permission-management", label: "Permission Management", href: "/admin-management/permissions", description: "Inspect and assign granular Admin permissions." },
      { id: "admin-teams", label: "Admin Teams", href: "/admin-management/teams", description: "Organize Admin operators into operational teams." },
      { id: "admin-activity-logs", label: "Admin Activity Logs", href: "/admin-management/activity-logs", description: "Immutable Admin governance and RBAC audit logs." },
      { id: "admin-account-status", label: "Admin Account Status", href: "/admin-management/account-status", description: "Activate, suspend, or disable internal Admin accounts." },
      { id: "social-login-providers", label: "Social Login Providers", href: "/admin-management/social-login", description: "Enable, disable, and configure Google and Apple login buttons for customers." },
    ],
  },
  {
    id: "ai-governance",
    label: "AI Governance & Intelligence",
    icon: "ai-governance",
    domain: "studio",
    items: [
      { id: "ai-governance-overview", label: "AI Governance Overview", href: "/ai-governance", description: "Live AI intelligence, policy compliance, quality averages, and provider readiness." },
      { id: "ai-governance-policies", label: "AI Policies & Guardrails", href: "/ai-governance/policies", description: "Manage safety, copyright, heritage protection, and cost guardrail policies." },
      { id: "ai-governance-evaluations", label: "AI Evaluations", href: "/ai-governance/evaluations", description: "Track Khmer vocal, lyrics alignment, fidelity, and red-team evaluations." },
      { id: "ai-governance-output-quality", label: "Output Quality Tracking", href: "/ai-governance/output-quality", description: "Audit generated music quality scores, Khmer pronunciation, and flagged artifacts." },
      { id: "ai-governance-monitoring", label: "AI Monitoring & Usage", href: "/ai-governance/monitoring", description: "Real-time AI provider usage ledger, agent executions, and music engine health." },
      { id: "ai-governance-model-versions", label: "Model-Version Governance", href: "/ai-governance/model-versions", description: "Govern model release stages while locking protected Khmer heritage singers." },
    ],
  },
  {
    id: "ai-model-registry",
    label: "AI Model Registry",
    icon: "ai-model-registry",
    domain: "studio",
    items: [
      { id: "model-list", label: "Model List", href: "/ai-models", description: "Catalog of registered AI music, vocal, and assistant models." },
      { id: "register-model", label: "Register Model", href: "/ai-models/register", description: "Register a new AI model into the Admin registry." },
      { id: "model-versions", label: "Model Versions", href: "/ai-models/versions", description: "Manage model release versions and lifecycle stages." },
      { id: "model-configuration", label: "Model Configuration", href: "/ai-models/configuration", description: "Configure runtime concurrency, timeouts, and fallback models." },
      { id: "model-testing", label: "Model Testing", href: "/ai-models/testing", description: "Record and inspect latency, Khmer vocal, and audio quality tests." },
      { id: "model-performance", label: "Model Performance", href: "/ai-models/performance", description: "Analyze measured model latency, success rates, and evaluation scores." },
      { id: "model-licensing", label: "Model Licensing", href: "/ai-models/licensing", description: "Track commercial rights, attribution, and heritage protections." },
    ],
  },
  {
    id: "ai-providers",
    label: "AI Provider & API Management",
    icon: "ai-providers",
    domain: "studio",
    items: [
      { id: "ai-providers-overview", label: "AI Providers Overview", href: "/admin/ai-providers", description: "Unified AI provider routing and runtime health." },
      { id: "assistant-providers", label: "Assistant Providers", href: "/admin/ai-management/providers", description: "Configure assistant LLM providers and fallbacks." },
      { id: "engine-providers", label: "Engine Providers", href: "/admin/music-engines/providers", description: "Manage music generation provider endpoints." },
    ],
  },
  {
    id: "music-generation",
    label: "Music Generation Management",
    icon: "music-generation",
    domain: "studio",
    items: [
      { id: "music-engine-mgmt", label: "Music Engine Management", href: "/admin/music-engines/management", description: "Control music generation engines and concurrency." },
      { id: "engine-capabilities", label: "Engine Capabilities", href: "/admin/music-engines/capabilities", description: "Inspect supported generation formats and capabilities." },
      { id: "engine-configuration", label: "Engine Configuration", href: "/admin/music-engines/configuration", description: "Configure music generation parameters and limits." },
    ],
  },
  {
    id: "voice-conversion",
    label: "AI Cover & Voice Conversion",
    icon: "voice-conversion",
    domain: "studio",
    items: [
      { id: "voice-models", label: "Khmer Voice & Cover Models", href: "/admin/music-ops/voices", description: "Inspect voice conversion models (protected heritage models are read-only)." },
    ],
  },
  {
    id: "vocal-separation",
    label: "Vocal Separation Management",
    icon: "vocal-separation",
    domain: "studio",
    items: [
      { id: "vocal-separation-tool", label: "Vocal Separation Tool", href: "/admin/studio-production/vocal-separation", description: "Manage Studio vocal separation tool visibility and configuration." },
    ],
  },
  {
    id: "instrumental-generation",
    label: "Instrumental Generation",
    icon: "instrumental-generation",
    domain: "studio",
    items: [
      { id: "instrumental-tool", label: "Instrumental Generator", href: "/admin/studio-production/instrumental-generator", description: "Manage Studio instrumental generator tool settings." },
    ],
  },
  {
    id: "remix-extension",
    label: "Remix & Song Extension",
    icon: "remix-extension",
    domain: "studio",
    items: [
      { id: "remix-extension-tool", label: "Remix & Extension Tool", href: "/admin/studio-production/music-remix", description: "Manage Studio music remix and extension tool controls." },
    ],
  },
  {
    id: "mixing-mastering",
    label: "AI Mixing & Mastering",
    icon: "mixing-mastering",
    domain: "studio",
    items: [
      { id: "mixing-mastering-tool", label: "Mixing & Mastering Tool", href: "/admin/studio-production/audio-enhancer", description: "Manage AI audio enhancement and mastering tool settings." },
    ],
  },
  {
    id: "audio-processing",
    label: "Audio Processing & Effects",
    icon: "audio-processing",
    domain: "studio",
    items: [
      { id: "audio-processing-jobs", label: "Audio Processing Pipeline", href: "/admin/music-ops/audio-processing", description: "Monitor audio DSP processing jobs and formats." },
    ],
  },
  {
    id: "audio-quality",
    label: "Audio Quality Control",
    icon: "audio-quality",
    domain: "studio",
    items: [
      { id: "khmer-benchmark", label: "Khmer Benchmark", href: "/admin/music-engines/khmer-benchmark", description: "Evaluate Khmer vocal clarity and phonetic fidelity benchmarks." },
      { id: "engine-testing", label: "Engine Testing", href: "/admin/music-engines/testing", description: "Run controlled audio quality verification tests." },
    ],
  },
  {
    id: "music-ops",
    label: "Music Operations & Job Control",
    icon: "music-ops",
    domain: "studio",
    items: [
      { id: "music-ops-overview", label: "Music Ops Overview", href: "/admin/music-ops", description: "Overview of music jobs, queues, and worker throughput." },
      { id: "music-gen-jobs", label: "Music Generation Jobs", href: "/admin/music-ops/jobs", description: "Inspect active and completed music generation jobs." },
      { id: "generation-queue", label: "Generation Queue", href: "/admin/music-ops/queue", description: "Monitor pending generation queue depth and latency." },
      { id: "failed-jobs", label: "Failed Jobs", href: "/admin/music-ops/failed-jobs", description: "Diagnose failed music generation and DSP jobs." },
    ],
  },
  {
    id: "studio-features",
    label: "Studio & Feature Management",
    icon: "studio-features",
    domain: "studio",
    items: [
      { id: "admin-menu-management", label: "Admin Menu Management", href: "/admin/studio-management/navigation", description: "Manage 30-group Admin sidebar labels, visibility, ordering, and submenus." },
      { id: "studio-management-overview", label: "Studio Control Overview", href: "/admin/studio-management", description: "Control Studio navigation, feature rollouts, and presets." },
      { id: "studio-production-overview", label: "Studio Production Tools", href: "/admin/studio-production", description: "Configure Studio production tool availability." },
      { id: "feature-flags", label: "Feature Flags", href: "/admin/settings/feature-flags", description: "Toggle platform feature flags safely." },
    ],
  },
  {
    id: "music-library",
    label: "Music Library & Digital Assets",
    icon: "music-library",
    domain: "studio",
    items: [
      { id: "library-management", label: "Library Management", href: "/admin/library-management", description: "Manage catalog tracks, metadata, and media assets." },
      { id: "music-library", label: "Music Library Catalog", href: "/admin/music-ops/library", description: "Browse and audit generated music tracks." },
    ],
  },
  {
    id: "copyright-licensing",
    label: "Copyright & Licensing",
    icon: "copyright-licensing",
    domain: "website",
    items: [
      { id: "content-moderation", label: "Content Moderation & Copyright", href: "/admin/music-ops/moderation", description: "Review flagged tracks and copyright moderation queue." },
      { id: "copyright-takedown-review", label: "Copyright Takedown Review", href: "/admin/copyright", description: "Review rights-holder copyright and voice-rights takedown notices." },
    ],
  },
  {
    id: "credits-usage",
    label: "Credits & Usage Control",
    icon: "credits-usage",
    domain: "website",
    items: [
      { id: "credit-management", label: "Credit Management", href: "/admin/credit-management", description: "Manage customer credit balances and usage policies." },
      { id: "credit-packages", label: "Credit Packages", href: "/admin/subscriptions/credit-packages", description: "Configure credit top-up packages (payments remain disabled)." },
      { id: "ai-usage-costs", label: "AI Usage & Costs", href: "/admin/ai-management/usage-costs", description: "Track token, GPU, and provider cost attribution." },
    ],
  },
  {
    id: "plans-subscriptions",
    label: "Plans & Subscription Management",
    icon: "plans-subscriptions",
    domain: "website",
    items: [
      { id: "subscriptions-overview", label: "Subscriptions Overview", href: "/admin/subscriptions", description: "Overview of subscription tiers and customer plans." },
      { id: "plans-pricing", label: "Plans & Pricing", href: "/admin/subscriptions/plans", description: "Configure subscription plans and entitlements." },
      { id: "subscription-management", label: "Subscription Management", href: "/admin/subscriptions/manage", description: "Inspect active customer subscriptions." },
      { id: "promotions-coupons", label: "Promotions & Coupons", href: "/admin/subscriptions/promotions", description: "Manage promotional codes and trial rules." },
    ],
  },
  {
    id: "analytics-bi",
    label: "Analytics & Business Intelligence",
    icon: "analytics-bi",
    domain: "website",
    items: [
      { id: "platform-analytics", label: "Platform Analytics", href: "/admin/analytics/platform", description: "Platform-wide user, track, job, and storage metrics." },
      { id: "user-analytics", label: "User Analytics", href: "/admin/analytics/users", description: "Customer growth, active rate, and verification breakdown." },
      { id: "music-analytics", label: "Music Analytics", href: "/admin/analytics/music", description: "Track generation volume and style breakdown." },
      { id: "revenue-analytics", label: "Revenue Analytics", href: "/admin/analytics/revenue", description: "Historical billing and subscription analytics." },
      { id: "export-reports", label: "Export Reports", href: "/admin/analytics/exports", description: "Export JSON/CSV operational reports." },
    ],
  },
  {
    id: "support-feedback",
    label: "Customer Support & Feedback",
    icon: "support-feedback",
    domain: "website",
    items: [
      { id: "support-tickets", label: "Support Tickets", href: "/admin/support/tickets", description: "Manage customer support tickets and escalations." },
      { id: "support-user-reports", label: "User Reports", href: "/admin/support/user-reports", description: "Investigate user-submitted issue reports." },
      { id: "community-management", label: "Community Management", href: "/admin/support/community", description: "Moderate community showcase feedback." },
    ],
  },
  {
    id: "website-content",
    label: "Website & Content Management",
    icon: "website-content",
    domain: "website",
    items: [
      { id: "announcements", label: "Announcements & Notices", href: "/admin/support/announcements", description: "Manage platform announcements and release notices." },
      { id: "language-localization", label: "Language & Localization", href: "/admin/settings/localization", description: "Manage Khmer and English localization settings." },
    ],
  },
  {
    id: "developer-api",
    label: "Developer Platform & API",
    icon: "developer-api",
    domain: "website",
    items: [
      { id: "api-keys-secrets", label: "API Keys & Secrets", href: "/admin/security/secrets", description: "Inspect integration secrets and key rotation status." },
      { id: "integrations-webhooks", label: "Integrations & Webhooks", href: "/admin/settings/integrations", description: "Configure outbound webhooks and service integrations." },
    ],
  },
  {
    id: "infrastructure",
    label: "Infrastructure & Server Management",
    icon: "infrastructure",
    domain: "owner-only",
    items: [
      { id: "infra-overview", label: "Infrastructure Overview", href: "/admin/infrastructure", description: "Overall cluster, API, and service runtime overview." },
      { id: "cloud-services", label: "Cloud Services", href: "/admin/infrastructure/cloud-services", description: "Monitor external cloud service connectivity." },
      { id: "system-resources", label: "System Resources", href: "/admin/infrastructure/system-resources", description: "CPU, memory, and process resource telemetry." },
    ],
  },
  {
    id: "gpu-compute",
    label: "GPU & Compute Management",
    icon: "gpu-compute",
    domain: "owner-only",
    items: [
      { id: "gpu-workers", label: "GPU Workers", href: "/admin/infrastructure/gpu-workers", description: "Monitor GPU inference workers and concurrency." },
      { id: "worker-monitoring", label: "Worker Monitoring", href: "/admin/infrastructure/worker-monitoring", description: "Track worker heartbeats and queue saturation." },
    ],
  },
  {
    id: "database-storage",
    label: "Database & Storage Management",
    icon: "database-storage",
    domain: "owner-only",
    items: [
      { id: "database-health", label: "Database Health", href: "/admin/infrastructure/database-health", description: "Monitor Admin and Customer database health status." },
      { id: "storage-management", label: "Storage Management", href: "/admin/infrastructure/storage", description: "Inspect object storage buckets and media usage." },
    ],
  },
  {
    id: "security-compliance",
    label: "Security & Compliance Center",
    icon: "security-compliance",
    domain: "admin-console",
    items: [
      { id: "security-overview", label: "Security Overview", href: "/admin/security/overview", description: "Zero-trust security posture and session summary." },
      { id: "admin-sessions", label: "Admin Sessions", href: "/admin/admin-accounts/sessions", description: "Inspect and revoke active Admin sessions." },
      { id: "login-mfa", label: "Login & MFA Enforcement", href: "/admin/security/login-mfa", description: "Monitor MFA compliance and login attempts." },
      { id: "admin-audit-logs", label: "Admin Audit Logs", href: "/admin/admin-accounts/audit-logs", description: "Immutable Admin governance and security audit trail." },
    ],
  },
  {
    id: "monitoring-incidents",
    label: "Monitoring & Incident Management",
    icon: "monitoring-incidents",
    domain: "owner-only",
    items: [
      { id: "system-health-checks", label: "System Health Checks", href: "/admin/backups/health-checks", description: "Run and review automated platform health checks." },
      { id: "engine-health", label: "Engine Health", href: "/admin/music-engines/health", description: "Inspect AI inference engine liveness and latency." },
    ],
  },
  {
    id: "system-config-dr",
    label: "System Configuration & Disaster Recovery",
    icon: "system-config-dr",
    domain: "owner-only",
    items: [
      { id: "settings-overview", label: "Settings Overview", href: "/admin/settings", description: "System configuration and control-plane settings." },
      { id: "general-settings", label: "General Settings", href: "/admin/settings/general", description: "Platform defaults and operational settings." },
      { id: "database-backups", label: "Database Backups", href: "/admin/backups/database", description: "Review database backup snapshots and retention." },
      { id: "recovery-history", label: "Recovery History", href: "/admin/backups/recovery-history", description: "Audit disaster recovery drills and restore history." },
    ],
  },
];

export const ALL_ADMIN_NAV_ITEMS: readonly (AdminNavItem & { groupId: string; groupLabel: string; groupLabelKm?: string })[] =
  ADMIN_SIDEBAR_GROUPS.flatMap((g) =>
    g.items.map((item) => ({
      ...item,
      groupId: g.id,
      groupLabel: g.label,
      groupLabelKm: g.labelKm,
    }))
  );

export function findAdminNavByPath(pathname: string) {
  const clean = pathname.replace(/\/$/, "") || "/dashboard";
  const normalized =
    clean === "/admin"
      ? "/dashboard"
      : clean === "/admin/dashboard/system-overview"
        ? "/dashboard/system-statistics"
        : clean;
  return ALL_ADMIN_NAV_ITEMS.find((item) => item.href === normalized) || null;
}

export const ADMIN_GROUP_KM_LABELS: Record<string, string> = {
  "executive-dashboard": "ផ្ទាំងគ្រប់គ្រងប្រតិបត្តិការ",
  "user-management": "គ្រប់គ្រងអ្នកប្រើប្រាស់ និងអតិថិជន",
  "admin-rbac": "គ្រប់គ្រង Admin និងសិទ្ធិចូលប្រើ",
  "ai-governance": "អភិបាលកិច្ច និងភាពវៃឆ្លាត AI",
  "ai-model-registry": "គ្រប់គ្រងបញ្ជី AI Models",
  "ai-providers": "គ្រប់គ្រង AI Providers និង API",
  "music-generation": "គ្រប់គ្រងការបង្កើតបទចម្រៀង",
  "voice-conversion": "គ្រប់គ្រង AI Cover និងបម្លែងសំឡេង",
  "vocal-separation": "គ្រប់គ្រងការបំបែកសំឡេងច្រៀង",
  "instrumental-generation": "គ្រប់គ្រងការបង្កើតភ្លេង",
  "remix-extension": "គ្រប់គ្រងការ Remix និងបន្តបទចម្រៀង",
  "mixing-mastering": "គ្រប់គ្រងការលាយ និង Mastering សំឡេង",
  "audio-processing": "គ្រប់គ្រងការដំណើរការ និង Effect សំឡេង",
  "audio-quality": "ត្រួតពិនិត្យគុណភាពសំឡេង",
  "music-ops": "គ្រប់គ្រងប្រតិបត្តិការ និងការងារ Music",
  "studio-features": "គ្រប់គ្រង Studio និងមុខងារប្រព័ន្ធ",
  "music-library": "គ្រប់គ្រងបណ្ណាល័យតន្ត្រី និងឯកសារ Digital",
  "copyright-licensing": "គ្រប់គ្រងសិទ្ធិអ្នកនិពន្ធ និងអាជ្ញាបណ្ណ",
  "credits-usage": "គ្រប់គ្រង Credit និងការប្រើប្រាស់",
  "plans-subscriptions": "គ្រប់គ្រងគម្រោង និង Subscription",
  "analytics-bi": "វិភាគទិន្នន័យ និងអាជីវកម្ម",
  "support-feedback": "សេវាគាំទ្រអតិថិជន និងមតិយោបល់",
  "website-content": "គ្រប់គ្រង Website និងមាតិកា",
  "developer-api": "គ្រប់គ្រង Developer Platform និង API",
  infrastructure: "គ្រប់គ្រង Infrastructure និង Server",
  "gpu-compute": "គ្រប់គ្រង GPU និង Compute",
  "database-storage": "គ្រប់គ្រង Database និង Storage",
  "security-compliance": "មជ្ឈមណ្ឌលសុវត្ថិភាព និង Compliance",
  "monitoring-incidents": "ត្រួតពិនិត្យប្រព័ន្ធ និង Incident",
  "system-config-dr": "កំណត់រចនាសម្ព័ន្ធ និងសង្គ្រោះប្រព័ន្ធ",
};

export const ADMIN_ITEM_KM_LABELS: Record<string, string> = {
  overview: "ទិដ្ឋភាពទូទៅ",
  "system-statistics": "ស្ថិតិប្រព័ន្ធ",
  "user-activity": "សកម្មភាពអ្នកប្រើប្រាស់",
  "ai-service-status": "ស្ថានភាពសេវាកម្ម AI",
  "server-status": "ស្ថានភាព Server",
  "recent-activities": "សកម្មភាពថ្មីៗ",
  "system-overview": "ទិដ្ឋភាពប្រព័ន្ធ",
  "notifications-alerts": "ការជូនដំណឹង និងសញ្ញាប្រកាស",
  "user-list": "បញ្ជីអ្នកប្រើប្រាស់",
  "pending-approvals": "សំណើចុះឈ្មោះរង់ចាំ",
  "user-profiles": "ព័ត៌មានអ្នកប្រើប្រាស់",
  "account-management": "គ្រប់គ្រងគណនី",
  "verified-accounts": "គណនីបានផ្ទៀងផ្ទាត់",
  "suspended-accounts": "គណនីត្រូវបានផ្អាក",
  "user-activity-history": "ប្រវត្តិសកម្មភាព",
  "devices-sessions": "ឧបករណ៍ និង Sessions",
  "user-overview": "ទិដ្ឋភាពអ្នកប្រើប្រាស់",
  "all-users": "អ្នកប្រើប្រាស់ទាំងអស់",
  "user-registration": "ការអនុម័តការចុះឈ្មោះ",
  "user-verification": "ការផ្ទៀងផ្ទាត់អត្តសញ្ញាណ",
  "user-status": "ស្ថានភាពគណនី និងការចូលប្រើ",
  "admin-list": "បញ្ជី Admin",
  "create-admin": "បង្កើត Admin",
  "role-management": "គ្រប់គ្រងតួនាទី",
  "permission-management": "គ្រប់គ្រងសិទ្ធិ",
  "admin-teams": "ក្រុម Admin",
  "admin-activity-logs": "កំណត់ត្រាសកម្មភាព Admin",
  "admin-account-status": "ស្ថានភាពគណនី Admin",
  "social-login-providers": "ការចូលប្រើតាមបណ្ដាញសង្គម",
  "ai-governance-overview": "ទិដ្ឋភាពទូទៅអភិបាលកិច្ច AI",
  "ai-governance-policies": "គោលការណ៍ និងការការពារ AI",
  "ai-governance-evaluations": "ការវាយតម្លៃគំរូ AI",
  "ai-governance-output-quality": "តាមដានគុណភាពលទ្ធផល",
  "ai-governance-monitoring": "ការត្រួតពិនិត្យ AI និងការប្រើប្រាស់",
  "ai-governance-model-versions": "អភិបាលកិច្ចកំណែគំរូ AI",
  "model-list": "បញ្ជីគំរូ AI",
  "register-model": "ចុះបញ្ជីគំរូ AI",
  "model-versions": "កំណែគំរូ AI",
  "model-configuration": "កំណត់រចនាសម្ព័ន្ធគំរូ",
  "model-testing": "ការធ្វើតេស្តគំរូ AI",
  "model-performance": "ប្រសិទ្ធភាពគំរូ AI",
  "model-licensing": "អាជ្ញាបណ្ណគំរូ AI",
  "admin-overview": "ទិដ្ឋភាព Admin",
  "all-admins": "គណនី Admin ទាំងអស់",
  "admin-roles": "តួនាទី និងសិទ្ធិ Admin",
  "privileged-access": "សំណើសិទ្ធិពិសេស",
  "my-admin-account": "គណនី Admin របស់ខ្ញុំ",
  "ai-agents": "ភ្នាក់ងារ AI",
  "agent-orchestrator": "ការសម្របសម្រួលភ្នាក់ងារ",
  "workflow-builder": "ការកំណត់លំហូរការងារ AI",
  "knowledge-memory": "មូលដ្ឋានចំណេះដឹង និងការចងចាំ",
  "ai-models": "បញ្ជី AI Models",
  "engine-model-registry": "បញ្ជីម៉ូដែលម៉ាស៊ីនតន្ត្រី",
  "ai-providers-overview": "ទិដ្ឋភាព AI Providers",
  "assistant-providers": "Providers ជំនួយការ AI",
  "engine-providers": "Providers ម៉ាស៊ីនតន្ត្រី",
  "music-engine-mgmt": "គ្រប់គ្រងម៉ាស៊ីនផលិតចម្រៀង",
  "engine-capabilities": "សមត្ថភាពម៉ាស៊ីន",
  "engine-configuration": "ការកំណត់ម៉ាស៊ីន",
  "voice-models": "ម៉ូដែលសំឡេង និង AI Cover",
  "vocal-separation-tool": "ឧបករណ៍បំបែកសំឡេងច្រៀង",
  "instrumental-tool": "ឧបករណ៍បង្កើតភ្លេង",
  "remix-extension-tool": "ឧបករណ៍ Remix និងបន្តបទចម្រៀង",
  "mixing-mastering-tool": "ឧបករណ៍លាយ និង Mastering",
  "audio-processing-jobs": "ដំណើរការកែសម្រួលសំឡេង",
  "khmer-benchmark": "ការវាយតម្លៃគុណភាពភាសាខ្មែរ",
  "engine-testing": "ការធ្វើតេស្តម៉ាស៊ីន",
  "music-ops-overview": "ទិដ្ឋភាពប្រតិបត្តិការ Music",
  "music-gen-jobs": "ការងារបង្កើតបទចម្រៀង",
  "generation-queue": "ជួររង់ចាំការផលិត",
  "failed-jobs": "ការងារដែលបរាជ័យ",
  "admin-menu-management": "គ្រប់គ្រងម៉ឺនុយ Admin",
  "studio-management-overview": "ទិដ្ឋភាពគ្រប់គ្រង Studio",
  "studio-production-overview": "ឧបករណ៍ផលិតកម្ម Studio",
  "feature-flags": "បើក/បិទមុខងារប្រព័ន្ធ",
  "library-management": "គ្រប់គ្រងបណ្ណាល័យ",
  "music-library": "កាតាឡុកបណ្ណាល័យតន្ត្រី",
  "content-moderation": "ត្រួតពិនិត្យមាតិកា និងសិទ្ធិអ្នកនិពន្ធ",
  "copyright-takedown-review": "ការត្រួតពិនិត្យសំណើសិទ្ធិអ្នកនិពន្ធ",
  "credit-management": "គ្រប់គ្រង Credit",
  "credit-packages": "កញ្ចប់ Credit",
  "ai-usage-costs": "ការប្រើប្រាស់ និងថ្លៃដើម AI",
  "subscriptions-overview": "ទិដ្ឋភាព Subscription",
  "plans-pricing": "គម្រោង និងតម្លៃ",
  "subscription-management": "គ្រប់គ្រងការជាវ",
  "promotions-coupons": "ប្រូម៉ូសិន និងប័ណ្ណបញ្ចុះតម្លៃ",
  "platform-analytics": "វិភាគប្រព័ន្ធសរុប",
  "user-analytics": "វិភាគអ្នកប្រើប្រាស់",
  "music-analytics": "វិភាគបទចម្រៀង",
  "revenue-analytics": "វិភាគចំណូល",
  "export-reports": "នាំចេញរបាយការណ៍",
  "support-tickets": "សំបុត្រជំនួយអតិថិជន",
  "support-user-reports": "របាយការណ៍ពីអ្នកប្រើប្រាស់",
  "community-management": "គ្រប់គ្រងសហគមន៍",
  announcements: "សេចក្តីជូនដំណឹង",
  "language-localization": "ភាសា និងការបកប្រែ",
  "api-keys-secrets": "API Keys និង Secrets",
  "integrations-webhooks": "ការភ្ជាប់ និង Webhooks",
  "infra-overview": "ទិដ្ឋភាព Infrastructure",
  "cloud-services": "សេវាកម្ម Cloud",
  "system-resources": "ធនធានប្រព័ន្ធ",
  "gpu-workers": "GPU Workers",
  "worker-monitoring": "ត្រួតពិនិត្យ Workers",
  "database-health": "សុខភាព Database",
  "storage-management": "គ្រប់គ្រង Storage",
  "security-overview": "ទិដ្ឋភាពសុវត្ថិភាព",
  "admin-sessions": "សម័យចូលប្រើ Admin",
  "login-mfa": "ការចូលប្រើ និង MFA",
  "admin-audit-logs": "កំណត់ត្រាសវនកម្ម Admin",
  "system-health-checks": "ការពិនិត្យសុខភាពប្រព័ន្ធ",
  "engine-health": "សុខភាពម៉ាស៊ីន AI",
  "settings-overview": "ទិដ្ឋភាពការកំណត់",
  "general-settings": "ការកំណត់ទូទៅ",
  "database-backups": "បម្រុងទុក Database",
  "recovery-history": "ប្រវត្តិស្តារប្រព័ន្ធ",
};

export function getAdminGroupLabel(groupId: string, fallbackEn: string, isKm: boolean, customLabelKm?: string): string {
  if (!isKm) return fallbackEn;
  return customLabelKm || ADMIN_GROUP_KM_LABELS[groupId] || fallbackEn;
}

export function getAdminItemLabel(itemId: string, fallbackEn: string, isKm: boolean, customLabelKm?: string): string {
  if (!isKm) return fallbackEn;
  return customLabelKm || ADMIN_ITEM_KM_LABELS[itemId] || fallbackEn;
}

export function mergeJavaNavigationGroups(
  staticGroups: readonly AdminNavGroup[],
  apiGroups: readonly JavaNavGroupDto[]
): AdminNavGroup[] {
  const staticGroupMap = new Map(staticGroups.map((g) => [g.id, g]));
  const staticItemMap = new Map<string, AdminNavItem>();
  for (const g of staticGroups) {
    for (const item of g.items) {
      staticItemMap.set(item.id, item);
    }
  }

  return [...apiGroups]
    .filter((g) => g.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((g) => {
      const baseGroup = staticGroupMap.get(g.groupKey);
      const labelEn = g.translations?.en?.label || baseGroup?.label || g.groupKey;
      const labelKm = g.translations?.km?.label || ADMIN_GROUP_KM_LABELS[g.groupKey];
      const items: AdminNavItem[] = [...(g.items || [])]
        .filter((i) => i.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((i) => {
          const baseItem = staticItemMap.get(i.itemKey);
          return {
            id: i.itemKey,
            label: i.translations?.en?.label || baseItem?.label || i.itemKey,
            labelKm: i.translations?.km?.label || ADMIN_ITEM_KM_LABELS[i.itemKey],
            href: i.route,
            description: i.translations?.en?.description || baseItem?.description || "",
            descriptionKm: i.translations?.km?.description || "",
            requiredPermission: i.requiredPermission,
            sortOrder: i.sortOrder,
            parentId: i.parentId,
          };
        });
      return {
        id: g.groupKey,
        label: labelEn,
        labelKm,
        icon: (baseGroup?.icon || "executive-dashboard") as AdminGroupIconKey,
        domain: baseGroup?.domain || "admin-console",
        sortOrder: g.sortOrder,
        items,
      };
    })
    .filter((g) => g.items.length > 0);
}
