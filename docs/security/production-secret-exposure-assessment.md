# Production Secret Exposure Assessment

Date: 2026-12-03  
Incident type: accidental secret output during repository audit  
Status: assessment only; no automatic rotation performed

## Summary

A broad `rg` command used during the Phase A audit matched `.env.production`
configuration lines and emitted values into tool output. No values are repeated
in this document. No credentials were copied into source files, committed, sent
to RunPod, or used for an API call by the audit.

Because connection material was visible in tool output, treat the confirmed
credentials as exposed and rotate them through the normal operator-controlled
procedure.

## Variable names in scope

### Confirmed exposed in the visible output

- `REDIS_URL`
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME`
- `R2_ENDPOINT_URL`

`REDIS_URL` contains Redis connection authentication. The R2 access-key pair
requires rotation. The account ID, bucket name, and endpoint are identifiers or
configuration, not independently rotatable credentials, but should be treated
as disclosed infrastructure metadata.

### Matched by the broad command but not confirmed as a non-empty exposed secret

- `RUNPOD_API_KEY`
- `RUNPOD_WORKER_URL`

The prior visible environment output showed the RunPod API key and worker URL as
unset. Do not rotate or create RunPod credentials solely from this incident;
verify their current state through the secret manager without printing values.

No evidence from the visible output establishes exposure of `SECRET_KEY`,
`CSRF_SECRET_KEY`, `INTERNAL_SERVICE_TOKEN`, `PROVIDER_SECRETS_MASTER_KEY`,
payment keys, OAuth secrets, email keys, or database passwords.

## Credentials requiring rotation

1. **Upstash/Redis authentication represented by `REDIS_URL`** — rotate the
   underlying Redis password/token and issue a new connection URL.
2. **Cloudflare R2 credentials represented by `R2_ACCESS_KEY_ID` and
   `R2_SECRET_ACCESS_KEY`** — revoke the exposed key pair and create a new
   least-privilege pair for the production bucket.

Do not rotate the variable names themselves. Do not change any production file
until an operator approves the maintenance window and has a rollback plan.

## Safe rotation steps

### Redis / Upstash

1. Confirm the affected database and current consumers without printing the
   connection string.
2. Create a replacement credential with the minimum required permissions and
   TLS-only access.
3. Store the replacement in the approved production secret manager.
4. Update the production `REDIS_URL` reference atomically during a maintenance
   window; do not commit it or paste it into logs/chat.
5. Restart/reload only the services that consume Redis.
6. Verify queue submission/consumption, idempotency, cancellation, rate limits,
   and session/OAuth state behavior.
7. Revoke the old credential and confirm no service still uses it.
8. Review Redis audit/access logs for unexpected use during the exposure window.

### Cloudflare R2

1. Identify the affected R2 account/bucket and current production consumers.
2. Create a replacement R2 access-key pair scoped to the required bucket and
   operations only; keep the bucket private.
3. Store the replacement in the approved secret manager.
4. Update `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` atomically during a
   maintenance window and restart/reload the consuming services.
5. Verify private upload, object existence, download, and short-lived signed
   URL generation.
6. Revoke the exposed pair and confirm it can no longer access the bucket.
7. Review R2 access logs and object changes for unauthorized activity.

## Containment and follow-up

- Do not paste any affected values into issue trackers, commits, CI logs, or
  support messages.
- Restrict `.env.production` permissions and prefer a managed secret store.
- Add a safe audit rule that prints only variable names and presence booleans,
  never values.
- Add secret scanning and redaction checks to CI and operational logging.
- Preserve TTS fail-closed until credential review is complete.

No automatic rotation, deletion, production deployment, database mutation, or
RunPod resource creation was performed.
