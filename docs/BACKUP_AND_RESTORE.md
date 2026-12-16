# Backup and Restore Guide

## Automated Database Backup
Set `DATABASE_URL` in your environment and run:
```bash
./infrastructure/scripts/backup_db.sh
```
This creates a compressed `.sql.gz` dump and a `.sha256` checksum in `./backups/`.

## Restoring from Backup
```bash
./infrastructure/scripts/restore_db.sh ./backups/khmusic_YYYYMMDD_HHMMSS.sql.gz
```
Neon PostgreSQL also provides Point-in-Time Recovery (PITR) branches in the Neon Console.
