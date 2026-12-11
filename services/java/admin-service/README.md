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

## Gateway trust boundary

Protected Admin endpoints accept requests only from `api-gateway` using the
dedicated `ADMIN_GATEWAY_INTERNAL_TOKEN`. The gateway must validate the
existing host-only Admin session against the Admin authentication authority
before forwarding the verified actor identity.

Required headers on protected routes:
- `X-Internal-Token`: dedicated gateway-to-admin-service credential.
- `X-Actor-Id`: verified Admin account ID.
- `X-Actor-Role`: verified base role; must be `admin`.
- `X-Actor-Rbac-Role`: verified RBAC role slug returned by Admin authentication.

The service fails closed when the dedicated credential is unset, invalid, or
the verified Admin identity headers are missing. Do not reuse
`INTERNAL_SERVICE_TOKEN` for this trust boundary.

## Gradual routing

Java Admin routing remains disabled unless `ADMIN_SERVICE_BASE_URL` is set on
the API Gateway. Only the explicitly configured Admin route prefixes are
eligible for migration. Unmigrated Admin endpoints continue to use the existing
legacy FastAPI upstream. Configure the same `ADMIN_GATEWAY_INTERNAL_TOKEN`
secret on the API Gateway and Admin Service; never expose it to the browser.

## Deployment boundary

The repository's current Contabo Compose/Caddy configuration sends
`api.musickh.com` directly to the FastAPI `api:8000` container and does not
include the Java API Gateway. This Phase A change therefore hardens the
Gateway/Admin Service code path but does **not** alter live traffic by itself.
A separate, reviewed infrastructure change is required to add the Gateway to
the deployment and route API traffic through it. Do not set
`ADMIN_SERVICE_BASE_URL` until that Gateway path and the Admin Service network
reachability have been verified in staging.

**Database prerequisite:** the existing Admin Service configuration still has a
legacy `DATABASE_URL` fallback. Do not set `ADMIN_SERVICE_BASE_URL` or route
database-backed Admin endpoints until Phase B replaces that fallback with
required dedicated `JAVA_DATABASE_*` settings and verifies the separate
`music-ai-admin` database. This Phase A PR does not change database settings.
