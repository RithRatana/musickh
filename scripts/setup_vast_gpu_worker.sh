#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# MusicKH AI — Standardized Vast.ai GPU Worker Setup (Zero Hardcoded Secrets)
# ==============================================================================
# Provisions:
#   - FastAPI GPU Worker (/opt/kh-gpu-worker/gpu_server.py on port 10100)
#   - ACE-Step v1 (ACE-Step-v1-3.5B) for AI Music Generation
#   - Demucs (htdemucs) for Vocal/Instrumental Separation
#   - RVC v2 (HuBERT + RMVPE + Khmer Voice Weights in /opt/rvc/assets/weights)
#   - Optional Cloudflare R2 model pull (pass R2_* env vars at runtime if desired)
#   - Optional cloudflared HTTPS quick tunnel (ENABLE_CLOUDFLARED=true)
# ==============================================================================

MAIN_PY="/venv/main/bin/python"
MAIN_PIP="/venv/main/bin/pip"
if [ ! -x "$MAIN_PY" ]; then
  MAIN_PY="$(which python3)"
  MAIN_PIP="$MAIN_PY -m pip"
fi

echo "==> [1/6] Installing system tools (ffmpeg, git, curl, libsndfile1, cloudflared)..."
apt-get update -qq
apt-get install -y -qq ffmpeg git curl libsndfile1 >/dev/null
if [ ! -x /usr/local/bin/cloudflared ]; then
  curl -fsSL -o /usr/local/bin/cloudflared \
    "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64"
  chmod +x /usr/local/bin/cloudflared
fi

echo "==> [2/6] Installing FastAPI, Demucs, RVC & ACE-Step dependencies into $MAIN_PY..."
$MAIN_PIP install --quiet \
  "fastapi>=0.99.1,<0.116" \
  "uvicorn[standard]>=0.22.0" \
  "python-multipart>=0.0.20" \
  "demucs==4.0.1" \
  "huggingface_hub>=0.24.0" \
  "soundfile" \
  "librosa" \
  "py3langid==0.3.0" \
  "transformers==4.50.0" \
  "accelerate==1.6.0" \
  "diffusers==0.33.0" \
  "peft" \
  "loguru" \
  "hangul-romanize" \
  "pypinyin" \
  "num2words" \
  "spacy" \
  "cutlet" \
  "fugashi" \
  "unidic-lite" \
  "matplotlib" \
  "scipy" \
  "einops" \
  "timm" \
  "sentencepiece" \
  "protobuf" \
  "safetensors" \
  "torchmetrics" \
  "click" \
  "tqdm" \
  "boto3" \
  "ffmpeg-python" \
  "faiss-cpu" \
  "praat-parselmouth" \
  "pyworld" \
  "av" \
  "hydra-core==1.3.2" \
  "omegaconf==2.3.0"

echo "==> [3/6] Cloning RVC & ACE-Step runtimes..."
mkdir -p /opt/kh-gpu-worker /opt/demucs-models /opt/rvc/assets/hubert_base /opt/rvc/assets/rmvpe /opt/rvc/assets/weights /opt/applio /opt/ace-step/checkpoints
if [ ! -d /opt/rvc/.git ]; then
  git clone --filter=blob:none https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI /opt/rvc
fi
if [ ! -d /opt/applio/.git ]; then
  git clone --filter=blob:none https://github.com/IAHISPANO/Applio.git /opt/applio
fi
git -C /opt/applio checkout a8e5ad43c4c47f6251b696740bb4c1e64410a65d
if [ ! -d /opt/ace-step/.git ]; then
  git clone --depth 1 https://github.com/ace-step/ACE-Step.git /opt/ace-step
fi
$MAIN_PIP install --quiet --no-deps -e /opt/ace-step

if [ ! -x /opt/applio-venv/bin/python ]; then
  $MAIN_PY -m venv --system-site-packages /opt/applio-venv
fi
cd /opt/applio
awk '!/^torch==|^torchaudio==/' requirements-engine.txt | \
  /opt/applio-venv/bin/pip install --quiet -r /dev/stdin


echo "==> [4/6] Downloading Demucs, RVC base (HuBERT/RMVPE), and ACE-Step v1 weights..."
if [ ! -f /opt/demucs-models/955717e8-8726e21a.th ]; then
  curl -fsSL -o /opt/demucs-models/955717e8-8726e21a.th \
    "https://dl.fbaipublicfiles.com/demucs/hybrid_transformer/955717e8-8726e21a.th"
fi
if [ ! -f /opt/demucs-models/htdemucs.yaml ]; then
  $MAIN_PY -c "import demucs, shutil, pathlib; shutil.copy(pathlib.Path(demucs.__file__).parent / 'remote/htdemucs.yaml', '/opt/demucs-models/htdemucs.yaml')"
fi

$MAIN_PY - <<'PY'
import os
from huggingface_hub import hf_hub_download, snapshot_download

if not os.path.isfile("/opt/rvc/assets/hubert_base/config.json"):
    snapshot_download(repo_id="lengyue233/content-vec-best", local_dir="/opt/rvc/assets/hubert_base")
if not os.path.isfile("/opt/rvc/assets/hubert_base/hubert_base.pt"):
    hf_hub_download("lj1995/VoiceConversionWebUI", "hubert_base.pt", local_dir="/opt/rvc/assets/hubert_base")
if not os.path.isfile("/opt/rvc/assets/rmvpe/rmvpe.pt"):
    hf_hub_download("lj1995/VoiceConversionWebUI", "rmvpe.pt", local_dir="/opt/rvc/assets/rmvpe")
if not os.path.isfile("/opt/ace-step/checkpoints/ace_step_transformer/diffusion_pytorch_model.safetensors"):
    snapshot_download(repo_id="ACE-Step/ACE-Step-v1-3.5B", local_dir="/opt/ace-step/checkpoints")
print("Base & ACE-Step weights ready.")
PY

echo "==> [5/6] Syncing Khmer RVC voice weights from Cloudflare R2 (if R2_* env vars provided)..."
if [ -n "${R2_ACCOUNT_ID:-}" ] && [ -n "${R2_BUCKET_NAME:-}" ] && [ -n "${R2_ACCESS_KEY_ID:-}" ] && [ -n "${R2_SECRET_ACCESS_KEY:-}" ]; then
  $MAIN_PY - <<'PY'
import os, boto3
from pathlib import Path

endpoint = f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com"
s3 = boto3.client(
    "s3",
    endpoint_url=endpoint,
    aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],
    aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"],
    region_name="auto",
)
bucket = os.environ["R2_BUCKET_NAME"]
dest_dir = Path("/opt/rvc/assets/weights")
dest_dir.mkdir(parents=True, exist_ok=True)
resp = s3.list_objects_v2(Bucket=bucket, Prefix="models/rvc/weights/")
for obj in resp.get("Contents", []):
    key = obj["Key"]
    fname = os.path.basename(key)
    if not fname:
        continue
    target = dest_dir / fname
    if target.is_file():
        if target.stat().st_size == obj["Size"]:
            print(f"Cached RVC asset {fname}; retaining existing file")
        else:
            print(f"ERROR: existing {fname} size differs from R2; refusing to overwrite")
            raise SystemExit(2)
        continue
    print(f"Downloading r2://{bucket}/{key} -> {target}")
    s3.download_file(bucket, key, str(target))
    if target.stat().st_size != obj["Size"]:
        target.unlink(missing_ok=True)
        raise SystemExit(f"ERROR: downloaded size mismatch for {fname}")
print("R2 Khmer RVC voice sync complete.")
PY
else
  echo "Skipping R2 pull (R2_* env vars not set; using existing /opt/rvc/assets/weights)."
fi

echo "==> [6/6] Writing worker config & launching uvicorn on port 10100..."
if [ -f /opt/kh-gpu-worker/.env.worker ] && grep -q "^GPU_WORKER_SHARED_SECRET=" /opt/kh-gpu-worker/.env.worker; then
  GPU_WORKER_SHARED_SECRET="$(grep "^GPU_WORKER_SHARED_SECRET=" /opt/kh-gpu-worker/.env.worker | cut -d= -f2-)"
elif [ -z "${GPU_WORKER_SHARED_SECRET:-}" ]; then
  GPU_WORKER_SHARED_SECRET="$($MAIN_PY -c 'import secrets; print(secrets.token_urlsafe(32))')"
fi

cat > /opt/kh-gpu-worker/.env.worker <<EOF
GPU_WORKER_SHARED_SECRET=${GPU_WORKER_SHARED_SECRET}
TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD=1
ACE_STEP_ENABLED=true
ACE_STEP_RUNTIME_ROOT=/opt/ace-step
ACE_STEP_CLI_PATH=/opt/ace-step/infer.py
ACE_STEP_PYTHON=${MAIN_PY}
ACE_STEP_MODEL_DIR=/opt/ace-step/checkpoints
DEMUCS_MODEL_DIR=/opt/demucs-models
DEMUCS_MODEL_NAME=htdemucs
DEMUCS_MODEL_FILE=955717e8-8726e21a.th
RVC_RUNTIME_ROOT=/opt/rvc
RVC_MODEL_DIR=/opt/rvc/assets/weights
APPLIO_RUNTIME_ROOT=/opt/applio
APPLIO_PYTHON=/opt/applio-venv/bin/python
APPLIO_CLI=/opt/applio/rvc/infer/infer.py
SOULX_ENABLED=false
BS_ROFORMER_ENABLED=false
GPU_WORKER_MAX_CONCURRENCY=1
MAX_AUDIO_SECONDS=240
EOF
chmod 600 /opt/kh-gpu-worker/.env.worker

if [ -f /var/run/kh-gpu-worker.pid ]; then
  kill "$(cat /var/run/kh-gpu-worker.pid)" 2>/dev/null || true
  sleep 1
fi

cd /opt/kh-gpu-worker
set -a
source /opt/kh-gpu-worker/.env.worker
set +a
nohup "$MAIN_PY" -m uvicorn gpu_server:app --host 0.0.0.0 --port 10100 --workers 1 > /var/log/kh-gpu-worker.log 2>&1 < /dev/null &
echo $! > /var/run/kh-gpu-worker.pid

if [ "${ENABLE_CLOUDFLARED:-true}" = "true" ] && [ -x /usr/local/bin/cloudflared ]; then
  if [ -f /var/run/kh-cloudflared.pid ]; then
    kill "$(cat /var/run/kh-cloudflared.pid)" 2>/dev/null || true
    sleep 1
  fi
  nohup /usr/local/bin/cloudflared tunnel --no-autoupdate --url http://127.0.0.1:10100 > /var/log/kh-cloudflared.log 2>&1 < /dev/null &
  echo $! > /var/run/kh-cloudflared.pid
fi

sleep 4
echo "=== /health ==="
curl -s http://127.0.0.1:10100/health || true
echo ""
echo "=== /ready ==="
curl -s http://127.0.0.1:10100/ready || true
echo ""
if [ -f /var/log/kh-cloudflared.log ]; then
  TUNNEL_URL="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' /var/log/kh-cloudflared.log | head -n 1 || true)"
  if [ -n "$TUNNEL_URL" ]; then
    echo "=== Cloudflare Tunnel URL ==="
    echo "$TUNNEL_URL"
  fi
fi
