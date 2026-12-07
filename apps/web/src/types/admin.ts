/**
 * Canonical TypeScript domain types for the MusicKH AI Admin Console.
 * Prefer these interfaces over `any` across all Admin feature modules.
 */

export type AdminRbacRoleSlug =
  | "super_admin"
  | "admin"
  | "administrator"
  | "finance_admin"
  | "ai_ops_admin"
  | "security_admin"
  | "support_admin"
  | "readonly_analyst"
  | (string & {});

export interface AdminProfile {
  id: string;
  email: string;
  role: "admin";
  rbac_role: AdminRbacRoleSlug;
  permissions?: Record<string, string[]>;
  display_name: string;
  mfa_enabled: boolean;
  csrf_token?: string;
}

export interface AdminRoleRecord {
  slug: string;
  name: string;
  description: string;
  is_system: boolean;
  is_customized?: boolean;
  permissions: Record<string, string[]>;
}

export interface AdminOverviewTelemetry {
  total_users: number;
  active_users: number;
  total_songs: number;
  active_jobs: number;
  failed_jobs: number;
  active_subscriptions?: number;
  infrastructure?: {
    app_env?: string;
    is_mock_mode?: boolean;
    redis_connected?: boolean;
    gpu_worker?: {
      online?: boolean;
      pod_id?: string;
    };
  };
}

export interface AdminCustomerRecord {
  id: string;
  email: string;
  display_name?: string;
  is_active: boolean;
  is_verified: boolean;
  credits_balance: number;
  created_at?: string;
}

export interface AdminJobRecord {
  id: string;
  job_type: string;
  status: string;
  user_email?: string;
  created_at?: string;
}

export interface AdminPaymentRecord {
  id: string;
  user_email?: string;
  provider?: string;
  amount_usd?: number;
  amount?: number;
  status: string;
  created_at?: string;
}

export interface AdminIntegrationStatus {
  name: string;
  configured: boolean;
  mode: string;
}
