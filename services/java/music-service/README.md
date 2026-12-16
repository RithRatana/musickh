# MusicKH AI — `music-service`

Music Service: generation requests, job lifecycle, idempotency, cancellation, metadata, and generation history.

## Port
`8087`

## Build & Test
```bash
mvn -f ../pom.xml -pl music-service test
```

## Health & OpenAPI
- `GET /api/v1/music/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
