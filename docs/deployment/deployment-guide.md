# MusicKH AI — Deployment Guide

- **Frontend (`apps/web`)**: Deployable to Cloudflare Pages / Edge or Node container.
- **Java Spring Boot Services (`services/java/*`)**: Deploy independently to container hosting (Hetzner, Cloud Run, or Kubernetes). Do NOT attempt to run JVM services inside Cloudflare Workers.
- **Python AI Services (`services/python/*`)**: Deploy GPU-bound services (`music-generation`, `vocal-separation`, `voice-conversion`) to RunPod / NVIDIA GPU nodes with lazy model loading; CPU services (`audio-processing`, `audio-enhancement`, `ai-orchestrator`) can run on standard CPU containers.
- **Database & Storage**: Existing Neon PostgreSQL + Cloudflare R2 / S3-compatible object storage.
