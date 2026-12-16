# MusicKH AI — `ai-orchestrator-service`

AI Orchestrator Service: engine selection, provider routing, capabilities, Studio AI MusicKH-only policy, and $10 external cap.

## Port
`8088`

## Build & Test
```bash
mvn -f ../pom.xml -pl ai-orchestrator-service test
```

## Health & OpenAPI
- `GET /api/v1/ai-orchestrator/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
