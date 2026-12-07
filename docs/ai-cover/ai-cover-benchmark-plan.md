# AI Cover Studio Benchmark Plan

Date: 2026-12-03  
Status: Plan only; no benchmark executed

## Test corpus

Use only authorized, speaker-consented source vocals and target Voice Models.
Create held-out Khmer singing phrases spanning low/mid/high register, sustained
vowels, consonant-heavy lyrics, melisma, breath, dynamics, vibrato, ornament,
fast rhythm, slow ballad, and emotional delivery. Keep source stems and lyric
transcripts versioned and private.

## Objective measures

### Voice identity

- Speaker-embedding similarity between target references and converted vocals.
- Timbre/spectral comparisons across held-out phrases and registers.
- Identity consistency across repeated seeds and songs.

Metrics must be calibrated for singing and Khmer conditions. Report distributions
and confidence intervals, not invented single scores.

### Melody, pitch, and timing

- F0 contour correlation/error against source vocals.
- Voiced/unvoiced decisions and octave-error rate.
- Note onset/offset and phrase timing deviation.
- Rhythm alignment against instrumental or source-vocal timing.

### Khmer singing intelligibility

- Native-speaker lyric transcription and pronunciation annotations.
- Consonant, vowel, syllable, tone/prosody, and word-boundary review.
- ASR may assist triage but cannot replace native review.

### Audio and system quality

- Clipping, clicks, phasing, bleed, robotic artifacts, breath loss, and noise.
- Loudness, true peak, sample rate, channel layout, and codec integrity.
- Queue, separation, conversion, mix, export, and end-to-end latency.
- Peak GPU memory, CPU RAM, retries, failures, and temporary-file cleanup.

## Subjective listening tests

Use blinded randomized A/B or MUSHRA-style sessions with native Khmer singers or
experienced Khmer audio reviewers. Collect separate 1–5 ratings for:

- target singer identity similarity;
- timbre and pitch preservation;
- melody and rhythm preservation;
- Khmer lyric pronunciation;
- singing naturalness and expression;
- emotional delivery;
- artifacts and mix quality;
- consistency across multiple generations.

Do not combine dimensions until evaluators, baselines, and release thresholds
are approved. This document contains no benchmark results.

## Stage-isolation tests

Compare source → separation → RVC → mix separately. Retain original vocals,
instrumental, converted vocal, and final mix for blind diagnosis. Test RMVPE
against any alternative only after identical input, model, and runtime controls
are frozen.

## Reproducibility

Record job ID, model/index revision, extractor, settings, seed, runtime image,
GPU, source checksum, target-model authorization, and output checksum. No test
may use production user data or unapproved models.
