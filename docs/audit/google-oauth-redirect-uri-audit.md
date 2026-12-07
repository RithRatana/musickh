# MusicKH AI — Google OAuth & Redirect URI Audit (READ-ONLY)

**Date:** 2026-12-03  
**Mode:** READ-ONLY inspection (no source code, env vars, or cloud settings modified)

---

## 1. Authentication Provider Implementation

- **Not NextAuth / Auth.js:** `next-auth` is not installed in `apps/web/package.json`.
- **Not Spring Boot OAuth2:** `spring-boot-starter-oauth2-client` is not present in `services/java/pom.xml` or `services/java/auth-service/pom.xml`.
- **Custom FastAPI OAuth2 Redirect (`apps/api/app/api/v1/auth.py`):**
  - `GET /api/v1/auth/oauth/{provider}/status` (`auth.py:273-283`) checks `bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET)`.
  - `GET /api/v1/auth/oauth/{provider}/start` (`auth.py:286-306`) builds the Google OAuth2 authorization URL (`https://accounts.google.com/o/oauth2/v2/auth`) and redirects the browser.
  - Frontend Login (`apps/web/src/app/login/page.tsx:137-142`) and Register (`apps/web/src/app/register/page.tsx:185-190`) call `/auth/oauth/google/status` and navigate to `${NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/auth/oauth/google/start`.

> **CRITICAL IMPLEMENTATION GAP FOUND:**  
> `apps/api/app/api/v1/auth.py` ends at line 333 with `oauth_start`. The callback handler **`GET /api/v1/auth/oauth/{provider}/callback` is NOT implemented yet**, and the generated `state` token is not persisted/validated server-side. Until `/api/v1/auth/oauth/google/callback` is implemented (code exchange, ID token verification, user upsert, `kh_session` cookie issuance, and redirect to Studio), Google will redirect to the callback URL and hit `HTTP 404 Not Found`.

---

## 2. Exact Callback / Redirect URI Formula in Source Code

In `apps/api/app/api/v1/auth.py` (lines 292–293):

```python
callback_origin = (settings.API_PUBLIC_URL or settings.FRONTEND_URL).rstrip("/")
callback = f"{callback_origin}/api/v1/auth/oauth/{p}/callback"
```

In `apps/api/app/core/config.py` (lines 31–35):
- `API_PUBLIC_URL` defaults to `http://localhost:8000`
- `FRONTEND_URL` defaults to `http://localhost:3000`
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` default to `""` (empty)

---

## 3. OAuth Client Sharing Across Surfaces

| Surface | Uses Google OAuth? | OAuth Client |
| :--- | :---: | :--- |
| **Public Web (`app.musickh.com`)** | Yes (`/login`, `/register`) | Shared single customer OAuth client (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`) |
| **User Studio (`studio.musickh.com`)** | Yes (`/login`, `/register`) | Same shared single customer OAuth client (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`) |
| **Admin Console (`admin.musickh.com`)** | **No** | Strictly isolated email + password + TOTP MFA (`/api/v1/admin/auth/login`, host-only `kh_admin_session`) |

---

## 4. Exact URLs for Google Cloud Console → Authorised Redirect URIs

### Local Development
Enter this exact URI (matches current `API_PUBLIC_URL=http://localhost:8000`):
```text
http://localhost:8000/api/v1/auth/oauth/google/callback
```

*(Optional, only if you later set `API_PUBLIC_URL` to the Next.js proxy origin in local dev):*
```text
http://studio.localhost:3000/api/v1/auth/oauth/google/callback
http://localhost:3000/api/v1/auth/oauth/google/callback
```

### Production
Enter the URI matching the `API_PUBLIC_URL` configured in your production environment:
- If the backend is exposed at `https://api.musickh.com` (`API_PUBLIC_URL=https://api.musickh.com`):
  ```text
  https://api.musickh.com/api/v1/auth/oauth/google/callback
  ```
- If `/api/v1/*` is reverse-proxied under `https://app.musickh.com` (`API_PUBLIC_URL=https://app.musickh.com`):
  ```text
  https://app.musickh.com/api/v1/auth/oauth/google/callback
  ```

### Authorised JavaScript Origins (if configured in Google Cloud Console)
- Development: `http://localhost:3000`, `http://studio.localhost:3000`, `http://localhost:8000`
- Production: `https://app.musickh.com`, `https://studio.musickh.com`, `https://api.musickh.com`

---

## 5. Summary of Required Next Engineering Step
Before Google Sign-In can complete end-to-end, implement `GET /api/v1/auth/oauth/google/callback` in `apps/api/app/api/v1/auth.py` with server-side `state` verification (CSRF protection), Google token exchange, verified email/profile lookup, `kh_session` HttpOnly cookie issuance, and safe redirect to Studio (`STUDIO_URL`).
