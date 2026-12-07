# Environment Variables Reference

Copy `.env.example` to `.env` at the project root. Never commit `.env` to Git.

## Where to Obtain Production Credentials
1. **Authentication Secrets (`SECRET_KEY`, `CSRF_SECRET_KEY`, `GPU_WORKER_SHARED_SECRET`)**:
   Generate locally with: `openssl rand -hex 32`
2. **Neon PostgreSQL (`DATABASE_URL`)**:
   Sign in to [Neon Console](https://console.neon.tech) → Create Project → Copy the pooled/direct PostgreSQL connection string (`postgresql+psycopg://...?sslmode=require`).
3. **Cloudflare R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT_URL`)**:
   Cloudflare Dashboard → **R2 Object Storage** → Create a **private** bucket (`kh-music-ai-voice-private`) → **Manage R2 API Tokens** → Create API Token with Object Read & Write permissions.
4. **RunPod API Key (`RUNPOD_API_KEY`, `RUNPOD_POD_TEMPLATE_ID`)**:
   [RunPod Console](https://www.runpod.io/console/user/settings) → **API Keys** → Create Key. Create a Pod Template from `apps/workers/Dockerfile.gpu`.
5. **Domain Configuration (`FRONTEND_URL`, `CORS_ORIGINS`, `NEXT_PUBLIC_API_URL`)**:
   Set to your Cloudflare-proxied HTTPS domain (e.g., `https://khmusic.example.com`).
