# Phase B — RTX 5090 Cost and Safety

Date: 2026-12-03  
Status: **PASS for preparation; NOT TESTED for billing**

## Estimate

Using the requested planning rate of approximately `$1.40/hour`:

| Test duration | Compute estimate |
|---:|---:|
| 30 minutes | $0.70 |
| 1 hour | $1.40 |
| 2 hours | $2.80 |

These are estimates only. They exclude any storage, network-volume, endpoint,
or other provider charges. No RunPod resource was created.

## Storage and artifact costs

Phase B should not purchase persistent GPU storage. Model weights must not be
downloaded in this phase. If Phase C is approved, confirm the live RunPod
console’s storage rate and use a short-lived, explicitly budgeted artifact plan.
R2 costs are separate from GPU compute and must use private lifecycle-managed
objects.

## Recommended guardrails

- Maximum one RTX 5090 worker.
- Maximum approved runtime: 2 hours for the first test.
- Minimum workers: zero when using Serverless.
- Hard queue, execution, idle, and total-runtime timeouts.
- Daily/test spend breaker set below or equal to the approved ceiling.
- No automatic fallback to a more expensive GPU.
- Stop only after pending and active job counts are zero.
- Delete the temporary worker and verify billing after the test.

## Safe shutdown

1. Stop accepting new test jobs.
2. Wait for the queue to drain or cancel the remaining test job.
3. Verify no active process or pending provider job remains.
4. Remove temporary artifacts through their approved cleanup path.
5. Stop/delete the non-production RunPod resource.
6. Confirm the provider console shows no running compute resource.
7. Record final runtime and cost; do not delete old credentials automatically.

## Approval required

Phase C requires explicit approval of the RTX 5090 resource, provider region,
Pod versus Serverless mode, maximum runtime, maximum dollar ceiling, and test
artifact location. This document is not authorization to spend.
