# MusicKH AI — Monitoring, Backup & Disaster Recovery

## 1. Observability & Monitoring

### Phase 1 (Trial — Zero Extra Vendor Overhead)
- **Cloudflare Workers Observability:** Enabled (`"observability": { "enabled": true }`) across all 4 Wrangler configs (`app`, `studio`, `admin`, `queue-consumer`) for request latency, 4xx/5xx rates, and queue consumer logs.
- **Backend Health Probe:** `GET /api/v1/health` reports API liveness, PostgreSQL connectivity, Redis/Queue status, and GPU worker status.
- **Admin Console Telemetry:** `https://admin.musickh.com/admin` displays total users, tracks, jobs, Redis/GPU health, recent job statuses, and security audit logs.
- **Non-Secret Platform Diagnostics:** `GET /api/platform/status` exposes runtime hosting mode and binding presence without leaking secrets.

### Phase 2+ (Public Launch & Growth)
- Synthetic uptime checks on `musickh.com`, `app.musickh.com`, `studio.musickh.com/login`, and `api.musickh.com/api/v1/health` (1-minute interval, alerts to Slack/email).
- Public status page on `status.musickh.com`.
- Structured JSON logs + Sentry error tracking (with PII/cookie scrubbing) + DLQ depth alerting on `musickh-ai-jobs-dlq`.

## 2. Backup Strategy

| Data Store | Mechanism | Retention | Recovery Target |
|---|---|---|---|
| **Neon PostgreSQL** | Neon built-in Point-in-Time Recovery (PITR) + scheduled `pg_dump` logical snapshots | Phase 1: 7 days PITR; Phase 2+: 30 days PITR + encrypted daily `pg_dump` to separate R2 backup bucket | RPO <= 5 min (PITR), RTO <= 30 min |
| **Cloudflare R2 Audio** | Private bucket with object versioning (Phase 2+) & `tmp/` 24h lifecycle cleanup | Active user tracks retained until deleted; `tmp/` purged after 24h | Durable 11-nines object storage |
| **Code & Infrastructure Config** | GitHub repository (`main` branch protection) + Wrangler configs + Alembic migrations | Full Git history | Redeploy from Git in < 5 min |

## 3. Logical Database Backup & Restore Commands

```bash
# Create compressed logical backup (run against Neon direct URL, never commit output)
pg_dump "$DATABASE_URL_DIRECT" --format=custom --no-owner --no-acl -f "musickh_backup_$(date +%Y%m%d_%H%M%S).dump"

# Restore into a fresh Neon branch first to verify integrity before swapping
pg_restore --clean --if-exists --no-owner --no-acl --dbname="$DATABASE_URL_RESTORE_BRANCH" musickh_backup_YYYYMMDD_HHMMSS.dump
```

## 4. Incident & Disaster Recovery Runbook

1. **Bad Frontend/Worker Deploy:** Run `npx wrangler rollback --config <wrangler-file>` (restores previous Worker version in < 30 seconds).
2. **Database Schema Regression:** Create a Neon branch from the timestamp immediately prior to the migration, verify data integrity, and promote or restore.
3. **RunPod GPU Outage / Cost Spike:** Set `GPU_PROVIDER=mock` or pause the queue consumer; jobs remain safely durably queued in `musickh-ai-jobs` / PostgreSQL without data loss.
4. **Suspected Credential Leak:** Rotate `SECRET_KEY`, `CSRF_SECRET_KEY`, `GPU_WORKER_SHARED_SECRET`, `R2_ACCESS_KEY_ID`, and `RUNPOD_API_KEY` immediately; revoking `user_sessions` forces re-authentication across all Studio and Admin sessions.
