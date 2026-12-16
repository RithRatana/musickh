# MusicKH AI — Complete Scalable System Architecture

## 1. Architectural Goals

MusicKH AI is designed to launch lean for a **2–3 user Phase 1 trial** on Cloudflare Workers + Neon + R2 + Queues + RunPod, and scale smoothly to a global production platform (including optional migration to Hetzner VPS) **without rewriting core business logic or changing user-facing domains**.

## 2. High-Level Topology

```
                         ┌─────────────────────────────────────┐
                         │      Cloudflare DNS / WAF / TLS     │
                         │  www.musickh.com ──308──> musickh.com│
                         └──────────────────┬──────────────────┘
                                            │
         ┌──────────────────────┬───────────┴───────────┬──────────────────────┐
         ▼                      ▼                       ▼                      ▼
┌─────────────────┐   ┌──────────────────┐    ┌──────────────────┐   ┌──────────────────┐
│  musickh.com    │   │ app.musickh.com  │    │studio.musickh.com│   │admin.musickh.com │
│  Brand Website  │   │ Public App & Auth│    │ 10-Tool AI Studio│   │ Restricted Admin │
│  (Next.js 16)   │   │ (Next.js 16)     │    │ (Auth Required)  │   │ (Admin Role Only)│
└────────┬────────┘   └────────┬─────────┘    └────────┬─────────┘   └────────┬─────────┘
         └─────────────────────┴───────────┬───────────┴──────────────────────┘
                                           ▼
                         ┌─────────────────────────────────────┐
                         │   Central Backend API (/api/v1/*)   │
                         │  api.musickh.com (FastAPI + Python) │
                         │  Auth • RBAC • Credits • Audit Logs │
                         └───────┬─────────────┬───────────────┘
                                 │             │
            ┌────────────────────┘             └────────────────────┐
            ▼                                                       ▼
┌────────────────────────┐                             ┌────────────────────────┐
│   Neon PostgreSQL      │                             │   Cloudflare R2        │
│ (SQLAlchemy + Alembic) │                             │ Private Audio Bucket   │
│ Users, Sessions, Jobs, │                             │ Signed Upload/Download │
│ Tracks, Voices, Audit  │                             │ Ownership-Verified     │
└────────────────────────┘                             └────────────────────────┘
                                           │
                                           ▼
                         ┌─────────────────────────────────────┐
                         │   Cloudflare Queues (musickh-ai-jobs)│
                         │   + Consumer Worker + DLQ           │
                         └──────────────────┬──────────────────┘
                                            ▼
                         ┌─────────────────────────────────────┐
                         │      RunPod GPU Workers             │
                         │ Music Gen • RVC Voice • Demucs DSP  │
                         │ (Never runs inside CF HTTP Workers) │
                         └─────────────────────────────────────┘
```

## 3. Application Separation & Shared Boundaries

| Surface | Worker / App | Responsibility | Access Policy |
|---|---|---|---|
| **Brand + Public App** | `musickh-ai-app` (`wrangler.jsonc`) | Marketing, Explore, Features, Help, Contact, Login, Register, Password Reset | Public (KH/EN bilingual) |
| **User Studio** | `musickh-ai-studio` (`wrangler.studio.jsonc`) | 10-Tool AI Studio (`Overview`, `AI Music`, `Voice Converter`, `Voice Studio`, `Vocal Separator`, `Audio Enhancer`, `Audio Editor`, `Lyrics Studio`, `Cover Art`, `Batch Studio`, `Library`, `Queue`, `History`, `Settings`) | Strict server-side `kh_session` required |
| **Admin Console** | `musickh-ai-admin` (`wrangler.admin.jsonc`) | Staff provisioning, RVC voice registry, global jobs, runtime settings, security audit logs | Strict host-only `kh_admin_session` + `role === "admin"` |
| **Queue Consumer** | `musickh-ai-queue-consumer` (`wrangler.queue.jsonc`) | Consumes `musickh-ai-jobs`, checks idempotency/cancellation, dispatches to RunPod | Internal queue trigger + shared secret |
| **Backend API** | `apps/api` (FastAPI) | Versioned `/api/v1/*` REST API, PostgreSQL persistence, signed R2 URLs, rate limiting, audit trail | Cookie/Bearer auth + RBAC + CORS allowlist |

## 4. Provider Abstraction Layer (Zero Vendor Lock-In)

All platform-specific logic in `apps/web/src/lib/platform/` is behind clean TypeScript interfaces:

| Interface | File | Phase 1 (Cloudflare) | Future (Hetzner VPS) |
|---|---|---|---|
| `HostingProvider` | `apps/web/src/lib/platform/hosting.ts` | `CloudflareWorkersHostingProvider` | `NodeHostingProvider("hetzner-node")` |
| `StorageProvider` | `apps/web/src/lib/platform/storage-r2.ts` | `R2StorageProvider` (Workers R2 binding) | S3/R2 SDK adapter (reuses same R2 bucket) |
| `QueueProvider` | `apps/web/src/lib/platform/queue-cloudflare.ts` | `CloudflareQueueProvider` | Redis / BullMQ adapter |
| `AIProvider` | `apps/web/src/lib/platform/ai-runpod.ts` | `RunPodAIProvider` | `RunPodAIProvider` (reused directly) |
| `JobRepository` | `apps/web/src/lib/platform/job-repository.ts` | `ApiJobRepository` -> FastAPI -> Neon | `ApiJobRepository` or direct Neon SQL |

On the Python backend (`apps/api/app/services/`):
- `StorageAdapter`: `LocalStorageAdapter` (dev) & `R2StorageAdapter` (prod presigned URLs via boto3).
- `queue.py`: Job queue abstraction (Redis/RQ in Docker/Hetzner or Cloudflare Queues via HTTP/Worker).
- `gpu_manager.py`: RunPod GPU lifecycle manager with idle shutdown and daily spend guardrails.

## 5. Key Invariants

1. **No GPU inference in Cloudflare Workers:** Workers have strict CPU/wall-clock limits; every AI job is persisted to Neon, enqueued asynchronously, and executed on RunPod GPU workers.
2. **Server-side auth enforcement:** `apps/web/src/middleware.ts` verifies sessions with `/api/v1/auth/me` before rendering any Studio or Admin page and sets `Cache-Control: no-store`.
3. **No premature microservices:** Single Next.js codebase deployed with per-surface Wrangler configs + single FastAPI modular monolith for Phase 1.
