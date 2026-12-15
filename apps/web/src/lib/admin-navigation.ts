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
 * Canonical 15-Group Enterprise Admin Main Menu.
 * Consolidates redundant pages into clean tabbed workspaces while preserving legacy routes.
 */
export const ADMIN_SIDEBAR_GROUPS: readonly AdminNavGroup[] = [
  {
    id: "executive-dashboard",
    label: "Dashboard & Telemetry",
    labelKm: "ផ្ទាំងគ្រប់គ្រង និង Telemetry",
    icon: "executive-dashboard",
    domain: "admin-console",
    items: [
      { id: "overview", label: "Overview", labelKm: "ទិដ្ឋភាពទូទៅ", href: "/dashboard", description: "Live KPIs, active jobs, API/DB/GPU status." },
      { id: "system-statistics", label: "System & Server Status", labelKm: "ស្ថានភាពប្រព័ន្ធ និង Server", href: "/dashboard/system-statistics", description: "Tabs: System Stats | Server Status | AI Service Status." },
      { id: "recent-activities", label: "Recent Activities", labelKm: "សកម្មភាពថ្មីៗ", href: "/dashboard/recent-activities", description: "Live admin and system events." },
    ],
  },
  {
    id: "user-management",
    label: "Users & Customers",
    labelKm: "អ្នកប្រើប្រាស់ និងអតិថិជន",
    icon: "user-management",
    domain: "admin-console",
    items: [
      { id: "all-users", label: "User Directory", labelKm: "បញ្ជីអ្នកប្រើប្រាស់", href: "/users", description: "Tabs: All Users | Pending Approvals | Verified | Suspended." },
      { id: "user-profiles", label: "User Profiles & Accounts", labelKm: "ប្រវត្តិរូប និងគណនី", href: "/users/profiles", description: "Inspect profile, credit balance, and account lifecycle." },
      { id: "user-sessions", label: "Devices & Sessions", labelKm: "ឧបករណ៍ និងសម័យចូលប្រើ", href: "/users/sessions", description: "Active sessions and force revoke." },
    ],
  },
  {
    id: "admin-rbac",
    label: "Admin & RBAC",
    labelKm: "គ្រប់គ្រង Admin និង RBAC",
    icon: "admin-rbac",
    domain: "admin-console",
    items: [
      { id: "all-admins", label: "Admin Directory", labelKm: "បញ្ជី Admin", href: "/admin-management", description: "Tabs: Admin List | Create Admin | Account Status." },
      { id: "admin-roles", label: "Roles & Permissions", labelKm: "តួនាទី និងសិទ្ធិ", href: "/admin-management/roles", description: "Tabs: Roles | Permissions | Admin Teams." },
      { id: "admin-activity-logs", label: "Admin Activity Logs", labelKm: "កំណត់ត្រាសកម្មភាព Admin", href: "/admin-management/activity-logs", description: "Immutable RBAC audit log." },
    ],
  },
  {
    id: "website-content",
    label: "Website Control",
    labelKm: "គ្រប់គ្រងវេបសាយ",
    icon: "website-content",
    domain: "website",
    items: [
      { id: "general-settings", label: "General & Localization", labelKm: "ការកំណត់ទូទៅ និងភាសា", href: "/admin/settings/general", description: "Tabs: General | Language (KM/EN) | Maintenance Mode." },
      { id: "social-login-providers", label: "Social Login Providers", labelKm: "ការចូលប្រើតាមបណ្ដាញសង្គម", href: "/admin-management/social-login", description: "Toggle/configure Google, Apple, Facebook, Discord OAuth." },
      { id: "announcements", label: "Announcements & Notices", labelKm: "សេចក្ដីជូនដំណឹង", href: "/admin/support/announcements", description: "Website and Studio banners." },
    ],
  },
  {
    id: "studio-features",
    label: "Studio Control",
    labelKm: "គ្រប់គ្រង Studio",
    icon: "studio-features",
    domain: "studio",
    items: [
      { id: "studio-management-overview", label: "Studio Overview & Navigation", labelKm: "ទិដ្ឋភាព និងម៉ឺនុយ Studio", href: "/admin/studio-management", description: "Tabs: Overview | Menu Management." },
      { id: "studio-production-overview", label: "Studio Production Tools", labelKm: "ឧបករណ៍ផលិតកម្ម Studio", href: "/admin/studio-production", description: "Enable/disable Voice Conversion, Vocal Separation, Instrumental, Remix, Enhancer." },
      { id: "feature-flags", label: "Feature Flags", labelKm: "បើក/បិទមុខងារប្រព័ន្ធ", href: "/admin/settings/feature-flags", description: "Safe feature toggles." },
    ],
  },
  {
    id: "voice-conversion",
    label: "Khmer Voices & Models",
    labelKm: "សំឡេងខ្មែរ និង Models",
    icon: "voice-conversion",
    domain: "studio",
    items: [
      { id: "voice-models", label: "Khmer Voice Models", labelKm: "ម៉ូដែលសំឡេងខ្មែរ", href: "/admin/music-ops/voices", description: "Protected heritage voices (Keo Sarath, Pen Ran, Sinn Sisamouth, In Yeng)." },
      { id: "ai-models", label: "AI Model Registry", labelKm: "បញ្ជី AI Models", href: "/ai-models", description: "Tabs: Model List | Register | Versions | Configuration | Testing | Licensing." },
    ],
  },
  {
    id: "ai-governance",
    label: "AI Governance & Quality",
    labelKm: "អភិបាលកិច្ច និងគុណភាព AI",
    icon: "ai-governance",
    domain: "studio",
    items: [
      { id: "ai-governance", label: "AI Governance", labelKm: "អភិបាលកិច្ច AI", href: "/ai-governance", description: "Tabs: Overview | Policies & Guardrails | Evaluations | Output Quality | Monitoring." },
      { id: "khmer-benchmark", label: "Khmer Audio Benchmark", labelKm: "ការវាយតម្លៃសំឡេងខ្មែរ", href: "/admin/music-engines/khmer-benchmark", description: "Tabs: Khmer Benchmark | Engine Testing." },
    ],
  },
  {
    id: "music-ops",
    label: "Music Operations",
    labelKm: "ប្រតិបត្តិការតន្ត្រី",
    icon: "music-ops",
    domain: "studio",
    items: [
      { id: "music-ops-overview", label: "Jobs & Queue", labelKm: "ការងារ និងជួររង់ចាំ", href: "/admin/music-ops/jobs", description: "Tabs: Ops Overview | Active & Completed Jobs | Generation Queue | Failed Jobs." },
      { id: "audio-processing-jobs", label: "Audio Processing Pipeline", labelKm: "ដំណើរការកែសម្រួលសំឡេង", href: "/admin/music-ops/audio-processing", description: "DSP & separation job status." },
    ],
  },
  {
    id: "music-library",
    label: "Music Library & Rights",
    labelKm: "បណ្ណាល័យ និងសិទ្ធិ",
    icon: "music-library",
    domain: "studio",
    items: [
      { id: "library-management", label: "Music Library", labelKm: "បណ្ណាល័យតន្ត្រី", href: "/admin/library-management", description: "Tabs: Library Management | Music Catalog." },
      { id: "copyright-takedown-review", label: "Copyright & Moderation", labelKm: "សិទ្ធិអ្នកនិពន្ធ និងការត្រួតពិនិត្យ", href: "/admin/copyright", description: "Tabs: Copyright Takedown Review | Content Moderation." },
    ],
  },
  {
    id: "credits-usage",
    label: "Credits & Usage",
    labelKm: "ក្រេឌីត និងការប្រើប្រាស់",
    icon: "credits-usage",
    domain: "website",
    items: [
      { id: "credit-management", label: "Credit Management", labelKm: "គ្រប់គ្រងក្រេឌីត", href: "/admin/credit-management", description: "Customer credit balances, manual grants, Personal-use Studio mode." },
      { id: "credit-packages", label: "Credit Packages & AI Costs", labelKm: "កញ្ចប់ក្រេឌីត និងថ្លៃ AI", href: "/admin/subscriptions/credit-packages", description: "Tabs: Credit Packages | AI Usage & Costs." },
    ],
  },
  {
    id: "plans-subscriptions",
    label: "Plans & Billing",
    labelKm: "គម្រោង និងវិក្កយបត្រ",
    icon: "plans-subscriptions",
    domain: "website",
    items: [
      { id: "subscriptions-overview", label: "Subscriptions & Plans", labelKm: "គម្រោង និងការជាវ", href: "/admin/subscriptions", description: "Tabs: Overview | Plans & Pricing | Active Subscriptions | Promotions & Coupons." },
    ],
  },
  {
    id: "analytics-bi",
    label: "Analytics & Reports",
    labelKm: "វិភាគ និងរបាយការណ៍",
    icon: "analytics-bi",
    domain: "website",
    items: [
      { id: "platform-analytics", label: "Platform Analytics", labelKm: "វិភាគប្រព័ន្ធសរុប", href: "/admin/analytics/platform", description: "Tabs: Platform | Users | Music | Revenue | Export Reports (JSON/CSV)." },
    ],
  },
  {
    id: "support-feedback",
    label: "Support & Community",
    labelKm: "ជំនួយ និងសហគមន៍",
    icon: "support-feedback",
    domain: "website",
    items: [
      { id: "support-tickets", label: "Support Center", labelKm: "មជ្ឈមណ្ឌលជំនួយ", href: "/admin/support/tickets", description: "Tabs: Support Tickets | User Reports | Community Moderation." },
    ],
  },
  {
    id: "gpu-compute",
    label: "GPU & AI Infra",
    labelKm: "GPU និង AI Infra",
    icon: "gpu-compute",
    domain: "owner-only",
    items: [
      { id: "gpu-workers", label: "GPU Workers & Compute", labelKm: "GPU Workers និង Compute", href: "/admin/infrastructure/gpu-workers", description: "Live GPU worker status, Test /health & /ready, Worker Monitoring." },
      { id: "ai-providers-overview", label: "AI Providers & Engines", labelKm: "AI Providers និង Engines", href: "/admin/ai-providers", description: "Tabs: AI Providers | Assistant Providers | Music Engines." },
      { id: "infra-overview", label: "Cluster Infrastructure", labelKm: "ហេដ្ឋារចនាសម្ព័ន្ធ Cluster", href: "/admin/infrastructure", description: "Tabs: Overview | Cloud Services | System Resources | Database Health | Storage." },
    ],
  },
  {
    id: "system-config-dr",
    label: "Vault, Security & DR",
    labelKm: "Vault, សុវត្ថិភាព និង DR",
    icon: "system-config-dr",
    domain: "owner-only",
    items: [
      { id: "integrations-webhooks", label: "Integrations Vault", labelKm: "Integrations Vault", href: "/admin/settings/integrations", description: "Single source of truth for GPU Worker URL, Cloudflare R2, OAuth, SMTP, Payment." },
      { id: "security-overview", label: "Security & Compliance", labelKm: "សុវត្ថិភាព និងអនុលោមភាព", href: "/admin/security/overview", description: "Tabs: Security Overview | Login & MFA | API Keys & Secrets | Admin Sessions | Audit Logs." },
      { id: "system-health-checks", label: "Backups & Recovery", labelKm: "ការបម្រុងទុក និងស្ដារប្រព័ន្ធ", href: "/admin/backups/health-checks", description: "Tabs: System Health Checks | Database Backups | Recovery History." },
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
  const aliasMap: Record<string, string> = {
    "/admin": "/dashboard",
    "/admin/dashboard": "/dashboard",
    "/admin/dashboard/system-overview": "/dashboard/system-statistics",
    "/dashboard/user-activity": "/dashboard/system-statistics",
    "/dashboard/ai-service-status": "/dashboard/system-statistics",
    "/dashboard/server-status": "/dashboard/system-statistics",
    "/users/pending-approvals": "/users",
    "/users/accounts": "/users/profiles",
    "/users/verified": "/users",
    "/users/suspended": "/users",
    "/users/activity": "/users/profiles",
    "/admin-management/create": "/admin-management",
    "/admin-management/permissions": "/admin-management/roles",
    "/admin-management/teams": "/admin-management/roles",
    "/admin-management/account-status": "/admin-management",
    "/admin/settings": "/admin/settings/general",
    "/admin/settings/language": "/admin/settings/general",
    "/admin/studio-production/vocal-separation": "/admin/studio-production",
    "/admin/studio-production/instrumental": "/admin/studio-production",
    "/admin/studio-production/remix": "/admin/studio-production",
    "/admin/studio-production/enhancer": "/admin/studio-production",
    "/ai-models/register": "/ai-models",
    "/ai-models/versions": "/ai-models",
    "/ai-models/configuration": "/ai-models",
    "/ai-models/testing": "/ai-models",
    "/ai-models/performance": "/ai-models",
    "/ai-models/licensing": "/ai-models",
    "/ai-governance/policies-guardrails": "/ai-governance",
    "/ai-governance/evaluations": "/ai-governance",
    "/ai-governance/output-quality": "/ai-governance",
    "/ai-governance/monitoring": "/ai-governance",
    "/ai-governance/audit-logs": "/ai-governance",
    "/admin/music-engines": "/admin/ai-providers",
    "/admin/music-engines/capabilities": "/admin/ai-providers",
    "/admin/music-engines/configuration": "/admin/ai-providers",
    "/admin/music-engines/testing": "/admin/music-engines/khmer-benchmark",
    "/admin/music-engines/health": "/admin/infrastructure/gpu-workers",
    "/admin/music-ops": "/admin/music-ops/jobs",
    "/admin/music-ops/queue": "/admin/music-ops/jobs",
    "/admin/music-ops/failed": "/admin/music-ops/jobs",
    "/admin/library": "/admin/library-management",
    "/admin/copyright-review": "/admin/copyright",
    "/admin/billing/ai-costs": "/admin/subscriptions/credit-packages",
    "/admin/subscriptions/plans": "/admin/subscriptions",
    "/admin/subscriptions/manage": "/admin/subscriptions",
    "/admin/subscriptions/promotions": "/admin/subscriptions",
    "/admin/analytics/users": "/admin/analytics/platform",
    "/admin/analytics/music": "/admin/analytics/platform",
    "/admin/analytics/revenue": "/admin/analytics/platform",
    "/admin/analytics/exports": "/admin/analytics/platform",
    "/admin/support/reports": "/admin/support/tickets",
    "/admin/support/community": "/admin/support/tickets",
    "/admin/infrastructure/workers": "/admin/infrastructure/gpu-workers",
    "/admin/ai-providers/assistant": "/admin/ai-providers",
    "/admin/ai-providers/engines": "/admin/ai-providers",
    "/admin/infrastructure/cloud": "/admin/infrastructure",
    "/admin/infrastructure/resources": "/admin/infrastructure",
    "/admin/infrastructure/database": "/admin/infrastructure",
    "/admin/infrastructure/storage": "/admin/infrastructure",
    "/admin/security/mfa": "/admin/security/overview",
    "/admin/security/api-keys": "/admin/security/overview",
    "/admin/security/sessions": "/admin/security/overview",
    "/admin/security/audit-logs": "/admin/security/overview",
    "/admin/backups/database": "/admin/backups/health-checks",
    "/admin/backups/recovery-history": "/admin/backups/health-checks",
  };
  const normalized = aliasMap[clean] || clean;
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

  const merged = [...apiGroups]
    .filter((g) => g.isActive && staticGroupMap.has(g.groupKey))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((g) => {
      const baseGroup = staticGroupMap.get(g.groupKey);
      const labelEn = g.translations?.en?.label || baseGroup?.label || g.groupKey;
      const labelKm = g.translations?.km?.label || baseGroup?.labelKm || ADMIN_GROUP_KM_LABELS[g.groupKey];
      const items: AdminNavItem[] = [...(g.items || [])]
        .filter((i) => i.isActive && staticItemMap.has(i.itemKey))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((i) => {
          const baseItem = staticItemMap.get(i.itemKey);
          return {
            id: i.itemKey,
            label: i.translations?.en?.label || baseItem?.label || i.itemKey,
            labelKm: i.translations?.km?.label || baseItem?.labelKm || ADMIN_ITEM_KM_LABELS[i.itemKey],
            href: baseItem?.href || i.route,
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
  return merged.length === staticGroups.length ? merged : [...staticGroups];
}
