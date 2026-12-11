# Neon PostgreSQL Setup

1. Use the existing Customer project `musickh` in Singapore. Local Development uses its `develop` branch; Production uses its `production` branch.
2. Use the existing Admin project `musickh-ai-admin` (`silent-math-73096881`), branch `production`, database `neondb`, and role `neondb_owner`. Local and Production Admin share this database.
3. Set the Customer pooled URL as `PYTHON_DATABASE_URL` with `postgresql+psycopg://` and `sslmode=require`. Set Admin's credential-free JDBC URL as `ADMIN_DATABASE_JDBC_URL` and its separate username/password variables. Never put Admin credentials in Customer or frontend processes.
4. Store environment-specific settings in `.env.development` and `.env.production`. The Java Admin loader reads only Admin-scoped variables; FastAPI requires `PYTHON_DATABASE_URL` and has no generic database fallback.
5. Migrations are disabled at service startup by default. Do not enable Alembic or Flyway until the existing schema has been reviewed and a backup and explicit migration approval are in place.
