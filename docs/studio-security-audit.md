# Studio Security Audit

## Verified controls

- Studio routes require the `kh_session` cookie and middleware session validation.
- Admin routes use a separate admin cookie and role verification.
- Navigation is server-filtered and direct route access is checked by `/studio/navigation/check-access`.
- Library, project, job, conversion, and notification operations are scoped to the authenticated user.
- Cookie-authenticated mutations use CSRF verification.
- File upload/download paths use existing validation and authorized retrieval.
- Credits are deducted/refunded server-side; the frontend cannot set a balance.
- Internal AI/service credentials are not sent to the browser.

## Remaining findings

The live Studio frontend still uses the FastAPI compatibility layer while Java service migration is incomplete. GPU-backed generation, RVC, and separation remain dependent on configured workers; local mock mode must not be represented as production inference. Payment checkout, account deletion, playlists, and playback-history workflows need backend contracts before UI actions can be enabled.
