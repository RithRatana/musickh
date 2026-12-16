# Voice Studio Phase 1 Implementation Roadmap

Date: 2026-12-03  
Status: Roadmap only; implementation requires separate approval

## Phase 0 — legal and product gates

- Pin the exact VoxPocket revision and model artifact.
- Obtain written commercial-use, hosting, derivative-model, and dataset-
  provenance clearance.
- Approve voice-owner consent language, retention, deletion, revocation, and
  abuse response.
- Define the permitted product scope: self-use cloning versus sharing,
  training, and redistribution.

## Phase 1 — domain and contract design

- Extend Java-owned contracts for voice profiles, enrollments, reference assets,
  speech-cloning jobs, model versions, evaluations, and audit events.
- Keep existing RVC conversion/separation jobs stable.
- Define provider-neutral worker dispatch and normalized job states.
- Add OpenAPI/AsyncAPI contracts before implementation.

## Phase 2 — speech enrollment foundation

- Implement owner/consent verification and revocation.
- Add secure reference upload and quality validation.
- Add profile lifecycle and private R2 retention/deletion policies.
- Add Java-owned credit reservation and job authorization.

## Phase 3 — isolated VoxPocket adapter

- Add a separate Python FastAPI worker with lazy model loading and truthful
  readiness.
- Pin runtime/model checksums and add CPU-safe contract tests.
- Integrate only through Java dispatch and private artifact references.
- Keep cloning unavailable until real evaluation passes.

## Phase 4 — RVC singing foundation

- Preserve existing RVC and UVR/Demucs services.
- Add authorized dataset manifests, model-version provenance, and training
  promotion gates without replacing current conversion behavior.
- Evaluate any additional SVC candidate separately before adoption.

## Phase 5 — evaluation and controlled release

- Run objective speaker/melody/pronunciation measures.
- Run blind native Khmer listening tests.
- Review abuse, consent, deletion, audit, and rollback behavior.
- Promote only a reviewed model version; retain an immediate disable switch.

## Dependencies

- Legal clearance and exact model revision.
- Non-production GPU approval and isolated worker image.
- Java job/credit contract ownership.
- Private R2 lifecycle and access controls.
- Native Khmer reviewers and evaluation data.
- Speaker-embedding/ASR evaluator selection and calibration.

## Risks

- Model card claims may not generalize to the authorized speaker or production
  text.
- Dataset provenance may be insufficient for commercial use or retraining.
- Voice identity metrics may be biased by recording conditions or evaluator.
- Speech cloning and singing conversion may require different profiles and
  consent scopes.
- Migration from FastAPI compatibility flow can duplicate job or credit state.
- Reference recordings and derived models are high-sensitivity biometric-like
  assets and require stricter retention and access controls.
