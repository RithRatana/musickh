FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*

COPY apps/workers/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY apps/api /app/apps/api
COPY apps/workers /app/apps/workers

ENV PYTHONPATH=/app:/app/apps/api
CMD ["python3", "-m", "apps.workers.worker_runner"]
