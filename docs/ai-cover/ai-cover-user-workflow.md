# AI Cover Studio User Workflow

Date: 2026-12-03  
Status: Design only; implementation not authorized

## User-facing flow

### 1. Prepare source

The user uploads an audio file and sees accepted formats, maximum size, maximum
duration, and a rights declaration. The backend validates the file before it is
eligible for processing. Invalid files receive actionable errors and create no
billable job.

### 2. Confirm rights

The user confirms they own or are authorized to use the source recording and
that the selected target Voice Model is authorized for this cover. Consent and
rights scope are recorded before job creation. The UI must not imply that a
public figure or arbitrary singer may be cloned.

### 3. Select target model

Only active, license-reviewed, user-authorized models appear. Each model shows
language, permitted use, version, limitations, and whether singing conversion is
supported. Unready models are disabled rather than silently replaced.

### 4. Configure processing

The user selects separation mode, pitch extractor where permitted, pitch shift,
index rate, protection, output format, and optional conservative cleanup. Safe
defaults are server-enforced. The UI explains that extreme pitch changes can
reduce identity and melody quality.

### 5. Submit and track

Java creates the job, reserves credits, and returns `202 Accepted`. The user
sees queued, separating, pitch-analysis, converting, cleaning, mixing,
exporting, completed, failed, or cancelled states with bounded progress.

Retry is available only for retryable failures and must not double-charge.
Cancellation stops future stages and cleans temporary artifacts.

### 6. Preview and compare

Completed jobs provide authorized previews for original source, separated
vocals, converted vocals, instrumental, and final mix where policy permits.
Comparison controls must preserve lineage and never expose another user's files.

### 7. Export

The user requests WAV or MP3 export. Java verifies ownership and returns a
short-lived signed URL. Files remain private by default and follow retention,
deletion, and visibility rules.

## Empty/error states

The UI must distinguish invalid source, missing rights, unavailable model,
insufficient credits, queue delay, worker failure, timeout, cancellation, R2
failure, and policy denial. It must never show success for mock or
`model_not_configured` processing.

## Admin/operator views

Admins need job stage/error visibility, model version/license status, spend and
GPU telemetry, retry/cancel controls, artifact quarantine, and audit history.
Admin actions must remain separate from user authorization and be immutable in
the audit log.
