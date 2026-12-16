# MusicKH AI — `subscription-service`

Subscription Service: plans, pricing, active subscriptions, renewals, and subscription history.

## Port
`8084`

## Build & Test
```bash
mvn -f ../pom.xml -pl subscription-service test
```

## Health & OpenAPI
- `GET /api/v1/subscriptions/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
