# MusicKH AI — `auth-service`

Authentication & Session Service: separate User/Admin domains, MFA/2FA, tokens, and environment-scoped Super Admin guardrails.

## Port
`8081`

## Build & Test
```bash
mvn -f ../pom.xml -pl auth-service test
```

## Health & OpenAPI
- `GET /api/v1/auth/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
