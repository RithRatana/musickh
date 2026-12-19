#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# MusicKH AI — Reusable, Idempotent 1-Command GPU Worker Bootstrap
# ==============================================================================
# Works on: Vast.ai, RunPod, Lambda, self-hosted Linux NVIDIA, Colab, Kaggle,
#           and Apple Silicon macOS (with ALLOW_CPU_MPS_FALLBACK=1).
#
# Security:
#   - Never hardcodes, logs, or prints any secrets, API keys, or .env values.
#   - Only prints masked secret metadata (len & last4) in the final summary.
#
# Required env vars:
#   GPU_WORKER_SHARED_SECRET   Shared HMAC/header secret matching the API server.
#
# Optional env vars:
#   RVC_MODEL_ROOT             Directory for .pth / .index voice models
#                              (default: /opt/rvc/assets/weights or $HOME fallback)
#   CLOUDFLARE_TUNNEL_TOKEN    Permanent Named Tunnel token (gpu-worker.musickh.com).
#                              If omitted, starts a quick trycloudflare.com tunnel.
#   R2_ACCOUNT_ID              Cloudflare R2 account ID (for S3 API model sync)
#   R2_BUCKET_NAME             Cloudflare R2 bucket name
#   R2_ACCESS_KEY_ID           Cloudflare R2 access key ID
#   R2_SECRET_ACCESS_KEY       Cloudflare R2 secret access key
#   R2_MODELS_URL              Optional archive URL (.tar.gz/.tar/.zip) or s3:// URI
#                              containing the RVC .pth/.index models
#   INSTALL_ACE_STEP           0 (default) or 1 to install ACE-Step v1 + checkpoints
#   INSTALL_BS_ROFORMER        0 (default) or 1 to install BS-RoFormer vocal separator
#   ALLOW_CPU_MPS_FALLBACK     0 (default) or 1 (required on Apple Silicon / CPU-only)
#   GPU_WORKER_HOST            Bind host (default: 0.0.0.0)
#   GPU_WORKER_PORT            Bind port (default: 8100)
#   MUSICKH_REPO_URL           Git repo URL (default: https://github.com/RithRatana/musickh.git)
#   MUSICKH_REPO_BRANCH        Git branch (default: main)
#   MUSICKH_REPO_DIR           Local checkout path (default: /opt/musickh or $HOME/musickh)
# ==============================================================================

log()  { printf '\n==> %s\n' "$*"; }
info() { printf '    %s\n' "$*"; }
warn() { printf '    [WARN] %s\n' "$*" >&2; }
die()  { printf '    [ERROR] %s\n' "$*" >&2; exit 1; }

mask_secret_meta() {
  local val="${1:-}"
  local len="${#val}"
  if [ "$len" -eq 0 ]; then
    printf 'not set'
  elif [ "$len" -le 4 ]; then
    printf 'configured (len=%d, last4=****)' "$len"
  else
    printf 'configured (len=%d, last4=%s)' "$len" "${val: -4}"
  fi
}

is_truthy() {
  case "${1:-}" in
    1|true|TRUE|yes|YES|on|ON) return 0 ;;
    *) return 1 ;;
  esac
}

# ------------------------------------------------------------------------------
# 1. Validate required env vars & resolve paths
# ------------------------------------------------------------------------------
OS_NAME="$(uname -s)"
ARCH_NAME="$(uname -m)"

if [ -z "${GPU_WORKER_SHARED_SECRET:-}" ]; then
  die "GPU_WORKER_SHARED_SECRET is required. Export it before running this script."
fi

# Determine whether /opt is writable directly or via passwordless sudo
SUDO=""
OPT_BASE="/opt"
if [ "$(id -u)" -ne 0 ]; then
  if command -v sudo >/dev/null 2>&1 && sudo -n true 2>/dev/null; then
    SUDO="sudo"
  elif [ ! -w "/opt" ]; then
    OPT_BASE="${HOME}/.musickh-gpu"
  fi
fi

MUSICKH_REPO_URL="${MUSICKH_REPO_URL:-https://github.com/RithRatana/musickh.git}"
MUSICKH_REPO_BRANCH="${MUSICKH_REPO_BRANCH:-main}"
MUSICKH_REPO_DIR="${MUSICKH_REPO_DIR:-${OPT_BASE}/musickh}"

RVC_RUNTIME_ROOT="${RVC_RUNTIME_ROOT:-${OPT_BASE}/rvc}"
RVC_MODEL_ROOT="${RVC_MODEL_ROOT:-${RVC_RUNTIME_ROOT}/assets/weights}"
RVC_HUBERT_ROOT="${RVC_HUBERT_ROOT:-${RVC_RUNTIME_ROOT}/assets/hubert_base}"
RVC_RMVPE_FILE="${RVC_RMVPE_FILE:-${RVC_RUNTIME_ROOT}/assets/rmvpe/rmvpe.pt}"
APPLIO_RUNTIME_ROOT="${APPLIO_RUNTIME_ROOT:-${OPT_BASE}/applio}"
APPLIO_VENV="${APPLIO_VENV:-${OPT_BASE}/applio-venv}"
APPLIO_PYTHON="${APPLIO_PYTHON:-${APPLIO_VENV}/bin/python}"
APPLIO_CLI_PATH="${APPLIO_CLI_PATH:-${APPLIO_RUNTIME_ROOT}/rvc/infer/infer.py}"
DEMUCS_MODEL_DIR="${DEMUCS_MODEL_DIR:-${OPT_BASE}/demucs-models}"
DEMUCS_MODEL_NAME="${DEMUCS_MODEL_NAME:-htdemucs}"
DEMUCS_MODEL_FILE="${DEMUCS_MODEL_FILE:-955717e8-8726e21a.th}"
BS_ROFORMER_MODEL_DIR="${BS_ROFORMER_MODEL_DIR:-${OPT_BASE}/bs-roformer-models}"
ACE_STEP_RUNTIME_ROOT="${ACE_STEP_RUNTIME_ROOT:-${OPT_BASE}/ace-step}"
ACE_STEP_MODEL_DIR="${ACE_STEP_MODEL_DIR:-${ACE_STEP_RUNTIME_ROOT}/checkpoints}"

INSTALL_ACE_STEP="${INSTALL_ACE_STEP:-0}"
INSTALL_BS_ROFORMER="${INSTALL_BS_ROFORMER:-0}"
ALLOW_CPU_MPS_FALLBACK="${ALLOW_CPU_MPS_FALLBACK:-0}"
GPU_WORKER_HOST="${GPU_WORKER_HOST:-0.0.0.0}"
GPU_WORKER_PORT="${GPU_WORKER_PORT:-8100}"
GPU_WORKER_MAX_CONCURRENT_JOBS="${GPU_WORKER_MAX_CONCURRENT_JOBS:-1}"
GPU_WORKER_INFERENCE_TIMEOUT_SECONDS="${GPU_WORKER_INFERENCE_TIMEOUT_SECONDS:-600}"
BS_ROFORMER_ENABLED="${BS_ROFORMER_ENABLED:-false}"
SOULX_ENABLED="${SOULX_ENABLED:-false}"

GPU_LOG_FILE="/tmp/musickh_gpu.log"
GPU_PID_FILE="/tmp/musickh_gpu.pid"
TUNNEL_LOG_FILE="/tmp/musickh_tunnel.log"
TUNNEL_PID_FILE="/tmp/musickh_tunnel.pid"

export TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD=1
if [ "$OS_NAME" = "Darwin" ]; then
  export PYTORCH_ENABLE_MPS_FALLBACK=1
fi

# ------------------------------------------------------------------------------
# 2. Check GPU / CUDA availability (with optional Apple Silicon / CPU fallback)
# ------------------------------------------------------------------------------
log "[1/7] Checking GPU / accelerator availability (${OS_NAME}/${ARCH_NAME})..."
HAS_NVIDIA_GPU=0
if command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi --query-gpu=name,memory.total --format=csv,noheader >/dev/null 2>&1; then
  HAS_NVIDIA_GPU=1
  GPU_INFO="$(nvidia-smi --query-gpu=name,memory.total --format=csv,noheader | head -n 1)"
  info "Detected NVIDIA GPU: ${GPU_INFO}"
else
  if is_truthy "$ALLOW_CPU_MPS_FALLBACK"; then
    warn "No NVIDIA CUDA GPU detected; proceeding because ALLOW_CPU_MPS_FALLBACK=${ALLOW_CPU_MPS_FALLBACK}."
  else
    die "nvidia-smi / NVIDIA GPU not found. Run on a CUDA GPU host or set ALLOW_CPU_MPS_FALLBACK=1 for Apple Silicon/CPU."
  fi
fi

# ------------------------------------------------------------------------------
# 3. Install system tools (ffmpeg, git, curl, libsndfile, cloudflared)
# ------------------------------------------------------------------------------
log "[2/7] Ensuring system dependencies (ffmpeg, git, curl, cloudflared)..."
if [ "$OS_NAME" = "Linux" ]; then
  if command -v apt-get >/dev/null 2>&1; then
    MISSING_PKGS=()
    command -v ffmpeg >/dev/null 2>&1 || MISSING_PKGS+=(ffmpeg)
    command -v git >/dev/null 2>&1 || MISSING_PKGS+=(git)
    command -v curl >/dev/null 2>&1 || MISSING_PKGS+=(curl)
    if ! ldconfig -p 2>/dev/null | grep -q "libsndfile\.so"; then
      MISSING_PKGS+=(libsndfile1)
    fi
    if [ "${#MISSING_PKGS[@]}" -gt 0 ]; then
      info "Installing apt packages: ${MISSING_PKGS[*]}"
      $SUDO apt-get update -qq
      DEBIAN_FRONTEND=noninteractive $SUDO apt-get install -y -qq --no-install-recommends "${MISSING_PKGS[@]}" ca-certificates >/dev/null
    else
      info "System packages already installed."
    fi
  else
    warn "apt-get not available; assuming ffmpeg, git, curl, and libsndfile are already installed."
  fi
elif [ "$OS_NAME" = "Darwin" ]; then
  if command -v brew >/dev/null 2>&1; then
    command -v ffmpeg >/dev/null 2>&1 || brew install ffmpeg
    command -v cloudflared >/dev/null 2>&1 || brew install cloudflared
  else
    command -v ffmpeg >/dev/null 2>&1 || warn "ffmpeg not found; install via Homebrew (brew install ffmpeg)."
  fi
fi

CLOUDFLARED_BIN="$(command -v cloudflared || true)"
if [ -z "$CLOUDFLARED_BIN" ] && [ "$OS_NAME" = "Linux" ]; then
  case "$ARCH_NAME" in
    x86_64|amd64)   CF_ARCH="amd64" ;;
    aarch64|arm64)  CF_ARCH="arm64" ;;
    *)              die "Unsupported Linux architecture for cloudflared: ${ARCH_NAME}" ;;
  esac
  if [ -n "$SUDO" ] || [ "$(id -u)" -eq 0 ]; then
    CLOUDFLARED_BIN="/usr/local/bin/cloudflared"
    info "Installing cloudflared (${CF_ARCH}) to ${CLOUDFLARED_BIN}..."
    $SUDO curl -fsSL -o "$CLOUDFLARED_BIN" \
      "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${CF_ARCH}"
    $SUDO chmod +x "$CLOUDFLARED_BIN"
  else
    mkdir -p "${HOME}/.local/bin"
    CLOUDFLARED_BIN="${HOME}/.local/bin/cloudflared"
    info "Installing cloudflared (${CF_ARCH}) to ${CLOUDFLARED_BIN}..."
    curl -fsSL -o "$CLOUDFLARED_BIN" \
      "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${CF_ARCH}"
    chmod +x "$CLOUDFLARED_BIN"
  fi
fi
[ -n "$CLOUDFLARED_BIN" ] && info "cloudflared ready: ${CLOUDFLARED_BIN}" || warn "cloudflared not found; tunnel will be skipped."

# ------------------------------------------------------------------------------
# 4. Clone or pull MusicKH repository (main)
# ------------------------------------------------------------------------------
log "[3/7] Syncing MusicKH repository (${MUSICKH_REPO_BRANCH}) into ${MUSICKH_REPO_DIR}..."
ensure_dir() {
  local dir="$1"
  if [ ! -d "$dir" ]; then
    if [ -n "$SUDO" ] && [[ "$dir" == /opt/* ]]; then
      $SUDO mkdir -p "$dir"
      $SUDO chown -R "$(id -u):$(id -g)" "$dir"
    else
      mkdir -p "$dir"
    fi
  fi
}

ensure_dir "$(dirname "$MUSICKH_REPO_DIR")"
if [ -d "${MUSICKH_REPO_DIR}/.git" ]; then
  git -C "$MUSICKH_REPO_DIR" fetch origin "$MUSICKH_REPO_BRANCH" --quiet
  git -C "$MUSICKH_REPO_DIR" checkout "$MUSICKH_REPO_BRANCH" --quiet
  git -C "$MUSICKH_REPO_DIR" pull --ff-only origin "$MUSICKH_REPO_BRANCH" --quiet
  info "Updated existing checkout at $(git -C "$MUSICKH_REPO_DIR" rev-parse --short HEAD)"
else
  ensure_dir "$MUSICKH_REPO_DIR"
  rmdir "$MUSICKH_REPO_DIR" 2>/dev/null || true
  if [ -n "$SUDO" ] && [[ "$MUSICKH_REPO_DIR" == /opt/* ]]; then
    $SUDO git clone --branch "$MUSICKH_REPO_BRANCH" --depth 1 "$MUSICKH_REPO_URL" "$MUSICKH_REPO_DIR"
    $SUDO chown -R "$(id -u):$(id -g)" "$MUSICKH_REPO_DIR"
  else
    git clone --branch "$MUSICKH_REPO_BRANCH" --depth 1 "$MUSICKH_REPO_URL" "$MUSICKH_REPO_DIR"
  fi
  info "Cloned checkout at $(git -C "$MUSICKH_REPO_DIR" rev-parse --short HEAD)"
fi

# ------------------------------------------------------------------------------
# 5. Python environment, worker deps, Applio/RVC runtime & base assets
# ------------------------------------------------------------------------------
log "[4/7] Installing Python worker deps, Applio/RVC runtime, and base weights..."
if [ -n "${GPU_WORKER_PYTHON:-}" ] && [ -x "${GPU_WORKER_PYTHON}" ]; then
  PYTHON_BIN="$GPU_WORKER_PYTHON"
elif [ -x "/venv/main/bin/python" ]; then
  PYTHON_BIN="/venv/main/bin/python"
elif [ -x "/opt/conda/bin/python" ]; then
  PYTHON_BIN="/opt/conda/bin/python"
elif command -v python3 >/dev/null 2>&1; then
  PYTHON_BIN="$(command -v python3)"
else
  die "python3 not found."
fi
info "Using Python: ${PYTHON_BIN} ($("$PYTHON_BIN" --version 2>&1))"

PIP_EXTRA_ARGS=()
if "$PYTHON_BIN" -m pip install --help 2>/dev/null | grep -q -- "--break-system-packages"; then
  # Only pass --break-system-packages outside a venv
  if "$PYTHON_BIN" -c 'import sys; raise SystemExit(0 if sys.prefix == sys.base_prefix else 1)'; then
    PIP_EXTRA_ARGS+=(--break-system-packages)
  fi
fi

# Ensure PyTorch is installed without clobbering pre-installed CUDA PyTorch on Vast/RunPod/Colab
if ! "$PYTHON_BIN" -c "import torch, torchaudio" >/dev/null 2>&1; then
  info "PyTorch/torchaudio not detected; installing..."
  "$PYTHON_BIN" -m pip install --quiet "${PIP_EXTRA_ARGS[@]}" torch torchaudio
fi

# Core GPU worker dependencies
"$PYTHON_BIN" -m pip install --quiet "${PIP_EXTRA_ARGS[@]}" \
  "fastapi>=0.99.1,<0.116" \
  "uvicorn[standard]>=0.22.0" \
  "python-multipart>=0.0.20" \
  "demucs==4.0.1" \
  "soundfile" \
  "onnxruntime" \
  "huggingface_hub>=0.24.0" \
  "boto3" \
  "numpy" \
  "scipy" \
  "librosa" \
  "faiss-cpu" \
  "praat-parselmouth" \
  "pyworld" \
  "av" \
  "ffmpeg-python"

# Verify CUDA in Python unless fallback allowed
"$PYTHON_BIN" - <<PY
import os, sys, torch
cuda = torch.cuda.is_available()
mps = bool(getattr(torch.backends, "mps", None) and torch.backends.mps.is_available())
fallback = os.getenv("ALLOW_CPU_MPS_FALLBACK", "0").strip().lower() in ("1", "true", "yes", "on")
print(f"    PyTorch {torch.__version__} | CUDA={cuda} | MPS={mps}")
if not cuda and not fallback:
    sys.stderr.write("    [ERROR] PyTorch CUDA is unavailable. Install CUDA PyTorch or set ALLOW_CPU_MPS_FALLBACK=1.\n")
    sys.exit(1)
PY

# Prepare runtime directories
ensure_dir "$RVC_RUNTIME_ROOT"
ensure_dir "$RVC_MODEL_ROOT"
ensure_dir "$RVC_HUBERT_ROOT"
ensure_dir "$(dirname "$RVC_RMVPE_FILE")"
ensure_dir "$APPLIO_RUNTIME_ROOT"
ensure_dir "$DEMUCS_MODEL_DIR"
ensure_dir "$BS_ROFORMER_MODEL_DIR"

# Official RVC WebUI runtime (pinned commit)
RVC_RUNTIME_REF="81eed5e8f68b6bed1789f682fe78cdd324495afc"
if [ ! -d "${RVC_RUNTIME_ROOT}/.git" ]; then
  # Directory may already contain assets/weights; clone into temp and move if non-empty
  if [ -n "$(ls -A "$RVC_RUNTIME_ROOT" 2>/dev/null)" ]; then
    TMP_RVC="$(mktemp -d)"
    git clone --filter=blob:none --quiet https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI.git "$TMP_RVC"
    git -C "$TMP_RVC" checkout --quiet "$RVC_RUNTIME_REF"
    cp -an "$TMP_RVC/." "$RVC_RUNTIME_ROOT/"
    rm -rf "$TMP_RVC"
  else
    git clone --filter=blob:none --quiet https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI.git "$RVC_RUNTIME_ROOT"
    git -C "$RVC_RUNTIME_ROOT" checkout --quiet "$RVC_RUNTIME_REF"
  fi
fi

# Official Applio runtime (pinned commit)
APPLIO_RUNTIME_REF="a8e5ad43c4c47f6251b696740bb4c1e64410a65d"
if [ ! -d "${APPLIO_RUNTIME_ROOT}/.git" ]; then
  rmdir "$APPLIO_RUNTIME_ROOT" 2>/dev/null || true
  git clone --filter=blob:none --quiet https://github.com/IAHISPANO/Applio.git "$APPLIO_RUNTIME_ROOT"
fi
git -C "$APPLIO_RUNTIME_ROOT" fetch --quiet origin "$APPLIO_RUNTIME_REF" 2>/dev/null || true
git -C "$APPLIO_RUNTIME_ROOT" checkout --quiet "$APPLIO_RUNTIME_REF"

if [ ! -x "$APPLIO_PYTHON" ]; then
  info "Creating Applio virtualenv at ${APPLIO_VENV}..."
  ensure_dir "$(dirname "$APPLIO_VENV")"
  "$PYTHON_BIN" -m venv --system-site-packages "$APPLIO_VENV"
fi
if [ -f "${APPLIO_RUNTIME_ROOT}/requirements-engine.txt" ]; then
  info "Ensuring Applio engine dependencies..."
  awk '!/^torch==|^torchaudio==|^torchvision==/' "${APPLIO_RUNTIME_ROOT}/requirements-engine.txt" | \
    "${APPLIO_VENV}/bin/pip" install --quiet -r /dev/stdin || warn "Some optional Applio deps skipped; verifying core runtime."
fi
"${APPLIO_VENV}/bin/pip" install --quiet "onnxruntime" "soundfile" "faiss-cpu" "librosa"

# Download Demucs htdemucs checkpoint + YAML idempotently
if [ ! -s "${DEMUCS_MODEL_DIR}/${DEMUCS_MODEL_FILE}" ]; then
  info "Downloading Demucs htdemucs checkpoint..."
  curl -fsSL -o "${DEMUCS_MODEL_DIR}/${DEMUCS_MODEL_FILE}" \
    "https://dl.fbaipublicfiles.com/demucs/hybrid_transformer/${DEMUCS_MODEL_FILE}"
fi
if [ ! -s "${DEMUCS_MODEL_DIR}/htdemucs.yaml" ]; then
  "$PYTHON_BIN" -c "import demucs, pathlib, shutil; shutil.copy(pathlib.Path(demucs.__file__).parent / 'remote/htdemucs.yaml', '${DEMUCS_MODEL_DIR}/htdemucs.yaml')"
fi

# Download RVC base assets (hubert_base.pt + content-vec-best + rmvpe.pt) idempotently
RVC_HUBERT_ROOT="$RVC_HUBERT_ROOT" RVC_RMVPE_FILE="$RVC_RMVPE_FILE" "$PYTHON_BIN" - <<'PY'
import os
from pathlib import Path
from huggingface_hub import hf_hub_download, snapshot_download

hubert_root = Path(os.environ["RVC_HUBERT_ROOT"])
rmvpe_file = Path(os.environ["RVC_RMVPE_FILE"])
hubert_root.mkdir(parents=True, exist_ok=True)
rmvpe_file.parent.mkdir(parents=True, exist_ok=True)

if not (hubert_root / "config.json").is_file():
    print("    Downloading content-vec-best into", hubert_root)
    snapshot_download(repo_id="lengyue233/content-vec-best", local_dir=str(hubert_root))
if not (hubert_root / "hubert_base.pt").is_file():
    print("    Downloading hubert_base.pt into", hubert_root)
    hf_hub_download("lj1995/VoiceConversionWebUI", "hubert_base.pt", local_dir=str(hubert_root))
if not rmvpe_file.is_file():
    print("    Downloading rmvpe.pt into", rmvpe_file.parent)
    hf_hub_download("lj1995/VoiceConversionWebUI", "rmvpe.pt", local_dir=str(rmvpe_file.parent))
print("    Base RVC assets (HuBERT + RMVPE) ready.")
PY

# Permanently symlink rmvpe.pt into Applio & RVC predictor paths so fresh pods never hit FileNotFoundError
for predictor_dir in "${APPLIO_RUNTIME_ROOT}/rvc/models/predictors" "${RVC_RUNTIME_ROOT}/rvc/models/predictors"; do
  ensure_dir "$predictor_dir"
  ln -sfn "$RVC_RMVPE_FILE" "${predictor_dir}/rmvpe.pt"
done
info "Symlinked rmvpe.pt -> ${APPLIO_RUNTIME_ROOT}/rvc/models/predictors/rmvpe.pt & ${RVC_RUNTIME_ROOT}/rvc/models/predictors/rmvpe.pt"

# Optional ACE-Step v1 installation
ACE_STEP_ENABLED="false"
if is_truthy "$INSTALL_ACE_STEP"; then
  log "Installing ACE-Step v1 runtime and checkpoints (INSTALL_ACE_STEP=1)..."
  ensure_dir "$(dirname "$ACE_STEP_RUNTIME_ROOT")"
  if [ ! -d "${ACE_STEP_RUNTIME_ROOT}/.git" ]; then
    if [ -d "$ACE_STEP_RUNTIME_ROOT" ] && [ -n "$(ls -A "$ACE_STEP_RUNTIME_ROOT" 2>/dev/null)" ]; then
      TMP_ACE="$(mktemp -d)"
      git clone --depth 1 --quiet https://github.com/ace-step/ACE-Step.git "$TMP_ACE"
      cp -an "$TMP_ACE/." "$ACE_STEP_RUNTIME_ROOT/"
      rm -rf "$TMP_ACE"
    else
      rmdir "$ACE_STEP_RUNTIME_ROOT" 2>/dev/null || true
      if [ -n "$SUDO" ] && [[ "$ACE_STEP_RUNTIME_ROOT" == /opt/* ]]; then
        $SUDO git clone --depth 1 --quiet https://github.com/ace-step/ACE-Step.git "$ACE_STEP_RUNTIME_ROOT"
        $SUDO chown -R "$(id -u):$(id -g)" "$ACE_STEP_RUNTIME_ROOT"
      else
        git clone --depth 1 --quiet https://github.com/ace-step/ACE-Step.git "$ACE_STEP_RUNTIME_ROOT"
      fi
    fi
  fi
  ensure_dir "$ACE_STEP_MODEL_DIR"
  "$PYTHON_BIN" -m pip install --quiet "${PIP_EXTRA_ARGS[@]}" \
    "py3langid==0.3.0" "transformers==4.50.0" "accelerate==1.6.0" "diffusers==0.33.0" \
    "peft" "loguru" "hangul-romanize" "pypinyin" "num2words" "spacy" "cutlet" \
    "fugashi" "unidic-lite" "matplotlib" "einops" "timm" "sentencepiece" \
    "protobuf" "safetensors" "torchmetrics" "click" "tqdm"
  "$PYTHON_BIN" -m pip install --quiet "${PIP_EXTRA_ARGS[@]}" --no-deps -e "$ACE_STEP_RUNTIME_ROOT"
  ACE_STEP_MODEL_DIR="$ACE_STEP_MODEL_DIR" "$PYTHON_BIN" - <<'PY'
import os
from pathlib import Path
from huggingface_hub import snapshot_download
ckpt_dir = Path(os.environ["ACE_STEP_MODEL_DIR"])
marker = ckpt_dir / "ace_step_transformer" / "diffusion_pytorch_model.safetensors"
if not marker.is_file():
    print("    Downloading ACE-Step-v1-3.5B checkpoints...")
    snapshot_download(repo_id="ACE-Step/ACE-Step-v1-3.5B", local_dir=str(ckpt_dir))
print("    ACE-Step v1 checkpoints ready.")
PY
  ACE_STEP_ENABLED="true"
fi

# Optional BS-RoFormer vocal separator installation (crystal-clean stems, minimal drum bleed)
if is_truthy "$INSTALL_BS_ROFORMER"; then
  log "Installing BS-RoFormer runtime and checkpoint (INSTALL_BS_ROFORMER=1)..."
  ensure_dir "$BS_ROFORMER_MODEL_DIR"
  if ! "$PYTHON_BIN" -c "import audio_separator, audioread, librosa" >/dev/null 2>&1; then
    if is_truthy "$ALLOW_CPU_MPS_FALLBACK"; then
      "$PYTHON_BIN" -m pip install --quiet "${PIP_EXTRA_ARGS[@]}" "audio-separator" "audioread" "librosa" "resampy"
    else
      "$PYTHON_BIN" -m pip install --quiet "${PIP_EXTRA_ARGS[@]}" "audio-separator[gpu]" "audioread" "librosa" "resampy"
    fi
  else
    info "audio-separator already installed; skipping pip install."
  fi
  BS_ROFORMER_MODEL_DIR="$BS_ROFORMER_MODEL_DIR" "$PYTHON_BIN" - <<'PY'
import os
from pathlib import Path
from audio_separator.separator import Separator

model_dir = Path(os.environ["BS_ROFORMER_MODEL_DIR"])
model_name = os.getenv("BS_ROFORMER_MODEL", "model_bs_roformer_ep_317_sdr_12.9755.ckpt").strip()
target = model_dir / model_name
if not target.is_file():
    print(f"    Downloading {model_name} into {model_dir}...")
    sep = Separator(model_file_dir=str(model_dir))
    sep.download_model_files(model_name)
if not target.is_file():
    raise RuntimeError(f"Expected BS-RoFormer checkpoint not found: {target}")
print(f"    BS-RoFormer ready: {target}")
PY
  BS_ROFORMER_ENABLED="true"
fi

# ------------------------------------------------------------------------------
# 6. Auto-sync RVC .pth / .index voice models (optional R2 / S3 / R2_MODELS_URL)
# ------------------------------------------------------------------------------
log "[5/7] Checking RVC voice models in ${RVC_MODEL_ROOT}..."
if [ -n "${R2_ACCOUNT_ID:-}" ] && [ -n "${R2_BUCKET_NAME:-}" ] && [ -n "${R2_ACCESS_KEY_ID:-}" ] && [ -n "${R2_SECRET_ACCESS_KEY:-}" ]; then
  info "Syncing RVC models from Cloudflare R2 bucket via scripts/sync_rvc_models_from_r2.py..."
  RVC_MODEL_ROOT="$RVC_MODEL_ROOT" "$PYTHON_BIN" "${MUSICKH_REPO_DIR}/scripts/sync_rvc_models_from_r2.py"
elif [ -n "${R2_MODELS_URL:-}" ]; then
  info "Syncing RVC models from R2_MODELS_URL..."
  case "$R2_MODELS_URL" in
    s3://*)
      R2_MODELS_URL="$R2_MODELS_URL" RVC_MODEL_ROOT="$RVC_MODEL_ROOT" "$PYTHON_BIN" - <<'PY'
import os
from pathlib import Path
from urllib.parse import urlparse
import boto3

parsed = urlparse(os.environ["R2_MODELS_URL"])
bucket = parsed.netloc
prefix = parsed.path.lstrip("/")
dest = Path(os.environ["RVC_MODEL_ROOT"])
dest.mkdir(parents=True, exist_ok=True)
endpoint = os.getenv("S3_ENDPOINT_URL") or (
    f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com"
    if os.getenv("R2_ACCOUNT_ID") else None
)
client = boto3.client("s3", endpoint_url=endpoint, region_name=os.getenv("AWS_REGION", "auto"))
paginator = client.get_paginator("list_objects_v2")
count = 0
for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
    for obj in page.get("Contents", []):
        key = obj["Key"]
        name = Path(key).name
        if not name or Path(name).suffix.lower() not in {".pth", ".index"}:
            continue
        target = dest / name
        if target.is_file() and target.stat().st_size == int(obj["Size"]):
            continue
        client.download_file(bucket, key, str(target))
        count += 1
        print(f"    Synced {name} ({obj['Size']} bytes)")
print(f"    S3 sync complete ({count} file(s) downloaded).")
PY
      ;;
    *.tar.gz|*.tgz|*.tar)
      TMP_ARCH="$(mktemp /tmp/musickh_models_XXXXXX.tar)"
      curl -fsSL -o "$TMP_ARCH" "$R2_MODELS_URL"
      tar -xf "$TMP_ARCH" -C "$RVC_MODEL_ROOT"
      rm -f "$TMP_ARCH"
      ;;
    *.zip)
      TMP_ARCH="$(mktemp /tmp/musickh_models_XXXXXX.zip)"
      curl -fsSL -o "$TMP_ARCH" "$R2_MODELS_URL"
      "$PYTHON_BIN" -m zipfile -e "$TMP_ARCH" "$RVC_MODEL_ROOT"
      rm -f "$TMP_ARCH"
      ;;
    *)
      warn "Unsupported R2_MODELS_URL format (expected s3://, .tar.gz, .tar, or .zip); skipping."
      ;;
  esac
else
  info "No R2 credentials or R2_MODELS_URL provided; using local models in ${RVC_MODEL_ROOT}."
fi

PTH_COUNT="$(find "$RVC_MODEL_ROOT" -maxdepth 2 -type f -name '*.pth' 2>/dev/null | wc -l | tr -d ' ')"
INDEX_COUNT="$(find "$RVC_MODEL_ROOT" -maxdepth 2 -type f -name '*.index' 2>/dev/null | wc -l | tr -d ' ')"
info "Local RVC weights ready: ${PTH_COUNT} .pth, ${INDEX_COUNT} .index"

# ------------------------------------------------------------------------------
# 7. Safely restart uvicorn apps.workers.gpu_server:app in background
# ------------------------------------------------------------------------------
log "[6/7] Starting GPU worker (uvicorn apps.workers.gpu_server:app on ${GPU_WORKER_HOST}:${GPU_WORKER_PORT})..."

stop_pid_if_matches() {
  local pid_file="$1"
  local pattern="$2"
  if [ -f "$pid_file" ]; then
    local old_pid
    old_pid="$(cat "$pid_file" 2>/dev/null || true)"
    if [ -n "$old_pid" ] && kill -0 "$old_pid" 2>/dev/null; then
      local cmdline
      cmdline="$(ps -p "$old_pid" -o args= 2>/dev/null || true)"
      if printf '%s' "$cmdline" | grep -q "$pattern"; then
        info "Stopping previous process (PID ${old_pid})..."
        kill "$old_pid" 2>/dev/null || true
        for _ in 1 2 3 4 5; do
          kill -0 "$old_pid" 2>/dev/null || break
          sleep 1
        done
        kill -9 "$old_pid" 2>/dev/null || true
      fi
    fi
    rm -f "$pid_file"
  fi
}

# Stop tracked PID first, then any stray uvicorn serving apps.workers.gpu_server:app
stop_pid_if_matches "$GPU_PID_FILE" "apps.workers.gpu_server:app"
if command -v pgrep >/dev/null 2>&1; then
  for stray_pid in $(pgrep -f "uvicorn apps\.workers\.gpu_server:app" 2>/dev/null || true); do
    if [ "$stray_pid" != "$$" ]; then
      info "Stopping existing uvicorn worker (PID ${stray_pid})..."
      kill "$stray_pid" 2>/dev/null || true
      sleep 1
      kill -9 "$stray_pid" 2>/dev/null || true
    fi
  done
fi

export PYTHONPATH="${MUSICKH_REPO_DIR}${PYTHONPATH:+:${PYTHONPATH}}"
export GPU_WORKER_SHARED_SECRET
export ALLOW_CPU_MPS_FALLBACK
export TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD=1
export GPU_WORKER_MAX_CONCURRENT_JOBS
export GPU_WORKER_INFERENCE_TIMEOUT_SECONDS
export RVC_RUNTIME_ROOT
export RVC_CLI_PATH="${RVC_RUNTIME_ROOT}/infer/cli.py"
export RVC_MODEL_ROOT
export RVC_HUBERT_ROOT
export RVC_RMVPE_FILE
export APPLIO_RUNTIME_ROOT
export APPLIO_PYTHON
export APPLIO_CLI_PATH
export DEMUCS_MODEL_DIR
export DEMUCS_MODEL_NAME
export DEMUCS_MODEL_FILE
export BS_ROFORMER_ENABLED
export BS_ROFORMER_MODEL_DIR
export BS_ROFORMER_PYTHON="${PYTHON_BIN}"
export ACE_STEP_ENABLED
export ACE_STEP_RUNTIME_ROOT
export ACE_STEP_CLI_PATH="${ACE_STEP_RUNTIME_ROOT}/infer.py"
export ACE_STEP_PYTHON="${PYTHON_BIN}"
export ACE_STEP_MODEL_DIR
export SOULX_ENABLED

(
  cd "$MUSICKH_REPO_DIR"
  nohup "$PYTHON_BIN" -m uvicorn apps.workers.gpu_server:app \
    --host "$GPU_WORKER_HOST" \
    --port "$GPU_WORKER_PORT" \
    --workers 1 \
    > "$GPU_LOG_FILE" 2>&1 < /dev/null &
  echo $! > "$GPU_PID_FILE"
)
UVICORN_PID="$(cat "$GPU_PID_FILE")"
info "Started uvicorn PID=${UVICORN_PID} (log: ${GPU_LOG_FILE})"

# ------------------------------------------------------------------------------
# 8. Start Cloudflare Tunnel (Named Tunnel if token provided, else Quick Tunnel)
# ------------------------------------------------------------------------------
TUNNEL_MODE="disabled"
TUNNEL_URL=""
if [ -n "$CLOUDFLARED_BIN" ]; then
  stop_pid_if_matches "$TUNNEL_PID_FILE" "cloudflared"
  if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
    TUNNEL_MODE="named (gpu-worker.musickh.com)"
    TUNNEL_URL="https://gpu-worker.musickh.com"
    info "Starting permanent Cloudflare Named Tunnel (token passed via env, never logged)..."
    TUNNEL_TOKEN="$CLOUDFLARE_TUNNEL_TOKEN" \
      nohup "$CLOUDFLARED_BIN" tunnel --no-autoupdate run \
      > "$TUNNEL_LOG_FILE" 2>&1 < /dev/null &
    echo $! > "$TUNNEL_PID_FILE"
  else
    TUNNEL_MODE="quick (trycloudflare.com)"
    info "Starting Cloudflare Quick Tunnel -> http://127.0.0.1:${GPU_WORKER_PORT}..."
    nohup "$CLOUDFLARED_BIN" tunnel --no-autoupdate --url "http://127.0.0.1:${GPU_WORKER_PORT}" \
      > "$TUNNEL_LOG_FILE" 2>&1 < /dev/null &
    echo $! > "$TUNNEL_PID_FILE"
    for _ in $(seq 1 20); do
      TUNNEL_URL="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG_FILE" 2>/dev/null | head -n 1 || true)"
      [ -n "$TUNNEL_URL" ] && break
      sleep 1
    done
  fi
fi

# ------------------------------------------------------------------------------
# 9. Verify /health & /ready and print clean status summary (zero secrets)
# ------------------------------------------------------------------------------
log "[7/7] Verifying /health and /ready..."
HEALTH_JSON=""
for _ in $(seq 1 30); do
  if HEALTH_JSON="$(curl -fsS --max-time 3 "http://127.0.0.1:${GPU_WORKER_PORT}/health" 2>/dev/null)"; then
    break
  fi
  sleep 1
done

if [ -z "$HEALTH_JSON" ]; then
  warn "Worker did not respond on http://127.0.0.1:${GPU_WORKER_PORT}/health within 30s. Last 30 lines of ${GPU_LOG_FILE}:"
  tail -n 30 "$GPU_LOG_FILE" >&2 || true
  exit 1
fi

READY_JSON="$(curl -fsS --max-time 10 "http://127.0.0.1:${GPU_WORKER_PORT}/ready" 2>/dev/null || printf '{}')"

printf '\n==============================================================================\n'
printf '  MusicKH AI — GPU Worker Bootstrap Summary\n'
printf '==============================================================================\n'
printf '  Repo Commit         : %s (%s)\n' "$(git -C "$MUSICKH_REPO_DIR" rev-parse --short HEAD)" "$MUSICKH_REPO_BRANCH"
printf '  Shared Secret       : %s\n' "$(mask_secret_meta "$GPU_WORKER_SHARED_SECRET")"
printf '  CF Tunnel Token     : %s\n' "$(mask_secret_meta "${CLOUDFLARE_TUNNEL_TOKEN:-}")"
printf '  Worker Endpoint     : http://127.0.0.1:%s (PID %s)\n' "$GPU_WORKER_PORT" "$UVICORN_PID"
printf '  Worker Log          : %s\n' "$GPU_LOG_FILE"
printf '  Tunnel Mode         : %s\n' "$TUNNEL_MODE"
if [ -n "$TUNNEL_URL" ]; then
  printf '  Public Tunnel URL   : %s\n' "$TUNNEL_URL"
else
  printf '  Public Tunnel URL   : (check %s)\n' "$TUNNEL_LOG_FILE"
fi
printf '  Tunnel Log          : %s\n' "$TUNNEL_LOG_FILE"
printf '  RVC Model Root      : %s (%s .pth, %s .index)\n' "$RVC_MODEL_ROOT" "$PTH_COUNT" "$INDEX_COUNT"

HEALTH_JSON="$HEALTH_JSON" READY_JSON="$READY_JSON" "$PYTHON_BIN" - <<'PY'
import json, os

health = json.loads(os.environ.get("HEALTH_JSON") or "{}")
ready = json.loads(os.environ.get("READY_JSON") or "{}")
checks = ready.get("checks") or {}

print(f"  /health status      : {health.get('status', 'unknown')} (active_jobs={health.get('active_jobs', 0)})")
print(f"  /ready              : {ready.get('ready', False)}")
print(f"  GPU / Accelerator   : {checks.get('gpu_name') or 'CPU/MPS'} (cuda={checks.get('cuda_available')}, mps={checks.get('mps_available')}, vram={checks.get('vram_total_mb')}MB)")
print(f"  Demucs Ready        : {checks.get('demucs_ready', False)} ({checks.get('demucs_model_name')})")
print(f"  RVC / Applio Ready  : {checks.get('rvc_ready', False)} (applio={checks.get('applio_runtime')}, hubert={checks.get('rvc_hubert_assets')}, rmvpe={checks.get('rvc_rmvpe_asset')})")
print(f"  ACE-Step Ready      : {checks.get('ace_step_ready', False)} (enabled={checks.get('ace_step_enabled')})")
PY
printf '==============================================================================\n'
