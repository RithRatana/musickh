# MusicKH AI — `api-gateway`

Edge API Gateway: routing, correlation IDs, rate limiting, API versioning, and Strangler-Fig fallback to legacy FastAPI.

## Port
`8080`

## Build & Test
```bash
mvn -f ../pom.xml -pl api-gateway test
```

## Health & OpenAPI
- `GET /api/v1/gateway/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
