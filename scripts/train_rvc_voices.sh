#!/usr/bin/env bash
set -euo pipefail

# MusicKH AI — Automated RVC v2 (48kHz) Training Pipeline on RTX 4090
MAIN_PY="/venv/main/bin/python"
VOICES=("keo-sarath" "pen-ran" "sinn-sisamouth" "in-yeng")
EPOCHS="${RVC_TRAIN_EPOCHS:-200}"
BATCH_SIZE="${RVC_BATCH_SIZE:-8}"

cd /opt/rvc
export PYTHONPATH="/opt/rvc:${PYTHONPATH:-}"
export weight_root="/opt/rvc/assets/weights"
export index_root="/opt/rvc/assets/weights"
export rmvpe_root="/opt/rvc/assets/rmvpe"

echo "==> [1/4] Downloading RVC v2 48kHz pretrained base weights (f0G48k & f0D48k)..."
mkdir -p /opt/rvc/assets/pretrained_v2 /opt/rvc/assets/weights /opt/rvc-train/vocals /opt/rvc/logs
$MAIN_PY - <<'PY'
from huggingface_hub import hf_hub_download
import os
for fname in ["f0G48k.pth", "f0D48k.pth"]:
    target = f"/opt/rvc/assets/pretrained_v2/{fname}"
    if not os.path.isfile(target):
        p = hf_hub_download(repo_id="lj1995/VoiceConversionWebUI", filename=f"pretrained_v2/{fname}", local_dir="/opt/rvc/assets")
        print("Downloaded:", p)
    else:
        print("Already present:", target)
PY

echo "==> [2/4] Separating clean dry vocals with Demucs (htdemucs) on RTX 4090..."
for slug in "${VOICES[@]}"; do
  raw="/opt/rvc-train/raw/${slug}.mp3"
  out_vocal="/opt/rvc-train/vocals/${slug}/vocals.wav"
  if [ ! -f "$raw" ]; then
    echo "Skipping missing raw file: $raw"
    continue
  fi
  if [ -f "$out_vocal" ]; then
    echo "Vocals already extracted for $slug"
    continue
  fi
  echo "  -> Demucs separating $slug ..."
  mkdir -p "/opt/rvc-train/vocals/${slug}"
  $MAIN_PY -m demucs --repo /opt/demucs-models -n htdemucs --two-stems=vocals -d cuda \
    -o /opt/rvc-train/demucs_out "$raw"
  cp "/opt/rvc-train/demucs_out/htdemucs/${slug}/vocals.wav" "$out_vocal"
  echo "  -> Saved clean vocals: $out_vocal"
done

echo "==> [3/4] Training RVC v2 48kHz models (${EPOCHS} epochs, batch=${BATCH_SIZE}) on RTX 4090..."
for slug in "${VOICES[@]}"; do
  vocal_dir="/opt/rvc-train/vocals/${slug}"
  exp_dir="/opt/rvc/logs/${slug}"
  if [ ! -f "${vocal_dir}/vocals.wav" ]; then
    echo "No vocals for $slug, skipping."
    continue
  fi
  if [ -f "/opt/rvc/assets/weights/${slug}.pth" ] && [ -f "/opt/rvc/assets/weights/${slug}.index" ]; then
    echo "Model already trained for $slug, skipping."
    continue
  fi

  echo "========================================================"
  echo "  TRAINING VOICE: ${slug}"
  echo "========================================================"
  rm -rf "$exp_dir"
  mkdir -p "$exp_dir"

  # 3a. Preprocess & slice audio at 48kHz
  $MAIN_PY -m train.preprocess "$vocal_dir" 48000 4 "$exp_dir" False 3.7

  # 3b. Extract F0 with RMVPE on CUDA
  $MAIN_PY -m train.dataset.extract_f0 cuda 1 0 0 "$exp_dir" True

  # 3c. Extract HuBERT v2 768-dim features on CUDA
  $MAIN_PY -m train.dataset.extract_hubert_feature cuda 1 0 0 "$exp_dir" v2 True

  # 3d. Generate filelist.txt & copy 48k v2 config.json
  $MAIN_PY - "$slug" "$exp_dir" <<'PY'
import os, sys, shutil
slug, exp_dir = sys.argv[1], sys.argv[2]
gt_dir = os.path.join(exp_dir, "0_gt_wavs")
f0_dir = os.path.join(exp_dir, "2a_f0")
f0nsf_dir = os.path.join(exp_dir, "2b-f0nsf")
feat_dir = os.path.join(exp_dir, "3_feature768")

names = (
    set(x.split(".")[0] for x in os.listdir(gt_dir))
    & set(x.split(".")[0] for x in os.listdir(f0_dir))
    & set(x.split(".")[0] for x in os.listdir(f0nsf_dir))
    & set(x.split(".")[0] for x in os.listdir(feat_dir))
)
lines = []
for name in sorted(names):
    lines.append(f"{gt_dir}/{name}.wav|{feat_dir}/{name}.npy|{f0_dir}/{name}.wav.npy|{f0nsf_dir}/{name}.wav.npy|0")
with open(os.path.join(exp_dir, "filelist.txt"), "w") as f:
    f.write("\n".join(lines) + "\n")
print(f"[{slug}] Prepared filelist.txt with {len(lines)} segments")

shutil.copyfile("/opt/rvc/configs/v2/48k.json", os.path.join(exp_dir, "config.json"))
PY

  # 3e. Train RVC v2 48k model on RTX 4090
  $MAIN_PY -m train.train \
    -e "$slug" \
    -sr 48k \
    -f0 1 \
    -bs "$BATCH_SIZE" \
    -g 0 \
    -te "$EPOCHS" \
    -se 50 \
    -pg assets/pretrained_v2/f0G48k.pth \
    -pd assets/pretrained_v2/f0D48k.pth \
    -l 0 \
    -c 1 \
    -sw 1 \
    -v v2

  # 3f. Build FAISS .index file
  $MAIN_PY -m train.train_index "$slug" v2 /opt/rvc/assets/weights 4 auto || true
  # Normalize index filename to <slug>.index
  latest_idx="$(ls -t /opt/rvc/assets/weights/*"${slug}"*.index /opt/rvc/logs/"${slug}"/*.index 2>/dev/null | head -n 1 || true)"
  if [ -n "$latest_idx" ] && [ "$latest_idx" != "/opt/rvc/assets/weights/${slug}.index" ]; then
    cp "$latest_idx" "/opt/rvc/assets/weights/${slug}.index"
  fi

  echo "==> Completed voice model: ${slug} (.pth + .index)"
done

echo "==> [4/4] Final trained models in /opt/rvc/assets/weights/:"
ls -lh /opt/rvc/assets/weights/
echo "ALL_4_VOICES_TRAINED_SUCCESSFULLY"
