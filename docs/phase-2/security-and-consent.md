# Unified Security and Consent

**Status:** Design only; no production policy change.

## Authorization model

Speech cloning requires the reference owner’s explicit consent. AI Cover requires both source-audio rights and target voice-model authorization. Training, inference, sharing, publishing, and evaluation are separate scopes. Consent records must include subject/owner, scope, evidence, version, timestamp, expiry, revocation, and affected model/artifacts.

Java is the trust boundary. Python receives only short-lived, scoped artifact references and job claims, writes no business records, and cannot select another tenant’s model. R2 objects remain private. Signed URLs are purpose- and time-limited. Logs redact secrets, tokens, audio URLs, and personal data.

Required controls include role and ownership checks, replay-resistant internal requests, input duration/size/concurrency limits, malware/content scanning, rate limits, audit trails, cancellation cleanup, quarantine, and revocation propagation. Public-figure and impersonation policy needs explicit legal/product decisions.

## Current gaps

The repository has useful storage, internal-token, authorization, and audit foundations, but unified consent scopes, source-rights records, speech-profile separation, revocation behavior, and Java ownership across legacy FastAPI jobs are not established. Existing development mocks must remain impossible to classify as real inference.
