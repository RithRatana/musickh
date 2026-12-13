# MusicKH AI — Database Ownership Map

MusicKH AI runs on the existing **Neon PostgreSQL** cluster (39 tables at Alembic revision `0005_scoped_identities`) with **zero database resets**. Each Java service owns its Flyway history table (`flyway_schema_history_<service>`) with `baseline-on-migrate: true`.

| Service | Exclusive Owned Tables |
|---|---|
| `auth-service` | `users`, `accounts`, `sessions` |
| `user-service` | `user_profiles`, `abuse_reports` |
| `admin-service` | `audit_logs`, `system_settings` |
| `subscription-service` | `plans`, `subscriptions` |
| `payment-service` | `payments` |
| `credit-service` | `credits`, `credit_transactions` |
| `music-service` | `projects`, `songs`, `generation_jobs`, `conversion_jobs`, `separation_jobs`, `processing_events`, `audio_stems`, `uploaded_files`, `generated_files`, `voice_models`, `voice_model_authorizations` |
| `ai-orchestrator-service` | `ai_agents`, `ai_providers`, `ai_provider_secrets`, `ai_models`, `ai_tools`, `ai_workflows`, `ai_workflow_runs`, `ai_agent_executions`, `ai_conversations`, `ai_messages`, `ai_knowledge_sources`, `music_engines`, `music_engine_secrets`, `ai_provider_usage_ledger` |
| `notification-service` | `notifications` |
| `analytics-service` | Read-only analytical queries (zero direct writes to operational tables) |
| `services/python/*` | Zero direct DB writes (stateless inference + S3/R2 + event callbacks) |
