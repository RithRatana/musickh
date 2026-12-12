"""
Standalone ACE-Step 1.5 CLI runner invoked by gpu_server.py inside /opt/acestep15-venv.
Supports LM Song Blueprint Planner (thinking=True) + DiT stereo 48kHz generation
with automatic CPU offload and fail-closed error reporting.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(description="Run ACE-Step 1.5 music generation.")
    parser.add_argument("--project-root", required=True)
    parser.add_argument("--checkpoint-dir", required=True)
    parser.add_argument("--config-path", default="acestep-v15-turbo")
    parser.add_argument("--lm-model-path", default="acestep-5Hz-lm-1.7B")
    parser.add_argument("--lm-backend", default="pt")
    parser.add_argument("--params-json", required=True)
    parser.add_argument("--output-path", required=True)
    parser.add_argument("--device", default="cuda")
    parser.add_argument("--offload-to-cpu", action="store_true")
    args = parser.parse_args()

    project_root = Path(args.project_root).resolve()
    checkpoint_dir = Path(args.checkpoint_dir).resolve()
    output_path = Path(args.output_path).resolve()
    params_data = json.loads(Path(args.params_json).read_text(encoding="utf-8"))

    if str(project_root) not in sys.path:
        sys.path.insert(0, str(project_root))

    from acestep.handler import AceStepHandler
    from acestep.inference import GenerationConfig, GenerationParams, generate_music
    from acestep.llm_inference import LLMHandler

    dit_handler = AceStepHandler()
    init_kwargs = {
        "project_root": str(project_root),
        "config_path": args.config_path,
        "device": args.device,
    }
    if args.offload_to_cpu:
        init_kwargs["offload_to_cpu"] = True
    dit_handler.initialize_service(**init_kwargs)

    llm_handler = LLMHandler()
    use_thinking = bool(params_data.get("thinking", True))
    lm_dir = checkpoint_dir / args.lm_model_path
    if use_thinking and lm_dir.is_dir():
        llm_handler.initialize(
            checkpoint_dir=str(checkpoint_dir),
            lm_model_path=args.lm_model_path,
            backend=args.lm_backend,
            device=args.device,
        )
    else:
        use_thinking = False

    gen_kwargs = {
        "caption": str(params_data.get("caption") or ""),
        "lyrics": str(params_data.get("lyrics") or "[inst]"),
        "instrumental": bool(params_data.get("instrumental", True)),
        "duration": float(params_data.get("duration") or 30),
        "thinking": use_thinking,
    }
    if params_data.get("bpm"):
        gen_kwargs["bpm"] = int(round(float(params_data["bpm"])))
    if params_data.get("keyscale"):
        gen_kwargs["keyscale"] = str(params_data["keyscale"])
    if params_data.get("timesignature"):
        gen_kwargs["timesignature"] = str(params_data["timesignature"])
    if params_data.get("inference_steps"):
        gen_kwargs["inference_steps"] = int(params_data["inference_steps"])
    if params_data.get("guidance_scale") is not None:
        gen_kwargs["guidance_scale"] = float(params_data["guidance_scale"])
    if params_data.get("seed") is not None:
        gen_kwargs["seed"] = int(params_data["seed"])

    params = GenerationParams(**gen_kwargs)
    config = GenerationConfig(
        batch_size=1,
        audio_format="wav",
    )

    save_dir = output_path.parent / "acestep15_out"
    save_dir.mkdir(parents=True, exist_ok=True)
    result = generate_music(
        dit_handler,
        llm_handler,
        params,
        config,
        save_dir=str(save_dir),
    )

    if not getattr(result, "success", False):
        err = getattr(result, "error", None) or "ACE-Step 1.5 generation failed."
        print(err, file=sys.stderr)
        return 1

    audios = getattr(result, "audios", None) or []
    generated_file: Path | None = None
    for item in audios:
        candidate = Path(item["path"]) if isinstance(item, dict) and item.get("path") else None
        if candidate and candidate.is_file():
            generated_file = candidate
            break
    if generated_file is None:
        wavs = sorted(save_dir.rglob("*.wav"))
        generated_file = wavs[0] if wavs else None

    if generated_file is None or not generated_file.is_file():
        print("ACE-Step 1.5 returned no output WAV file.", file=sys.stderr)
        return 1

    output_path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(generated_file, output_path)
    return 0


if __name__ == "__main__":
    os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
    raise SystemExit(main())
