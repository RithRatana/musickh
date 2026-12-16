# MusicKH AI — Microservices Responsibility Map

| Service | Runtime | Port | Ownership |
|---|---|---|---|
| `api-gateway` | Java 25 / Spring Boot 3.5 | 8080 | Routing, correlation IDs, rate limiting, Strangler-Fig fallback |
| `auth-service` | Java 25 / Spring Boot 3.5 | 8081 | Auth, sessions, MFA/2FA, tokens, environment-scoped Super Admin policy |
| `user-service` | Java 25 / Spring Boot 3.5 | 8082 | Customer profiles, verification, status (`role='user'` only) |
| `admin-service` | Java 25 / Spring Boot 3.5 | 8083 | Admin accounts, RBAC, immutable audit logs (`role='admin'` only) |
| `subscription-service` | Java 25 / Spring Boot 3.5 | 8084 | Plans, pricing, subscriptions, renewals, history |
| `payment-service` | Java 25 / Spring Boot 3.5 | 8085 | Providers, transactions, refunds, HMAC webhook verification |
| `credit-service` | Java 25 / Spring Boot 3.5 | 8086 | Credit balances, atomic deductions/refunds, immutable ledger |
| `music-service` | Java 25 / Spring Boot 3.5 | 8087 | Generation requests, job lifecycle, metadata, songs, history |
| `ai-orchestrator-service` | Java 25 / Spring Boot 3.5 | 8088 | Engine selection, Studio `AI MusicKH`-only policy, hard `$10` cap |
| `notification-service` | Java 25 / Spring Boot 3.5 | 8089 | Email & in-app notifications, preferences, delivery history |
| `analytics-service` | Java 25 / Spring Boot 3.5 | 8090 | Read-only platform, usage, revenue & operational metrics |
| `ai-orchestrator` | Python / FastAPI | 8100 | AI task routing, model selection, capability validation |
| `music-generation` | Python / FastAPI | 8101 | ACE-Step lazy-loaded music & vocal generation |
| `vocal-separation` | Python / FastAPI | 8102 | Demucs / UVR vocal & stem extraction |
| `voice-conversion` | Python / FastAPI | 8103 | RVC v2 authorized voice conversion |
| `audio-enhancement` | Python / FastAPI | 8104 | Audio denoising, cleanup, loudness normalization |
| `audio-processing` | Python / FastAPI | 8105 | FFmpeg format conversion, trim/merge/mix, metadata |
