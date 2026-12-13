# MusicKH AI — `credit-service`

Credit Service: credit balances, atomic deductions, refunds, credit packages, and immutable credit ledger.

## Port
`8086`

## Build & Test
```bash
mvn -f ../pom.xml -pl credit-service test
```

## Health & OpenAPI
- `GET /api/v1/credits/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
