# MusicKH AI — Storage Architecture (Cloudflare R2)

## 1. Core Storage Policy

- **Zero Local Persistence in Production:** All user audio uploads, generated tracks, stems, voice models, and exports are stored in **private Cloudflare R2 buckets**.
- **Strict Private vs. Public Separation:**
  - **Private Bucket (`musickh-ai-media-private`):** All user uploads, generated WAV/MP3 files, separated vocals/instrumentals, converted tracks, and temporary processing files. **Public access MUST remain disabled.**
  - **Public Assets (Future Phase 3 `cdn.musickh.com`):** Only explicitly published Explore thumbnails or opt-in public previews may ever be placed in a separate public bucket. Private user audio is **never** placed in a public bucket.

## 2. Canonical Object Key Convention

Enforced by `buildSafeObjectKey()` (`apps/web/src/lib/platform/types.ts`) and `resolve_safe_path()` (`apps/api/app/core/security.py`):

```
users/{userId}/uploads/{uuid}.{ext}
users/{userId}/converted/{uuid}.{ext}
users/{userId}/instrumentals/{uuid}.{ext}
users/{userId}/vocals/{uuid}.{ext}
users/{userId}/covers/{uuid}.{ext}
users/{userId}/exports/{uuid}.{ext}
users/{userId}/tmp/{uuid}.{ext}
```

- Path traversal (`..`, leading `/`, null bytes) is rejected.
- Uploads are validated for **extension, MIME type, file size (`50 MB` audio / `10 MB` image), and magic-byte header signatures** before storage (`validate_upload_file` in `apps/api/app/core/security.py`).

## 3. Signed Upload & Download Flow (Ownership-Verified)

1. **Upload:**
   - Authenticated user requests an upload target via `/api/v1/library/*`.
   - Backend validates MIME/size, generates a scoped key under `users/{current_user.id}/...`, and issues a short-lived presigned `PUT` URL (`SIGNED_URL_EXPIRE_SECONDS=900`, i.e., 15 minutes) via `R2StorageAdapter.create_signed_upload_url()`.
2. **Download / Playback:**
   - Authenticated user requests a track or stem by ID.
   - Backend verifies `track.user_id == current_user.id` (or `role == "admin"`).
   - Backend issues a short-lived presigned `GET` URL (`900s`) via `R2StorageAdapter.create_signed_download_url()`.
   - Client streams directly from R2 without proxying large audio binaries through Cloudflare Workers memory.

## 4. Lifecycle & Cost Control

Configure an R2 Object Lifecycle Rule on `musickh-ai-media-private`:
- Prefix `users/*/tmp/`: Expire after **24 hours** (also supported by `StorageProvider.cleanupExpiredTempFiles()`).
- Multipart incomplete uploads: Abort after **1 day**.
- R2 has **$0 egress fees**, making it ideal for audio streaming both during Phase 1 (Cloudflare Workers) and after any future migration to Hetzner VPS.
