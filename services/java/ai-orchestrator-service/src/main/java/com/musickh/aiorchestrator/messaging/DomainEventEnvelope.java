package com.musickh.aiorchestrator.messaging;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record DomainEventEnvelope(
        String eventId,
        String eventType,
        String schemaVersion,
        String correlationId,
        String idempotencyKey,
        Instant occurredAt,
        String producer,
        Map<String, Object> payload
) {
    public static DomainEventEnvelope of(String eventType, String correlationId, String idempotencyKey, Map<String, Object> payload) {
        return new DomainEventEnvelope(
                UUID.randomUUID().toString(),
                eventType,
                "1.0",
                correlationId,
                idempotencyKey,
                Instant.now(),
                "ai-orchestrator-service",
                payload
        );
    }
}
