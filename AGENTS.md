# MusicKH AI — Shared AI Coding Agent Rules (`AGENTS.md`)

This document defines mandatory repository-wide rules for **Antigravity**, **Codex**, and all other AI coding agents working on the MusicKH AI repository.

## 1. Mandatory Architectural Alignment
1. **Read `ARCHITECTURE.md` first**: All AI coding agents MUST read [`ARCHITECTURE.md`](./ARCHITECTURE.md) and review [`docs/architecture/musickh-ai-structure.mmd`](./docs/architecture/musickh-ai-structure.mmd) before proposing or making any architectural, structural, database, or cross-service changes.
2. **Follow the documented target folder structure**: Place frontend code under `apps/web/`, Java business microservices under `services/java/`, Python AI inference services under `services/python/`, shared packages under `packages/`, contracts under `contracts/`, infrastructure under `infrastructure/`, and documentation under `docs/`.
3. **Respect the three-layer technology stack**:
   - **Frontend**: Next.js 16 + React 19 + TypeScript (`apps/web/`).
   - **Main Business Backend**: Java 21+ + Spring Boot + Spring Data JPA/Hibernate + Flyway (`services/java/`).
   - **AI Inference Backend**: Python 3.11+ + FastAPI (`services/python/`).
4. **Isolate AI & GPU workloads**: Keep AI model inference, audio DSP, and GPU workloads strictly separated from the Next.js frontend and Java business APIs. Never load all AI models into memory simultaneously; enforce lazy model loading, worker concurrency limits, and GPU/CPU health telemetry.

## 2. Service Ownership & Communication
5. **Use shared API contracts and event schemas**: Define synchronous REST APIs with OpenAPI (`contracts/openapi/`) and asynchronous long-running job contracts with AsyncAPI (`contracts/asyncapi/`). Never keep HTTP requests open during long AI generation jobs.
6. **Enforce Strict Service Isolation**:
   - Every microservice under `services/java/` and `services/python/` MUST own its own folder, dependencies (`pom.xml` / `requirements.txt`), config, database migrations (Flyway), `Dockerfile`, and `tests/`.
   - **Never share internal code between services** (no `services/python/common/`, no cross-service imports, no parent-POM coupling). Communicate strictly via versioned REST APIs (`contracts/openapi/`) and RabbitMQ events (`contracts/asyncapi/`).
   - Every service MUST build, test, and deploy independently so fixing one service never impacts another. Follow Clean Architecture and SOLID principles.
   - Run `npm run isolation:check` (`python3 scripts/check_service_isolation.py`) to verify zero cross-service coupling.
7. **Secure service-to-service communication**: Propagate correlation IDs (`X-Correlation-Id`), enforce internal authentication tokens (`X-Internal-Token`) or mTLS on internal endpoints, and design async consumers for idempotency, retries, timeouts, cancellation, and dead-letter queues (DLQ).

## 3. Security, Data Preservation & Honesty
8. **Never expose secrets or credentials**: Never commit, hardcode, print, or expose API keys, database credentials, session cookies, or plaintext passwords. Keep database credentials out of `apps/web/`.
9. **Preserve Admin vs. User separation & environment RBAC**:
   - Internal Admin accounts (`role="admin"`) and ordinary customer accounts (`role="user"`) must remain separate authorization domains with separate auth flows and cookies.
   - Local Development: `dev@rithratana.com` = `SUPER_ADMIN` (local only; never in production).
   - Production: `admin@rithratana.com` = `SUPER_ADMIN`; `support@rithratana.com` = `ADMIN` (never `SUPER_ADMIN`).
   - Never authorize by email address alone; enforce verified database roles on the server.
10. **Preserve existing functionality and database data**: Never reset, wipe, or destructively migrate the existing Neon/local PostgreSQL database, and never delete working features without explicit approval.
11. **Do not claim unverified or planned work is implemented**: Never fabricate metrics, mock external integrations silently, or claim planned services/endpoints are implemented until they are built and verified. Report unconfigured external services honestly as `Not Configured`.
12. **Do not deploy production or incur paid costs without approval**: Always obtain explicit user confirmation before production deployments or enabling paid external services.

## 4. Documentation & Verification Discipline
13. **Keep architecture documentation current**: Update `ARCHITECTURE.md`, `docs/architecture/musickh-ai-structure.mmd`, and relevant `docs/` files whenever approved architectural changes are made.
14. **Inspect and test before reporting completion**: Always verify builds, linters, typechecks, and unit/integration tests for affected components before reporting a task complete.
