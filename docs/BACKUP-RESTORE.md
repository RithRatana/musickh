# Backup & Restore Guide (Neon PostgreSQL + Cloudflare R2)

## 1. Neon PostgreSQL Backups

### Built-In Point-in-Time Recovery (PITR)
- Neon automatically maintains continuous WAL history (branching / PITR) based on your Neon plan (24 hours on Free, 7–30 days on Launch/Scale).
- Before any schema migration, create a Neon recovery branch in the Neon Console or CLI:

```bash
neonctl branches create --name pre-migration-$(date +%Y%m%d)
```

### Logical Backups (`pg_dump` via Direct URL)
Always use the **direct** (non-pooled) Neon connection string (`DATABASE_DIRECT_URL`) for `pg_dump` and `pg_restore`:

```bash
export DATABASE_DIRECT_URL="postgresql://user:pass@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require"
mkdir -p backups
pg_dump "$DATABASE_DIRECT_URL" --format=custom --no-owner --no-acl -f "backups/musickh_$(date +%Y%m%d_%H%M%S).dump"
```

Or use the repository helper script:

```bash
./infrastructure/scripts/backup_db.sh
```

## 2. Database Restore Procedure

> **Warning**: Never restore directly over a live production database without creating a fresh Neon branch or snapshot first.

```bash
# Restore into a clean target database or Neon recovery branch
pg_restore --clean --if-exists --no-owner --no-acl \
  --dbname="$TARGET_DATABASE_DIRECT_URL" \
  backups/musickh_YYYYMMDD_HHMMSS.dump
```

Verify row counts and run Alembic version check after restore:

```bash
cd apps/api && alembic current
```

## 3. Cloudflare R2 Media Protection

- Enable **R2 Object Versioning** or periodic cross-bucket sync (`rclone sync`) for critical licensed voice model weights and completed user masters.
- Configure an R2 lifecycle rule to purge abandoned temporary uploads (`users/*/tmp/*`) after 24 hours.
- Never delete production R2 buckets or run bulk `rm` without explicit owner confirmation.
