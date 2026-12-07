# MusicKH AI — Service Responsibilities

**Date:** 2026-12-03

| Layer / Module | Technology | Authoritative Responsibilities | Explicit Non-Responsibilities |
| :--- | :--- | :--- | :--- |
| **`apps/public-web`** *(currently `apps/web` public routes)* | Next.js 16, React 19, TypeScript | Public marketing homepage, AI tool overviews, Discover, Help Center, Documentation, Tutorials, FAQ, Legal pages, EN/KH switching. | No DB credentials, no protected AI execution, no Admin logic. |
| **`apps/studio-web`** *(currently `apps/web` Studio routes)* | Next.js 16, React 19, TypeScript | Authenticated AI Music Production Workspace (`studio.musickh.com`), Dark Black + Pink Studio UI, project management, music/voice/audio tools, library, audio player, credits & support. | No Admin console access, no client-side credit calculation, no direct DB writes. |
| **`apps/admin-web`** *(currently `apps/web/src/app/admin`)* | Next.js 16, React 19, TypeScript | Isolated 118-page internal Admin Console (`admin.musickh.com`), RBAC, user/admin management, AI provider & music engine config, audit logs, security. | Never shares session cookies with Studio users (`kh_admin_session` only). |
| **`services/java-api`** *(currently `services/java/*`)* | Java 21+, Spring Boot 3.4+, Maven, Spring Security, JPA/Hibernate, Flyway | Authoritative business backend: authentication, authorization, user approval, credits ledger, subscriptions/billing, projects, generation job lifecycle, storage authorization, audit logging, Neon PostgreSQL migrations. | No Prisma, no GPU/AI model weight loading, no FFmpeg inference. |
| **`services/python-ai`** *(currently `services/python/*` + `apps/workers/`)* | Python 3.11+, FastAPI, Pydantic, FFmpeg, AI adapters | AI inference & audio DSP: ACE-Step music generation, Demucs vocal/stem separation, RVC v2 voice conversion, audio enhancement, FFmpeg transcoding/trimming, lazy model loading, worker concurrency limits. | Zero direct PostgreSQL business writes; zero auth/billing ownership. |
| **`apps/api`** *(Strangler-Fig active upstream)* | Python 3.11+, FastAPI, SQLAlchemy | Current active monolith backing `apps/web` on `:8000` while Java microservices complete cutover. | Being incrementally retired as `services/java-api` reaches endpoint parity. |
| **`packages/*`** | TypeScript | Shared UI components, typed API client, EN/KH i18n dictionaries, TypeScript/ESLint configs, non-secret URL helpers. | Zero secrets, zero backend business logic duplication. |
| **`contracts/*`** | OpenAPI 3.1, AsyncAPI 3.0, JSON Schema | Versioned synchronous REST & asynchronous job/event schemas between Frontend, Java Backend, and Python AI Backend. | No runtime implementation code. |
