FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/* \
    && addgroup --system app \
    && adduser --system --ingroup app --home /app app

COPY apps/workers/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY --chown=app:app apps/api /app/apps/api
COPY --chown=app:app apps/workers /app/apps/workers

ENV PYTHONPATH=/app:/app/apps/api
USER app
CMD ["python3", "-m", "apps.workers.worker_runner"]
