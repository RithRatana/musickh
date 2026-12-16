# Unified Implementation Sequence

**Status:** Recommended order; implementation requires separate approval.

1. Resolve model, dataset, commercial-use, voice-rights, and abuse-policy questions.
2. Define versioned OpenAPI/AsyncAPI contracts and make Java the creation/lifecycle authority.
3. Add consent, rights, ownership, artifact, and audit concepts with additive migrations and rollback plans.
4. Harden the cover pipeline using existing separation, pitch, RVC, cleanup, mix, and export components; do not duplicate them.
5. Build the isolated speech worker only after its model/license/readiness gate passes.
6. Add evaluation, native Khmer listening panels, release gates, metrics, and operator runbooks.
7. Migrate legacy compatibility jobs, reconcile states, then retire them only with rollback evidence.

## Verification gates

Contract tests must cover idempotency, authorization, consent, credits, retries, cancellation, timeout, DLQ, and artifact ownership. Worker tests must cover readiness, malformed inputs, cleanup, bounded resources, and internal authentication. Integration tests require real configured workers; mocks are permitted only for unit/contract tests. Native Khmer evaluators must assess pronunciation, identity, naturalness, pitch, timing, artifacts, and consistency without invented scores.
