# Environment Variables Reference

Use `.env.development` for Local Development and `.env.production` for Production Deployment. Both root files are ignored by Git and must never be committed. FastAPI and the Java Admin service do not use a generic `.env` fallback.

## Where to Obtain Production Credentials
1. **Authentication Secrets (`SECRET_KEY`, `CSRF_SECRET_KEY`, `GPU_WORKER_SHARED_SECRET`)**:
   Generate locally with: `openssl rand -hex 32`
2. **Customer Neon PostgreSQL (`PYTHON_DATABASE_URL`)**:
   Use the existing `musickh` project and its environment-specific branch. Copy a pooled connection string using `postgresql+psycopg://...?sslmode=require`.
3. **Admin Neon PostgreSQL (`ADMIN_DATABASE_JDBC_URL`, `ADMIN_DATABASE_USERNAME`, `ADMIN_DATABASE_PASSWORD`)**:
   Use only the existing `musickh-ai-admin` project. Admin uses its separate JDBC URL and credentials; it never falls back to Customer `DATABASE_URL`.
4. **Cloudflare R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT_URL`)**:
   Cloudflare Dashboard → **R2 Object Storage** → Create a **private** bucket (`kh-music-ai-voice-private`) → **Manage R2 API Tokens** → Create API Token with Object Read & Write permissions.
5. **RunPod API Key (`RUNPOD_API_KEY`, `RUNPOD_POD_TEMPLATE_ID`)**:
   [RunPod Console](https://www.runpod.io/console/user/settings) → **API Keys** → Create Key. Create a Pod Template from `apps/workers/Dockerfile.gpu`.
6. **Domain Configuration (`FRONTEND_URL`, `CORS_ORIGINS`, `NEXT_PUBLIC_API_URL`)**:
   Set to your Cloudflare-proxied HTTPS domain (e.g., `https://khmusic.example.com`).
