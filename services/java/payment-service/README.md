# MusicKH AI — `payment-service`

Payment Service: payment providers, transactions, verification, refund workflows, and HMAC-SHA256 webhook verification.

## Port
`8085`

## Build & Test
```bash
mvn -f ../pom.xml -pl payment-service test
```

## Health & OpenAPI
- `GET /api/v1/payments/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
