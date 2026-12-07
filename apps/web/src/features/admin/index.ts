/**
 * Modular Admin Feature Entry Point (`@/features/admin`).
 * Re-exports the Shared Admin UI Kit, RBAC permission helpers, and canonical types
 * so every Admin module builds from a single consistent foundation.
 */

export * from "@/components/admin/ui";
export * from "@/lib/admin-permissions";
export * from "@/types/admin";
