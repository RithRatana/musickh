# MusicKH AI — Google OAuth Production Configuration Guide

**Date:** 2026-12-03

## 1. Google Cloud Console Settings (`https://console.cloud.google.com/apis/credentials`)

### Authorised JavaScript Origins
- Development: `http://localhost:3000`, `http://studio.localhost:3000`
- Production: `https://app.musickh.com`, `https://studio.musickh.com`

### Authorised Redirect URIs
- Development (same-origin Next.js proxy — recommended):
  - `http://studio.localhost:3000/api/v1/auth/oauth/google/callback`
- Development (direct FastAPI testing):
  - `http://localhost:8000/api/v1/auth/oauth/google/callback`
- Production:
  - `https://api.musickh.com/api/v1/auth/oauth/google/callback`

## 2. Production Environment Variables (Secret Manager Only)
```env
APP_ENV=production
API_PUBLIC_URL=https://api.musickh.com
STUDIO_URL=https://studio.musickh.com
COOKIE_SECURE=true
COOKIE_SAMESITE=lax
USER_COOKIE_DOMAIN=.musickh.com
ADMIN_COOKIE_NAME=__Host-kh_admin_session
GOOGLE_CLIENT_ID=__SET_IN_DEPLOYMENT_SECRET_MANAGER__
GOOGLE_CLIENT_SECRET=__SET_IN_DEPLOYMENT_SECRET_MANAGER__
```

## 3. Database Migration Requirement Before Production Cutover
Run the additive, non-destructive migration (`services/java/auth-service/src/main/resources/db/migration/V2__user_approval_status.sql`) against Neon PostgreSQL before deploying:
```sql
ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) NOT NULL DEFAULT 'APPROVED';
CREATE INDEX IF NOT EXISTS idx_users_approval_status ON users (approval_status);
```
*(Preserves all existing users as `APPROVED`; new Google signups explicitly set `PENDING_APPROVAL`.)*
