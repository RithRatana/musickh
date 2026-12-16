# MusicKH AI — `notification-service`

Notification Service: email notifications, in-app notifications, preferences, and delivery history.

## Port
`8089`

## Build & Test
```bash
mvn -f ../pom.xml -pl notification-service test
```

## Health & OpenAPI
- `GET /api/v1/notifications/status`
- `GET /actuator/health`
- `GET /v3/api-docs`
