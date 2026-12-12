#!/usr/bin/env bash
set -euo pipefail

# MusicKH AI — One-Click Vast.ai RTX 4090 GPU Worker Setup
# Uses Vast.ai pre-installed PyTorch CUDA venv (/venv/main/bin/python).

MAIN_PY="/venv/main/bin/python"
MAIN_PIP="/venv/main/bin/pip"
if [ ! -x "$MAIN_PY" ]; then
  MAIN_PY="$(which python3)"
  MAIN_PIP="$MAIN_PY -m pip"
fi

echo "==> [1/6] Installing system tools (ffmpeg, git, curl, libsndfile)..."
apt-get update -qq
apt-get install -y -qq ffmpeg git curl build-essential libsndfile1 >/dev/null

echo "==> [2/6] Installing FastAPI + Demucs + HuggingFace Hub into $MAIN_PY..."
$MAIN_PIP install --quiet \
  "fastapi>=0.99.1,<0.116" \
  "uvicorn[standard]>=0.22.0" \
  "python-multipart>=0.0.20" \
  "demucs==4.0.1" \
  "audio-separator[gpu]>=0.24.0" \
  "huggingface_hub>=0.24.0"

echo "==> [3/6] Preparing Demucs htdemucs & BS-RoFormer model weights..."
mkdir -p /opt/demucs-models /opt/bs-roformer-models /opt/ace-step/checkpoints /opt/kh-gpu-worker/soulx
if [ ! -f /opt/demucs-models/955717e8-8726e21a.th ]; then
  curl -fsSL -o /opt/demucs-models/955717e8-8726e21a.th \
    "https://dl.fbaipublicfiles.com/demucs/hybrid_transformer/955717e8-8726e21a.th"
fi
if [ ! -f /opt/bs-roformer-models/model_bs_roformer_ep_317_sdr_12.9755.ckpt ]; then
  $MAIN_PY -c "from audio_separator.separator import Separator; Separator(model_file_dir='/opt/bs-roformer-models').load_model('model_bs_roformer_ep_317_sdr_12.9755.ckpt')" || true
fi
if [ ! -d /opt/ace-step/.git ]; then
  git clone --depth 1 https://github.com/ace-step/ACE-Step.git /opt/ace-step || true
  $MAIN_PIP install --quiet --no-deps -e /opt/ace-step || true
fi

echo "==> [4/6] Downloading SoulX-Singer runtime & installing dependencies..."
if [ ! -f /opt/soulx-singer/cli/inference_svc.py ]; then
  rm -rf /opt/soulx-singer
  mkdir -p /opt/soulx-singer
  curl -fsSL --retry 3 --retry-delay 2 \
    "https://github.com/Soul-AILab/SoulX-Singer/archive/81aeb3ae772c70093c3de74dc23c92d983801ae4.tar.gz" \
    | tar -xz --strip-components=1 -C /opt/soulx-singer
fi

# Install SoulX-Singer deps into main PyTorch CUDA venv (skipping pinned torch/torchaudio)
awk '!/^torch==|^torchaudio==|^#|^$/' /opt/soulx-singer/requirements.txt | \
  $MAIN_PIP install --quiet -r /dev/stdin || true

echo "==> [5/6] Downloading SoulX-Singer-SVC & RMVPE checkpoints from HuggingFace..."
mkdir -p /opt/soulx-singer/pretrained_models/rmvpe
$MAIN_PY - <<'PY'
from huggingface_hub import hf_hub_download
import os

os.makedirs("/opt/soulx-singer/pretrained_models/rmvpe", exist_ok=True)
for repo, fname, dest in [
    ("Soul-AILab/SoulX-Singer", "model-svc.pt", "/opt/soulx-singer/pretrained_models"),
    ("lj1995/VoiceConversionWebUI", "rmvpe.pt", "/opt/soulx-singer/pretrained_models/rmvpe"),
]:
    target = os.path.join(dest, fname)
    if os.path.isfile(target):
        print("Already exists:", target)
        continue
    try:
        p = hf_hub_download(repo_id=repo, filename=fname, local_dir=dest)
        print("Downloaded:", p)
    except Exception as exc:
        print(f"Note: Could not download {repo}/{fname}: {exc}")
PY

echo "==> [6/6] Writing worker config & launching uvicorn on port 10100..."
if [ -f /opt/kh-gpu-worker/.env.worker ] && grep -q '^GPU_WORKER_SHARED_SECRET=' /opt/kh-gpu-worker/.env.worker; then
  GPU_WORKER_SHARED_SECRET="$(grep '^GPU_WORKER_SHARED_SECRET=' /opt/kh-gpu-worker/.env.worker | cut -d= -f2-)"
elif [ -z "${GPU_WORKER_SHARED_SECRET:-}" ]; then
  GPU_WORKER_SHARED_SECRET="$($MAIN_PY -c 'import secrets; print(secrets.token_urlsafe(32))')"
fi

cat > /opt/kh-gpu-worker/.env.worker <<EOF
GPU_WORKER_SHARED_SECRET=${GPU_WORKER_SHARED_SECRET}
SOULX_ENABLED=true
SOULX_RUNTIME_ROOT=/opt/soulx-singer
SOULX_PYTHON=${MAIN_PY}
SOULX_SVC_CLI_PATH=/opt/soulx-singer/cli/inference_svc.py
SOULX_MODEL_DIR=/opt/soulx-singer/pretrained_models
SOULX_MODEL_PATH=/opt/soulx-singer/pretrained_models/model-svc.pt
SOULX_CONFIG_PATH=/opt/soulx-singer/soulxsinger/config/soulxsinger.yaml
SOULX_RMVPE_MODEL_PATH=/opt/soulx-singer/pretrained_models/rmvpe/rmvpe.pt
SOULX_F0_PREPARER_PATH=/opt/kh-gpu-worker/soulx/prepare_f0.py
DEMUCS_MODEL_DIR=/opt/demucs-models
DEMUCS_MODEL_NAME=htdemucs
DEMUCS_MODEL_FILE=955717e8-8726e21a.th
BS_ROFORMER_ENABLED=false
BS_ROFORMER_MODEL=model_bs_roformer_ep_317_sdr_12.9755.ckpt
BS_ROFORMER_MODEL_DIR=/opt/bs-roformer-models
ACE_STEP_ENABLED=false
TORCH_HOME=/opt/demucs-models
EOF

pkill -f "uvicorn server:app" || true
sleep 1
set -a && source /opt/kh-gpu-worker/.env.worker && set +a
cd /opt/kh-gpu-worker
nohup /venv/main/bin/uvicorn server:app --host 0.0.0.0 --port 10100 > /opt/kh-gpu-worker/worker.log 2>&1 &
sleep 3
curl -fsS http://127.0.0.1:10100/health | head -c 500
echo ""
echo "==> GPU WORKER RUNNING ON PORT 10100!"
