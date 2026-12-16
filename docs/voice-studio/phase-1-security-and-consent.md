# Voice Studio Phase 1 Security and Consent

Date: 2026-12-03  
Status: Design only; no security implementation added

## Consent model

Voice cloning is permitted only for an explicitly identified original speaker
or an authorized representative with documented authority. Consent must specify:

- speaker identity and verification method;
- exact reference recordings and permitted use;
- speech cloning, singing conversion, training, evaluation, sharing, and
  redistribution scopes separately;
- languages, styles, duration, audience, and commercial purpose;
- start date, expiry, revocation, and deletion rights;
- model derivative and checkpoint permissions;
- abuse reporting and emergency disable terms.

Enrollment consent must not imply training or redistribution consent. Revocation
must block new jobs immediately and schedule deletion of references, derived
artifacts, and model versions where legally and operationally required.

## Reference recording controls

- Verify authenticated owner/representative before upload.
- Validate file type, size, duration, channel count, sample rate, magic bytes,
  malware status, clipping, silence, noise, and speech purity.
- Require transcript alignment for cloning prompts.
- Store references privately in R2 under non-guessable user/profile/job keys.
- Encrypt in transit and restrict access to the owning workflow and approved
  operators.
- Never expose permanent URLs, filesystem paths, or worker-public endpoints.
- Apply retention and deletion jobs with auditable completion records.

## Authorization and job security

Java must enforce authentication, role/ownership, voice-profile permissions,
consent scope, credit reservation, rate limits, quotas, idempotency, and job
state. Python must accept only authenticated internal calls and scoped artifact
references. Python must not write Neon business tables or debit credits.

Use correlation IDs, replay-resistant service authentication, bounded payloads,
retry limits, timeout/cancellation propagation, DLQ handling, and redacted
structured logs. Do not log text, audio URLs, tokens, reference paths, or raw
model prompts by default.

## Model and dataset governance

The referenced VoxPocket model page labels the model Apache-2.0. That does not
resolve the full training-data rights. The card states the full dataset contains
real recordings and voice clones, while the public preview dataset is separately
marked with an `other` license. Legal review must verify provenance, consent,
commercial use, derivative training, redistribution, and upstream/base-model
obligations before any hosted or fine-tuned use.

Every model version must record source revision, artifact checksum, license
review, dataset manifest, consent scope, trainer/operator, evaluation results,
and disable/rollback state. Do not import public voice models without an
authorization and provenance review.

## Abuse prevention

- Block celebrity/public-figure impersonation and unauthorized third-party
  voices.
- Require explicit owner attestation for every new profile and training run.
- Add rate, duration, and concurrency limits.
- Maintain immutable audit events for enrollment, generation, download, share,
  model promotion, revocation, and deletion.
- Provide abuse reporting, rapid profile disablement, artifact quarantine, and
  incident investigation.
- Watermark or provenance-tag outputs if product/legal review requires it.

## Existing controls and gaps

Existing code provides server-side ownership/RBAC patterns, consent flags for
RVC/TTS boundaries, private R2 adapters, signed URLs, internal tokens,
idempotency, credits, and audit structures. These controls are not yet a
complete speech-profile consent system. No new security behavior is claimed by
this document.
