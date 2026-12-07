"""Prepare official SoulX-Singer RMVPE F0 conditioning files.

This helper intentionally contains no fallback pitch estimator. Missing SoulX
runtime or RMVPE assets must fail instead of producing a false-success result.
"""

from __future__ import annotations

import argparse
import sys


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


if __name__ == "__main__":
    main()
