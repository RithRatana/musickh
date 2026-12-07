FROM python:3.11-slim

WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
COPY apps/workers/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY apps/api /app/apps/api
COPY apps/workers/audio /app/apps/workers/audio
COPY apps/workers/separation /app/apps/workers/separation
COPY apps/workers/worker_runner.py /app/apps/workers/worker_runner.py

ENV PYTHONPATH=/app:/app/apps/api
CMD ["rq", "worker", "separation", "--url", "${REDIS_URL:-redis://redis:6379/0}"]
