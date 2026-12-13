# MusicKH AI — Zero-Shot Singing Voice Conversion Engine Evaluation

Date: 2026-12-03  
Scope: Audit only. No source code, database schema, VoxPocket asset, model,
Docker image, GPU worker, or paid resource was changed or started.

## Decision summary

**Best technical fit for the requested workflow:** Seed-VC's released
singing-voice-conversion model (`seed-uvit-whisper-base`) because it explicitly
supports zero-shot singing voice conversion from a short reference and exposes
F0 conditioning for singing. The official repository lists this model as a
44.1 kHz, 200M-parameter SVC model and recommends 30–50 diffusion steps for
singing inference. [Seed-VC repository](https://github.com/Plachtaa/seed-vc#usage)

**Production recommendation:** conditional pilot only; **not production-cleared
yet**. The repository is archived/read-only (November 21, 2025) and identifies
the code as GPL-3.0. That creates a material legal/distribution and maintenance
review before using it in a proprietary MusicKH AI deployment. The model
weights and upstream components require their own license review. [Seed-VC
repository status and license](https://github.com/Plachtaa/seed-vc), [Seed-VC
license marker](https://github.com/Plachtaa/seed-vc/blob/main/LICENSE)

**Current project status:** the existing RVC path remains appropriate for
pre-trained, authorized voice models, but it does not satisfy
`Upload Song + Reference Voice` zero-shot conversion. No evaluated engine is
currently proven for Khmer singing or real GPU production in this repository.

## Existing MusicKH AI integration boundary

The current architecture can host a new engine without duplicating the
business pipeline:

```text
Next.js /dashboard/voice-conversion
  -> existing FastAPI compatibility API /song-conversion/*
  -> existing Java-target job/credit/auth boundary (target architecture)
  -> Redis/RQ job queue and apps/workers/worker_runner.py
  -> Demucs separation
  -> selected singing VC adapter (currently RVC)
  -> existing mix/normalize/storage/signed URL flow
```

Evidence from the checkout:

- `apps/web/src/app/dashboard/voice-conversion/page.tsx` already uploads a
  source song and optional reference, selects a model, submits a job, displays
  stages, previews A/B audio, and exposes downloads.
- `apps/api/app/api/v1/song_conversion.py` validates audio, stores private
  uploads, applies rights confirmations, debits credits, queues jobs, and
  serializes signed artifact URLs.
- `apps/workers/worker_runner.py` already performs separation, conversion,
  mixing, stem packaging, status events, retry/cancel handling, and refunds.
- `apps/workers/gpu_server.py` exposes authenticated `/infer/separate` and
  `/infer/rvc` endpoints; its Demucs/RVC readiness is fail-closed.
- `apps/workers/rvc/rvc_adapter.py` explicitly rejects a non-empty reference
  on the real RVC path. The frontend's Seed-VC-style reference UI therefore
  cannot complete through the current RVC adapter.
- `apps/workers/separation/demucs_adapter.py` already consumes the worker's
  vocal/instrumental ZIP contract.

The appropriate future change is an engine adapter and explicit engine/model
capability selection inside this boundary, not a second upload/job/storage
system. This report does not make that change.

## Engine comparison

| Engine | Reference-only singing conversion | Audio / singing fit | GPU / speed evidence | License / maintenance | Assessment |
|---|---|---|---|---|---|
| **Seed-VC SVC** (`seed-uvit-whisper-base`) | **Yes, intended use**; official inference enables `f0-condition` for SVC and accepts source plus reference audio. | Strongest direct fit. Official model is 44.1 kHz and described as strong zero-shot SVC. Paper reports competitive F0 and naturalness, but its singing evaluation is M4Singer/Chinese, not Khmer. | 200M parameters; official README gives 30–50 diffusion steps for singing and a separate tiny VC model is marked real-time. No authoritative RTX 4090 VRAM or full-song latency number was found; measure it. | Code repository marked GPL-3.0 and archived/read-only. Model/upstream/data terms still need separate review. | **Best technical candidate; legal/maintenance gate required.** |
| **RVC v2** (current) | **No** for an arbitrary new reference; requires an already-trained target `.pth`, optional `.index`, and runtime assets. | Often good for a validated target model and preserves source F0/prosody well, but quality depends on target model training, pitch extractor, and separation. It is not zero-shot. | Existing Docker pins a runtime input and uses CUDA/PyTorch; official RVC docs describe model/index directories and CUDA verification. Official project reports low-latency real-time figures, but not this full-song pipeline or RTX 4090 result. | RVC WebUI code is MIT; individual voice models/datasets may have different rights. Project is active enough to reuse, but target model provenance is the critical issue. [RVC docs](https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI/blob/main/docs/en/README.en.md), [RVC license](https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI/blob/main/LICENSE) | **Keep for existing authorized model library; not the requested reference-only engine.** |
| **So-VITS-SVC** | Generally **no** for this requirement; standard deployments use a trained singer checkpoint rather than arbitrary reference-only inference. | Singing-focused and can preserve pitch/rhythm with a trained model, but not a zero-shot production answer here. | Mature community patterns exist, but no project-specific RTX 4090/VRAM/latency evidence was found. | Common upstream repository is AGPL-3.0 and archived in 2023; this is a significant commercial/maintenance concern. [Repository](https://github.com/svc-develop-team/so-vits-svc) | **Not recommended for this zero-shot product goal.** |
| **LDM-SVC / SaMoye** | Research papers explicitly target zero-shot/any-to-any SVC from short singer data. [LDM-SVC](https://www.isca-archive.org/interspeech_2024/chen24e_interspeech.pdf), [SaMoye](https://arxiv.org/abs/2407.07728) | Potentially relevant research quality, but no reviewed maintained runtime, reproducible deployment contract, Khmer evidence, or accepted license/weight provenance was found in this audit. | Benchmark and hardware data are not sufficient to size this project's RTX 4090 service. | Research/deployment uncertainty is high. | **Research alternatives, not production candidates without a separate implementation review.** |
| **OpenVoice / CosyVoice** | Zero-shot reference cloning mainly targets speech/voice generation. Seed-VC's paper evaluates them as speech VC baselines; they are not the selected singing SVC path. | Do not assume speech cloning will preserve a sung melody, lyrics, vibrato, and timing. | Their published runtimes are not evidence for this singing workflow. | OpenVoice V1/V2 repository states MIT; CosyVoice repository states Apache-2.0, but model/data terms and singing behavior still require review. [OpenVoice](https://github.com/myshell-ai/OpenVoice), [CosyVoice](https://github.com/QwenAudio/CosyVoice) | **Do not use as a singing-conversion substitute.** |

## Audio quality and Khmer assessment

### What Seed-VC evidence supports

The Seed-VC paper reports a zero-shot SVC comparison on the M4Singer dataset:
Seed-VC scored F0 correlation `0.9375`, F0 RMSE `33.35`, speaker similarity
`0.7405`, and CER `19.70`; the RVCv2 baseline scored F0 correlation `0.9404`,
F0 RMSE `30.43`, speaker similarity `0.7264`, and CER `28.46`. The paper reports
these as research results, not a guarantee for MusicKH audio. [Seed-VC paper,
singing evaluation](https://arxiv.org/abs/2411.09943)

This suggests a tradeoff: Seed-VC may adapt an unseen singer and preserve lyrics
better in that evaluation, while RVCv2 had slightly better pitch error. It does
not establish that Seed-VC sounds better in Khmer, on Khmer phonemes, or on
MusicKH's source recordings.

### Khmer singing is unverified

- The cited singing evaluation uses M4Singer/Chinese, not Khmer.
- No Khmer singing benchmark, native-speaker listening panel, CER/WER set, or
  singer-consent test set is present in the repository.
- Khmer pronunciation, consonant clusters, vowel length, ornamentation, and
  vibrato must be evaluated with consented Khmer recordings before claiming
  support.
- English and Khmer support should be reported separately; bilingual UI or an
  audio file's language tag is not evidence of model quality.

## Melody, lyrics, timing, and instrumental preservation

| Requirement | Likely behavior | Limit / acceptance requirement |
|---|---|---|
| Melody / pitch | Seed-VC's SVC mode uses source F0 conditioning; the paper reports high F0 correlation. RVC also uses pitch extraction. | F0 can drift on breathy, noisy, polyphonic, or high-register Khmer singing. Measure F0 correlation/RMSE and native listening results. |
| Lyrics / phonetic content | Content encoder and source conditioning aim to preserve source content; Seed-VC's paper reports lower CER than its RVCv2 baseline on Chinese singing. | Lyrics may be blurred by Demucs artifacts, reverb, dialect, code-switching, or model mismatch. Khmer CER must be measured separately. |
| Timing / rhythm | Audio-to-audio conversion keeps a source time axis when `length-adjust=1`; the existing worker mixes same-song stems. | Diffusion, resampling, chunking, and silence handling can introduce drift. Compare duration, onset alignment, and cross-correlation before accepting output. |
| Instrumental | Demucs returns vocals and instrumental; conversion is applied to vocals and the original instrumental is mixed back. | Instrumental is not protected from Demucs bleed/artifacts. Validate vocal leakage, phase, loudness, clipping, and sync. |
| Output format | Existing worker returns WAV from RVC, transcodes to MP3, stores private generated files, and packages stems. | Real sample rate/channel/duration and playable-output checks remain unexecuted. |

## GPU/VRAM and speed assessment

- Seed-VC's official model table provides parameter counts and sample rates, not
  a production VRAM budget for a 4090. The 44.1 kHz SVC model is 200M
  parameters and uses diffusion; full-song duration, diffusion steps, batch
  size, precision, chunking, and vocoder memory must be benchmarked.
- Seed-VC's README recommends 30–50 diffusion steps for singing. Fewer steps
  may reduce latency at quality cost; this must be measured on representative
  Khmer and English songs.
- The official repository mentions approximately 300 ms algorithm delay plus
  approximately 100 ms device delay for its real-time path, but that is not a
  full-song offline RTX 4090 benchmark and should not be reused as the product
  SLA.
- Demucs `htdemucs_ft` is documented as about four times slower than `htdemucs`
  and only potentially a little better; the current worker is configured for
  `htdemucs`, which is the sensible first production baseline. [Demucs model
  documentation](https://github.com/facebookresearch/demucs#models)
- The existing worker already has a concurrency semaphore, timeout, upload and
  duration limits, and temporary-directory cleanup. It does not yet provide
  measured Seed-VC VRAM, real-time factor, queue wait, or per-stage latency.

## License and maintenance risks

1. **Seed-VC GPL-3.0:** legal counsel must determine whether linking,
   packaging, hosted service distribution, model distribution, and any
   proprietary deployment obligations are acceptable. Do not treat the
   repository license as proof that model weights or training data have the
   same terms.
2. **Seed-VC archived:** a pinned commit is reproducible, but security fixes,
   CUDA/PyTorch updates, dependency fixes, and future Khmer improvements would
   be MusicKH's responsibility.
3. **RVC MIT code is not a model license:** each `.pth`, `.index`, feature
   extractor, dataset, and performer consent record must be independently
   cleared.
4. **So-VITS-SVC AGPL/archival status** makes it unattractive for this product
   unless the distribution and service model are reviewed and accepted.
5. **Voice consent remains mandatory** for every reference and target model;
   engine capability does not grant a right to clone a person.

## Recommended production path

### Recommendation

Use **Seed-VC SVC as a separately gated zero-shot engine candidate** for:

```text
Upload song
→ Demucs htdemucs separation
→ Seed-VC SVC reference-conditioned conversion
→ original instrumental mix
→ private storage
→ preview/download
```

Keep the existing RVC engine for users selecting an already-authorized,
pre-trained RVC model. Do not make the reference-upload path call RVC or
pretend that a reference clip is an RVC checkpoint.

### Why this is the best fit

- It directly matches reference-audio, no-training-per-song behavior.
- It has an explicit 44.1 kHz singing model and F0-conditioned SVC mode.
- It can fit the existing Python worker/queue/storage boundary without changing
  Java ownership of auth, consent, credits, and job lifecycle.
- Demucs remains an independent pre-processing stage and the original
  instrumental remains the mix source.

### Why it is not approved for production yet

- GPL-3.0 and archived maintenance status are unresolved.
- Khmer singing quality is untested.
- No model-weight/source checksum and license record is approved.
- No RTX 4090 VRAM, throughput, concurrency, or full-song latency evidence.
- No real end-to-end output has passed the project's storage/privacy and audio
  acceptance tests.

## Required pilot gates before any implementation or GPU spend

1. Legal approval of Seed-VC code, model weights, dependencies, and hosted
   deployment obligations, or selection of a commercially compatible engine.
2. A pinned, offline model artifact with source, revision, checksum, size,
   license, and voice-consent policy.
3. A non-production worker adapter contract that reports engine name, model
   revision, sample rate, F0 mode, model-loaded state, CUDA, VRAM, and limits.
4. Consented Khmer and English test set with dry vocals, reference clips, and
   rights records.
5. Bounded RTX 4090 benchmark: VRAM peak, real-time factor, 30/40/50 steps,
   concurrency 1–2, duration limits, cancellation, and cleanup.
6. Audio acceptance: F0 correlation/RMSE, duration/onset alignment, Khmer
   intelligibility review, instrumental bleed, loudness/clipping, MP3/WAV
   playback, private signed download, and failure/refund behavior.

## Audit boundary and conclusion

- No code was changed.
- No model was downloaded.
- No Docker image was built.
- No GPU worker was started and no paid GPU was used.
- No real inference was run.

**Conclusion: Seed-VC is the strongest technical candidate for the requested
zero-shot singing workflow, but the production decision is currently
`BLOCKED` pending GPL/maintenance review, model provenance, Khmer evaluation,
and real RTX 4090 acceptance evidence. RVC remains the stable pre-trained
model path, not the reference-only zero-shot solution.**
