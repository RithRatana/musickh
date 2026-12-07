# MusicKH AI — `admin-service`

Internal Admin Service: Admin accounts, RBAC roles, permissions, immutable audit logs, and security posture (strictly role='admin').

## Port
`8083`

## Build & Test
```bash
mvn -f ../pom.xml -pl admin-service test
```

## Health & OpenAPI
- `GET /api/v1/admin/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
