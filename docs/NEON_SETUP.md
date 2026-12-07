# Neon PostgreSQL Setup

1. Create a project in [Neon Console](https://console.neon.tech) (select Singapore `ap-southeast-1` for lowest latency to Cambodia).
2. Copy the PostgreSQL connection string and replace `postgresql://` with `postgresql+psycopg://` (keeping `?sslmode=require`).
3. Set `DATABASE_URL` in `.env`.
4. Run migrations and seed:
   ```bash
   docker compose -f docker-compose.prod.yml run --rm api alembic upgrade head
   docker compose -f docker-compose.prod.yml run --rm api python3 /app/database/seeds/seed.py
   ```
