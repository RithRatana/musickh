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
  { id: "admin-console", label: "Overview", labelKm: "ទិដ្ឋភាពទូទៅ" },
  { id: "studio", label: "Studio & AI", labelKm: "ស្ទូឌីយោ & AI" },
  { id: "website", label: "Business", labelKm: "អាជីវកម្ម" },
  { id: "owner-only", label: "System", labelKm: "ប្រព័ន្ធ", superAdminOnly: true },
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
    label: "Dashboard",
    labelKm: "ផ្ទាំងគ្រប់គ្រង",
    icon: "executive-dashboard",
    domain: "admin-console",
    items: [
      { id: "overview", label: "Overview", labelKm: "ទិដ្ឋភាពទូទៅ", href: "/dashboard", description: "Live KPIs, active jobs, API/DB/GPU status." },
      { id: "system-statistics", label: "Server Status", labelKm: "ស្ថានភាពម៉ាស៊ីនមេ", href: "/dashboard/system-statistics", description: "Tabs: System Stats | Server Status | AI Service Status." },
      { id: "recent-activities", label: "Activity Log", labelKm: "សកម្មភាពថ្មីៗ", href: "/dashboard/recent-activities", description: "Live admin and system events." },
    ],
  },
  {
    id: "user-management",
    label: "Users",
    labelKm: "អ្នកប្រើប្រាស់",
    icon: "user-management",
    domain: "admin-console",
    items: [
      { id: "all-users", label: "All Users", labelKm: "បញ្ជីអ្នកប្រើ", href: "/users", description: "Tabs: All Users | Pending Approvals | Verified | Suspended." },
      { id: "user-profiles", label: "User Profiles", labelKm: "ប្រវត្តិរូប", href: "/users/profiles", description: "Inspect profile, credit balance, and account lifecycle." },
      { id: "user-sessions", label: "Active Sessions", labelKm: "សម័យចូលប្រើ", href: "/users/sessions", description: "Active sessions and force revoke." },
    ],
  },
  {
    id: "admin-rbac",
    label: "Admins & Roles",
    labelKm: "អ្នកគ្រប់គ្រង & តួនាទី",
    icon: "admin-rbac",
    domain: "admin-console",
    items: [
      { id: "all-admins", label: "Admins", labelKm: "អ្នកគ្រប់គ្រង", href: "/admin-management", description: "Tabs: Admin List | Create Admin | Account Status." },
      { id: "admin-roles", label: "Roles & Permissions", labelKm: "តួនាទី & សិទ្ធិ", href: "/admin-management/roles", description: "Tabs: Roles | Permissions | Admin Teams." },
      { id: "admin-activity-logs", label: "Audit Logs", labelKm: "កំណត់ត្រាសកម្មភាព", href: "/admin-management/activity-logs", description: "Immutable RBAC audit log." },
    ],
  },
  {
    id: "website-content",
    label: "Website",
    labelKm: "វេបសាយ",
    icon: "website-content",
    domain: "website",
    items: [
      { id: "website-general", label: "General & Branding", labelKm: "ទូទៅ & ម៉ាកយីហោ", href: "/settings/general", description: "Site name, branding, support and social links." },
      { id: "website-homepage", label: "Homepage & Content", labelKm: "ទំព័រដើម & មាតិកា", href: "/settings/homepage", description: "Homepage hero, CTA and section visibility." },
      { id: "website-seo", label: "SEO & Analytics", labelKm: "SEO & វិភាគ", href: "/settings/seo", description: "Metadata, OG image, analytics and indexing." },
      { id: "website-localization", label: "Localization", labelKm: "ភាសា & តំបន់", href: "/settings/localization", description: "Languages, timezone and currency." },
      { id: "social-login-providers", label: "Social Login", labelKm: "ចូលប្រើសង្គម", href: "/admin-management/social-login", description: "Google, Apple, Facebook and Discord OAuth." },
      { id: "announcements", label: "Announcements", labelKm: "សេចក្ដីជូនដំណឹង", href: "/support/announcements", description: "Website and Studio banners." },
      { id: "website-maintenance", label: "Maintenance & Access", labelKm: "ថែទាំ & ការចូលប្រើ", href: "/settings/maintenance", description: "Maintenance, registration and guest preview." },
    ],
  },
  {
    id: "studio-features",
    label: "Studio",
    labelKm: "ស្ទូឌីយោ",
    icon: "studio-features",
    domain: "studio",
    items: [
      { id: "studio-overview", label: "Overview", labelKm: "ទិដ្ឋភាពទូទៅ", href: "/studio-management", description: "Studio management overview." },
      { id: "studio-tools", label: "Studio Tools", labelKm: "ឧបករណ៍ផលិតកម្ម", href: "/studio-production-tools", description: "Configure all CREATE and AUDIO TOOLS." },
      { id: "studio-navigation", label: "Navigation", labelKm: "រៀបចំម៉ឺនុយ", href: "/studio-management/navigation", description: "Configure Studio sidebar navigation." },
      { id: "studio-ai-routing", label: "AI Routing", labelKm: "ភ្ជាប់ AI Provider", href: "/ai-providers", description: "Route Studio tools to AI providers." },
      { id: "studio-presets", label: "Presets & Templates", labelKm: "គំរូ & ទម្រង់", href: "/studio-management/presets", description: "Manage Khmer music styles, genres, BPM ranges and lyrics prompts." },
      { id: "studio-banners", label: "Banners & Notices", labelKm: "សារជូនដំណឹង", href: "/support/announcements", description: "Manage banners and notices." },
    ],
  },
  {
    id: "voice-conversion",
    label: "Voices & Models",
    labelKm: "សំឡេង & ម៉ូដែល",
    icon: "voice-conversion",
    domain: "studio",
    items: [
      { id: "voice-models", label: "Voice Models", labelKm: "ម៉ូដែលសំឡេង", href: "/music-ops/voices", description: "Manage voice models and authorized voice assets." },
      { id: "model-registry", label: "Model Registry", labelKm: "បញ្ជីម៉ូដែល AI", href: "/ai-models", description: "Registered AI models." },
      { id: "register-model", label: "Register Model", labelKm: "ចុះឈ្មោះម៉ូដែល", href: "/ai-models/register", description: "Register a new AI model." },
      { id: "voice-testing", label: "Voice Testing", labelKm: "តេស្តសំឡេង & គុណភាព", href: "/ai-models/testing", description: "Test voice models and quality." },
      { id: "consent-licensing", label: "Consent & Licensing", labelKm: "សិទ្ធិ & អាជ្ញាប័ណ្ណ", href: "/ai-models/licensing", description: "Consent and licensing management." },
    ],
  },
  {
    id: "ai-governance",
    label: "AI Governance",
    labelKm: "គោលការណ៍ AI",
    icon: "ai-governance",
    domain: "studio",
    items: [
      { id: "ai-governance", label: "Policies & Quality", labelKm: "គោលការណ៍ & គុណភាព", href: "/ai-governance", description: "Tabs: Overview | Policies & Guardrails | Evaluations | Output Quality | Monitoring." },
      { id: "khmer-benchmark", label: "Khmer Benchmark", labelKm: "តេស្តសំឡេងខ្មែរ", href: "/music-engines/khmer-benchmark", description: "Tabs: Khmer Benchmark | Engine Testing." },
    ],
  },
  {
    id: "music-ops",
    label: "Jobs & Queue",
    labelKm: "ការងារ & ជួរ",
    icon: "music-ops",
    domain: "studio",
    items: [
      { id: "music-ops-overview", label: "Generation Queue", labelKm: "ជួរផលិតកម្ម", href: "/music-ops/jobs", description: "Tabs: Ops Overview | Active & Completed Jobs | Generation Queue | Failed Jobs." },
      { id: "audio-processing-jobs", label: "Audio Pipeline", labelKm: "បំពង់អូឌីយ៉ូ", href: "/music-ops/audio-processing", description: "DSP & separation job status." },
    ],
  },
  {
    id: "music-library",
    label: "Library & Rights",
    labelKm: "បណ្ណាល័យ & សិទ្ធិ",
    icon: "music-library",
    domain: "studio",
    items: [
      { id: "library-management", label: "Music Library", labelKm: "បណ្ណាល័យតន្ត្រី", href: "/library-management", description: "Tabs: Library Management | Music Catalog." },
      { id: "copyright-takedown-review", label: "Copyright", labelKm: "រក្សាសិទ្ធិ", href: "/copyright", description: "Tabs: Copyright Takedown Review | Content Moderation." },
    ],
  },
  {
    id: "credits-usage",
    label: "Credits",
    labelKm: "ក្រេឌីត",
    icon: "credits-usage",
    domain: "website",
    items: [
      { id: "credit-management", label: "Balances", labelKm: "សមតុល្យ", href: "/credit-management", description: "Customer credit balances, manual grants, Personal-use Studio mode." },
      { id: "credit-packages", label: "Packages & Costs", labelKm: "កញ្ចប់ & ថ្លៃ AI", href: "/subscriptions/credit-packages", description: "Tabs: Credit Packages | AI Usage & Costs." },
    ],
  },
  {
    id: "plans-subscriptions",
    label: "Billing & Plans",
    labelKm: "គម្រោង & វិក្កយបត្រ",
    icon: "plans-subscriptions",
    domain: "website",
    items: [
      { id: "subscriptions-overview", label: "Subscriptions", labelKm: "ការជាវ", href: "/subscriptions", description: "Tabs: Overview | Plans & Pricing | Active Subscriptions | Promotions & Coupons." },
    ],
  },
  {
    id: "analytics-bi",
    label: "Analytics",
    labelKm: "វិភាគទិន្នន័យ",
    icon: "analytics-bi",
    domain: "website",
    items: [
      { id: "platform-analytics", label: "Platform Reports", labelKm: "របាយការណ៍", href: "/analytics/platform", description: "Tabs: Platform | Users | Music | Revenue | Export Reports (JSON/CSV)." },
    ],
  },
  {
    id: "support-feedback",
    label: "Support",
    labelKm: "ជំនួយ",
    icon: "support-feedback",
    domain: "website",
    items: [
      { id: "support-tickets", label: "Tickets", labelKm: "សំណើ", href: "/support/tickets", description: "Tabs: Support Tickets | User Reports | Community Moderation." },
    ],
  },
  {
    id: "gpu-compute",
    label: "AI & Compute",
    labelKm: "AI & ម៉ាស៊ីនគណនា",
    icon: "gpu-compute",
    domain: "owner-only",
    items: [
      { id: "gpu-workers", label: "GPU Workers", labelKm: "ម៉ាស៊ីន GPU", href: "/infrastructure/gpu-workers", description: "Live GPU worker status, Test /health & /ready, Worker Monitoring." },
      { id: "ai-providers-overview", label: "AI Providers", labelKm: "អ្នកផ្ដល់ AI", href: "/ai-providers", description: "Tabs: AI Providers | Assistant Providers | Music Engines." },
      { id: "infra-overview", label: "System Status", labelKm: "ស្ថានភាពប្រព័ន្ធ", href: "/infrastructure", description: "Tabs: Overview | Cloud Services | System Resources | Database Health | Storage." },
    ],
  },
  {
    id: "system-config-dr",
    label: "System & Security",
    labelKm: "ប្រព័ន្ធ & សុវត្ថិភាព",
    icon: "system-config-dr",
    domain: "owner-only",
    items: [
      { id: "integrations-webhooks", label: "Integrations", labelKm: "ការភ្ជាប់", href: "/settings/integrations", description: "Single source of truth for GPU Worker URL, Cloudflare R2, OAuth, SMTP, Payment." },
      { id: "feature-flags", label: "Feature Flags", labelKm: "បើក/បិទមុខងារប្រព័ន្ធ", href: "/settings/feature-flags", description: "Global non-tool feature flags." },
      { id: "security-overview", label: "Security", labelKm: "សុវត្ថិភាព", href: "/security/overview", description: "Tabs: Security Overview | Login & MFA | API Keys & Secrets | Admin Sessions | Audit Logs." },
      { id: "system-health-checks", label: "Backups", labelKm: "ការបម្រុងទុក", href: "/backups/health-checks", description: "Tabs: System Health Checks | Database Backups | Recovery History." },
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
    "/admin/studio-production/vocal-separation": "/studio-production-tools",
    "/admin/studio-production/instrumental": "/studio-production-tools",
    "/admin/studio-production/remix": "/studio-production-tools",
    "/admin/studio-production/enhancer": "/studio-production-tools",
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
  "executive-dashboard": "ផ្ទាំងគ្រប់គ្រង",
  "user-management": "អ្នកប្រើប្រាស់",
  "admin-rbac": "អ្នកគ្រប់គ្រង & តួនាទី",
  "ai-governance": "គោលការណ៍ AI",
  "ai-model-registry": "គ្រប់គ្រងបញ្ជី AI Models",
  "ai-providers": "គ្រប់គ្រង AI Providers និង API",
  "music-generation": "គ្រប់គ្រងការបង្កើតបទចម្រៀង",
  "voice-conversion": "សំឡេង & ម៉ូដែល",
  "vocal-separation": "គ្រប់គ្រងការបំបែកសំឡេងច្រៀង",
  "instrumental-generation": "គ្រប់គ្រងការបង្កើតភ្លេង",
  "remix-extension": "គ្រប់គ្រងការ Remix និងបន្តបទចម្រៀង",
  "mixing-mastering": "គ្រប់គ្រងការលាយ និង Mastering សំឡេង",
  "audio-processing": "គ្រប់គ្រងការដំណើរការ និង Effect សំឡេង",
  "audio-quality": "ត្រួតពិនិត្យគុណភាពសំឡេង",
  "music-ops": "ការងារ & ជួរ",
  "studio-features": "ស្ទូឌីយោ",
  "music-library": "បណ្ណាល័យ & សិទ្ធិ",
  "copyright-licensing": "គ្រប់គ្រងសិទ្ធិអ្នកនិពន្ធ និងអាជ្ញាបណ្ណ",
  "credits-usage": "ក្រេឌីត",
  "plans-subscriptions": "គម្រោង & វិក្កយបត្រ",
  "analytics-bi": "វិភាគទិន្នន័យ",
  "support-feedback": "ជំនួយ",
  "website-content": "វេបសាយ",
  "developer-api": "គ្រប់គ្រង Developer Platform និង API",
  infrastructure: "គ្រប់គ្រង Infrastructure និង Server",
  "gpu-compute": "AI & ម៉ាស៊ីនគណនា",
  "database-storage": "គ្រប់គ្រង Database និង Storage",
  "security-compliance": "មជ្ឈមណ្ឌលសុវត្ថិភាព និង Compliance",
  "monitoring-incidents": "ត្រួតពិនិត្យប្រព័ន្ធ និង Incident",
  "system-config-dr": "ប្រព័ន្ធ & សុវត្ថិភាព",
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
      const labelEn = baseGroup?.label || g.translations?.en?.label || g.groupKey;
      const labelKm = baseGroup?.labelKm || g.translations?.km?.label || ADMIN_GROUP_KM_LABELS[g.groupKey];
      const items: AdminNavItem[] = [...(g.items || [])]
        .filter((i) => i.isActive && staticItemMap.has(i.itemKey))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((i) => {
          const baseItem = staticItemMap.get(i.itemKey);
          return {
            id: i.itemKey,
            label: baseItem?.label || i.translations?.en?.label || i.itemKey,
            labelKm: baseItem?.labelKm || i.translations?.km?.label || ADMIN_ITEM_KM_LABELS[i.itemKey],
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
