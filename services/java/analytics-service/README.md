# MusicKH AI — `analytics-service`

Analytics Service: read-only platform analytics, usage analytics, revenue reporting, and operational metrics.

## Port
`8090`

## Build & Test
```bash
mvn -f ../pom.xml -pl analytics-service test
```

## Health & OpenAPI
- `GET /api/v1/analytics/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
