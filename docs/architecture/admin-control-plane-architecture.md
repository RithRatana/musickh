# MusicKH AI — Admin-Controlled Studio & Backend Control Plane Architecture

**Date:** 2026-12-03

## 1. Control Plane Topology

```text
Admin Console (admin.musickh.com)
  │  kh_admin_session (Host-only HttpOnly) + X-CSRF-Token + RBAC
  ▼
Admin Control Plane API (/api/v1/admin/control-plane/*)
  │  1. Strict Pydantic validation (ranges, known tool IDs, no secret keys)
  │  2. Version increment + Before/After snapshot persisted in PostgreSQL
  │  3. Immutable AuditLog entry (actor, action, version, reason)
  ▼
PostgreSQL (system_settings + studio_control_plane_configs/versions) & Redis Cache
  │
  ├──▶ Backend Policy Enforcement (enforce_studio_tool_policy on /jobs/*, /audio-dsp/*)
  │      • 503 on Global or Per-Tool Maintenance Mode
  │      • 403 on Admin-Disabled Tool
  │      • Server-side credit cost calculation (never trusts frontend)
  │
  └──▶ Read-Only Studio Runtime Config (/api/v1/studio/runtime-config)
         • Non-secret flags & limits consumed by Studio UI
```

## 2. Capabilities Covered Without Code Changes
- **Tool Enable / Disable & Per-Tool Maintenance:** All 15 Studio tools (`ai_music_generator` through `audio_trimmer`).
- **Scheduled Tool Availability:** An optional UTC `available_from` timestamp keeps a tool in Coming Soon state until its launch time, then enables it automatically in runtime policy.
- **Per-Tool Maintenance Notices:** Admins can attach a user-facing `maintenance_message`; Studio route guards and supported AI operations return that message while maintenance is active.
- **Dynamic Credit Pricing & Duration Limits:** Server-side `credit_cost` and `max_duration_seconds` per tool.
- **Global Operational Controls:** Global `maintenance_mode`, `maintenance_message`, `max_upload_mb` (1–500), `max_concurrent_jobs` (1–50), and `feature_flags`.
- **Versioning & Rollback:** Last 30 versions stored with `changed_by`, `reason`, and `created_at`; one-click rollback via `POST /api/v1/admin/control-plane/config/rollback/{version}`.
- **AI Engine & Provider Registry:** Managed separately in `/admin/music-engines/*` and `/admin/ai-management/*` with encrypted secret storage (`music_engine_secrets`, `ai_provider_secrets`) never returned to browsers.

## 3. Security Guarantees
- Admin RBAC enforced server-side (`require_admin`); Studio users receive `403 Forbidden`.
- CSRF enforced on all state-changing Admin Control Plane mutations.
- Forbidden secret key names (`secret`, `api_key`, `password`, `token`, `private_key`) are rejected by schema validation in runtime feature flags.
- Zero arbitrary code execution; all configuration is declarative, typed JSON.
