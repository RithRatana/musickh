# Voice Studio Phase 1 Benchmark Plan

Date: 2026-12-03  
Status: Plan only; no benchmark executed

## Evaluation principles

Speaker identity preservation is the primary objective. Understandability or
low word error alone is insufficient. Every result must identify model revision,
reference clip, text/song, runtime, and evaluator protocol. No numerical result
is assumed before collection.

## Speech-cloning benchmark set

Build a consented, speaker-owned evaluation set with:

- clean enrollment references recorded in at least two sessions;
- held-out Khmer sentences not used for enrollment or training;
- short, medium, long, question, statement, number, name, and code-mixed cases;
- neutral, happy, sad, serious, and calm delivery prompts;
- quiet and realistic mild-noise evaluation conditions;
- a fixed transcript and phonetic/linguistic review notes from native speakers.

Representative synthetic Khmer prompts:

```text
សួស្តី ពិភពលោក។ នេះជាការសាកល្បងសំឡេងរបស់ខ្ញុំ។
តើថ្ងៃនេះអ្នកមានពេលទំនេរទេ?
សូមអានលេខ ១២៣៤៥៦ និងកាលបរិច្ឆេទ ២០២៦-១២-០៣ ឱ្យបានច្បាស់។
ខ្ញុំចូលចិត្តស្តាប់តន្ត្រីខ្មែរ ហើយចង់រក្សាសំឡេងធម្មជាតិរបស់ខ្ញុំ។
សូមនិយាយប្រយោគនេះដោយសម្លេងស្ងប់ស្ងាត់ ប៉ុន្តែមានអារម្មណ៍កក់ក្តៅ។
```

## Objective speech measures

- Speaker embedding similarity, using a documented evaluator and calibration
  set; report distributions, not a single invented score.
- Khmer character/word error using a documented ASR system, with native review
  of whether errors are transcription artifacts or pronunciation errors.
- F0/pitch contour distance and voiced/unvoiced stability.
- Timbre descriptors and spectral distance, interpreted only alongside human
  identity judgments.
- Prosody timing, pause placement, duration, clipping, silence, and loudness.
- Repeat-generation variance with fixed and varied seeds.
- Queue, model-load, inference, end-to-end latency, peak VRAM, and CPU RAM.

## Subjective speech measures

Use blind randomized A/B or MUSHRA-style sessions with at least three native
Khmer reviewers. Collect separate 1–5 ratings and comments for:

- speaker identity similarity;
- timbre preservation;
- Khmer pronunciation and vowel/consonant clarity;
- naturalness and sentence fluency;
- emotion/prosody appropriateness;
- consistency across repeated generations;
- audio artifacts and listening fatigue.

Do not collapse these into a release score until a review protocol and threshold
are approved. Do not report a score for untested audio.

## Singing benchmark

Use consented dry vocals and instrumental stems with held-out phrases. Compare:

- singing identity similarity against the authorized target;
- melody/F0 preservation against the source;
- timing and phoneme alignment;
- timbre stability across register and vowel changes;
- artifacts, breath/noise behavior, and mix quality;
- native Khmer lyric intelligibility where applicable.

Run source-vocal → UVR/Demucs → RVC → mix as separate measured stages. Preserve
original, separated, converted, and final artifacts for blind comparison.

## Acceptance protocol

1. Freeze model, code, runtime, reference, and test manifests.
2. Run objective tests with no production data.
3. Randomize and blind the listening set.
4. Have native Khmer reviewers annotate pronunciation and identity separately.
5. Compare against approved baselines and record confidence/variance.
6. Block promotion on consent, artifact, safety, or reproducibility failures.

No benchmark result or high-fidelity claim is made in this document.
