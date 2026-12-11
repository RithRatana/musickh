"""Prepare official SoulX-Singer RMVPE F0 conditioning files.

This helper intentionally contains no fallback pitch estimator. Missing SoulX
runtime or RMVPE assets must fail instead of producing a false-success result.
"""

from __future__ import annotations

import argparse
import sys

import numpy as np


def stabilize_f0_contour(f0: np.ndarray) -> np.ndarray:
    """Stabilize RMVPE F0 contour against isolated octave jumps and 1-2 frame dropouts.

    Preserves natural vibrato (4-8 Hz) and genuine fast pitch transitions by only
    correcting isolated 1-2 frame octave errors (~2x / ~0.5x spikes) and 1-2 frame
    unvoiced dropouts inside continuous voiced phrases.
    """
    arr = np.asarray(f0, dtype=np.float32).copy()
    n = len(arr)
    if n < 5:
        return arr

    # 1. Bridge 1-2 frame unvoiced dropouts inside continuous voiced segments
    for i in range(1, n - 1):
        if arr[i] <= 0.0 and arr[i - 1] > 0.0:
            if arr[i + 1] > 0.0:
                arr[i] = 0.5 * (arr[i - 1] + arr[i + 1])
            elif i + 2 < n and arr[i + 1] <= 0.0 and arr[i + 2] > 0.0:
                arr[i] = arr[i - 1] + (arr[i + 2] - arr[i - 1]) / 3.0
                arr[i + 1] = arr[i - 1] + 2.0 * (arr[i + 2] - arr[i - 1]) / 3.0

    # 2. Fix isolated 1-frame octave jumps (ratio ~2.0 or ~0.5 relative to both neighbors)
    out = arr.copy()
    for i in range(1, n - 1):
        prev_v, cur_v, next_v = arr[i - 1], arr[i], arr[i + 1]
        if prev_v > 0.0 and cur_v > 0.0 and next_v > 0.0:
            neighbor_mid = 0.5 * (prev_v + next_v)
            if abs(prev_v - next_v) / max(neighbor_mid, 1e-6) < 0.15:
                ratio = cur_v / max(neighbor_mid, 1e-6)
                if 1.80 <= ratio <= 2.25:
                    out[i] = cur_v * 0.5
                elif 0.44 <= ratio <= 0.56:
                    out[i] = cur_v * 2.0
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--soulx-root", required=True)
    parser.add_argument("--rmvpe-model", required=True)
    parser.add_argument("--prompt", required=True)
    parser.add_argument("--target", required=True)
    parser.add_argument("--prompt-f0", required=True)
    parser.add_argument("--target-f0", required=True)
    parser.add_argument("--device", default="cuda")
    args = parser.parse_args()

    sys.path.insert(0, args.soulx_root)
    from preprocess.tools.f0_extraction import F0Extractor  # type: ignore

    extractor = F0Extractor(
        args.rmvpe_model,
        device=args.device,
        is_half=args.device.startswith("cuda"),
        target_sr=24000,
        hop_size=480,
        verbose=False,
    )
    extractor.process(args.prompt, f0_path=args.prompt_f0, verbose=False)
    extractor.process(args.target, f0_path=args.target_f0, verbose=False)

    for f0_path in (args.prompt_f0, args.target_f0):
        raw = np.load(f0_path)
        np.save(f0_path, stabilize_f0_contour(raw))


if __name__ == "__main__":
    main()
