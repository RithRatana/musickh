# Phase B — Khmer TTS Acceptance Tests

Date: 2026-12-03  
Status: **NOT TESTED — no audio generated**

## Evaluation method

Use at least three native Khmer speakers, preferably including one linguist or
experienced Khmer voice reviewer. Each clip should be evaluated blind against
the reference text. Record per-clip scores, reviewer comments, and disagreement;
do not infer quality from waveform validity alone.

Suggested 1–5 rubric:

- 1 = unusable, 3 = understandable with material defects, 5 = release quality.

## Representative synthetic sentences

```text
សួស្តី ពិភពលោក។ នេះជាការសាកល្បងសំឡេងខ្មែររបស់ MusicKH AI។
ខ្ញុំចូលចិត្តស្តាប់តន្ត្រីខ្មែរ និងរៀនពាក្យថ្មីៗរាល់ថ្ងៃ។
ថ្ងៃនេះអាកាសធាតុល្អ ហើយយើងនឹងចាប់ផ្តើមការងារនៅម៉ោងប្រាំបីព្រឹក។
សិល្បកររូបនេះច្រៀងបទចម្រៀងថ្មីមួយដែលមានចង្វាក់ស្រទន់ និងមានអត្ថន័យជ្រាលជ្រៅ។
សូមអានលេខ ១២៣៤៥៦ និងកាលបរិច្ឆេទ ២០២៦-១២-០៣ ឱ្យបានច្បាស់។
```

Add a longer paragraph and named entities after the short-sentence gate passes.
Keep all test text synthetic and avoid personal data.

## Test categories

| Category | What native reviewers check | Evidence required |
|---|---|---|
| Pronunciation | Correct Khmer word and syllable pronunciation | Per-word error notes and score |
| Consonants/vowels | Clarity of difficult consonant clusters, vowel length, and diacritics | Annotated clips and score |
| Tone/prosody | Natural pitch movement, stress, pauses, and question/statement contours | Blind reviewer score |
| Fluency | Sentence rhythm, word boundaries, and absence of robotic breaks | Reviewer score/comments |
| Naturalness | Human-likeness and appropriateness of speaking style | Reviewer score/comments |
| Consistency | Same voice identity across repeated generations | Pairwise comparison |
| Audio quality | No clipping, buzzing, dropouts, silence, or artifacts | Playback/ffprobe plus reviewer score |
| Latency | Queue, load, generation, and total response time | Timestamped job metrics |

## Technical acceptance checks

- Audio decodes successfully and is playable.
- Sample rate and channel count match the declared output contract.
- Duration is within the requested limit.
- RMS/peak levels are sane and no clipping is detected.
- Same request completes repeatedly without worker leakage or progressive VRAM
  growth.
- Failures do not leave temporary files or unauthorized R2 objects.

No category has a result in Phase B. No Khmer audio quality or cloning claim is
made without actual inference and human evaluation.
