"""
Persistent ACE-Step 1.5 GPU inference daemon for Vast.ai RTX 3090 (24 GB VRAM).
Runs inside /opt/acestep15-venv on 127.0.0.1:8101 so acestep-v15-turbo + vae +
acestep-5Hz-lm-1.7B stay resident in VRAM (bf16, offload_to_cpu=False) with
zero per-request model reloading.
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Any, Optional

import torch
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

PROJECT_ROOT = Path(os.getenv("ACE_STEP_V15_ROOT", "/opt/ace-step-1.5")).resolve()
CHECKPOINT_DIR = Path(os.getenv("ACE_STEP_V15_MODEL_DIR", "/opt/ace-step-1.5/checkpoints")).resolve()
CONFIG_PATH = os.getenv("ACE_STEP_V15_CONFIG", "acestep-v15-turbo").strip()
LM_MODEL_PATH = os.getenv("ACE_STEP_V15_LM_MODEL", "acestep-5Hz-lm-1.7B").strip()
LM_BACKEND = os.getenv("ACE_STEP_V15_LM_BACKEND", "pt").strip()
OFFLOAD_TO_CPU = os.getenv("ACE_STEP_V15_OFFLOAD_TO_CPU", "false").strip().lower() == "true"
DEVICE = os.getenv("ACE_STEP_V15_DEVICE", "cuda").strip()

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

app = FastAPI(title="MusicKH AI — Persistent ACE-Step 1.5 Daemon")

_LOCK = threading.Lock()
_DIT_HANDLER: Any = None
_LLM_HANDLER: Any = None
_LM_READY = False
_READY = False
_INIT_ERROR: Optional[str] = None


def _init_models() -> None:
    global _DIT_HANDLER, _LLM_HANDLER, _LM_READY, _READY, _INIT_ERROR
    try:
        from acestep.handler import AceStepHandler
        from acestep.llm_inference import LLMHandler

        t0 = time.monotonic()
        dit = AceStepHandler()
        dit.initialize_service(
            project_root=str(PROJECT_ROOT),
            config_path=CONFIG_PATH,
            device=DEVICE,
            offload_to_cpu=OFFLOAD_TO_CPU,
        )
        _DIT_HANDLER = dit

        llm = LLMHandler()
        lm_dir = CHECKPOINT_DIR / LM_MODEL_PATH
        if lm_dir.is_dir():
            llm.initialize(
                checkpoint_dir=str(CHECKPOINT_DIR),
                lm_model_path=LM_MODEL_PATH,
                backend=LM_BACKEND,
                device=DEVICE,
            )
            _LM_READY = True
        _LLM_HANDLER = llm
        _READY = True
        print(
            f"[acestep-v15-daemon] Ready in {time.monotonic() - t0:.2f}s "
            f"(config={CONFIG_PATH}, lm_ready={_LM_READY}, offload_to_cpu={OFFLOAD_TO_CPU})",
            flush=True,
        )
    except Exception as exc:
        _INIT_ERROR = f"{type(exc).__name__}: {exc}"
        print(f"[acestep-v15-daemon] Init failed: {_INIT_ERROR}", file=sys.stderr, flush=True)


@app.on_event("startup")
def _on_startup() -> None:
    _init_models()


@app.get("/health")
def health() -> dict[str, Any]:
    vram_mb = round(torch.cuda.memory_allocated(0) / (1024 * 1024), 1) if torch.cuda.is_available() else 0.0
    return {
        "status": "ok" if _READY else "error",
        "ready": _READY,
        "lm_ready": _LM_READY,
        "config": CONFIG_PATH,
        "offload_to_cpu": OFFLOAD_TO_CPU,
        "vram_allocated_mb": vram_mb,
        "error": _INIT_ERROR,
    }


class GenerateRequest(BaseModel):
    caption: str
    lyrics: str = "[inst]"
    instrumental: bool = True
    duration: float = 30.0
    bpm: Optional[float] = None
    keyscale: Optional[str] = None
    timesignature: Optional[str] = "4"
    thinking: bool = True
    inference_steps: int = 12
    guidance_scale: float = 7.0
    seed: Optional[int] = None
    output_path: str


@app.post("/generate")
def generate(req: GenerateRequest) -> dict[str, Any]:
    if not _READY or _DIT_HANDLER is None:
        raise HTTPException(503, f"ACE-Step 1.5 daemon not ready: {_INIT_ERROR or 'initializing'}")

    from acestep.inference import GenerationConfig, GenerationParams, generate_music

    out_path = Path(req.output_path).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    use_thinking = bool(req.thinking) and _LM_READY

    gen_kwargs: dict[str, Any] = {
        "caption": req.caption,
        "lyrics": req.lyrics or "[inst]",
        "instrumental": bool(req.instrumental),
        "duration": max(5.0, min(float(req.duration), 240.0)),
        "thinking": use_thinking,
        "inference_steps": max(4, min(int(req.inference_steps or 12), 60)),
        "guidance_scale": float(req.guidance_scale or 7.0),
    }
    if req.bpm:
        gen_kwargs["bpm"] = int(round(float(req.bpm)))
    if req.keyscale:
        gen_kwargs["keyscale"] = str(req.keyscale)
    if req.timesignature:
        gen_kwargs["timesignature"] = str(req.timesignature)
    if req.seed is not None:
        gen_kwargs["seed"] = int(req.seed)

    t0 = time.monotonic()
    with _LOCK:
        with tempfile.TemporaryDirectory(prefix="acestep15-gen-") as tmp_dir:
            params = GenerationParams(**gen_kwargs)
            config = GenerationConfig(batch_size=1, audio_format="wav")
            with torch.inference_mode():
                result = generate_music(
                    _DIT_HANDLER,
                    _LLM_HANDLER,
                    params,
                    config,
                    save_dir=tmp_dir,
                )
            if torch.cuda.is_available():
                torch.cuda.empty_cache()

            if not getattr(result, "success", False):
                err = getattr(result, "error", None) or "ACE-Step 1.5 generation failed."
                raise HTTPException(502, str(err))

            generated_file: Optional[Path] = None
            for item in getattr(result, "audios", None) or []:
                cand = Path(item["path"]) if isinstance(item, dict) and item.get("path") else None
                if cand and cand.is_file():
                    generated_file = cand
                    break
            if generated_file is None:
                wavs = sorted(Path(tmp_dir).rglob("*.wav"))
                generated_file = wavs[0] if wavs else None
            if generated_file is None or not generated_file.is_file():
                raise HTTPException(502, "ACE-Step 1.5 daemon returned no output WAV file.")

            shutil.copy2(generated_file, out_path)

    elapsed = round(time.monotonic() - t0, 3)
    return {
        "ok": True,
        "output_path": str(out_path),
        "elapsed_sec": elapsed,
        "thinking": use_thinking,
        "inference_steps": gen_kwargs["inference_steps"],
    }


class CoverRequest(BaseModel):
    caption: str
    lyrics: str = "[inst]"
    instrumental: bool = True
    src_audio: str
    bpm: Optional[float] = None
    keyscale: Optional[str] = None
    audio_cover_strength: float = 0.55
    cover_noise_strength: float = 0.15
    inference_steps: int = 12
    guidance_scale: float = 7.0
    seed: Optional[int] = 42
    output_path: str


@app.post("/cover")
def cover(req: CoverRequest) -> dict[str, Any]:
    """Run ACE-Step 1.5 48kHz stereo Audio-to-Audio Cover (task_type='cover') in hot VRAM."""
    if not _READY or _DIT_HANDLER is None:
        raise HTTPException(503, f"ACE-Step 1.5 daemon not ready: {_INIT_ERROR or 'initializing'}")

    src_path = Path(req.src_audio).resolve()
    if not src_path.is_file():
        raise HTTPException(400, f"Source audio not found: {src_path}")

    from acestep.inference import GenerationConfig, GenerationParams, generate_music

    out_path = Path(req.output_path).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    gen_kwargs: dict[str, Any] = {
        "task_type": "cover",
        "src_audio": str(src_path),
        "caption": req.caption,
        "lyrics": req.lyrics or "[inst]",
        "instrumental": bool(req.instrumental),
        "audio_cover_strength": max(0.25, min(float(req.audio_cover_strength), 0.96)),
        "cover_noise_strength": max(0.0, min(float(req.cover_noise_strength), 0.30)),
        "thinking": False,
        "inference_steps": max(6, min(int(req.inference_steps or 8), 40)),
        "shift": 3.0 if "turbo" in CONFIG_PATH.lower() else 1.0,
        "guidance_scale": float(req.guidance_scale or 7.0),
    }
    if req.bpm:
        gen_kwargs["bpm"] = int(round(float(req.bpm)))
    if req.keyscale:
        gen_kwargs["keyscale"] = str(req.keyscale)
    if req.seed is not None:
        gen_kwargs["seed"] = int(req.seed)

    t0 = time.monotonic()
    with _LOCK:
        with tempfile.TemporaryDirectory(prefix="acestep15-cov-") as tmp_dir:
            params = GenerationParams(**gen_kwargs)
            config = GenerationConfig(batch_size=1, audio_format="wav")
            with torch.inference_mode():
                result = generate_music(
                    _DIT_HANDLER,
                    _LLM_HANDLER,
                    params,
                    config,
                    save_dir=tmp_dir,
                )
            if torch.cuda.is_available():
                torch.cuda.empty_cache()

            if not getattr(result, "success", False):
                err = getattr(result, "error", None) or "ACE-Step 1.5 cover failed."
                raise HTTPException(502, str(err))

            generated_file: Optional[Path] = None
            for item in getattr(result, "audios", None) or []:
                cand = Path(item["path"]) if isinstance(item, dict) and item.get("path") else None
                if cand and cand.is_file():
                    generated_file = cand
                    break
            if generated_file is None:
                wavs = sorted(Path(tmp_dir).rglob("*.wav"))
                generated_file = wavs[0] if wavs else None
            if generated_file is None or not generated_file.is_file():
                raise HTTPException(502, "ACE-Step 1.5 cover returned no output WAV file.")

            shutil.copy2(generated_file, out_path)

    elapsed = round(time.monotonic() - t0, 3)
    return {
        "ok": True,
        "output_path": str(out_path),
        "elapsed_sec": elapsed,
        "audio_cover_strength": gen_kwargs["audio_cover_strength"],
        "inference_steps": gen_kwargs["inference_steps"],
    }
