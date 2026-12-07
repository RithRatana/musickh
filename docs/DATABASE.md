# Database Schema & Migrations

## Schema Overview (20 Tables)
All tables use UUID primary keys, `created_at` / `updated_at` UTC timestamps, foreign key constraints, and soft deletes (`deleted_at`) on user-owned creative assets:
- **Identity & Auth**: `users`, `sessions`, `accounts`, `user_profiles`
- **Creative Studio**: `projects`, `songs`, `uploaded_files`, `generated_files`, `voice_models`
- **AI Jobs**: `generation_jobs`, `conversion_jobs`, `separation_jobs` (indexed on `(user_id, status)` and unique `idempotency_key`)
- **Billing & Credits**: `credits`, `credit_transactions`, `plans`, `subscriptions`, `payments`
- **Operations**: `notifications`, `audit_logs`, `system_settings`

## Running Migrations & Seeds
```bash
cd apps/api
alembic upgrade head
python3 ../../database/seeds/seed.py
```
