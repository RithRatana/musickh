# VoxCPM2 RunPod Non-Production Cost Estimate

Date: 2026-12-03  
Status: Estimate only — no resources created

## Current estimate

Expected current cost: **$0.00**. No RunPod Pod, Serverless endpoint, network
volume, or paid service was created or started.

## Provider reference pricing

RunPod's pricing page was updated December 1, 2026. It currently lists these
indicative Secure Cloud Pod prices:

| Candidate | VRAM | Listed Pod rate | 1-hour benchmark session |
|---|---:|---:|---:|
| RTX 4090 | 24 GB | $0.89/hour | $0.89 |
| A40 | 48 GB | $0.59/hour | $0.59 |
| L40S | 48 GB | $1.09/hour | $1.09 |

The console's live price, availability, storage, and any additional charges
must be checked immediately before approval. These are not invoices or a
guarantee of availability. See [RunPod pricing](https://www.runpod.io/pricing).

## Approval-gated test budget

Recommended first test: one RTX 4090 candidate for a maximum of 2 billable
hours, capped at the live console rate before creation. That budget covers image
startup, model load, Khmer acceptance tests, and cleanup, but the exact amount
cannot be finalized without current console pricing and the selected endpoint
type.

If the model does not fit 24 GB, stop the test and request separate approval for
a 48 GB GPU. Do not automatically fail over to a more expensive GPU.

No RunPod network volume or purchased storage is included in this estimate.
Model and audio artifacts should use the approved private R2 path; temporary
container disk is not durable storage.

## Cost controls before any approval

- Non-production project and resource names must be unambiguous.
- Maximum GPU workers: 1.
- Minimum Serverless workers: 0.
- Hard request and execution timeout.
- Daily spend breaker below the approved test ceiling.
- Explicit stop/delete checklist and post-test billing verification.
- No production credentials, user data, voice samples, or frontend access.

## Approval required

Before provisioning, the project owner must approve:

1. GPU class: RTX 4090 first candidate, with 48 GB fallback requiring a new
   approval.
2. Maximum billable hours and maximum dollar ceiling.
3. RunPod Secure Cloud region/project.
4. Whether a temporary private artifact destination is available.

Until those choices are approved, the actual GPU cost is not incurred and the
Phase A completion condition remains unmet.
