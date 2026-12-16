# Cloudflare R2 Private Storage Setup

1. Open **Cloudflare Dashboard → R2 Object Storage**.
2. Create a **private** bucket named `kh-music-ai-voice-private` (do NOT enable public `r2.dev` access).
3. Go to **R2 → Manage R2 API Tokens → Create API Token** with **Object Read & Write** scoped to `kh-music-ai-voice-private`.
4. Copy the **Account ID**, **Access Key ID**, **Secret Access Key**, and **S3 Endpoint URL** (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`) into `.env`.
5. Set `STORAGE_BACKEND=r2`. All user downloads will use short-lived S3 presigned URLs (`SIGNED_URL_EXPIRE_SECONDS=900`).
