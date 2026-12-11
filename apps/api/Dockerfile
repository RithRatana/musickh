FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl && rm -rf /var/lib/apt/lists/*

COPY apps/api/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY apps/api /app/apps/api
COPY apps/workers /app/apps/workers
COPY database /app/database

ENV PYTHONPATH=/app:/app/apps/api
WORKDIR /app/apps/api
EXPOSE 8000

CMD ["sh", "-c", "if [ \"${RUN_DATABASE_MIGRATIONS:-false}\" = \"true\" ]; then alembic upgrade head; fi; exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
