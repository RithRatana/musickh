# SoulX-Singer-SVC Integration

## Implementation status

MusicKH AI now has a separate `SoulXRemoteAdapter` routed through the existing full-song conversion worker. The existing RVC adapter remains responsible for authorized `.pth`/`.index` models, and Demucs remains the separation engine. The existing job, credits, cancellation, retry, storage, preview and download contracts are unchanged.

The GPU endpoint is `/infer/soulx-svc`. It requires the existing `X-Worker-Secret`, a local checkpoint, the official SoulX runtime, the official RMVPE preprocessing checkpoint, CUDA, and a 15–60 second reference voice. It generates F0 conditioning with the upstream RMVPE implementation and then invokes the upstream `cli/inference_svc.py`; no mock output or fallback pitch estimator is used.

## Upstream pin and artifacts

- Repository: [Soul-AILab/SoulX-Singer](https://github.com/Soul-AILab/SoulX-Singer)
- Source pin used by the deployment recipe: `81aeb3ae772c70093c3de74dc23c92d983801ae4` (main as inspected on 2026-12-03)
- Official SVC CLI: `cli/inference_svc.py`
- Official SVC example: [example/infer_svc.sh](https://raw.githubusercontent.com/Soul-AILab/SoulX-Singer/main/example/infer_svc.sh)
- Official checkpoint: `Soul-AILab/SoulX-Singer/model-svc.pt`
- Reported size: 2.79 GB
- Reported SHA-256: `38e72d9e15be6eef3cc937daaf81421a7b5b546816786530bb9aa346cee5d43c`
- Official model-card/repository declaration: Apache-2.0 for code and model weights. This is a publisher declaration, not legal advice or clearance of third-party dependencies.
- Additional required local asset: `Soul-AILab/SoulX-Singer-Preprocess/rmvpe/rmvpe.pt`

The checkpoint is a pickle-format PyTorch file. It must be checksum-verified and loaded only in the isolated GPU worker after explicit approval. The approved local assets were staged on 2026-12-03 under `storage/models/soulx-singer/`; no inference was run.

## Dependency and license gate

The upstream requirements pin Python 3.10-era dependencies including Torch 2.2.0, torchaudio 2.2.0, NumPy `<2`, `funasr`, `nemo_toolkit`, `torchcodec`, `sageattention` and other packages. The GPU Docker recipe isolates these in `/opt/soulx-venv` rather than replacing the existing RVC environment. Every dependency and the RMVPE artifact still needs a transitive license/security inventory before commercial production.

The upstream README requires consent and prohibits unauthorized impersonation. MusicKH AI must keep the existing voice authorization and source-rights attestation and must not enable arbitrary voice cloning.

## Readiness behavior

`/ready` reports SoulX runtime, Python environment, checkpoint, config, RMVPE asset, F0 helper, CUDA and secret checks. `SOULX_ENABLED=false` is the image default; `/infer/soulx-svc` fails closed unless it is explicitly enabled and all readiness checks pass. `/health` remains process liveness only. Temporary source/reference/F0/output files are deleted by the request workspace cleanup. `/ready` was not called in this local staging task because no GPU worker was started.

The local approved staging root is `storage/models/soulx-singer/`. The GPU
worker and the download script use the same `SOULX_MODEL_DIR` setting. The
production Docker image overrides it to `/opt/soulx-singer/pretrained_models`
without changing the application code path contract.

Run the approved asset staging script from the repository root:

```bash
SOULX_MODEL_DIR=storage/models/soulx-singer ./scripts/download_soulx_assets.sh
```

The script downloads only `model-svc.pt` and `rmvpe/rmvpe.pt`, verifies exact
size and SHA-256, and refuses to overwrite an existing mismatched file.

Required deployment variables include:

```text
SOULX_ENABLED=true
SOULX_RUNTIME_ROOT=/opt/soulx-singer
SOULX_PYTHON=/opt/soulx-venv/bin/python
SOULX_MODEL_DIR=/opt/soulx-singer/pretrained_models
SOULX_MODEL_PATH=/opt/soulx-singer/pretrained_models/model-svc.pt
SOULX_RMVPE_MODEL_PATH=/opt/soulx-singer/pretrained_models/rmvpe/rmvpe.pt
```

The model files must remain outside Git and must not be fetched at request time.

## Verification and remaining blockers

Safe unit tests cover the new adapter's required-reference fail-closed behavior and route registration. Static/type checks do not prove model loading or real inference. Real inference remains blocked until the approved artifacts are staged, checksums are verified, the complete dependency/license inventory is approved, and an authorized voice reference plus GPU test approval are provided.
