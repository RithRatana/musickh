"""RabbitMQ transport for Beta AMQP deployments.

The transport is deliberately optional: importing the service does not require
RabbitMQ or aio-pika. If selected through QUEUE_BACKEND=rabbitmq, connection
failure is explicit and never silently falls back to memory.
"""
from __future__ import annotations

import asyncio
import json
import os
import uuid
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable

EXCHANGE = "musickh.events.v1"
DLX = "musickh.dlx.v1"
QUEUE_MAP: dict[str, tuple[str, str, str]] = {
    "music-generation": ("music.generation.q", "music.generation.requested.v1", "music.generation.dlq"),
    "vocal-separation": ("audio.separation.q", "audio.separation.requested.v1", "audio.separation.dlq"),
    "voice-conversion": ("voice.conversion.q", "voice.conversion.requested.v1", "voice.conversion.dlq"),
    "audio-enhancement": ("audio.enhancement.q", "audio.enhancement.requested.v1", "audio.enhancement.dlq"),
    "audio-processing": ("audio.processing.q", "audio.processing.requested.v1", "audio.processing.dlq"),
    "notification": ("notifications.dispatch.q", "notification.dispatch.v1", "notifications.dlq"),
}


def build_event(service: str, event_type: str, job: dict[str, Any]) -> dict[str, Any]:
    return {
        "eventId": str(uuid.uuid4()),
        "eventType": event_type,
        "schemaVersion": "1.0",
        "correlationId": job.get("correlation_id", "local"),
        "idempotencyKey": job["idempotency_key"],
        "occurredAt": datetime.now(timezone.utc).isoformat(),
        "producer": service,
        "payload": job,
    }


class RabbitMQJobTransport:
    name = "rabbitmq"

    def __init__(self, service: str, url: str | None = None, max_attempts: int = 3) -> None:
        self.service = service
        self.url = url or os.getenv("RABBITMQ_URL", "amqp://localhost:5672/")
        self.max_attempts = max(1, max_attempts)
        self._jobs: dict[str, dict[str, Any]] = {}
        self._connection: Any = None
        self._channel: Any = None
        try:
            import aio_pika  # type: ignore
            self._aio_pika = aio_pika
        except ImportError:
            self._aio_pika = None

    @property
    def available(self) -> bool:
        return self._aio_pika is not None

    def put_job(self, job: dict[str, Any]) -> None:
        self._jobs[job["job_id"]] = dict(job)

    def get_job(self, job_id: str) -> dict[str, Any] | None:
        return self._jobs.get(job_id)

    def cancel(self, job_id: str) -> dict[str, Any] | None:
        job = self._jobs.get(job_id)
        if job and job.get("status") in {"queued", "running"}:
            job["status"] = "cancelled"
            job["detail"] = "Cancelled by caller."
        return job

    async def connect(self) -> None:
        if self._aio_pika is None:
            raise RuntimeError("RabbitMQ selected but aio-pika is not installed.")
        if self._connection and not self._connection.is_closed:
            return
        self._connection = await self._aio_pika.connect_robust(self.url, timeout=5)
        self._channel = await self._connection.channel()
        await self._channel.set_qos(prefetch_count=1)
        self._exchange = await self._channel.declare_exchange(EXCHANGE, self._aio_pika.ExchangeType.TOPIC, durable=True)
        self._dlx = await self._channel.declare_exchange(DLX, self._aio_pika.ExchangeType.DIRECT, durable=True)
        queue_name, routing_key, dlq_name = QUEUE_MAP[self.service]
        queue = await self._channel.declare_queue(
            queue_name,
            durable=True,
            arguments={"x-dead-letter-exchange": DLX, "x-dead-letter-routing-key": dlq_name},
        )
        dlq = await self._channel.declare_queue(dlq_name, durable=True)
        await queue.bind(self._exchange, routing_key)
        await dlq.bind(self._dlx, dlq_name)
        self._queue = queue
        self._routing_key = routing_key

    async def close(self) -> None:
        if self._connection and not self._connection.is_closed:
            await self._connection.close()
        self._connection = None
        self._channel = None

    async def publish(self, job: dict[str, Any], event_type: str | None = None) -> str:
        await self.connect()
        event_type = event_type or QUEUE_MAP[self.service][1]
        body = json.dumps(build_event(self.service, event_type, job), separators=(",", ":")).encode()
        message = self._aio_pika.Message(
            body,
            content_type="application/json",
            delivery_mode=self._aio_pika.DeliveryMode.PERSISTENT,
            headers={"attempt": 1, "idempotencyKey": job["idempotency_key"]},
        )
        await self._exchange.publish(message, routing_key=self._routing_key)
        return job["job_id"]

    def enqueue(self, job: dict[str, Any], event_type: str | None = None) -> str:
        """Synchronous facade for the existing FastAPI sync submit handlers."""
        try:
            asyncio.get_running_loop()
        except RuntimeError:
            return asyncio.run(self.publish(job, event_type))
        asyncio.create_task(self.publish(job, event_type))
        return job["job_id"]

    async def consume(
        self,
        handler: Callable[[dict[str, Any]], Awaitable[None] | None],
        stop_event: asyncio.Event | None = None,
    ) -> None:
        await self.connect()
        stop_event = stop_event or asyncio.Event()

        consumer_tag = await self._queue.consume(lambda message: self._handle_message(message, handler))
        try:
            await stop_event.wait()
        finally:
            await self._queue.cancel(consumer_tag)
            await self.close()

    async def _handle_message(self, message: Any, handler: Callable[[dict[str, Any]], Awaitable[None] | None]) -> None:
        event = json.loads(message.body)
        job = event["payload"]
        if job.get("status") == "cancelled":
            await message.ack()
            return
        try:
            result = handler(job)
            if asyncio.iscoroutine(result):
                await result
            await message.ack()
        except Exception:
            attempt = int((message.headers or {}).get("attempt", 1))
            if attempt < self.max_attempts:
                retry = self._aio_pika.Message(
                    message.body,
                    content_type="application/json",
                    delivery_mode=self._aio_pika.DeliveryMode.PERSISTENT,
                    headers={**(message.headers or {}), "attempt": attempt + 1},
                )
                await self._exchange.publish(retry, routing_key=self._routing_key)
                # The retry copy is now durable; do not DLQ this transient attempt.
                await message.ack()
            else:
                # Rejecting without requeue routes only exhausted jobs to the configured DLX.
                await message.reject(requeue=False)


def create_job_transport(service: str, redis_url: str | None = None) -> Any:
    if os.getenv("QUEUE_BACKEND", "redis-streams").strip().lower() == "rabbitmq":
        return RabbitMQJobTransport(service)
    from app.adapters.redis_transport import RedisJobTransport
    return RedisJobTransport(service, redis_url)
