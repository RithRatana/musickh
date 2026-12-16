FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl && rm -rf /var/lib/apt/lists/* \
    && addgroup --system app \
    && adduser --system --ingroup app --home /app app

COPY apps/api/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY --chown=app:app apps/api /app/apps/api
COPY --chown=app:app apps/workers /app/apps/workers
COPY --chown=app:app database /app/database

RUN mkdir -p /app/apps/api/storage_data && chown -R app:app /app

ENV PYTHONPATH=/app:/app/apps/api
ENV UVICORN_WORKERS=2
ENV FORWARDED_ALLOW_IPS="*"
WORKDIR /app/apps/api
USER app
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8000/api/v1/health || exit 1

CMD ["sh", "-c", "if [ \"${RUN_DATABASE_MIGRATIONS:-false}\" = \"true\" ]; then alembic upgrade head; fi; exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers ${UVICORN_WORKERS:-2} --proxy-headers --forwarded-allow-ips=\"${FORWARDED_ALLOW_IPS:-*}\""]
