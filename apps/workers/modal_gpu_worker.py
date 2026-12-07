"""MusicKH AI — Modal.com Serverless NVIDIA GPU Worker (Demucs + SoulX-SVC + RVC v2).

Scales to zero ($0.00/hr when idle) and exposes the exact FastAPI inference API
from `apps/workers/gpu_server.py` over a permanent HTTPS URL.

Deploy steps (from repo root):
  1. Authenticate once:
       apps/api/.venv/bin/python -m modal setup
  2. Create the shared secret in Modal:
       apps/api/.venv/bin/python -m modal secret create musickh-gpu-secret \\
         GPU_WORKER_SHARED_SECRET="<your-secret>"
  3. Upload trained RVC models (.pth + .index) to the persistent Modal Volume:
       apps/api/.venv/bin/python -m modal volume create musickh-rvc-models
       apps/api/.venv/bin/python -m modal volume put musickh-rvc-models \\
         /Users/rithpanharatana/voice-train/trained_models /weights
  4. Deploy:
       apps/api/.venv/bin/python -m modal deploy apps/workers/modal_gpu_worker.py
"""

from __future__ import annotations

import os
from pathlib import Path

import modal

APP_NAME = "musickh-gpu-worker"
app = modal.App(APP_NAME)

# Persistent Modal Volume for trained RVC .pth/.index models & cached HF weights
models_vol = modal.Volume.from_name("musickh-rvc-models", create_if_missing=True)
WEIGHTS_MOUNT = "/vol/models"

REPO_ROOT = Path(__file__).resolve().parents[2]
GPU_SERVER_LOCAL = REPO_ROOT / "apps" / "workers" / "gpu_server.py"
SOULX_LOCAL_DIR = REPO_ROOT / "apps" / "workers" / "soulx"

gpu_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg", "git", "curl", "libsndfile1", "sox", "libsox-dev")
    .pip_install(
        "torch==2.5.1",
        "torchaudio==2.5.1",
        "torchvision==0.20.1",
        extra_index_url="https://download.pytorch.org/whl/cu121",
    )
    .pip_install(
        "fastapi>=0.115.0",
        "uvicorn>=0.32.0",
        "python-multipart>=0.0.12",
        "httpx>=0.27.0",
        "demucs>=4.0.1",
        "soundfile>=0.12.1",
        "librosa>=0.10.2",
        "scipy>=1.13.0",
        "numpy<2.0",
        "faiss-cpu>=1.8.0",
        "praat-parselmouth>=0.4.3",
        "pyworld>=0.3.4",
        "torchcrepe>=0.0.23",
        "ffmpeg-python>=0.2.0",
        "transformers>=4.44.0",
        "huggingface_hub>=0.25.0",
        "einops>=0.8.0",
        "omegaconf>=2.3.0",
        "pyyaml>=6.0.2",
        "safetensors>=0.4.5",
        "tensorboard>=2.17.0",
        "scikit-learn>=1.5.0",
    )
    # Install sitecustomize.py so torch.load & torchaudio work cleanly across RVC/Demucs/SoulX
    .run_commands(
        """python3 - <<'PY'
import site
from pathlib import Path

sp = Path(site.getsitepackages()[0])
(sp / "sitecustomize.py").write_text('''
import os
os.environ.setdefault("TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD", "1")
try:
    import soundfile as sf
    import torch
    import torchaudio

    def _sf_save(uri, src, sample_rate, **kwargs):
        arr = src.detach().cpu().numpy()
        if arr.ndim == 2:
            arr = arr.T
        sf.write(str(uri), arr, int(sample_rate))

    def _sf_load(uri, *args, **kwargs):
        data, sr = sf.read(str(uri), dtype="float32", always_2d=True)
        return torch.from_numpy(data.T.copy()), int(sr)

    torchaudio.save = _sf_save
    torchaudio.load = _sf_load
except Exception:
    pass
'''.strip() + "\\n", encoding="utf-8")
print("Wrote sitecustomize.py into", sp)
PY"""
    )
    # Download Demucs htdemucs weights + yaml manifest
    .run_commands(
        "mkdir -p /opt/demucs-models /opt/rvc/assets/rmvpe /opt/rvc/assets/hubert_base /opt/rvc/assets/weights /opt/soulx-singer/pretrained_models/rmvpe",
        "curl -fL --retry 3 https://dl.fbaipublicfiles.com/demucs/hybrid_transformer/955717e8-8726e21a.th -o /opt/demucs-models/955717e8-8726e21a.th",
        "printf 'models:\\n  - 955717e8\\n' > /opt/demucs-models/htdemucs.yaml",
    )
    # Fetch RVC v2 runtime + HuBERT + RMVPE
    .run_commands(
        "curl -fL --retry 3 https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI/archive/refs/heads/main.tar.gz | tar -xz --strip-components=1 -C /opt/rvc",
        """python3 - <<'PY'
from huggingface_hub import hf_hub_download, snapshot_download

snapshot_download(
    repo_id="lj1995/VoiceConversionWebUI",
    allow_patterns=["hubert_base/*"],
    local_dir="/opt/rvc/assets",
)
hf_hub_download(
    repo_id="lj1995/VoiceConversionWebUI",
    filename="rmvpe.pt",
    local_dir="/opt/rvc/assets/rmvpe",
)
print("RVC base assets ready")
PY""",
    )
    # Fetch SoulX-Singer-SVC runtime + model weights
    .run_commands(
        "curl -fL --retry 3 https://github.com/Soul-AILab/SoulX-Singer/archive/refs/heads/main.tar.gz | tar -xz --strip-components=1 -C /opt/soulx-singer || true",
        """python3 - <<'PY'
import os, shutil
from huggingface_hub import hf_hub_download

os.makedirs("/opt/soulx-singer/pretrained_models/rmvpe", exist_ok=True)
if os.path.isfile("/opt/rvc/assets/rmvpe/rmvpe.pt"):
    shutil.copyfile("/opt/rvc/assets/rmvpe/rmvpe.pt", "/opt/soulx-singer/pretrained_models/rmvpe/rmvpe.pt")
try:
    hf_hub_download(
        repo_id="Soul-AILab/SoulX-Singer",
        filename="model-svc.pt",
        local_dir="/opt/soulx-singer/pretrained_models",
    )
    print("SoulX-SVC weights ready")
except Exception as exc:
    print("SoulX-SVC optional download skipped:", exc)
PY""",
    )
    .add_local_file(str(GPU_SERVER_LOCAL), "/opt/kh-gpu-worker/server.py")
    .add_local_dir(str(SOULX_LOCAL_DIR), "/opt/kh-gpu-worker/soulx")
)


@app.function(
    image=gpu_image,
    gpu="T4",  # 16GB VRAM NVIDIA T4 (~$0.59/hr billed per second, $0.00/hr idle; works on Modal free tier)
    timeout=600,
    scaledown_window=60,
    max_containers=2,
    volumes={WEIGHTS_MOUNT: models_vol},
    secrets=[modal.Secret.from_name("musickh-gpu-secret")],
    env={
        "RVC_RUNTIME_ROOT": "/opt/rvc",
        "RVC_MODEL_ROOT": f"{WEIGHTS_MOUNT}/weights",
        "RVC_HUBERT_ROOT": "/opt/rvc/assets/hubert_base",
        "RVC_RMVPE_FILE": "/opt/rvc/assets/rmvpe/rmvpe.pt",
        "DEMUCS_MODEL_DIR": "/opt/demucs-models",
        "DEMUCS_MODEL_NAME": "htdemucs",
        "DEMUCS_MODEL_FILE": "955717e8-8726e21a.th",
        "SOULX_ENABLED": "true",
        "SOULX_RUNTIME_ROOT": "/opt/soulx-singer",
        "SOULX_MODEL_DIR": "/opt/soulx-singer/pretrained_models",
        "SOULX_MODEL_PATH": "/opt/soulx-singer/pretrained_models/model-svc.pt",
        "SOULX_RMVPE_MODEL_PATH": "/opt/soulx-singer/pretrained_models/rmvpe/rmvpe.pt",
        "SOULX_F0_PREPARER_PATH": "/opt/kh-gpu-worker/soulx/prepare_f0.py",
        "GPU_WORKER_MAX_CONCURRENT_JOBS": "2",
        "TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD": "1",
    },
)
@modal.concurrent(max_inputs=2)
@modal.asgi_app()
def fastapi_app():
    import importlib.util

    # Ensure both `<slug>.pth` and `models/rvc/<slug>.pth` resolve inside RVC_MODEL_ROOT
    weights_dir = Path(f"{WEIGHTS_MOUNT}/weights")
    weights_dir.mkdir(parents=True, exist_ok=True)
    nested_models = weights_dir / "models"
    nested_models.mkdir(parents=True, exist_ok=True)
    rvc_link = nested_models / "rvc"
    if not rvc_link.exists():
        try:
            rvc_link.symlink_to(weights_dir)
        except OSError:
            pass

    spec = importlib.util.spec_from_file_location("kh_gpu_server", "/opt/kh-gpu-worker/server.py")
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.app
