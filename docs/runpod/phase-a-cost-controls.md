# Phase A — RTX 5090 Cost Controls

Date: 2026-12-03  
Status: Controls design only; no billable resource created.

## Hard controls

- Non-production RunPod project and naming namespace.
- Maximum one worker during Phase A.
- Serverless minimum workers: zero.
- No automatic GPU-class fallback without approval.
- Maximum queue wait, job runtime, worker lifetime, and idle timeout.
- Daily and test-total dollar breakers enforced before dispatch.
- Maximum retries per job; no retry storm after model/runtime failures.
- Start only when pending work exists; stop only with zero pending and active jobs.
- Reconcile orphaned workers and verify billing after shutdown.
- No purchased network volume or durable GPU storage in Phase A.

## Budget model

Use the live RunPod console rate at approval time:

```text
maximum_compute_cost = approved_hourly_rate * approved_billable_hours
maximum_test_cost = maximum_compute_cost + explicitly approved storage/egress
```

RunPod’s published pricing is dynamic. The current pricing page lists RTX 5090
Pod and Serverless rates separately, so the selected execution mode must be
part of approval. Do not use a stale estimate or treat a published rate as a
guarantee of availability.

- [RunPod pricing](https://www.runpod.io/pricing)

## Suggested first-test ceiling

Proposed starting guardrail: one RTX 5090 worker, a two-hour maximum runtime,
and a dollar ceiling equal to two times the live console hourly rate. This is a
proposal, not authorization. If the model does not fit or the runtime is not
compatible, stop and request a new approval rather than falling back silently.

## Data and storage controls

Use synthetic Khmer text only. Do not use production users, voice samples,
cookies, API keys, or production R2 credentials. Any temporary artifact must be
private, short-lived, and deleted after verification. No public audio URL may be
created.

## Approval checklist

Before provisioning, the project owner must approve:

1. RTX 5090 resource type and RunPod region.
2. Pod versus Serverless mode for the test.
3. Maximum billable hours and dollar ceiling.
4. Temporary private artifact destination.
5. Explicit post-test stop/delete owner.

Until these are approved, Phase A remains preparation only.
