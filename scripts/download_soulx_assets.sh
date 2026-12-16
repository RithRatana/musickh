#!/usr/bin/env bash
set -euo pipefail

# Downloads only the approved SoulX-Singer-SVC checkpoint and RMVPE asset.
# Existing files are verified and never overwritten.
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
configured_dir="${SOULX_MODEL_DIR:-storage/models/soulx-singer}"
if [[ "$configured_dir" != /* ]]; then
  configured_dir="$repo_root/$configured_dir"
fi

model_url="https://huggingface.co/Soul-AILab/SoulX-Singer/resolve/main/model-svc.pt"
rmvpe_url="https://huggingface.co/Soul-AILab/SoulX-Singer-Preprocess/resolve/main/rmvpe/rmvpe.pt"
model_path="$configured_dir/model-svc.pt"
rmvpe_path="$configured_dir/rmvpe/rmvpe.pt"

verify_or_download() {
  local target="$1"
  local url="$2"
  local expected_size="$3"
  local expected_sha="$4"
  local parent temp actual_size actual_sha

  parent="$(dirname "$target")"
  mkdir -p "$parent"
  if [[ -e "$target" ]]; then
    [[ -f "$target" ]] || { echo "Target is not a regular file: $target" >&2; return 1; }
    actual_size="$(wc -c < "$target" | tr -d ' ')"
    actual_sha="$(shasum -a 256 "$target" | awk '{print $1}')"
    [[ "$actual_size" == "$expected_size" && "$actual_sha" == "$expected_sha" ]] || {
      echo "Existing asset mismatch; refusing to overwrite: $target" >&2
      echo "size=$actual_size expected_size=$expected_size sha256=$actual_sha expected_sha256=$expected_sha" >&2
      return 1
    }
    echo "VERIFIED_EXISTING path=$target size=$actual_size sha256=$actual_sha"
    return 0
  fi

  temp="$(mktemp "$parent/.soulx-download.XXXXXX")"
  echo "Downloading $url"
  curl --fail --location --retry 3 --retry-delay 2 --progress-bar --output "$temp" "$url"
  actual_size="$(wc -c < "$temp" | tr -d ' ')"
  actual_sha="$(shasum -a 256 "$temp" | awk '{print $1}')"
  [[ "$actual_size" == "$expected_size" && "$actual_sha" == "$expected_sha" ]] || {
    echo "Downloaded asset verification failed; temporary file retained: $temp" >&2
    echo "size=$actual_size expected_size=$expected_size sha256=$actual_sha expected_sha256=$expected_sha" >&2
    return 1
  }
  mv "$temp" "$target"
  echo "DOWNLOADED_VERIFIED path=$target size=$actual_size sha256=$actual_sha"
}

verify_or_download "$model_path" "$model_url" "2793965154" "38e72d9e15be6eef3cc937daaf81421a7b5b546816786530bb9aa346cee5d43c"
verify_or_download "$rmvpe_path" "$rmvpe_url" "181184272" "6d62215f4306e3ca278246188607209f09af3dc77ed4232efdd069798c4ec193"
echo "SOULX_ASSET_STAGING_COMPLETE model_dir=$configured_dir"
