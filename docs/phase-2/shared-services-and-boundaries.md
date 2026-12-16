# Shared Services and Boundaries

**Status:** Design only; read-only audit, 2026-12-03.

| Boundary | Ownership | Reuse/decision |
|---|---|---|
| Next.js Studio | UI, upload intent, status, preview | Reuse existing pages; no direct worker calls |
| Java Spring Boot | Auth, consent, credits, jobs, policy, dispatch | Authoritative boundary |
| FastAPI compatibility API | Existing compatibility flow | Transitional only; no new authority |
| `services/python/voice-conversion` | RVC and processing adapter | Reuse for singing cover; isolate speech service |
| `apps/workers/rvc` | RVC execution adapters | Preserve; real remote and dev mock paths remain distinct |
| Demucs/UVR adapter | Vocal separation | Reuse as separate stage, never duplicate |
| Redis/RabbitMQ | Queue and events | One job ID, idempotent consumers, DLQ |
| R2 storage | Private artifacts | Reuse signed/private storage service |
| GPU provider | Compute lifecycle | Provider-neutral adapter; no provider authority |

Shared services should provide correlation IDs, internal authentication, schema validation, ownership checks, artifact scanning, private URLs, telemetry, audit events, timeout/cancellation handling, and bounded retries. A model registry should hold provider, revision, capability, license review, readiness, and rollout state.

Speech profiles and singing RVC models are different bounded resources. Their consent, input requirements, model formats, and evaluation records must not be conflated. Development mock adapters are test tools only and cannot satisfy production readiness.
