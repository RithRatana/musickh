# MusicKH AI — `user-service`

Customer User Service: profiles, preferences, verification, status, and lifecycle (strictly role='user').

## Port
`8082`

## Build & Test
```bash
mvn -f ../pom.xml -pl user-service test
```

## Health & OpenAPI
- `GET /api/v1/users/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
