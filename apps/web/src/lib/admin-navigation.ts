/**
 * Canonical 16-Group / 118-Submenu English-Only Navigation Registry
 * for the MusicKH AI Enterprise Admin Console.
 */

export type AdminGroupIconKey =
  | "dashboard"
  | "admin-accounts"
  | "user-management"
  | "library-management"
  | "subscriptions"
  | "ai-management"
  | "music-engines"
  | "music-ops"
  | "credit-management"
  | "dashboard-tools"
  | "infrastructure"
  | "finance"
  | "analytics"
  | "security"
  | "support"
  | "settings"
  | "backups"
  | "my-account";

export interface AdminNavItem {
  id: string;
  label: string;
  href: string;
  description: string;
  superAdminOnly?: boolean;
}

export type AdminNavDomain = "website" | "studio" | "admin-console" | "owner-only";

export interface AdminNavDomainMeta {
  id: AdminNavDomain;
  labelEn: string;
  labelKm: string;
  shortEn: string;
  shortKm: string;
  descriptionEn: string;
  descriptionKm: string;
  superAdminOnly?: boolean;
}

export const ADMIN_NAV_DOMAINS: readonly AdminNavDomainMeta[] = [
  {
    id: "admin-console",
    labelEn: "Command Center",
    labelKm: "មជ្ឈមណ្ឌលបញ្ជា",
    shortEn: "Overview",
    shortKm: "ទិដ្ឋភាព",
    descriptionEn: "Real-time platform overview, live operational alerts, and analytics",
    descriptionKm: "ផ្ទាំងគ្រប់គ្រងទូទៅ ការជូនដំណឹងផ្ទាល់ និងការវិភាគរបាយការណ៍",
  },
  {
    id: "studio",
    labelEn: "Music & AI Studio",
    labelKm: "ស្ទូឌីយោតន្ត្រី & AI",
    shortEn: "Studio",
    shortKm: "ស្ទូឌីយោ",
    descriptionEn: "Studio users, music library, voice & generation ops, AI engines, credits, and studio controls",
    descriptionKm: "អ្នកប្រើប្រាស់ បណ្ណាល័យតន្ត្រី សំឡេង & ការងារ AI ឧបករណ៍ផលិត ក្រេឌីត និងការគ្រប់គ្រង Studio",
  },
  {
    id: "website",
    labelEn: "Billing & Community",
    labelKm: "ចំណូល, គម្រោងជាវ & សហគមន៍",
    shortEn: "Billing",
    shortKm: "ចំណូល",
    descriptionEn: "Payments, revenue, subscription plans, announcements, and community moderation",
    descriptionKm: "ការទូទាត់ ចំណូល គម្រោងជាវ សេចក្ដីប្រកាស និងការគ្រប់គ្រងសហគមន៍",
  },
  {
    id: "owner-only",
    labelEn: "System & Security",
    labelKm: "ប្រព័ន្ធ និងសុវត្ថិភាព",
    shortEn: "System",
    shortKm: "ប្រព័ន្ធ",
    descriptionEn: "Admin accounts, Admin security, Infrastructure, Backups, and System Settings",
    descriptionKm: "គណនី Admin, សុវត្ថិភាព Admin, ហេដ្ឋារចនាសម្ព័ន្ធ, Backup និងការកំណត់ប្រព័ន្ធ",
    superAdminOnly: true,
  },
] as const;

export interface AdminNavGroup {
  id: string;
  label: string;
  icon: AdminGroupIconKey;
  domain?: AdminNavDomain;
  superAdminOnly?: boolean;
  items: readonly AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    id: "dashboard",
    label: "01 · Dashboard",
    icon: "dashboard",
    items: [
      { id: "overview", label: "Overview", href: "/admin", description: "Real-time platform telemetry, users, songs, jobs, and runtime health." },
      { id: "notifications-alerts", label: "Notifications & Alerts", href: "/admin/dashboard/notifications", description: "Live operational alerts, budget warnings, and failed job notifications." },
    ],
  },
  {
    id: "user-management",
    label: "User Management",
    icon: "user-management",
    items: [
      { id: "user-overview", label: "User Overview & Directory", href: "/admin/user-management", description: "Overview and directory of registered Studio customer accounts." },
      { id: "all-users", label: "Account Management", href: "/admin/user-management/all", description: "Search, create, suspend, reactivate, and manage customer accounts." },
      { id: "user-registration", label: "Registration Approval", href: "/admin/user-management/registration", description: "Review signup history and approve pending customer registrations." },
      { id: "user-verification", label: "Identity Verification", href: "/admin/user-management/verification", description: "Review and update customer identity verification status." },
      { id: "user-status", label: "Access & Account Status", href: "/admin/user-management/status", description: "Manage access, account status, restrictions, and suspension state." },
      { id: "user-sessions", label: "Login & Session Monitoring", href: "/admin/user-management/sessions", description: "Monitor active customer sessions and revoke unauthorized access." },
      { id: "user-activity", label: "User Activity & Audit Trail", href: "/admin/user-management/activity", description: "Review customer actions and immutable authentication activity." },
      { id: "user-security", label: "User Risk & Security", href: "/admin/user-management/security", description: "Review customer security posture, login risk, and active sessions." },
      { id: "user-reports", label: "User Reports & Insights", href: "/admin/user-management/reports", description: "Review customer reports and summarize account activity insights." },
    ],
  },
  {
    id: "admin-accounts",
    label: "03 · Admin & Access Management",
    icon: "admin-accounts",
    items: [
      { id: "admin-management", label: "Admin Management", href: "/admin/admin-accounts/all", description: "Admin accounts, invitations, lifecycle, and separation from customer identities." },
      { id: "admin-roles-permissions", label: "Roles & Permissions", href: "/admin/admin-accounts/roles", description: "Default-deny RBAC, permission grants, SoD, and maker-checker policy." },
      { id: "admin-auth-mfa", label: "Authentication & MFA", href: "/admin/admin-accounts/mfa", description: "Mandatory MFA, adaptive authentication, lockouts, and secure sign-in." },
      { id: "admin-privileged-access", label: "Privileged Access", href: "/admin/admin-accounts/privileged-access", description: "JIT access, temporary elevation, approvals, and dynamic revocation." },
      { id: "admin-access-sessions", label: "Access & Sessions", href: "/admin/admin-accounts/sessions", description: "Admin sessions, token hashes, expiry, revocation, and continuous evaluation." },
      { id: "admin-access-monitoring", label: "Access Monitoring", href: "/admin/admin-accounts/activity", description: "Risk signals, security events, incident correlation, and response actions." },
      { id: "admin-audit-compliance", label: "Audit & Compliance", href: "/admin/admin-accounts/audit-logs", description: "Immutable, cryptographically verifiable audit events and policy evidence." },
    ],
  },
  {
    id: "subscriptions",
    label: "04 · Subscriptions",
    icon: "subscriptions",
    items: [
      { id: "plans-pricing", label: "Plans & Pricing", href: "/admin/subscriptions/plans", description: "Configure subscription tiers, monthly credits, prices, and concurrency." },
      { id: "subscription-management", label: "Subscription Management", href: "/admin/subscriptions/manage", description: "Monitor active customer subscriptions and plan states." },
      { id: "subscription-history", label: "Subscription History", href: "/admin/subscriptions/history", description: "Historical subscription activations, upgrades, and cancellations." },
      { id: "credit-packages", label: "Credit Packages", href: "/admin/subscriptions/credit-packages", description: "Credit grant packs and customer credit ledger overview." },
      { id: "promotions-coupons", label: "Promotions & Coupons", href: "/admin/subscriptions/promotions", description: "Create and manage promotional campaigns and coupon codes." },
    ],
  },
  {
    id: "ai-management",
    label: "05 · AI Management",
    icon: "ai-management",
    items: [
      { id: "ai-agents", label: "AI Agent Management", href: "/admin/ai-management/agents", description: "Manage all 29 registered Music, Audio, Language, and Operations AI agents." },
      { id: "ai-assistant-providers", label: "AI Assistant Providers", href: "/admin/ai-management/providers", description: "Configure OpenAI, Gemini, Claude, Groq, DeepSeek, and OpenRouter (separate from Music Engines)." },
      { id: "ai-models", label: "AI Models", href: "/admin/ai-management/models", description: "Centralized LLM & multimodal model registry with capability validation." },
      { id: "agent-orchestrator", label: "Agent Orchestrator", href: "/admin/ai-management/orchestrator", description: "Inspect multi-agent execution runs, delegation traces, and statuses." },
      { id: "tools-skills", label: "Tools & Skills", href: "/admin/ai-management/tools", description: "Controlled AI tool registry with permission scopes and approval gates." },
      { id: "workflow-builder", label: "Workflow Builder", href: "/admin/ai-management/workflows", description: "Manage reusable multi-step AI workflows and approval checkpoints." },
      { id: "knowledge-memory", label: "Knowledge & Memory", href: "/admin/ai-management/knowledge", description: "Versioned internal platform knowledge sources isolated from user data." },
      { id: "ai-usage-costs", label: "AI Usage & Costs", href: "/admin/ai-management/usage-costs", description: "Real AI usage ledger, token/cost tracking, and budget utilization." },
    ],
  },
  {
    id: "music-engines",
    label: "06 · Music Engines",
    icon: "music-engines",
    items: [
      { id: "music-engine-mgmt", label: "Music Engine Management", href: "/admin/music-engines/management", description: "Manage AI MusicKH (Local), Google Lyria, Eleven Music, and Stability Audio with hard $10 cap." },
      { id: "engine-providers", label: "Engine Providers", href: "/admin/music-engines/providers", description: "External & local music engine credentials, endpoints, and Studio visibility controls." },
      { id: "engine-model-registry", label: "Model Registry", href: "/admin/music-engines/models", description: "Registered music generation models, max durations, and audio formats." },
      { id: "engine-configuration", label: "Engine Configuration", href: "/admin/music-engines/configuration", description: "Primary/fallback routing, credits per generation, and allowed plans." },
      { id: "engine-capabilities", label: "Engine Capabilities", href: "/admin/music-engines/capabilities", description: "Vocal, Male/Female, Instrumental, Lyrics, and Language capability matrix." },
      { id: "engine-testing", label: "Engine Testing", href: "/admin/music-engines/testing", description: "Non-paid connectivity verification and readiness checks for music engines." },
      { id: "engine-health", label: "Engine Health & Status", href: "/admin/music-engines/health", description: "Live engine status, error rates, latency, and last test timestamps." },
      { id: "khmer-benchmark", label: "Khmer Singing Benchmark", href: "/admin/music-engines/khmer-benchmark", description: "Curated Khmer singing evaluation dataset and human listening scorecard." },
    ],
  },
  {
    id: "music-ops",
    label: "07 · Music Operations",
    icon: "music-ops",
    items: [
      { id: "music-gen-jobs", label: "Music Generation Jobs", href: "/admin/music-ops/jobs", description: "Monitor, inspect, and cancel active music generation jobs." },
      { id: "generation-queue", label: "Generation Queue", href: "/admin/music-ops/queue", description: "Queued and processing music/conversion/separation jobs." },
      { id: "voice-vocal-mgmt", label: "Voice & Vocal Management", href: "/admin/music-ops/voices", description: "Authorized RVC voice models, licensing, and active/disabled controls." },
      { id: "audio-processing", label: "Audio Processing", href: "/admin/music-ops/audio-processing", description: "Vocal separation (Demucs) and FFmpeg audio DSP job history." },
      { id: "music-library", label: "Music Library", href: "/admin/music-ops/library", description: "Platform-wide generated tracks, storage files, and metadata." },
      { id: "music-moderation", label: "Music Moderation", href: "/admin/music-ops/moderation", description: "Review flagged audio content and resolve moderation reports." },
      { id: "failed-jobs", label: "Failed Jobs", href: "/admin/music-ops/failed-jobs", description: "Inspect failed AI jobs, error causes, and refund states." },
    ],
  },
  {
    id: "dashboard-tools",
    label: "08 · Studio Management",
    icon: "dashboard-tools",
    items: [
      { id: "studio-navigation-management", label: "Navigation Management", href: "/admin/studio-management/navigation", description: "Dynamically manage Studio menus, icons, EN/KH labels, drag-and-drop ordering, statuses, visibility, preview, and publishing." },
      { id: "tools-management", label: "Tools Management", href: "/admin/dashboard-tools/management", description: "Enable, disable, and inspect all 10 official MusicKH AI Studio tools." },
      { id: "feature-controls", label: "Feature Controls", href: "/admin/dashboard-tools/features", description: "Platform feature flags controlling Studio and tool rollout." },
      { id: "tool-configuration", label: "Tool Configuration", href: "/admin/dashboard-tools/configuration", description: "Per-tool runtime parameters, credit costs, and availability guards." },
      { id: "tool-usage-analytics", label: "Tool Usage Analytics", href: "/admin/dashboard-tools/analytics", description: "Real job volume and breakdown across the 10 official tools." },
    ],
  },
  {
    id: "infrastructure",
    label: "09 · Infrastructure",
    icon: "infrastructure",
    items: [
      { id: "gpu-workers", label: "GPU Workers", href: "/admin/infrastructure/gpu-workers", description: "Register and manage RunPod / self-hosted GPU inference workers." },
      { id: "worker-monitoring", label: "Worker Monitoring", href: "/admin/infrastructure/worker-monitoring", description: "Real-time GPU worker heartbeats, concurrency, and health." },
      { id: "infra-job-queue", label: "Job Queue", href: "/admin/infrastructure/job-queue", description: "Redis RQ / Cloudflare Queue health and job backlog inspection." },
      { id: "storage-management", label: "Storage Management", href: "/admin/infrastructure/storage", description: "Local / Cloudflare R2 object storage usage and file cleanup." },
      { id: "database-health", label: "Database Health", href: "/admin/infrastructure/database-health", description: "Live PostgreSQL connectivity, Alembic revision, and table counts." },
      { id: "cloud-services", label: "Cloud Services", href: "/admin/infrastructure/cloud-services", description: "Honest configuration status of Neon, R2, RunPod, Redis, and OAuth." },
      { id: "system-resources", label: "System Resources", href: "/admin/infrastructure/system-resources", description: "Host CPU count, load average, disk utilization, and Python runtime." },
    ],
  },
  {
    id: "finance",
    label: "10 · Billing & Payments",
    icon: "finance",
    items: [
      { id: "transactions", label: "Transactions", href: "/admin/finance/transactions", description: "Verified platform payment transactions from the database." },
      { id: "payment-providers", label: "Payment Providers", href: "/admin/finance/providers", description: "Configured payment gateways (shows Not Configured when none active)." },
      { id: "invoices", label: "Invoices", href: "/admin/finance/invoices", description: "Customer billing invoices derived from verified payment records." },
      { id: "revenue-reports", label: "Revenue Reports", href: "/admin/finance/revenue", description: "Real revenue and credit burn totals without fabricated metrics." },
      { id: "refund-management", label: "Refund Management", href: "/admin/finance/refunds", description: "Review payment refunds and automated job credit refunds." },
      { id: "financial-settings", label: "Financial Settings", href: "/admin/finance/settings", description: "Hard $10 external AI testing cap and billing configuration." },
    ],
  },
  {
    id: "analytics",
    label: "11 · Analytics",
    icon: "analytics",
    items: [
      { id: "platform-analytics", label: "Platform Analytics", href: "/admin/analytics/platform", description: "Platform-wide user, track, job, and storage metrics." },
      { id: "user-analytics", label: "User Analytics", href: "/admin/analytics/users", description: "Customer growth, active rate, and verification breakdown." },
      { id: "music-analytics", label: "Music Analytics", href: "/admin/analytics/music", description: "Music generation volume, success rate, and engine distribution." },
      { id: "ai-analytics", label: "AI Analytics", href: "/admin/analytics/ai", description: "AI agent executions, provider latency, and external spend ledger." },
      { id: "revenue-analytics", label: "Revenue Analytics", href: "/admin/analytics/revenue", description: "Verified revenue and subscription tier distribution." },
      { id: "export-reports", label: "Export Reports", href: "/admin/analytics/exports", description: "Download real CSV/JSON audit logs and platform reports." },
    ],
  },
  {
    id: "security",
    label: "12 · Security",
    icon: "security",
    items: [
      { id: "security-overview", label: "Security Overview", href: "/admin/security/overview", description: "Active sessions, MFA coverage, failed logins, and security posture." },
      { id: "login-mfa", label: "Login & MFA", href: "/admin/security/login-mfa", description: "Admin login lockout controls, host-only cookies, and MFA status." },
      { id: "api-keys-secrets", label: "API Keys & Secrets", href: "/admin/security/secrets", description: "Encrypted provider key inventory (masked hints only; zero plaintext)." },
      { id: "access-control", label: "Access Control", href: "/admin/security/access-control", description: "Environment-scoped SUPER_ADMIN vs ADMIN RBAC policy summary." },
      { id: "risk-detection", label: "Risk Detection", href: "/admin/security/risk-detection", description: "Failed authentication attempts, lockouts, and suspicious events." },
      { id: "security-events", label: "Security Events", href: "/admin/security/events", description: "Immutable security audit event stream." },
    ],
  },
  {
    id: "support",
    label: "13 · Support",
    icon: "support",
    items: [
      { id: "support-tickets", label: "Support Tickets", href: "/admin/support/tickets", description: "Manage incoming user support tickets and resolution workflow." },
      { id: "support-user-reports", label: "User Reports", href: "/admin/support/user-reports", description: "Review and act on user abuse and copyright reports." },
      { id: "announcements", label: "Announcements", href: "/admin/support/announcements", description: "Publish and manage platform announcements." },
      { id: "help-center", label: "Help Center", href: "/admin/support/help-center", description: "Manage internal Help Center documentation entries." },
      { id: "community-management", label: "Community Management", href: "/admin/support/community", description: "Oversee community moderation status and public explore tracks." },
    ],
  },
  {
    id: "settings",
    label: "14 · Settings",
    icon: "settings",
    items: [
      { id: "general-settings", label: "General Settings", href: "/admin/settings/general", description: "Core platform runtime settings stored in system_settings." },
      { id: "language-localization", label: "Language & Localization", href: "/admin/settings/localization", description: "Khmer and English localization configuration for public & Studio." },
      { id: "email-notifications", label: "Email & Notifications", href: "/admin/settings/email-notifications", description: "SMTP / email delivery status (honest Not Configured when unset)." },
      { id: "integrations-webhooks", label: "Integrations & Webhooks", href: "/admin/settings/integrations", description: "Non-secret integration status and HMAC webhook verification." },
      { id: "feature-flags", label: "Feature Flags", href: "/admin/settings/feature-flags", description: "Toggle runtime platform feature flags with audit logging." },
      { id: "maintenance-mode", label: "Maintenance Mode", href: "/admin/settings/maintenance", description: "Enable or disable global maintenance mode with custom banner." },
    ],
  },
  {
    id: "backups",
    label: "15 · Backups",
    icon: "backups",
    items: [
      { id: "database-backups", label: "Database Backups", href: "/admin/backups/database", description: "Create metadata backup snapshots and inspect backup records." },
      { id: "backup-history", label: "Backup History", href: "/admin/backups/history", description: "Historical database backup snapshots and timestamps." },
      { id: "recovery-history", label: "Recovery History", href: "/admin/backups/recovery-history", description: "Audit log of recovery drills and restoration events." },
      { id: "system-health-checks", label: "System Health Checks", href: "/admin/backups/health-checks", description: "Run live health checks across PostgreSQL, Redis, Storage, and GPU." },
    ],
  },
  {
    id: "my-account",
    label: "16 · My Account",
    icon: "my-account",
    items: [
      { id: "my-profile", label: "My Profile", href: "/admin/account", description: "Your authenticated administrator identity and RBAC role." },
      { id: "change-password", label: "Change Password", href: "/admin/account/password", description: "Update your Admin password with current password re-authentication." },
      { id: "account-security", label: "Account Security", href: "/admin/account/security", description: "Your personal MFA, active sessions, and API token summary." },
      { id: "authenticator-devices", label: "Authenticator Devices", href: "/admin/account/devices", description: "Manage your enrolled TOTP authenticator devices." },
      { id: "my-sessions", label: "My Sessions", href: "/admin/account/sessions", description: "Inspect and revoke your active administrator sessions." },
      { id: "my-login-history", label: "My Login History", href: "/admin/account/login-history", description: "Your verified Admin login and logout history." },
      { id: "my-activity", label: "My Activity", href: "/admin/account/activity", description: "Audit log of actions performed by your Admin account." },
      { id: "api-tokens", label: "API Tokens", href: "/admin/account/tokens", description: "Create and revoke scoped Personal Access Tokens." },
      { id: "my-preferences", label: "Preferences", href: "/admin/account/preferences", description: "Table density, timezone, and auto-refresh preferences." },
      { id: "my-notifications", label: "Notifications", href: "/admin/account/notifications", description: "Configure your personal security and operational alerts." },
      { id: "language-appearance", label: "Language & Appearance", href: "/admin/account/appearance", description: "Manage interface preferences and Dark Black / Light theme." },
      { id: "my-sign-out", label: "Sign Out", href: "/admin/account/sign-out", description: "Revoke your current Admin session securely." },
    ],
  },
] as const;

export const ADMIN_SIDEBAR_GROUPS: readonly AdminNavGroup[] = [
  // ============================================================================
  // 1. COMMAND CENTER (Daily Overview, Alerts & Platform Intelligence)
  // ============================================================================
  {
    id: "dashboard",
    label: "Dashboard",
    icon: "dashboard",
    domain: "admin-console",
    items: [
      { id: "overview", label: "Overview", href: "/admin", description: "Real-time platform telemetry, users, songs, jobs, and runtime health." },
      { id: "notifications-alerts", label: "Notifications & Alerts", href: "/admin/dashboard/notifications", description: "Live operational alerts, budget warnings, and failed job notifications." },
    ],
  },
  {
    id: "analytics",
    label: "Analytics & Reports",
    icon: "analytics",
    domain: "admin-console",
    items: [
      { id: "platform-analytics", label: "Platform Analytics", href: "/admin/analytics/platform", description: "Platform-wide user, track, job, and storage metrics." },
      { id: "user-analytics", label: "User Analytics", href: "/admin/analytics/users", description: "Customer growth, active rate, and verification breakdown." },
      { id: "music-analytics", label: "Music Analytics", href: "/admin/analytics/music", description: "Music generation volume, success rate, and engine distribution." },
      { id: "ai-analytics", label: "AI Analytics", href: "/admin/analytics/ai", description: "AI agent executions, provider latency, and external spend ledger." },
      { id: "revenue-analytics", label: "Revenue Analytics", href: "/admin/analytics/revenue", description: "Verified revenue and subscription tier distribution." },
      { id: "export-reports", label: "Export Reports", href: "/admin/analytics/exports", description: "Download real CSV/JSON audit logs and platform reports." },
    ],
  },

  // ============================================================================
  // 2. MUSIC & AI STUDIO (Core Product Workflow: Users -> Songs -> Ops -> AI -> Credits -> Config)
  // ============================================================================
  {
    id: "user-management",
    label: "User Management",
    icon: "user-management",
    domain: "studio",
    items: [
      { id: "user-overview", label: "User Overview & Directory", href: "/admin/user-management", description: "Overview and directory of registered Studio customer accounts." },
      { id: "all-users", label: "Account Management", href: "/admin/user-management/all", description: "Search, create, suspend, reactivate, and manage customer accounts." },
      { id: "user-registration", label: "Registration Approval", href: "/admin/user-management/registration", description: "Review signup history and approve pending customer registrations." },
      { id: "user-verification", label: "Identity Verification", href: "/admin/user-management/verification", description: "Review and update customer identity verification status." },
      { id: "user-status", label: "Access & Account Status", href: "/admin/user-management/status", description: "Manage access, account status, restrictions, and suspension state." },
      { id: "user-sessions", label: "Login & Session Monitoring", href: "/admin/user-management/sessions", description: "Monitor active customer sessions and revoke unauthorized access." },
      { id: "user-activity", label: "User Activity & Audit Trail", href: "/admin/user-management/activity", description: "Review customer actions and immutable authentication activity." },
      { id: "user-security", label: "User Risk & Security", href: "/admin/user-management/security", description: "Review customer security posture, login risk, and active sessions." },
      { id: "user-reports", label: "User Reports & Insights", href: "/admin/user-management/reports", description: "Review customer reports and summarize account activity insights." },
    ],
  },
  {
    id: "admin-accounts",
    label: "Admin & Access Management",
    icon: "admin-accounts",
    domain: "studio",
    superAdminOnly: true,
    items: [
      { id: "admin-management", label: "Admin Management", href: "/admin/admin-accounts/all", description: "Admin accounts, invitations, lifecycle, and separation from customer identities.", superAdminOnly: true },
      { id: "admin-roles-permissions", label: "Roles & Permissions", href: "/admin/admin-accounts/roles", description: "Default-deny RBAC, permission grants, SoD, and maker-checker policy.", superAdminOnly: true },
      { id: "admin-auth-mfa", label: "Authentication & MFA", href: "/admin/admin-accounts/mfa", description: "Mandatory MFA, adaptive authentication, lockouts, and secure sign-in.", superAdminOnly: true },
      { id: "admin-privileged-access", label: "Privileged Access", href: "/admin/admin-accounts/privileged-access", description: "JIT access, temporary elevation, approvals, and dynamic revocation.", superAdminOnly: true },
      { id: "admin-access-sessions", label: "Access & Sessions", href: "/admin/admin-accounts/sessions", description: "Admin sessions, token hashes, expiry, revocation, and continuous evaluation.", superAdminOnly: true },
      { id: "admin-access-monitoring", label: "Access Monitoring", href: "/admin/admin-accounts/activity", description: "Risk signals, security events, incident correlation, and response actions.", superAdminOnly: true },
      { id: "admin-audit-compliance", label: "Audit & Compliance", href: "/admin/admin-accounts/audit-logs", description: "Immutable, cryptographically verifiable audit events and policy evidence.", superAdminOnly: true },
    ],
  },
  {
    id: "library-management",
    label: "Music Library",
    icon: "library-management",
    domain: "studio",
    items: [
      { id: "lib-overview", label: "Overview", href: "/admin/library-management", description: "Overview of all songs, audio storage, and Studio library policies." },
      { id: "lib-songs", label: "All Songs", href: "/admin/library-management/songs", description: "Search, inspect, and manage all uploaded and AI-generated audio files." },
      { id: "lib-playlists", label: "Playlists & Projects", href: "/admin/library-management/playlists", description: "Control Playlists, Projects, and Favorites in Studio." },
      { id: "lib-trash", label: "Trash & Storage", href: "/admin/library-management/trash", description: "Inspect storage backend and clean up audio files." },
    ],
  },
  {
    id: "music-ops",
    label: "Voice & Vocal Management",
    icon: "music-ops",
    domain: "studio",
    items: [
      { id: "music-ops-overview", label: "Overview", href: "/admin/music-ops", description: "Overview of voice models, active queue, and failed jobs." },
      { id: "voice-vocal-mgmt", label: "Voice Models", href: "/admin/music-ops/voices", description: "Manage RVC voice models, licensing, .pth/.index paths, and active status." },
      { id: "music-gen-jobs", label: "Conversion & Music Jobs", href: "/admin/music-ops/jobs", description: "Monitor, inspect, and cancel active voice conversion and music jobs." },
      { id: "generation-queue", label: "Processing Queue", href: "/admin/music-ops/queue", description: "Live queued and processing voice/music jobs." },
      { id: "failed-jobs", label: "Failed Jobs", href: "/admin/music-ops/failed-jobs", description: "Inspect failed jobs, error causes, and credit refund states." },
    ],
  },
  {
    id: "studio-production",
    label: "Studio Production Tools",
    icon: "music-engines",
    domain: "studio",
    items: [
      { id: "sp-overview", label: "Overview", href: "/admin/studio-production", description: "Overview and 1-click status control for all 5 Studio production tools." },
      { id: "sp-music-generator", label: "AI Music Generator", href: "/admin/studio-production/music-generator", description: "Manage AI Music Generation availability, credits, and jobs." },
      { id: "sp-lyrics", label: "AI Lyrics Generator", href: "/admin/studio-production/lyrics", description: "Manage AI Lyrics Generator availability and settings." },
      { id: "sp-voice-conversion", label: "AI Voice Conversion", href: "/admin/studio-production/voice-conversion", description: "Manage Voice Conversion A → B, RVC voice models, and jobs." },
      { id: "sp-cover", label: "AI Cover Generator", href: "/admin/studio-production/cover", description: "Manage AI Cover Generator availability and settings." },
      { id: "sp-stem-separation", label: "Vocal & Stem Separation", href: "/admin/studio-production/stem-separation", description: "Manage Vocal & Stem Separation availability and jobs." },
    ],
  },
  {
    id: "ai-providers",
    label: "AI Service Management",
    icon: "ai-management",
    domain: "studio",
    items: [
      { id: "aip-overview", label: "Overview", href: "/admin/ai-providers", description: "Overview of AI providers and Studio routing." },
      { id: "aip-music-ai", label: "Music AI Management", href: "/admin/ai-providers/music-ai", description: "Manage music generation providers and API keys." },
      { id: "aip-music-video", label: "Music Video AI", href: "/admin/ai-providers/music-video", description: "Manage AI music video providers." },
      { id: "aip-ai-assistant", label: "AI Assistant Access", href: "/admin/ai-providers/ai-assistant", description: "Manage scoped API keys for external AI agents." },
    ],
  },
  {
    id: "credit-management",
    label: "Credit Management",
    icon: "credit-management",
    domain: "studio",
    items: [
      { id: "credit-overview", label: "Overview", href: "/admin/credit-management", description: "Overview of total user credits, grants, usage, and tool pricing." },
      { id: "credit-adjust", label: "Grant / Deduct Credits", href: "/admin/credit-management/adjust", description: "Grant or deduct customer credits with audit logging." },
      { id: "credit-ledger", label: "Credit Ledger", href: "/admin/credit-management/ledger", description: "Search and inspect all credit grant, spend, and refund transactions." },
      { id: "credit-pricing", label: "Tool Credit Pricing", href: "/admin/credit-management/pricing", description: "Configure credit cost per job for all 5 Studio production tools." },
    ],
  },
  {
    id: "dashboard-tools",
    label: "Studio Control & Menus",
    icon: "dashboard-tools",
    domain: "studio",
    items: [
      { id: "studio-control-overview", label: "Studio Control Center", href: "/admin/studio-management", description: "Master control for Studio maintenance mode, global limits, UI feature flags, and tools." },
      { id: "studio-navigation-management", label: "Navigation Management", href: "/admin/studio-management/navigation", description: "Manage Studio menus, icons, EN/KH labels, ordering, and visibility." },
      { id: "tools-management", label: "Tools Management", href: "/admin/dashboard-tools/management", description: "Enable, disable, and inspect official MusicKH AI Studio tools." },
      { id: "tool-configuration", label: "Tool Configuration", href: "/admin/dashboard-tools/configuration", description: "Per-tool runtime parameters, credit costs, and availability guards." },
      { id: "feature-controls", label: "Feature Controls", href: "/admin/dashboard-tools/features", description: "Platform feature flags controlling Studio and tool rollout." },
      { id: "tool-usage-analytics", label: "Tool Usage Analytics", href: "/admin/dashboard-tools/analytics", description: "Real job volume and breakdown across the official Studio tools." },
    ],
  },

  // ============================================================================
  // 3. BILLING & COMMUNITY (Revenue, Subscriptions, Plans & Moderation)
  // ============================================================================
  {
    id: "finance",
    label: "Billing & Payments",
    icon: "finance",
    domain: "website",
    items: [
      { id: "transactions", label: "Transactions", href: "/admin/finance/transactions", description: "Verified platform payment transactions from the database." },
      { id: "revenue-reports", label: "Revenue Reports", href: "/admin/finance/revenue", description: "Real revenue and credit burn totals without fabricated metrics." },
      { id: "invoices", label: "Invoices", href: "/admin/finance/invoices", description: "Customer billing invoices derived from verified payment records." },
      { id: "refund-management", label: "Refund Management", href: "/admin/finance/refunds", description: "Review payment refunds and automated job credit refunds." },
      { id: "payment-providers", label: "Payment Providers", href: "/admin/finance/providers", description: "Configured payment gateways (shows Not Configured when none active)." },
      { id: "financial-settings", label: "Financial Settings", href: "/admin/finance/settings", description: "Hard $10 external AI testing cap and billing configuration." },
    ],
  },
  {
    id: "subscriptions",
    label: "Plans & Subscriptions",
    icon: "subscriptions",
    domain: "website",
    items: [
      { id: "subscriptions-overview", label: "Overview", href: "/admin/subscriptions", description: "Overview of active subscriptions, plans, credit packages, and promotions." },
      { id: "plans-pricing", label: "Plans & Pricing", href: "/admin/subscriptions/plans", description: "Configure public subscription tiers, monthly credits, prices, and concurrency." },
      { id: "subscription-management", label: "Subscription Management", href: "/admin/subscriptions/manage", description: "Monitor active customer subscriptions and plan states." },
      { id: "subscription-history", label: "Subscription History", href: "/admin/subscriptions/history", description: "Historical subscription activations, upgrades, and cancellations." },
      { id: "credit-packages", label: "Credit Packages", href: "/admin/subscriptions/credit-packages", description: "Credit grant packs published on the website pricing page." },
      { id: "promotions-coupons", label: "Promotions & Coupons", href: "/admin/subscriptions/promotions", description: "Create and manage promotional campaigns and coupon codes." },
    ],
  },
  {
    id: "support",
    label: "Website Content & Community",
    icon: "support",
    domain: "website",
    items: [
      { id: "support-tickets", label: "Support Tickets", href: "/admin/support/tickets", description: "Manage incoming website support tickets and resolution workflow." },
      { id: "support-user-reports", label: "User Reports", href: "/admin/support/user-reports", description: "Review and act on public abuse and copyright reports." },
      { id: "community-management", label: "Community & Public Explore", href: "/admin/support/community", description: "Manage tracks and content published to the public website Explore page." },
      { id: "announcements", label: "Announcements", href: "/admin/support/announcements", description: "Publish and manage public website announcements." },
      { id: "help-center", label: "Help Center", href: "/admin/support/help-center", description: "Publish and manage Help Center documentation on the website." },
    ],
  },

  // ============================================================================
  // 4. OWNER ONLY (Strictly SUPER_ADMIN — Hidden & Blocked for Regular ADMIN)
  // ============================================================================
  {
    id: "security",
    label: "Admin Console Security",
    icon: "security",
    domain: "owner-only",
    superAdminOnly: true,
    items: [
      { id: "security-overview", label: "Security Overview", href: "/admin/security/overview", description: "Admin Console active sessions, MFA coverage, failed logins, and security posture.", superAdminOnly: true },
      { id: "login-mfa", label: "Login & MFA", href: "/admin/security/login-mfa", description: "Admin login lockout controls, host-only cookies, and TOTP 2FA status.", superAdminOnly: true },
      { id: "admin-sessions", label: "Active Sessions", href: "/admin/admin-accounts/sessions", description: "Inspect and revoke active internal administrator sessions.", superAdminOnly: true },
      { id: "api-keys-secrets", label: "API Keys & Secrets", href: "/admin/security/secrets", description: "Encrypted provider key inventory (masked hints only; zero plaintext).", superAdminOnly: true },
      { id: "risk-detection", label: "Risk Detection", href: "/admin/security/risk-detection", description: "Failed authentication attempts, lockouts, and suspicious events.", superAdminOnly: true },
      { id: "security-events", label: "Security Events", href: "/admin/security/events", description: "Immutable security audit event stream.", superAdminOnly: true },
    ],
  },

  {
    id: "infrastructure",
    label: "Infrastructure",
    icon: "infrastructure",
    domain: "owner-only",
    superAdminOnly: true,
    items: [
      { id: "system-overview", label: "Live System Topology", href: "/admin/dashboard/system-overview", description: "Live architecture topology, cloud ecosystem, latency probes, and incident diagnostics.", superAdminOnly: true },
      { id: "infra-overview", label: "Infrastructure Health", href: "/admin/infrastructure", description: "Unified health overview of GPU workers, Redis queue, storage, database, and cloud services.", superAdminOnly: true },
      { id: "gpu-workers", label: "GPU Workers & Compute", href: "/admin/infrastructure/gpu-workers", description: "Register, manage, and monitor Vast.ai / RunPod / self-hosted GPU workers.", superAdminOnly: true },
      { id: "infra-job-queue", label: "Job Queue & Broker", href: "/admin/infrastructure/job-queue", description: "Redis RQ / RabbitMQ queue health, retries, and job backlog inspection.", superAdminOnly: true },
      { id: "database-health", label: "PostgreSQL Database", href: "/admin/infrastructure/database-health", description: "Live Neon / PostgreSQL connectivity, Alembic revision, and table counts.", superAdminOnly: true },
      { id: "storage-management", label: "Object Storage (R2)", href: "/admin/infrastructure/storage", description: "Cloudflare R2 & local audio/media storage usage and cleanup.", superAdminOnly: true },
      { id: "cloud-services", label: "Cloud & Edge Services", href: "/admin/infrastructure/cloud-services", description: "Live configuration status of Vercel, Contabo VPS, Neon, R2, Redis, and RunPod.", superAdminOnly: true },
      { id: "system-resources", label: "Server Resources", href: "/admin/infrastructure/system-resources", description: "Host CPU cores, load average, disk utilization, and Python runtime telemetry.", superAdminOnly: true },
    ],
  },

  {
    id: "backups",
    label: "Backups & Recovery",
    icon: "backups",
    domain: "owner-only",
    superAdminOnly: true,
    items: [
      { id: "database-backups", label: "Database Backups", href: "/admin/backups/database", description: "Create metadata backup snapshots and inspect backup records.", superAdminOnly: true },
      { id: "backup-history", label: "Backup History", href: "/admin/backups/history", description: "Historical database backup snapshots and timestamps.", superAdminOnly: true },
      { id: "recovery-history", label: "Recovery History", href: "/admin/backups/recovery-history", description: "Audit log of recovery drills and restoration events.", superAdminOnly: true },
      { id: "system-health-checks", label: "System Health Checks", href: "/admin/backups/health-checks", description: "Run live health checks across PostgreSQL, Redis, Storage, and GPU.", superAdminOnly: true },
    ],
  },
  {
    id: "settings",
    label: "System Settings",
    icon: "settings",
    domain: "owner-only",
    superAdminOnly: true,
    items: [
      { id: "settings-overview", label: "Overview", href: "/admin/settings", description: "Overview of system settings, maintenance status, admin accounts, and security.", superAdminOnly: true },
      { id: "general-settings", label: "General Settings", href: "/admin/settings/general", description: "Core platform identity, default language, signup rules, and runtime settings.", superAdminOnly: true },
      { id: "language-localization", label: "Language & Localization", href: "/admin/settings/localization", description: "Khmer and English localization configuration for public & Studio.", superAdminOnly: true },
      { id: "email-notifications", label: "Email & Notifications", href: "/admin/settings/email-notifications", description: "SMTP / email delivery status (honest Not Configured when unset).", superAdminOnly: true },
      { id: "integrations-webhooks", label: "Integrations & Webhooks", href: "/admin/settings/integrations", description: "Encrypted OAuth, SMTP, R2, GPU & Payment Vault configuration.", superAdminOnly: true },
      { id: "feature-flags", label: "Feature Flags", href: "/admin/settings/feature-flags", description: "Toggle runtime platform feature flags with audit logging.", superAdminOnly: true },
      { id: "maintenance-mode", label: "Maintenance Mode", href: "/admin/settings/maintenance", description: "Enable or disable global maintenance mode with custom banner.", superAdminOnly: true },
    ],
  },
] as const;

export const ALL_ADMIN_NAV_ITEMS: readonly (AdminNavItem & { groupId: string; groupLabel: string })[] = [
  ...ADMIN_SIDEBAR_GROUPS,
  ...ADMIN_NAV_GROUPS,
].flatMap((g) =>
  g.items.map((item) => ({
    ...item,
    groupId: g.id,
    groupLabel: g.label,
  }))
);

export function findAdminNavByPath(pathname: string) {
  const clean = pathname.replace(/\/$/, "") || "/admin";
  return ALL_ADMIN_NAV_ITEMS.find((item) => item.href === clean) || null;
}


export const ADMIN_GROUP_KM_LABELS: Record<string, string> = {
  dashboard: "ផ្ទាំងគ្រប់គ្រង",
  "studio-production": "ការគ្រប់គ្រងស្ទូឌីយោផលិតចម្រៀង",
  "library-management": "ការគ្រប់គ្រងបណ្ណាល័យតន្ត្រី",
  "admin-accounts": "ការគ្រប់គ្រងអ្នកគ្រប់គ្រង និងសិទ្ធិចូលប្រើប្រាស់ប្រព័ន្ធ",
  "user-management": "ការគ្រប់គ្រងគណនីអ្នកប្រើប្រាស់",
  "credit-management": "ការគ្រប់គ្រងក្រេឌីត",
  subscriptions: "គម្រោងជាវ និងកញ្ចប់សេវា",
  "ai-providers": "ការគ្រប់គ្រងសេវាកម្ម AI",
  "ai-management": "ការគ្រប់គ្រង AI",
  "music-engines": "ម៉ាស៊ីនតន្ត្រី AI",
  "music-ops": "ការគ្រប់គ្រងសំឡេងច្រៀង",
  "dashboard-tools": "ការគ្រប់គ្រងស្ទូឌីយោ",
  infrastructure: "ការគ្រប់គ្រងហេដ្ឋារចនាសម្ព័ន្ធ",
  finance: "ហិរញ្ញវត្ថុ និងការទូទាត់",
  analytics: "ការវិភាគ និងរបាយការណ៍",
  security: "សុវត្ថិភាព Admin Console",
  support: "ជំនួយ និងសហគមន៍",
  settings: "ការគ្រប់គ្រងការកំណត់ប្រព័ន្ធ",
  backups: "បម្រុងទុក និងស្តារឡើងវិញ",
  "my-account": "គណនីអ្នកគ្រប់គ្រងរបស់ខ្ញុំ",
};

export const ADMIN_ITEM_KM_LABELS: Record<string, string> = {
  overview: "ទិដ្ឋភាពទូទៅ",
  "sp-overview": "ទិដ្ឋភាពទូទៅ",
  "music-ops-overview": "ទិដ្ឋភាពទូទៅ",
  "infra-overview": "សុខភាពហេដ្ឋារចនាសម្ព័ន្ធ",
  "subscriptions-overview": "ទិដ្ឋភាពទូទៅ",
  "settings-overview": "ទិដ្ឋភាពទូទៅ",
  "aip-overview": "ទិដ្ឋភាពទូទៅ",
  "aip-music-ai": "ការគ្រប់គ្រង AI ផលិតចម្រៀង",
  "aip-music-video": "ការគ្រប់គ្រង AI ផលិតវីដេអូ",
  "aip-ai-assistant": "ការគ្រប់គ្រងជំនួយការ AI",
  "credit-overview": "ទិដ្ឋភាពទូទៅ",
  "credit-adjust": "ផ្ដល់ / កាត់ក្រេឌីត",
  "credit-ledger": "ប្រវត្តិប្រតិបត្តិការក្រេឌីត",
  "credit-pricing": "តម្លៃក្រេឌីតតាម Tool",
  "sp-music-generator": "ការបង្កើតចម្រៀង",
  "sp-lyrics": "ការបង្កើតទំនុកច្រៀង",
  "sp-voice-conversion": "ការបំម្លែងសម្លេង",
  "sp-cover": "ការបង្កើតគម្របរូបភាព",
  "sp-stem-separation": "ការសម្រួលសម្លេង",
  "lib-overview": "ទិដ្ឋភាពទូទៅ",
  "lib-songs": "ចម្រៀងទាំងអស់",
  "lib-playlists": "បញ្ជីចម្រៀង",
  "lib-trash": "ធុងសំរាម & ការផ្ទុក",
  "studio-control-overview": "ទិដ្ឋភាពទូទៅស្ទូឌីយោ",
  "studio-navigation-management": "ការគ្រប់គ្រងម៉ឺនុយស្ទូឌីយោ",
  "system-overview": "ផែនទីប្រព័ន្ធផ្ទាល់",
  "notifications-alerts": "ការជូនដំណឹង និងការព្រមាន",
  "admin-overview": "ទិដ្ឋភាពអ្នកគ្រប់គ្រង",
  "all-admins": "គណនីអ្នកគ្រប់គ្រង",
  "invite-admin": "អញ្ជើញអ្នកគ្រប់គ្រង",
  "admin-roles": "តួនាទីអ្នកគ្រប់គ្រង",
  "admin-permissions": "សិទ្ធិប្រើប្រាស់",
  "admin-security": "សុវត្ថិភាពអ្នកគ្រប់គ្រង",
  "admin-mfa": "MFA និង 2FA",
  "admin-sessions": "សម័យកំពុងប្រើប្រាស់",
  "admin-login-history": "ប្រវត្តិចូលគណនី",
  "admin-activity-logs": "កំណត់ហេតុសកម្មភាពអ្នកគ្រប់គ្រង",
  "admin-audit-logs": "កំណត់ហេតុសវនកម្មអ្នកគ្រប់គ្រង",
  "admin-management": "ការគ្រប់គ្រងគណនីអ្នកគ្រប់គ្រង",
  "admin-roles-permissions": "តួនាទី និងសិទ្ធិអនុញ្ញាត",
  "admin-auth-mfa": "ការផ្ទៀងផ្ទាត់អត្តសញ្ញាណ និងសុវត្ថិភាពច្រើនស្រទាប់",
  "admin-privileged-access": "ការគ្រប់គ្រងសិទ្ធិចូលប្រើកម្រិតខ្ពស់",
  "admin-access-sessions": "ការគ្រប់គ្រងការចូលប្រើ និងសម័យប្រើប្រាស់",
  "admin-access-monitoring": "ការតាមដានសកម្មភាពចូលប្រើ",
  "admin-audit-compliance": "ការធ្វើសវនកម្ម និងការអនុលោមតាមស្តង់ដារ",
  "user-overview": "ទិដ្ឋភាពទូទៅ និងបញ្ជីអ្នកប្រើប្រាស់",
  "all-users": "ការគ្រប់គ្រងគណនី",
  "user-registration": "ការអនុម័តការចុះឈ្មោះ",
  "user-verification": "ការផ្ទៀងផ្ទាត់អត្តសញ្ញាណ",
  "user-status": "ការគ្រប់គ្រងសិទ្ធិ និងស្ថានភាពគណនី",
  "user-sessions": "ការតាមដានការចូលប្រើប្រាស់",
  "user-activity": "ការតាមដានសកម្មភាពអ្នកប្រើប្រាស់",
  "user-security": "ការគ្រប់គ្រងហានិភ័យ និងសុវត្ថិភាព",
  "user-reports": "របាយការណ៍ និងការវិភាគអ្នកប្រើប្រាស់",
  "add-user": "បន្ថែមអ្នកប្រើប្រាស់",
  "user-roles": "តួនាទីអ្នកប្រើប្រាស់",
  "user-subscriptions": "ការជាវរបស់អ្នកប្រើប្រាស់",
  "user-credits": "ក្រេឌីត និងប្រវត្តិ",
  "user-transcripts": "ប្រតិបត្តិការអ្នកប្រើប្រាស់",
  "user-music-library": "បណ្ណាល័យតន្ត្រីអ្នកប្រើប្រាស់",
  "music-generation-history": "ប្រវត្តិបង្កើតតន្ត្រី",
  "ai-usage-history": "ប្រវត្តិប្រើប្រាស់ AI",
  "user-restrictions": "ការកម្រិតអ្នកប្រើប្រាស់",
  "user-support-history": "ប្រវត្តិជំនួយអ្នកប្រើប្រាស់",
  "account-deletion-requests": "សំណើលុបគណនី",
  "deleted-users": "អ្នកប្រើប្រាស់ដែលបានលុប",
  "plans-pricing": "គម្រោង និងតម្លៃ",
  "subscription-management": "ការគ្រប់គ្រងការជាវ",
  "subscription-history": "ប្រវត្តិការជាវ",
  "credit-packages": "កញ្ចប់ក្រេឌីត",
  "promotions-coupons": "ប្រូម៉ូសិន និងគូប៉ុង",
  "ai-agents": "ការគ្រប់គ្រងភ្នាក់ងារ AI",
  "ai-assistant-providers": "អ្នកផ្តល់ជំនួយការ AI",
  "ai-models": "ម៉ូដែល AI",
  "agent-orchestrator": "ប្រព័ន្ធសម្របសម្រួលភ្នាក់ងារ",
  "tools-skills": "ឧបករណ៍ និងជំនាញ",
  "workflow-builder": "កម្មវិធីបង្កើតលំហូរការងារ",
  "knowledge-memory": "ចំណេះដឹង និងអង្គចងចាំ",
  "ai-usage-costs": "ការប្រើប្រាស់ និងថ្លៃដើម AI",
  "music-engine-mgmt": "ការគ្រប់គ្រងម៉ាស៊ីនតន្ត្រី",
  "engine-providers": "អ្នកផ្តល់ម៉ាស៊ីនតន្ត្រី",
  "engine-model-registry": "បញ្ជីម៉ូដែលតន្ត្រី",
  "engine-configuration": "ការកំណត់រចនាសម្ព័ន្ធម៉ាស៊ីន",
  "engine-capabilities": "សមត្ថភាពម៉ាស៊ីន",
  "engine-testing": "ការសាកល្បងម៉ាស៊ីន",
  "engine-health": "ស្ថានភាព និងសុខភាពម៉ាស៊ីន",
  "khmer-benchmark": "ការវាយតម្លៃចម្រៀងខ្មែរ",
  "music-gen-jobs": "ការងារបំម្លែងសម្លេង",
  "generation-queue": "ជួររង់ចាំដំណើរការ",
  "voice-vocal-mgmt": "គំរូសំឡេង RVC ទាំងអស់",
  "voice-tool-settings": "ការកំណត់បំម្លែងសម្លេង",
  "audio-processing": "ការដំណើរការសំឡេង",
  "music-library": "បណ្ណាល័យតន្ត្រី",
  "music-moderation": "ការត្រួតពិនិត្យតន្ត្រី",
  "failed-jobs": "ការងារដែលបរាជ័យ",
  "tools-management": "ការគ្រប់គ្រងឧបករណ៍",
  "feature-controls": "ការគ្រប់គ្រងមុខងារ",
  "tool-configuration": "ការកំណត់រចនាសម្ព័ន្ធឧបករណ៍",
  "tool-usage-analytics": "ការវិភាគការប្រើប្រាស់ឧបករណ៍",
  "gpu-workers": "ម៉ាស៊ីន GPU & Workers",
  "worker-monitoring": "ការតាមដាន Workers",
  "infra-job-queue": "ជួរការងារ Redis / Queue",
  "storage-management": "កន្លែងផ្ទុកទិន្នន័យ (R2)",
  "database-health": "មូលដ្ឋានទិន្នន័យ PostgreSQL",
  "cloud-services": "សេវា Cloud & Edge",
  "system-resources": "ធនធាន CPU / RAM / Disk",
  transactions: "ប្រតិបត្តិការ",
  "payment-providers": "អ្នកផ្តល់សេវាទូទាត់",
  invoices: "វិក្កយបត្រ",
  "revenue-reports": "របាយការណ៍ចំណូល",
  "refund-management": "ការគ្រប់គ្រងការសងប្រាក់",
  "financial-settings": "ការកំណត់ហិរញ្ញវត្ថុ",
  "platform-analytics": "ការវិភាគវេទិកា",
  "user-analytics": "ការវិភាគអ្នកប្រើប្រាស់",
  "music-analytics": "ការវិភាគតន្ត្រី",
  "ai-analytics": "ការវិភាគ AI",
  "revenue-analytics": "ការវិភាគចំណូល",
  "export-reports": "នាំចេញរបាយការណ៍",
  "security-overview": "សុវត្ថិភាពប្រព័ន្ធ",
  "login-mfa": "ការចូលគណនី និង MFA",
  "api-keys-secrets": "API Keys និង Secrets",
  "access-control": "ការគ្រប់គ្រងសិទ្ធិចូលប្រើ",
  "risk-detection": "ការរកឃើញហានិភ័យ",
  "security-events": "កំណត់ហេតុសវនកម្ម",
  "support-tickets": "សំបុត្រជំនួយ",
  "support-user-reports": "របាយការណ៍ពីអ្នកប្រើប្រាស់",
  announcements: "សេចក្តីប្រកាស",
  "help-center": "មជ្ឈមណ្ឌលជំនួយ",
  "community-management": "ការគ្រប់គ្រងសហគមន៍",
  "general-settings": "ការកំណត់ទូទៅ",
  "language-localization": "ភាសា និងតំបន់",
  "email-notifications": "អ៊ីមែល និងការជូនដំណឹង",
  "integrations-webhooks": "ការតភ្ជាប់ និង Webhooks",
  "feature-flags": "Feature Flags",
  "maintenance-mode": "របៀបថែទាំប្រព័ន្ធ",
  "database-backups": "ការបម្រុងទុកមូលដ្ឋានទិន្នន័យ",
  "backup-history": "ប្រវត្តិការបម្រុងទុក",
  "recovery-history": "ប្រវត្តិការស្តារឡើងវិញ",
  "system-health-checks": "ការត្រួតពិនិត្យសុខភាពប្រព័ន្ធ",
  "my-profile": "ព័ត៌មានគណនី",
  "change-password": "ប្តូរពាក្យសម្ងាត់",
  "account-security": "សុវត្ថិភាពគណនី",
  "authenticator-devices": "ឧបករណ៍ផ្ទៀងផ្ទាត់",
  "my-sessions": "សម័យរបស់ខ្ញុំ",
  "my-login-history": "ប្រវត្តិចូលគណនីរបស់ខ្ញុំ",
  "my-activity": "សកម្មភាពរបស់ខ្ញុំ",
  "api-tokens": "API Tokens",
  "my-preferences": "ចំណូលចិត្ត",
  "my-notifications": "ការជូនដំណឹង",
  "language-appearance": "ភាសា និងរូបរាង",
  "my-sign-out": "ចាកចេញ",
};

export function getAdminGroupLabel(groupId: string, fallbackEn: string, isKm: boolean): string {
  return isKm ? (ADMIN_GROUP_KM_LABELS[groupId] || fallbackEn) : fallbackEn;
}

export function getAdminItemLabel(itemId: string, fallbackEn: string, isKm: boolean): string {
  return isKm ? (ADMIN_ITEM_KM_LABELS[itemId] || fallbackEn) : fallbackEn;
}
