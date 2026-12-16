# External AI access to the Admin API

The Admin Console's **AI Assistant** page issues short-lived bearer keys for an external AI tool caller. The key lets the caller use existing `/api/v1/admin/**` endpoints; it is not an MCP server and does not provide a separate tool protocol.

## Configure a connection

1. Sign in to the Admin Console as a `SUPER_ADMIN` and open **AI Provider Management → AI Assistant**.
2. Enable AI Assistant Access, then create a named key with the smallest required scope and expiry. Key creation requires the current administrator password.
3. Copy the key when it is shown. It is only returned once; the database stores a hash. If it is lost, revoke it and issue another key.
4. Configure the external AI's API client/tool caller with the deployment's API base URL and send the key as `Authorization: Bearer <key>`.
5. Give the AI caller the Admin API OpenAPI schema from the deployed backend `/openapi.json` (or `/docs`). The external AI provider itself must support API/tool calling; MusicKH does not silently proxy requests through that provider.

For example, an authorized read request is:

```sh
curl -H "Authorization: Bearer mkh_agent_<key>" \
  "https://<your-api-host>/api/v1/admin/overview"
```

Do not put the key in frontend code, prompts, source control, or logs. Store it in the external tool caller's secret store.

## Key permissions and limits

- `read` keys can call `GET`, `HEAD`, and `OPTIONS` Admin API endpoints.
- `write` keys can also call mutation methods on regular Admin API endpoints. This is broad Admin access, so only issue one to a trusted tool caller and use the shortest practical expiry.
- Both scopes are restricted to Admin API paths, expire after at most 90 days, can be revoked individually, and are disabled immediately by the global access switch.
- AI keys cannot use Admin authentication/account/role management, backup, session revocation, provider credential upload, or AI key management endpoints. They cannot satisfy `SUPER_ADMIN` checks.
- Mutating AI-key requests are recorded in the Admin audit log. The key owner's active Admin account is checked on each request.

Use the key activity list and audit log to review usage. Revoke a key immediately if its external tool is disconnected or the key may have been exposed.
