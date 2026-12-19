"""Real, fail-closed GPU worker for RVC, separation, SoulX-Singer-SVC and ACE-Step."""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import importlib.util
import json
import logging
import os

# PyTorch 2.6+ defaults torch.load(..., weights_only=True), which breaks Demucs/RVC pickled checkpoints.
os.environ.setdefault("TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD", "1")

import shutil
import subprocess
import sys
import tempfile
import threading
import time
import zipfile
from pathlib import Path
from typing import Optional

try:
    import torch
except ImportError:  # The worker image must provide PyTorch; local checks may not.
    torch = None  # type: ignore[assignment]

if torch is not None and hasattr(torch, "serialization") and hasattr(torch.serialization, "add_safe_globals"):
    try:
        from demucs.htdemucs import HTDemucs  # type: ignore[import-not-found]

        torch.serialization.add_safe_globals([HTDemucs])
    except Exception:
        pass
from fastapi import FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response

logger = logging.getLogger(__name__)
app = FastAPI(title="MusicKH AI — Authenticated Song Cover GPU Worker")


@app.exception_handler(RequestValidationError)
async def _validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    safe_errors = [
        {"loc": list(err.get("loc", ())), "type": err.get("type", ""), "msg": err.get("msg", "")}
        for err in exc.errors()
    ]
    logger.warning("Validation error (422) on %s %s: %s", request.method, request.url.path, safe_errors)
    return JSONResponse(status_code=422, content={"detail": safe_errors})
MAX_UPLOAD_BYTES = int(os.getenv("GPU_WORKER_MAX_UPLOAD_BYTES", str(100 * 1024 * 1024)))
INFERENCE_TIMEOUT_SECONDS = int(os.getenv("GPU_WORKER_INFERENCE_TIMEOUT_SECONDS", "600"))
MAX_CONCURRENT_JOBS = max(1, int(os.getenv("GPU_WORKER_MAX_CONCURRENT_JOBS", "1")))
MAX_AUDIO_SECONDS = int(os.getenv("GPU_WORKER_MAX_AUDIO_SECONDS", "600"))
WORKER_SECRET = os.getenv("GPU_WORKER_SHARED_SECRET", "").strip()
ALLOW_CPU_MPS_FALLBACK = os.getenv("ALLOW_CPU_MPS_FALLBACK", "false").strip().lower() in ("1", "true", "yes")
REQUIRED_GPU_NAME = os.getenv("GPU_WORKER_REQUIRED_GPU_NAME", "").strip().lower()
RVC_ROOT = Path(os.getenv("RVC_RUNTIME_ROOT", "/opt/rvc")).resolve()
RVC_CLI = Path(os.getenv("RVC_CLI_PATH", str(RVC_ROOT / "infer" / "cli.py"))).resolve()
RVC_MODELS = Path(os.getenv("RVC_MODEL_ROOT", str(RVC_ROOT / "assets" / "weights"))).resolve()
RVC_REQUIRED_MODEL_FILES = tuple(
    name.strip() for name in os.getenv("RVC_REQUIRED_MODEL_FILES", "").split(",") if name.strip()
)
RVC_HUBERT_ROOT = Path(os.getenv("RVC_HUBERT_ROOT", str(RVC_ROOT / "assets" / "hubert_base"))).resolve()
RVC_RMVPE_FILE = Path(os.getenv("RVC_RMVPE_FILE", str(RVC_ROOT / "assets" / "rmvpe" / "rmvpe.pt"))).resolve()
APPLIO_ROOT = Path(os.getenv("APPLIO_RUNTIME_ROOT", "/opt/applio")).resolve()
APPLIO_PYTHON = os.getenv("APPLIO_PYTHON", "/opt/applio-venv/bin/python").strip()
APPLIO_CLI = Path(os.getenv("APPLIO_CLI_PATH", str(APPLIO_ROOT / "rvc" / "infer" / "infer.py"))).resolve()
DEMUCS_MODELS = Path(os.getenv("DEMUCS_MODEL_DIR", "/opt/demucs-models")).resolve()
DEMUCS_NAME = os.getenv("DEMUCS_MODEL_NAME", "htdemucs").strip()
DEMUCS_MODEL_FILE = os.getenv("DEMUCS_MODEL_FILE", "955717e8-8726e21a.th").strip()
RVC_MARKER = os.getenv("RVC_REQUIRED_MARKER", "").strip()
DEMUCS_MARKER = os.getenv("DEMUCS_REQUIRED_MARKER", "").strip()
TORCH_HOME = os.getenv("TORCH_HOME", "").strip()
SOULX_ENABLED = os.getenv("SOULX_ENABLED", "false").strip().lower() == "true"
SOULX_ROOT = Path(os.getenv("SOULX_RUNTIME_ROOT", "/opt/soulx-singer")).resolve()
SOULX_PYTHON = os.getenv("SOULX_PYTHON", sys.executable).strip()
SOULX_CLI = Path(os.getenv("SOULX_SVC_CLI_PATH", str(SOULX_ROOT / "cli" / "inference_svc.py"))).resolve()
SOULX_MODEL_DIR = Path(os.getenv("SOULX_MODEL_DIR", "storage/models/soulx-singer")).resolve()
SOULX_MODEL_ROOT = SOULX_MODEL_DIR
SOULX_MODEL = os.getenv("SOULX_MODEL_PATH", str(SOULX_MODEL_DIR / "model-svc.pt")).strip()
SOULX_CONFIG = Path(os.getenv("SOULX_CONFIG_PATH", str(SOULX_ROOT / "soulxsinger" / "config" / "soulxsinger.yaml"))).resolve()
SOULX_RMVPE = Path(os.getenv("SOULX_RMVPE_MODEL_PATH", str(SOULX_MODEL_DIR / "rmvpe" / "rmvpe.pt"))).resolve()
SOULX_F0_PREPARER = Path(os.getenv("SOULX_F0_PREPARER_PATH", "/opt/kh-gpu-worker/soulx/prepare_f0.py")).resolve()
SOULX_MIN_REFERENCE_SECONDS = int(os.getenv("SOULX_MIN_REFERENCE_SECONDS", "15"))
SOULX_MAX_REFERENCE_SECONDS = int(os.getenv("SOULX_MAX_REFERENCE_SECONDS", "60"))
SOULX_N_STEPS = int(os.getenv("SOULX_N_STEPS", "32"))
BS_ROFORMER_ENABLED = os.getenv("BS_ROFORMER_ENABLED", "true").strip().lower() == "true"
BS_ROFORMER_MODEL = os.getenv("BS_ROFORMER_MODEL", "model_bs_roformer_ep_317_sdr_12.9755.ckpt").strip()
BS_ROFORMER_MODEL_DIR = Path(os.getenv("BS_ROFORMER_MODEL_DIR", "/opt/bs-roformer-models")).resolve()
BS_ROFORMER_PYTHON = os.getenv("BS_ROFORMER_PYTHON", sys.executable).strip()
BS_ROFORMER_DAEMON_URL = os.getenv("BS_ROFORMER_DAEMON_URL", "http://127.0.0.1:8102").strip().rstrip("/")
ACE_STEP_ENABLED = os.getenv("ACE_STEP_ENABLED", "false").strip().lower() == "true"
ACE_STEP_ROOT = Path(os.getenv("ACE_STEP_RUNTIME_ROOT", "/opt/ace-step")).resolve()
ACE_STEP_CLI = Path(os.getenv("ACE_STEP_CLI_PATH", "/opt/ace-step/infer.py")).resolve()
ACE_STEP_PYTHON = os.getenv("ACE_STEP_PYTHON", sys.executable).strip()
ACE_STEP_MODEL_DIR = Path(os.getenv("ACE_STEP_MODEL_DIR", "/opt/ace-step/checkpoints")).resolve()
ACE_STEP_V15_ROOT = Path(os.getenv("ACE_STEP_V15_ROOT", "/opt/ace-step-1.5")).resolve()
ACE_STEP_V15_PYTHON = os.getenv("ACE_STEP_V15_PYTHON", "/opt/acestep15-venv/bin/python").strip()
ACE_STEP_V15_MODEL_DIR = Path(os.getenv("ACE_STEP_V15_MODEL_DIR", "/opt/ace-step-1.5/checkpoints")).resolve()
ACE_STEP_V15_CONFIG = os.getenv("ACE_STEP_V15_CONFIG", "acestep-v15-turbo").strip()
ACE_STEP_V15_LM_MODEL = os.getenv("ACE_STEP_V15_LM_MODEL", "acestep-5Hz-lm-1.7B").strip()
ACE_STEP_V15_LM_BACKEND = os.getenv("ACE_STEP_V15_LM_BACKEND", "pt").strip()
ACE_STEP_V15_RUNNER = Path(os.getenv("ACE_STEP_V15_RUNNER", "/opt/kh-gpu-worker/music/run_acestep_v15.py")).resolve()
ACE_STEP_V15_OFFLOAD_TO_CPU = os.getenv("ACE_STEP_V15_OFFLOAD_TO_CPU", "false").strip().lower() == "true"
ACE_STEP_V15_DAEMON_URL = os.getenv("ACE_STEP_V15_DAEMON_URL", "http://127.0.0.1:8101").strip().rstrip("/")
_slots = asyncio.Semaphore(MAX_CONCURRENT_JOBS)
_acestep_slots = asyncio.Semaphore(1)
_active_jobs = 0
_loaded_rvc: set[str] = set()
_loaded_demucs: set[str] = set()

# Hot in-process GPU model caches (eliminates 60-80s of subprocess & disk reload overhead per song)
_GPU_LOCK = threading.Lock()
_HOT_DEMUCS_MODEL = None
_HOT_RVC_VC = None
_HOT_RVC_MODEL_NAME: Optional[str] = None
_HOT_ACE_PIPE = None
_HOT_ACE_CKPT: Optional[str] = None


def _install_torchaudio_soundfile_shim() -> None:
    try:
        import soundfile as _sf
        import torchaudio as _ta
        if getattr(_ta, "_musickh_shimmed", False):
            return
        _orig_save = _ta.save

        def _safe_save(uri, src, sample_rate, channels_first=True, format=None, **kw):
            try:
                return _orig_save(uri, src, sample_rate, channels_first=channels_first, format=format, **kw)
            except (OSError, RuntimeError, ImportError):
                arr = src.detach().cpu().float().numpy()
                if channels_first and arr.ndim == 2:
                    arr = arr.T
                _sf.write(str(uri), arr, int(sample_rate))

        _ta.save = _safe_save  # type: ignore[assignment]
        _ta._musickh_shimmed = True  # type: ignore[attr-defined]
    except Exception:
        pass


def _run_demucs_hot(source_path: Path, out_dir: Path) -> tuple[Path, Path]:
    """Run Demucs htdemucs in-process with cached GPU model (~5-7s instead of 25s cold subprocess)."""
    global _HOT_DEMUCS_MODEL
    import numpy as np
    import soundfile as sf
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    wav_in = out_dir / "_demucs_in_44k.wav"
    _run(["ffmpeg", "-y", "-i", str(source_path), "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(wav_in)], out_dir)
    audio_np, sr = sf.read(str(wav_in), dtype="float32", always_2d=True)
    # shape: (channels, samples)
    wav_t = torch.from_numpy(audio_np.T).unsqueeze(0)

    with _GPU_LOCK:
        if _HOT_DEMUCS_MODEL is None:
            model = get_model(name=DEMUCS_NAME, repo=DEMUCS_MODELS)
            model.eval()
            if torch.cuda.is_available():
                model.cuda()
            _HOT_DEMUCS_MODEL = model
        model = _HOT_DEMUCS_MODEL
        device = "cuda" if torch.cuda.is_available() else "cpu"
        ref = wav_t.mean(0)
        wav_norm = (wav_t - ref.mean()) / (ref.std() + 1e-8)
        demucs_shifts = max(0, int(os.getenv("DEMUCS_SHIFTS", "0")))
        demucs_overlap = max(0.1, min(0.75, float(os.getenv("DEMUCS_OVERLAP", "0.25"))))
        with torch.no_grad():
            sources = apply_model(model, wav_norm.to(device), shifts=demucs_shifts, split=True, overlap=demucs_overlap, progress=False, device=device)
        sources = sources * (ref.std() + 1e-8) + ref.mean()
        sources_np = sources[0].detach().cpu().numpy()  # (n_sources, channels, samples)
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

    src_names = list(model.sources)
    voc_idx = src_names.index("vocals")
    voc_np = np.clip(sources_np[voc_idx].T, -1.0, 1.0)
    inst_np = np.clip(sum(sources_np[i] for i in range(len(src_names)) if i != voc_idx).T, -1.0, 1.0)

    vocals_path = out_dir / "vocals.wav"
    inst_path = out_dir / "no_vocals.wav"
    sf.write(str(vocals_path), voc_np, sr, subtype="PCM_16")
    sf.write(str(inst_path), inst_np, sr, subtype="PCM_16")
    return vocals_path, inst_path


def _run_rvc_applio(
    model_path: Path,
    index_path: Optional[Path],
    source_path: Path,
    output_path: Path,
    pitch_shift: int,
    f0_method: str,
    index_rate: float,
    rms_mix_rate: float,
    protect_ratio: float,
    autotune_strength: str = "0.0",
    autotune_key: str = "",
    filter_radius: int = 5,
) -> None:
    """Run the official Applio RVC inference CLI with RMVPE and FAISS retrieval."""
    applio_shim = (
        "import os, runpy, sys, torch; "
        "torch.jit.script = getattr(torch.jit, 'script', lambda fn, *a, **kw: fn); "
        "cli = sys.argv[1]; "
        "sys.argv = sys.argv[1:]; "
        "sys.path.insert(0, os.getcwd()); "
        "runpy.run_path(cli, run_name='__main__')"
    )
    command = [
        APPLIO_PYTHON,
        "-c",
        applio_shim,
        str(APPLIO_CLI),
        "--input-path", str(source_path),
        "--output-path", str(output_path),
        "--pth-path", str(model_path),
        "--index-path", str(index_path) if index_path and index_path.is_file() else "",
        "--pitch", str(int(pitch_shift)),
        "--f0-method", f0_method or "rmvpe",
        "--index-rate", str(float(index_rate)),
        "--volume-envelope", str(float(rms_mix_rate)),
        "--protect", str(float(protect_ratio)),
        "--export-format", "WAV",
    ]
    if float(autotune_strength or "0") > 0:
        command.extend(["--f0-autotune", "--f0-autotune-strength", autotune_strength])

    env = os.environ.copy()
    env.setdefault("TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD", "1")
    env.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
    proc = subprocess.run(
        command,
        cwd=str(APPLIO_ROOT),
        env=env,
        capture_output=True,
        text=True,
        timeout=INFERENCE_TIMEOUT_SECONDS,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"Applio RVC inference failed (rc={proc.returncode}): {proc.stderr[-800:]}")
    if not output_path.is_file() or output_path.stat().st_size == 0:
        raise RuntimeError("Applio RVC runtime returned no output audio.")


def _run_rvc_hot(
    model_path: Path,
    index_path: Optional[Path],
    source_path: Path,
    output_path: Path,
    pitch_shift: int,
    f0_method: str,
    index_rate: float,
    rms_mix_rate: float,
    protect_ratio: float,
    autotune_strength: str = "0.0",
    autotune_key: str = "",
    filter_radius: int = 5,
) -> None:
    """Run RVC v2 in-process with persistent GPU VC + HuBERT + RMVPE (~3s/chunk instead of 18s)."""
    global _HOT_RVC_VC, _HOT_RVC_MODEL_NAME
    import soundfile as sf

    with _GPU_LOCK:
        orig_cwd = os.getcwd()
        prev_autotune_strength = os.environ.get("RVC_AUTOTUNE_STRENGTH")
        prev_autotune_key = os.environ.get("RVC_AUTOTUNE_KEY")
        try:
            os.chdir(str(RVC_ROOT))
            if str(RVC_ROOT) not in sys.path:
                sys.path.insert(0, str(RVC_ROOT))
            os.environ["RVC_CUDA_GRAPH"] = "0"
            os.environ["RVC_AUTOTUNE_STRENGTH"] = autotune_strength
            os.environ["RVC_AUTOTUNE_KEY"] = autotune_key
            os.environ["weight_root"] = str(RVC_MODELS)
            os.environ["rmvpe_root"] = str(RVC_RMVPE_FILE.parent)
            os.environ["index_root"] = str(RVC_MODELS)
            os.environ["outside_index_root"] = str(RVC_MODELS)
            if _HOT_RVC_VC is None:
                from configs.config import Config
                from infer.vc.modules import VC
                saved_argv = sys.argv[:]
                sys.argv = [sys.argv[0]]
                try:
                    cfg = Config()
                finally:
                    sys.argv = saved_argv
                _HOT_RVC_VC = VC(cfg)
            if _HOT_RVC_MODEL_NAME != model_path.name:
                _HOT_RVC_VC.get_vc(model_path.name)
                _HOT_RVC_MODEL_NAME = model_path.name
            idx_str = str(index_path) if (index_path and index_path.is_file()) else ""
            status, result = _HOT_RVC_VC.vc_single(
                0,
                str(source_path),
                int(pitch_shift),
                f0_method,
                idx_str,
                float(index_rate),
                int(filter_radius),
                float(rms_mix_rate),
                float(protect_ratio),
            )
            if not result or result[0] is None or result[1] is None:
                raise RuntimeError(f"RVC in-process returned empty audio: {status}")
            sf.write(str(output_path), result[1], int(result[0]))
        finally:
            if prev_autotune_strength is None:
                os.environ.pop("RVC_AUTOTUNE_STRENGTH", None)
            else:
                os.environ["RVC_AUTOTUNE_STRENGTH"] = prev_autotune_strength
            if prev_autotune_key is None:
                os.environ.pop("RVC_AUTOTUNE_KEY", None)
            else:
                os.environ["RVC_AUTOTUNE_KEY"] = prev_autotune_key
            os.chdir(orig_cwd)
            if torch and torch.cuda.is_available():
                torch.cuda.empty_cache()


def _run_ace_step_cover_hot(checkpoint_path: Path, cfg_payload: dict) -> None:
    """Run ACE-Step v1 Audio2Audio cover in-process with persistent GPU pipeline (~2.5s/chunk instead of 20s)."""
    global _HOT_ACE_PIPE, _HOT_ACE_CKPT
    _install_torchaudio_soundfile_shim()
    from acestep.pipeline_ace_step import ACEStepPipeline

    with _GPU_LOCK:
        import gc
        ckpt_str = str(checkpoint_path)
        want_offload = bool(cfg_payload.get("cpu_offload", False))
        if not want_offload and torch and torch.cuda.is_available():
            free_gb = torch.cuda.mem_get_info()[0] / (1024 ** 3)
            if free_gb < 15.0:
                want_offload = True
        if _HOT_ACE_PIPE is None or _HOT_ACE_CKPT != ckpt_str or getattr(_HOT_ACE_PIPE, "_musickh_offload", None) != want_offload:
            _HOT_ACE_PIPE = None
            gc.collect()
            if torch and torch.cuda.is_available():
                torch.cuda.empty_cache()
            pipe = ACEStepPipeline(
                checkpoint_dir=ckpt_str,
                dtype="bfloat16",
                torch_compile=False,
                cpu_offload=want_offload,
                overlapped_decode=True,
            )
            pipe.load_checkpoint(ckpt_str)
            pipe._musickh_offload = want_offload  # type: ignore[attr-defined]
            _HOT_ACE_PIPE = pipe
            _HOT_ACE_CKPT = ckpt_str
        _HOT_ACE_PIPE(
            audio_duration=float(cfg_payload["audio_duration"]),
            prompt=cfg_payload["prompt"],
            lyrics=cfg_payload.get("lyrics", "[instrumental]"),
            infer_step=int(cfg_payload["infer_step"]),
            guidance_scale=float(cfg_payload["guidance_scale"]),
            scheduler_type="euler",
            cfg_type="apg",
            omega_scale=10.0,
            manual_seeds=str(cfg_payload["seed"]),
            guidance_interval=0.5,
            guidance_interval_decay=0.0,
            min_guidance_scale=3.0,
            use_erg_tag=True,
            use_erg_lyric=False,
            use_erg_diffusion=True,
            audio2audio_enable=True,
            ref_audio_strength=float(cfg_payload["ref_audio_strength"]),
            ref_audio_input=cfg_payload["ref_audio_input"],
            save_path=cfg_payload["output_path"],
        )
        gc.collect()
        if torch and torch.cuda.is_available():
            torch.cuda.empty_cache()


class MusicInferRequest:
    """Compatibility marker for the legacy music endpoint."""

    pass


def _inside(path: str, root: Path, label: str) -> Path:
    raw = Path(path)
    candidates = [raw if raw.is_absolute() else root / raw]
    if not raw.is_absolute():
        candidates.extend([root / raw.name, root / "models" / "rvc" / "weights" / raw.name])
    first_valid: Optional[Path] = None
    for candidate in candidates:
        resolved = candidate.resolve()
        if resolved == root or root in resolved.parents:
            if resolved.is_file():
                return resolved
            if first_valid is None:
                first_valid = resolved
    if first_valid is not None:
        return first_valid
    raise HTTPException(400, f"{label} must be inside the configured model root.")


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _validate_rvc_assets(model: Path, index: Optional[Path]) -> tuple[str, Optional[str]]:
    if not model.is_file() or model.stat().st_size < 1024 * 1024:
        raise HTTPException(503, f"RVC checkpoint '{model.name}' is missing or too small to be a valid model.")
    model_sha = _sha256(model)
    index_sha = None
    if index:
        if not index.is_file() or index.stat().st_size < 1024:
            raise HTTPException(503, f"RVC retrieval index '{index.name}' is missing or invalid.")
        index_sha = _sha256(index)
    return model_sha, index_sha


def _auth(secret: Optional[str]) -> None:
    if not WORKER_SECRET:
        raise HTTPException(503, "GPU worker authentication is not configured.")
    if not secret or not hmac.compare_digest(secret, WORKER_SECRET):
        raise HTTPException(403, "Unauthorized GPU worker call.")


def _has_files(root: Path, marker: str) -> bool:
    try:
        return root.is_dir() and (not marker or (root / marker).is_file()) and any(p.is_file() for p in root.rglob("*"))
    except OSError:
        return False


def _python_has_module(python: str, module: str) -> bool:
    if not Path(python).is_file():
        return False
    try:
        result = subprocess.run(
            [
                python,
                "-c",
                "import importlib.util,sys; raise SystemExit(0 if importlib.util.find_spec(sys.argv[1]) else 1)",
                module,
            ],
            capture_output=True,
            timeout=10,
        )
    except (OSError, subprocess.SubprocessError):
        return False
    return result.returncode == 0


def _ace_step_v15_checkpoint_dir() -> Optional[Path]:
    if not ACE_STEP_V15_MODEL_DIR.is_dir():
        return None
    dit_dir = ACE_STEP_V15_MODEL_DIR / ACE_STEP_V15_CONFIG
    vae_dir = ACE_STEP_V15_MODEL_DIR / "vae"
    if dit_dir.is_dir() and any(dit_dir.rglob("*.safetensors")) and vae_dir.is_dir():
        return ACE_STEP_V15_MODEL_DIR.resolve()
    return None


def _ace_step_checkpoint_path() -> Optional[Path]:
    required_files = (
        "ace_step_transformer/diffusion_pytorch_model.safetensors",
        "music_dcae_f8c8/diffusion_pytorch_model.safetensors",
        "music_vocoder/diffusion_pytorch_model.safetensors",
        "umt5-base/model.safetensors",
    )
    candidates = [ACE_STEP_MODEL_DIR]
    if ACE_STEP_MODEL_DIR.is_dir():
        candidates.extend(ACE_STEP_MODEL_DIR.glob("models--*/snapshots/*"))
    for candidate in candidates:
        if all((candidate / name).is_file() for name in required_files):
            return candidate.resolve()
    return None


def _ace_step_input_params(payload: dict, prompt: str, duration: int, guidance: float) -> dict:
    try:
        seed = int(payload["seed"]) if payload.get("seed") is not None else 0
        infer_step = max(15, min(int(payload.get("infer_step", 27)), 120))
    except (TypeError, ValueError) as exc:
        raise HTTPException(400, "ACE-Step seed and inference steps must be integers.") from exc

    raw_lyrics = str(payload.get("lyrics") or "").strip()
    if payload.get("instrumental_only", True):
        lyrics = raw_lyrics if ("[" in raw_lyrics and "]" in raw_lyrics) else "[intro]\n\n[verse]\n\n[chorus]\n\n[instrumental break]\n\n[outro]"
    else:
        lyrics = raw_lyrics
    return {
        "audio_duration": duration,
        "prompt": prompt,
        "lyrics": lyrics,
        "infer_step": infer_step,
        "guidance_scale": max(guidance, 12.0),
        "scheduler_type": "euler",
        "cfg_type": "apg",
        "omega_scale": 10.0,
        "actual_seeds": [seed],
        "guidance_interval": 0.5,
        "guidance_interval_decay": 0.0,
        "min_guidance_scale": 3.0,
        "use_erg_tag": True,
        "use_erg_lyric": False,
        "use_erg_diffusion": True,
        "oss_steps": [],
        "guidance_scale_text": 0.0,
        "guidance_scale_lyric": 0.0,
    }


def _status() -> dict:
    try:
        if torch is None:
            raise RuntimeError("PyTorch is not installed")
        cuda = bool(torch.cuda.is_available())
        mps_available = bool(getattr(torch.backends, "mps", None) and torch.backends.mps.is_available())
        cuda_version = torch.version.cuda
        gpu = (
            torch.cuda.get_device_name(0)
            if cuda
            else (("Apple MPS" if mps_available else "CPU") if ALLOW_CPU_MPS_FALLBACK else None)
        )
        vram_alloc_mb = round(torch.cuda.memory_allocated(0) / (1024 * 1024), 1) if cuda else 0.0
        vram_total_mb = round(torch.cuda.get_device_properties(0).total_memory / (1024 * 1024), 1) if cuda else 0.0
        torch_error = None
    except Exception as exc:  # pragma: no cover
        cuda, mps_available, cuda_version, gpu, vram_alloc_mb, vram_total_mb, torch_error = False, False, None, None, 0.0, 0.0, type(exc).__name__
    accelerator_available = bool(cuda or (ALLOW_CPU_MPS_FALLBACK and torch is not None and torch_error is None))
    gpu_name_ok = not REQUIRED_GPU_NAME or (gpu is not None and REQUIRED_GPU_NAME in gpu.lower())
    soulx_model = _inside(SOULX_MODEL, SOULX_MODEL_ROOT, "SOULX_MODEL_PATH") if SOULX_MODEL else SOULX_MODEL_ROOT / "missing"
    required_model_files = {}
    for filename in RVC_REQUIRED_MODEL_FILES:
        candidate = (RVC_MODELS / filename).resolve()
        min_size = 1024 * 1024 if Path(filename).suffix.lower() == ".pth" else 1024
        is_safe_filename = (
            Path(filename).name == filename
            and Path(filename).suffix.lower() in {".pth", ".index"}
            and RVC_MODELS in candidate.parents
        )
        try:
            file_is_ready = candidate.is_file() and candidate.stat().st_size >= min_size
        except OSError:
            file_is_ready = False
        required_model_files[filename] = bool(is_safe_filename and file_is_ready)
    checks = {
        "shared_secret_configured": bool(WORKER_SECRET),
        "cuda_available": cuda,
        "mps_available": mps_available,
        "allow_cpu_mps_fallback": ALLOW_CPU_MPS_FALLBACK,
        "accelerator_available": accelerator_available,
        "torch_cuda_version": cuda_version,
        "gpu_name": gpu,
        "vram_allocated_mb": vram_alloc_mb,
        "vram_total_mb": vram_total_mb,
        "required_gpu_name": REQUIRED_GPU_NAME or None,
        "gpu_name_matches_requirement": gpu_name_ok,
        "torch_error": torch_error,
        "rvc_runtime": RVC_ROOT.is_dir() and RVC_CLI.is_file(),
        "applio_runtime": APPLIO_ROOT.is_dir() and APPLIO_CLI.is_file() and Path(APPLIO_PYTHON).is_file(),
        "rvc_model_repository": _has_files(RVC_MODELS, RVC_MARKER),
        "rvc_required_model_files": required_model_files,
        "rvc_required_models_ready": all(required_model_files.values()),
        "rvc_hubert_assets": _has_files(RVC_HUBERT_ROOT, ""),
        "rvc_rmvpe_asset": RVC_RMVPE_FILE.is_file(),
        "demucs_runtime": importlib.util.find_spec("demucs") is not None,
        "demucs_model_repository": _has_files(DEMUCS_MODELS, DEMUCS_MARKER),
        "demucs_model_file": (DEMUCS_MODELS / DEMUCS_MODEL_FILE).is_file(),
        "demucs_model_name": DEMUCS_NAME,
        "max_concurrent_jobs": MAX_CONCURRENT_JOBS,
        "inference_timeout_seconds": INFERENCE_TIMEOUT_SECONDS,
        "max_upload_bytes": MAX_UPLOAD_BYTES,
        "max_audio_seconds": MAX_AUDIO_SECONDS,
        "ffprobe_available": shutil.which("ffprobe") is not None,
        "soulx_enabled": SOULX_ENABLED,
        "soulx_runtime": SOULX_ROOT.is_dir() and SOULX_CLI.is_file(),
        "soulx_model_file": soulx_model.is_file(),
        "soulx_config_file": SOULX_CONFIG.is_file(),
        "soulx_rmvpe_file": SOULX_RMVPE.is_file(),
        "soulx_f0_preparer": SOULX_F0_PREPARER.is_file(),
        "soulx_dependencies": SOULX_ROOT.is_dir() and (SOULX_ROOT / "soulxsinger").is_dir(),
        "soulx_python": Path(SOULX_PYTHON).is_file(),
        "bs_roformer_enabled": BS_ROFORMER_ENABLED,
        "bs_roformer_runtime": _python_has_module(BS_ROFORMER_PYTHON, "audio_separator"),
        "bs_roformer_model_dir": BS_ROFORMER_MODEL_DIR.is_dir(),
        "bs_roformer_model_file": (BS_ROFORMER_MODEL_DIR / BS_ROFORMER_MODEL).is_file(),
        "ace_step_enabled": ACE_STEP_ENABLED,
        "ace_step_runtime": (
            ACE_STEP_CLI.is_file()
            and (ACE_STEP_ROOT / "acestep" / "pipeline_ace_step.py").is_file()
            and _python_has_module(ACE_STEP_PYTHON, "acestep")
        ),
        "ace_step_model_repository": _ace_step_checkpoint_path() is not None,
        "ace_step_v15_runtime": (
            ACE_STEP_V15_RUNNER.is_file()
            and (ACE_STEP_V15_ROOT / "acestep" / "handler.py").is_file()
            and _python_has_module(ACE_STEP_V15_PYTHON, "acestep")
        ),
        "ace_step_v15_model_repository": _ace_step_v15_checkpoint_dir() is not None,
    }
    checks["bs_roformer_ready"] = all(
        checks[key] for key in (
            "shared_secret_configured", "cuda_available", "bs_roformer_enabled",
            "bs_roformer_runtime", "bs_roformer_model_dir", "bs_roformer_model_file",
            "gpu_name_matches_requirement", "ffprobe_available",
        )
    )
    if ACE_STEP_V15_DAEMON_URL:
        daemon_ok = False
        try:
            import urllib.request
            with urllib.request.urlopen(f"{ACE_STEP_V15_DAEMON_URL}/health", timeout=1.5) as resp:
                if resp.status == 200:
                    hdata = json.loads(resp.read().decode("utf-8"))
                    daemon_ok = bool(hdata.get("ready", False))
        except Exception:
            daemon_ok = False
        checks["ace_step_v15_daemon_ready"] = daemon_ok
    else:
        checks["ace_step_v15_daemon_ready"] = False

    checks["ace_step_v15_ready"] = all(
        checks[key] for key in (
            "shared_secret_configured", "cuda_available", "ace_step_enabled",
            "ace_step_v15_runtime", "ace_step_v15_model_repository",
            "gpu_name_matches_requirement", "ffprobe_available",
        )
    )
    checks["ace_step_v1_ready"] = all(
        checks[key] for key in (
            "shared_secret_configured", "cuda_available", "ace_step_enabled",
            "ace_step_runtime", "ace_step_model_repository", "gpu_name_matches_requirement",
            "ffprobe_available",
        )
    )
    checks["ace_step_ready"] = checks["ace_step_v15_ready"] or checks["ace_step_v1_ready"]
    checks["ace_step_version"] = "1.5" if checks["ace_step_v15_ready"] else ("1.0" if checks["ace_step_v1_ready"] else None)
    checks["soulx_ready"] = all(
        checks[key] for key in (
            "shared_secret_configured", "cuda_available", "soulx_runtime", "soulx_model_file",
            "soulx_config_file", "soulx_rmvpe_file", "soulx_f0_preparer", "soulx_dependencies", "soulx_python",
            "ffprobe_available", "gpu_name_matches_requirement",
        )
    )
    checks["demucs_ready"] = all(
        checks[key] for key in (
            "shared_secret_configured", "accelerator_available", "demucs_runtime",
            "demucs_model_repository", "demucs_model_file",
            "gpu_name_matches_requirement", "ffprobe_available",
        )
    )
    checks["rvc_runtime_ready"] = all(
        checks[key] for key in (
            "shared_secret_configured", "accelerator_available", "rvc_model_repository",
            "rvc_required_models_ready", "rvc_hubert_assets", "rvc_rmvpe_asset",
            "gpu_name_matches_requirement", "ffprobe_available",
        )
    )
    checks["rvc_ready"] = bool(
        (checks["applio_runtime"] and checks["rvc_runtime_ready"])
        or (checks["rvc_runtime"] and checks["rvc_runtime_ready"])
    )
    return {
        "ready": checks["demucs_ready"]
        and (
            checks["ace_step_ready"]
            or checks["rvc_ready"]
            or (checks["soulx_enabled"] and checks["soulx_ready"])
        ),
        "checks": checks,
        "models_loaded": {"rvc": sorted(_loaded_rvc), "demucs": sorted(_loaded_demucs)},
        "soulx": {
            "enabled": SOULX_ENABLED,
            "model_dir": str(SOULX_MODEL_DIR),
            "model_path": str(soulx_model),
            "config_path": str(SOULX_CONFIG),
            "min_reference_seconds": SOULX_MIN_REFERENCE_SECONDS,
            "max_reference_seconds": SOULX_MAX_REFERENCE_SECONDS,
            "n_steps": SOULX_N_STEPS,
        },
        "active_jobs": _active_jobs,
    }


async def _save(upload: UploadFile, path: Path) -> None:
    size = 0
    with path.open("wb") as output:
        while chunk := await upload.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_UPLOAD_BYTES:
                raise HTTPException(413, "Audio upload exceeds the worker size limit.")
            output.write(chunk)


def _validate_audio_duration(path: Path, min_seconds: float = 0) -> None:
    try:
        result = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
            check=True, capture_output=True, text=True, timeout=10,
        )
        duration = float(result.stdout.strip())
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        raise HTTPException(400, "Uploaded audio could not be validated.") from exc
    if duration < min_seconds or duration <= 0 or duration > MAX_AUDIO_SECONDS:
        raise HTTPException(413, "Audio duration exceeds the worker limit.")


def _run(command: list[str], cwd: Path | None = None, extra_env: dict[str, str] | None = None) -> None:
    env = os.environ.copy()
    if TORCH_HOME:
        env["TORCH_HOME"] = TORCH_HOME
    if extra_env:
        env.update(extra_env)
    try:
        subprocess.run(command, check=True, timeout=INFERENCE_TIMEOUT_SECONDS,
                       env=env, cwd=str(cwd) if cwd else None, capture_output=True, text=True)
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(504, "GPU inference timed out.") from exc
    except subprocess.CalledProcessError as exc:
        stderr_text = (exc.stderr or "").strip()
        stdout_text = (exc.stdout or "").strip()
        if stderr_text:
            print(f"[gpu_server] command failed ({exc.returncode}): {' '.join(command)}\n{stderr_text}", file=sys.stderr, flush=True)
        elif stdout_text:
            print(f"[gpu_server] command failed ({exc.returncode}): {' '.join(command)}\n{stdout_text}", file=sys.stderr, flush=True)
        digest = hashlib.sha256((exc.stderr or "").encode()).hexdigest()[:12]
        last_line = next((line.strip() for line in reversed(stderr_text.splitlines()) if line.strip()), "")
        detail_suffix = f": {last_line[:180]}" if last_line else ""
        raise HTTPException(502, f"GPU inference runtime failed (diagnostic {digest}){detail_suffix}") from exc


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "active_jobs": _active_jobs,
            "pod_id": os.getenv("RUNPOD_POD_ID", "gpu-pod")}


@app.get("/ready")
def ready() -> dict:
    status = _status()
    status["note"] = ("Required runtime/model repositories are available; models load lazily on inference."
                      if status["ready"] else "Worker is not ready; inference is rejected.")
    return status


def _ensure_wav(src: Path, dst: Path) -> Path:
    if src.suffix.lower() == ".wav":
        return src
    _run(["ffmpeg", "-y", "-i", str(src), "-vn", "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(dst)])
    return dst


def _preclean_rvc_vocal(src: Path, dst: Path) -> Path:
    """Pre-clean separated vocal before RVC: phase-clean MONO, 85 Hz HPF, 15 kHz LPF, and -3 dB headroom.

    Prevents L/R stereo comb-buzz and hard pre-RVC clipping on loud belting/screaming notes.
    """
    _run([
        "ffmpeg", "-y", "-i", str(src), "-vn",
        "-af", "highpass=f=85,lowpass=f=15000,volume=-3dB,alimiter=limit=0.71:attack=10:release=80:level=disabled",
        "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", str(dst),
    ])
    return dst


def _encode_audio(src_wav: Path, dst: Path, fmt: str) -> Path:
    if fmt == "mp3":
        _run(["ffmpeg", "-y", "-i", str(src_wav), "-vn", "-acodec", "libmp3lame", "-b:a", "320k", str(dst)])
        return dst
    if fmt == "flac":
        _run(["ffmpeg", "-y", "-i", str(src_wav), "-vn", "-acodec", "flac", "-compression_level", "3", str(dst)])
        return dst
    return src_wav


@app.post("/infer/rvc")
async def infer_rvc(
    audio: Optional[UploadFile] = File(default=None),
    file: Optional[UploadFile] = File(default=None),
    model_path: Optional[str] = Form(default=None),
    model: Optional[str] = Form(default=None),
    index_path: str = Form(default=""),
    pitch_shift: int = Form(default=0),
    index_rate: float = Form(default=0.25),
    protect_ratio: float = Form(default=0.40),
    filter_radius: int = Form(default=7),
    rms_mix_rate: float = Form(default=0.75),
    f0_method: str = Form(default="rmvpe"),
    autotune_mode: str = Form(default="off"),
    autotune_key: str = Form(default=""),
    output_format: str = Form(default="wav"),
    x_worker_secret: Optional[str] = Header(default=None),
):
    _auth(x_worker_secret)
    upload_audio = audio or file
    if upload_audio is None:
        raise HTTPException(422, "Missing required audio file upload ('audio' or 'file').")
    effective_model_path = (model_path or model or "").strip()
    if not effective_model_path:
        raise HTTPException(422, "Missing required RVC model path ('model_path').")
    runtime_status = _status()
    if not runtime_status["checks"]["rvc_ready"]:
        raise HTTPException(503, "GPU worker is not ready for RVC inference.")
    model_file = _inside(effective_model_path, RVC_MODELS, "model_path")
    index = _inside(index_path, RVC_MODELS, "index_path") if index_path else None
    index_auto_resolved = False
    if index is None:
        sibling_index = model_file.with_suffix(".index")
        if sibling_index.is_file():
            logger.warning(
                "RVC job omitted index_path but matching .index exists on disk (%s); auto-loading to preserve artist voice identity.",
                sibling_index,
            )
            index = sibling_index
            index_auto_resolved = True
        else:
            logger.warning(
                "RVC job running WITHOUT .index file for model %s (no matching .index found on disk).",
                model_file,
            )
    logger.info(
        "RVC inference assets: pth=%s index=%s (auto_resolved=%s) index_rate=%.2f protect=%.2f filter_radius=%d rms_mix=%.2f",
        model_file,
        index if index else "NONE",
        index_auto_resolved,
        index_rate,
        protect_ratio,
        filter_radius,
        rms_mix_rate,
    )
    model_sha, index_sha = _validate_rvc_assets(model_file, index)
    if (
        not -24 <= pitch_shift <= 24
        or not 0 <= index_rate <= 1
        or not 0 <= protect_ratio <= 0.5
        or not 0 <= filter_radius <= 7
        or not 0 <= rms_mix_rate <= 1
    ):
        raise HTTPException(400, "RVC parameters are outside the allowed range.")
    fmt = (output_format if isinstance(output_format, str) else "wav").strip().lower()
    if fmt not in ("wav", "mp3", "flac"):
        fmt = "wav"
    global _active_jobs
    async with _slots:
        _active_jobs += 1
        t0 = time.monotonic()
        try:
            with tempfile.TemporaryDirectory(prefix="musickh-rvc-") as tmp:
                root = Path(tmp)
                ext = Path(upload_audio.filename or "input.wav").suffix.lower() or ".wav"
                raw_source = root / f"raw_input{ext}"
                source, output = root / "input_clean.wav", root / "output.wav"
                await _save(upload_audio, raw_source)
                _validate_audio_duration(raw_source)
                await asyncio.to_thread(_preclean_rvc_vocal, raw_source, source)
                at_mode = (autotune_mode or "off").strip().lower()
                at_strength = {"off": "0.0", "auto": "0.0", "natural": "0.15", "strong": "0.60"}.get(at_mode, "0.0")
                at_key = (autotune_key or "").strip()
                eff_f0 = (f0_method or "rmvpe").strip() or "rmvpe"
                rvc_runner = _run_rvc_applio if runtime_status["checks"]["applio_runtime"] else _run_rvc_hot
                await asyncio.to_thread(
                    rvc_runner,
                    model_file,
                    index,
                    source,
                    output,
                    pitch_shift,
                    eff_f0,
                    index_rate,
                    rms_mix_rate,
                    protect_ratio,
                    at_strength,
                    at_key,
                    filter_radius,
                )
                if not output.is_file():
                    raise HTTPException(502, "RVC runtime returned no output audio.")
                _loaded_rvc.add(model_file.name)
                final_out = output
                media_type = "audio/wav"
                if fmt in ("mp3", "flac"):
                    final_out = await asyncio.to_thread(_encode_audio, output, root / f"output.{fmt}", fmt)
                    media_type = "audio/mpeg" if fmt == "mp3" else "audio/flac"
                dur = round(time.monotonic() - t0, 3)
                gpu_name = torch.cuda.get_device_name(0) if (torch and torch.cuda.is_available()) else "cpu"
                return Response(
                    final_out.read_bytes(),
                    media_type=media_type,
                    headers={
                        "X-Inference-Duration-Sec": str(dur),
                        "X-GPU-Name": gpu_name,
                        "X-RVC-Model-File": model_file.name,
                        "X-RVC-Index-File": index.name if index else "",
                        "X-RVC-Model-SHA256": model_sha,
                        "X-RVC-Index-SHA256": index_sha or "",
                        "X-RVC-Runtime": "applio-rvc-v2-rmvpe" if rvc_runner is _run_rvc_applio else "rvc-webui-v2-rmvpe",
                    },
                )
        finally:
            _active_jobs -= 1


@app.post("/infer/soulx-svc")
async def infer_soulx_svc(
    audio: UploadFile = File(...),
    reference: UploadFile = File(...),
    model_path: str = Form(default=SOULX_MODEL),
    pitch_shift: int = Form(default=0),
    n_steps: int = Form(default=SOULX_N_STEPS),
    auto_shift: bool = Form(default=True),
    x_worker_secret: Optional[str] = Header(default=None),
):
    """Run the official SoulX-Singer-SVC CLI with local, pre-staged assets."""
    _auth(x_worker_secret)
    status = _status()
    if not status["checks"]["soulx_enabled"] or not status["checks"]["soulx_ready"]:
        raise HTTPException(503, "GPU worker is not ready for SoulX-Singer-SVC inference.")
    if not -24 <= pitch_shift <= 24:
        raise HTTPException(400, "SoulX pitch shift is outside the allowed range.")
    clamped_steps = max(16, min(64, n_steps))
    model = _inside(model_path, SOULX_MODEL_ROOT, "model_path")
    if not model.is_file():
        raise HTTPException(503, "Required SoulX-Singer-SVC checkpoint is missing.")

    global _active_jobs
    async with _slots:
        _active_jobs += 1
        t0_soulx = time.monotonic()
        try:
            with tempfile.TemporaryDirectory(prefix="musickh-soulx-") as tmp:
                root = Path(tmp)
                source = root / "target_vocals.wav"
                prompt = root / "reference_voice.wav"
                prompt_f0 = root / "prompt_f0.npy"
                target_f0 = root / "target_f0.npy"
                output_dir = root / "output"
                await _save(audio, source)
                await _save(reference, prompt)
                _validate_audio_duration(source)
                _validate_audio_duration(prompt, min_seconds=SOULX_MIN_REFERENCE_SECONDS)
                prompt_duration_check = subprocess.run(
                    ["ffprobe", "-v", "error", "-show_entries", "format=duration",
                     "-of", "default=noprint_wrappers=1:nokey=1", str(prompt)],
                    check=True, capture_output=True, text=True, timeout=10,
                )
                if float(prompt_duration_check.stdout.strip()) > SOULX_MAX_REFERENCE_SECONDS:
                    raise HTTPException(413, "Reference voice exceeds the SoulX duration limit.")
                await asyncio.to_thread(
                    _run,
                    [SOULX_PYTHON, str(SOULX_F0_PREPARER), "--soulx-root", str(SOULX_ROOT),
                     "--rmvpe-model", str(SOULX_RMVPE), "--prompt", str(prompt), "--target", str(source),
                     "--prompt-f0", str(prompt_f0), "--target-f0", str(target_f0), "--device", "cuda"],
                    SOULX_ROOT,
                    {"PYTHONPATH": f"{SOULX_ROOT}:{os.environ.get('PYTHONPATH', '')}"},
                )
                soulx_cmd = [
                    SOULX_PYTHON, str(SOULX_CLI), "--device", "cuda", "--model_path", str(model),
                    "--config", str(SOULX_CONFIG), "--prompt_wav_path", str(prompt),
                    "--target_wav_path", str(source), "--prompt_f0_path", str(prompt_f0),
                    "--target_f0_path", str(target_f0), "--save_dir", str(output_dir),
                    "--pitch_shift", str(pitch_shift), "--n_steps", str(clamped_steps), "--fp16",
                ]
                if auto_shift:
                    soulx_cmd.append("--auto_shift")
                await asyncio.to_thread(
                    _run,
                    soulx_cmd,
                    SOULX_ROOT,
                    {"PYTHONPATH": f"{SOULX_ROOT}:{os.environ.get('PYTHONPATH', '')}"},
                )
                output = output_dir / "generated.wav"
                if not output.is_file() or output.stat().st_size == 0:
                    raise HTTPException(502, "SoulX-Singer-SVC returned no output audio.")
                dur = round(time.monotonic() - t0_soulx, 3)
                gpu_name = torch.cuda.get_device_name(0) if (torch and torch.cuda.is_available()) else "cpu"
                return Response(
                    output.read_bytes(),
                    media_type="audio/wav",
                    headers={"X-Inference-Duration-Sec": str(dur), "X-GPU-Name": gpu_name},
                )
        finally:
            _active_jobs -= 1


@app.post("/infer/separate")
async def infer_separate(
    audio: Optional[UploadFile] = File(default=None),
    file: Optional[UploadFile] = File(default=None),
    engine_name: Optional[str] = Form(default=None),
    engine: Optional[str] = Form(default=None),
    model: Optional[str] = Form(default=None),
    stems_mode: Optional[str] = Form(default=None),
    stems: Optional[str] = Form(default=None),
    mode: Optional[str] = Form(default=None),
    output_format: str = Form(default="wav"),
    x_worker_secret: Optional[str] = Header(default=None),
):
    _auth(x_worker_secret)
    upload_audio = audio or file
    if upload_audio is None:
        raise HTTPException(422, "Missing required audio file upload ('audio' or 'file').")
    requested_engine = (engine_name or engine or model or "").strip()
    status = _status()
    if not requested_engine or requested_engine.lower() == "auto":
        eff_engine = "bs_roformer" if status["checks"].get("bs_roformer_ready") else "demucs_htdemucs"
    else:
        eff_engine = requested_engine
    eff_stems = (stems_mode or stems or mode or "2stems").strip() or "2stems"
    if eff_stems != "2stems":
        raise HTTPException(400, "Only 2stems vocal/instrumental separation is supported.")
    fmt = (output_format if isinstance(output_format, str) else "wav").strip().lower()
    if fmt not in ("wav", "mp3", "flac"):
        fmt = "wav"

    use_roformer = eff_engine == "bs_roformer"
    if use_roformer:
        if not status["checks"]["bs_roformer_ready"]:
            raise HTTPException(503, "GPU worker is not ready for BS-RoFormer separation.")
    else:
        if not status["checks"]["demucs_ready"]:
            raise HTTPException(503, "GPU worker is not ready for Demucs inference.")
        demucs_model = eff_engine.removeprefix("demucs_")
        if demucs_model != DEMUCS_NAME:
            raise HTTPException(400, "Only the configured local Demucs two-stem model is enabled.")

    global _active_jobs
    async with _slots:
        _active_jobs += 1
        t0_sep = time.monotonic()
        try:
            with tempfile.TemporaryDirectory(prefix="musickh-sep-") as tmp:
                root = Path(tmp)
                ext = Path(upload_audio.filename or "input.wav").suffix.lower() or ".wav"
                raw_source = root / f"raw_input{ext}"
                source, out_dir = root / "input.wav", root / "out"
                out_dir.mkdir(parents=True, exist_ok=True)
                await _save(upload_audio, raw_source)
                _validate_audio_duration(raw_source)
                if ext != ".wav":
                    await asyncio.to_thread(_ensure_wav, raw_source, source)
                else:
                    source = raw_source
                if use_roformer:
                    roformer_ok = False
                    if BS_ROFORMER_DAEMON_URL:
                        try:
                            import urllib.request
                            def _call_bsr_daemon() -> bool:
                                body = json.dumps({"input_path": str(source), "output_dir": str(out_dir)}).encode("utf-8")
                                req = urllib.request.Request(
                                    f"{BS_ROFORMER_DAEMON_URL}/separate",
                                    data=body,
                                    headers={"Content-Type": "application/json"},
                                    method="POST",
                                )
                                with urllib.request.urlopen(req, timeout=INFERENCE_TIMEOUT_SECONDS) as resp:
                                    return resp.status == 200
                            roformer_ok = await asyncio.to_thread(_call_bsr_daemon)
                        except Exception:
                            roformer_ok = False
                    if not roformer_ok:
                        command = [
                            BS_ROFORMER_PYTHON, "-c",
                            "from audio_separator.utils.cli import main; main()",
                            str(source),
                            "--model_filename", BS_ROFORMER_MODEL,
                            "--model_file_dir", str(BS_ROFORMER_MODEL_DIR),
                            "--output_dir", str(out_dir),
                            "--output_format", "WAV",
                            "--use_autocast",
                        ]
                        await asyncio.to_thread(_run, command)
                    vocals = next((p for p in out_dir.rglob("*.wav") if "vocal" in p.name.lower()), None)
                    instrumental = next((p for p in out_dir.rglob("*.wav") if "instrumental" in p.name.lower() or "no_vocal" in p.name.lower()), None)
                else:
                    vocals, instrumental = await asyncio.to_thread(_run_demucs_hot, source, out_dir)
                if vocals is None or instrumental is None:
                    raise HTTPException(502, "Separation runtime returned incomplete stems.")
                _loaded_demucs.add("bs_roformer" if use_roformer else DEMUCS_NAME)
                v_out, i_out = vocals, instrumental
                zip_comp = zipfile.ZIP_DEFLATED
                if fmt in ("mp3", "flac"):
                    v_out, i_out = await asyncio.gather(
                        asyncio.to_thread(_encode_audio, vocals, root / f"vocals.{fmt}", fmt),
                        asyncio.to_thread(_encode_audio, instrumental, root / f"instrumental.{fmt}", fmt),
                    )
                    zip_comp = zipfile.ZIP_STORED
                archive = root / "stems.zip"
                with zipfile.ZipFile(archive, "w", zip_comp) as zf:
                    zf.write(v_out, f"vocals.{fmt}")
                    zf.write(i_out, f"instrumental.{fmt}")
                dur = round(time.monotonic() - t0_sep, 3)
                gpu_name = torch.cuda.get_device_name(0) if (torch and torch.cuda.is_available()) else "cpu"
                return Response(
                    archive.read_bytes(),
                    media_type="application/zip",
                    headers={
                        "Content-Disposition": 'attachment; filename="stems.zip"',
                        "X-Inference-Duration-Sec": str(dur),
                        "X-GPU-Name": gpu_name,
                    },
                )
        finally:
            _active_jobs -= 1


_ACE_STEP_RUNNER = (
    "import os, runpy, sys\n"
    "try:\n"
    "    import soundfile as _sf, torch as _torch, torchaudio as _ta\n"
    "    _orig_save = _ta.save\n"
    "    def _safe_save(uri, src, sample_rate, channels_first=True, format=None, **kw):\n"
    "        try:\n"
    "            return _orig_save(uri, src, sample_rate, channels_first=channels_first, format=format, **kw)\n"
    "        except (OSError, RuntimeError, ImportError):\n"
    "            arr = src.detach().cpu().float().numpy()\n"
    "            if arr.ndim == 2 and channels_first:\n"
    "                arr = arr.T\n"
    "            fmt = str(format).upper() if format else None\n"
    "            _sf.write(str(uri), arr, int(sample_rate), format=fmt)\n"
    "    _ta.save = _safe_save\n"
    "    _orig_load = _ta.load\n"
    "    def _safe_load(uri, *a, **kw):\n"
    "        try:\n"
    "            return _orig_load(uri, *a, **kw)\n"
    "        except (OSError, RuntimeError, ImportError):\n"
    "            data, sr = _sf.read(str(uri), dtype='float32', always_2d=True)\n"
    "            return _torch.from_numpy(data.T), int(sr)\n"
    "    _ta.load = _safe_load\n"
    "except ImportError:\n"
    "    pass\n"
    "_cli = sys.argv[1]\n"
    "sys.path.insert(0, os.path.dirname(os.path.abspath(_cli)))\n"
    "sys.argv = sys.argv[1:]\n"
    "runpy.run_path(_cli, run_name='__main__')\n"
)


@app.post("/infer/music")
async def infer_music(
    payload: dict,
    x_worker_secret: Optional[str] = Header(default=None),
):
    """Run ACE-Step 1.5 (or v1 fallback) text-conditioned instrumental generation on the GPU worker."""
    _auth(x_worker_secret)
    status = _status()
    if not status["checks"]["ace_step_ready"]:
        raise HTTPException(503, "GPU worker is not ready for ACE-Step music generation.")
    prompt = str(payload.get("prompt") or "").strip()
    if not prompt:
        raise HTTPException(400, "Prompt is required for ACE-Step instrumental generation.")
    duration_seconds = max(5, min(int(payload.get("duration_seconds") or 30), MAX_AUDIO_SECONDS))
    guidance = float(payload.get("guidance_scale") or 7.0)
    use_v15 = bool(status["checks"].get("ace_step_v15_ready", False))

    global _active_jobs
    async with _slots:
        _active_jobs += 1
        t0_music = time.monotonic()
        try:
            with tempfile.TemporaryDirectory(prefix="musickh-acestep-") as tmp:
                root = Path(tmp)
                out_wav = root / "ace_step_out.wav"
                if use_v15:
                    ckpt_v15 = _ace_step_v15_checkpoint_dir()
                    if ckpt_v15 is None:
                        raise HTTPException(503, "ACE-Step 1.5 checkpoints are missing.")
                    params_path = root / "v15_params.json"
                    raw_step = payload.get("infer_step")
                    default_steps = 12 if "turbo" in ACE_STEP_V15_CONFIG.lower() else 32
                    v15_steps = max(4, min(int(raw_step) if raw_step is not None else default_steps, 60))
                    v15_params = {
                        "caption": prompt,
                        "lyrics": str(payload.get("lyrics") or "[intro]\n\n[verse]\n\n[chorus]\n\n[guitar solo]\n\n[outro]"),
                        "instrumental": bool(payload.get("instrumental_only", True)),
                        "duration": duration_seconds,
                        "bpm": payload.get("bpm"),
                        "keyscale": payload.get("keyscale") or payload.get("key_scale") or "",
                        "timesignature": payload.get("timesignature") or "4",
                        "thinking": bool(payload.get("thinking", True)),
                        "inference_steps": v15_steps,
                        "guidance_scale": guidance,
                        "seed": payload.get("seed"),
                    }
                    daemon_ok = False
                    if ACE_STEP_V15_DAEMON_URL:
                        try:
                            import urllib.request
                            req_body = json.dumps({**v15_params, "output_path": str(out_wav)}).encode("utf-8")
                            req = urllib.request.Request(
                                f"{ACE_STEP_V15_DAEMON_URL}/generate",
                                data=req_body,
                                headers={"Content-Type": "application/json"},
                                method="POST",
                            )
                            def _call_daemon():
                                with urllib.request.urlopen(req, timeout=INFERENCE_TIMEOUT_SECONDS) as resp:
                                    return resp.status, resp.read()
                            code, _ = await asyncio.to_thread(_call_daemon)
                            if code == 200 and out_wav.is_file() and out_wav.stat().st_size > 0:
                                daemon_ok = True
                        except Exception:
                            daemon_ok = False
                    if not daemon_ok:
                        params_path.write_text(json.dumps(v15_params), encoding="utf-8")
                        command = [
                            ACE_STEP_V15_PYTHON, str(ACE_STEP_V15_RUNNER),
                            "--project-root", str(ACE_STEP_V15_ROOT),
                            "--checkpoint-dir", str(ckpt_v15),
                            "--config-path", ACE_STEP_V15_CONFIG,
                            "--lm-model-path", ACE_STEP_V15_LM_MODEL,
                            "--lm-backend", ACE_STEP_V15_LM_BACKEND,
                            "--params-json", str(params_path),
                            "--output-path", str(out_wav),
                            "--device", "cuda",
                        ]
                        if ACE_STEP_V15_OFFLOAD_TO_CPU:
                            command.append("--offload-to-cpu")
                        await asyncio.to_thread(_run, command, ACE_STEP_V15_ROOT)
                    engine_label = f"ace-step-1.5-{ACE_STEP_V15_CONFIG}{'-hot' if daemon_ok else ''}"
                else:
                    sample_dir = root / "examples" / "default" / "input_params"
                    sample_dir.mkdir(parents=True, exist_ok=True)
                    input_params = _ace_step_input_params(payload, prompt, duration_seconds, guidance)
                    (sample_dir / "request.json").write_text(
                        json.dumps(input_params),
                        encoding="utf-8",
                    )
                    checkpoint_path = _ace_step_checkpoint_path()
                    if checkpoint_path is None:
                        raise HTTPException(503, "ACE-Step model checkpoints are missing.")
                    use_cpu_offload = "false"
                    if torch and torch.cuda.is_available():
                        total_vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3)
                        if total_vram_gb < 15.5:
                            use_cpu_offload = "true"
                    command = [
                        ACE_STEP_PYTHON, "-c", _ACE_STEP_RUNNER, str(ACE_STEP_CLI),
                        "--checkpoint_path", str(checkpoint_path),
                        "--bf16", "true",
                        "--torch_compile", "false",
                        "--cpu_offload", use_cpu_offload,
                        "--overlapped_decode", "true",
                        "--device_id", "0",
                        "--output_path", str(out_wav),
                    ]
                    await asyncio.to_thread(_run, command, root)
                    engine_label = "ace-step-1.0-studio"

                if not out_wav.is_file() or out_wav.stat().st_size == 0:
                    raise HTTPException(502, "ACE-Step runtime returned no output audio.")
                fmt = str(payload.get("output_format") or "wav").strip().lower()
                if fmt not in ("wav", "mp3", "flac"):
                    fmt = "wav"
                final_out = out_wav
                media_type = "audio/wav"
                if fmt in ("mp3", "flac"):
                    final_out = await asyncio.to_thread(_encode_audio, out_wav, root / f"ace_step_out.{fmt}", fmt)
                    media_type = "audio/mpeg" if fmt == "mp3" else "audio/flac"
                dur = round(time.monotonic() - t0_music, 3)
                gpu_name = torch.cuda.get_device_name(0) if (torch and torch.cuda.is_available()) else "cpu"
                return Response(
                    final_out.read_bytes(),
                    media_type=media_type,
                    headers={
                        "X-Inference-Duration-Sec": str(dur),
                        "X-GPU-Name": gpu_name,
                        "X-Music-Engine": engine_label,
                    },
                )
        finally:
            _active_jobs -= 1


_ACE_STEP_COVER_SCRIPT = """
import json, sys, torch
from acestep.pipeline_ace_step import ACEStepPipeline

cfg = json.loads(sys.argv[1])
pipe = ACEStepPipeline(
    checkpoint_dir=cfg["checkpoint_path"],
    dtype="bfloat16",
    torch_compile=False,
    cpu_offload=cfg["cpu_offload"],
    overlapped_decode=True,
)
pipe(
    audio_duration=cfg["audio_duration"],
    prompt=cfg["prompt"],
    lyrics=cfg["lyrics"],
    infer_step=cfg["infer_step"],
    guidance_scale=cfg["guidance_scale"],
    scheduler_type="euler",
    cfg_type="apg",
    omega_scale=10.0,
    manual_seeds=str(cfg["seed"]),
    audio2audio_enable=True,
    ref_audio_input=cfg["ref_audio_input"],
    ref_audio_strength=cfg["ref_audio_strength"],
    save_path=cfg["output_path"],
)
"""


@app.post("/infer/music-cover")
async def infer_music_cover(
    audio: UploadFile = File(...),
    prompt: str = Form(default="Rich modern studio instrumental arrangement, warm acoustic and synth balance, crisp drums"),
    duration_seconds: int = Form(default=30),
    ref_audio_strength: float = Form(default=0.55),
    infer_step: int = Form(default=22),
    guidance_scale: float = Form(default=10.0),
    seed: int = Form(default=42),
    bpm: Optional[float] = Form(default=None),
    key_scale: str = Form(default=""),
    output_format: str = Form(default="mp3"),
    x_worker_secret: Optional[str] = Header(default=None),
):
    """Generate an instrumental backing conditioned on an isolated vocal or instrumental reference stem."""
    _auth(x_worker_secret)
    status = _status()
    checks = status.get("checks") or {}
    v15_ready = bool(checks.get("ace_step_v15_ready", False))
    v1_ready = bool(checks.get("ace_step_v1_ready", False))
    if not v15_ready and not v1_ready:
        raise HTTPException(503, "GPU worker is not ready for ACE-Step Audio2Audio cover generation (neither v1.5 nor v1.0 is ready).")

    checkpoint_path = _ace_step_checkpoint_path() if v1_ready else None
    if not v15_ready and checkpoint_path is None:
        raise HTTPException(503, "ACE-Step v1.0 model checkpoints are missing.")

    raw_dur = duration_seconds if isinstance(duration_seconds, (int, float, str)) else 30
    raw_strength = ref_audio_strength if isinstance(ref_audio_strength, (int, float, str)) else 0.55
    raw_steps = infer_step if isinstance(infer_step, (int, float, str)) else 22
    raw_guidance = guidance_scale if isinstance(guidance_scale, (int, float, str)) else 10.0
    raw_seed = seed if isinstance(seed, (int, float, str)) else 42
    raw_prompt = prompt if isinstance(prompt, str) else "Warm studio instrumental arrangement"
    raw_key = key_scale if isinstance(key_scale, str) else ""
    dur_sec = max(5, min(int(raw_dur), MAX_AUDIO_SECONDS))
    strength = max(0.25, min(float(raw_strength), 0.85))
    steps = max(12, min(int(raw_steps), 80))
    guidance = max(5.0, min(float(raw_guidance), 20.0))
    fmt = (output_format if isinstance(output_format, str) else "wav").strip().lower()
    if fmt not in ("wav", "mp3", "flac"):
        fmt = "mp3"

    global _active_jobs
    async with _acestep_slots:
        _active_jobs += 1
        t0 = time.monotonic()
        try:
            with tempfile.TemporaryDirectory(prefix="musickh-a2a-") as tmp:
                root = Path(tmp)
                in_raw = root / f"ref_in{Path(audio.filename or 'ref.wav').suffix or '.wav'}"
                ref_wav = root / "ref_44k.wav"
                out_wav = root / "cover_out.wav"
                await _save(audio, in_raw)
                await asyncio.to_thread(
                    _run,
                    ["ffmpeg", "-y", "-i", str(in_raw), "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(ref_wav)],
                    root,
                )
                probe = subprocess.run(
                    ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(ref_wav)],
                    capture_output=True, text=True, timeout=15,
                )
                actual_dur = float(probe.stdout.strip()) if probe.returncode == 0 and probe.stdout.strip() else float(dur_sec)
                effective_dur = min(float(dur_sec), actual_dur) if actual_dur > 5.0 else float(dur_sec)

                use_cpu_offload = False
                if torch and torch.cuda.is_available():
                    free_vram_gb = torch.cuda.mem_get_info()[0] / (1024**3)
                    if free_vram_gb < 15.0:
                        use_cpu_offload = True

                clean_prompt = raw_prompt.strip() or "Warm studio instrumental arrangement"
                chunk_len = 210.0
                overlap = 2.0
                used_v15_cover = False

                def _run_cover_segment(seg_in: Path, seg_out: Path, seg_dur_val: float) -> bool:
                    """Prefer ACE-Step 1.5 hot /cover daemon when ready; fallback to v1.0 only when v1_ready."""
                    v15_error: Optional[str] = None
                    if v15_ready:
                        if ACE_STEP_V15_DAEMON_URL:
                            try:
                                import urllib.request
                                v15_steps = 8 if "turbo" in ACE_STEP_V15_CONFIG.lower() else min(steps, 32)
                                v15_cover_strength = max(0.25, min(float(strength), 0.85))
                                body = json.dumps({
                                    "caption": clean_prompt,
                                    "lyrics": "[inst]",
                                    "instrumental": True,
                                    "src_audio": str(seg_in),
                                    "bpm": float(bpm) if isinstance(bpm, (int, float)) and bpm > 0 else None,
                                    "keyscale": raw_key.strip(),
                                    "audio_cover_strength": v15_cover_strength,
                                    "cover_noise_strength": 0.0,
                                    "inference_steps": v15_steps,
                                    "guidance_scale": min(guidance, 8.0),
                                    "seed": int(raw_seed),
                                    "output_path": str(seg_out),
                                }).encode("utf-8")
                                req = urllib.request.Request(
                                    f"{ACE_STEP_V15_DAEMON_URL}/cover",
                                    data=body,
                                    headers={"Content-Type": "application/json"},
                                    method="POST",
                                )
                                with urllib.request.urlopen(req, timeout=INFERENCE_TIMEOUT_SECONDS) as resp:
                                    if resp.status == 200 and seg_out.is_file() and seg_out.stat().st_size > 0:
                                        return True
                                v15_error = f"HTTP {resp.status} or empty output"
                            except Exception as exc:
                                v15_error = f"{type(exc).__name__}: {exc}"
                        else:
                            v15_error = "ACE_STEP_V15_DAEMON_URL is not configured"

                    if not v1_ready or checkpoint_path is None:
                        raise RuntimeError(
                            f"ACE-Step 1.5 cover unavailable ({v15_error or 'v1.5 not ready'}) and v1.0 fallback is not ready."
                        )

                    cfg_payload = {
                        "checkpoint_path": str(checkpoint_path),
                        "cpu_offload": use_cpu_offload,
                        "audio_duration": max(5, int(round(seg_dur_val))),
                        "prompt": clean_prompt,
                        "lyrics": "[instrumental]",
                        "infer_step": steps,
                        "guidance_scale": guidance,
                        "seed": int(raw_seed),
                        "ref_audio_input": str(seg_in),
                        "ref_audio_strength": strength,
                        "output_path": str(seg_out),
                    }
                    _run_ace_step_cover_hot(checkpoint_path, cfg_payload)
                    return False

                if effective_dur <= 230.0:
                    used_v15_cover = await asyncio.to_thread(_run_cover_segment, ref_wav, out_wav, effective_dur)
                else:
                    segments: list[tuple[float, float]] = []
                    pos = 0.0
                    while pos < effective_dur:
                        rem = effective_dur - pos
                        if rem <= chunk_len + 15.0:
                            segments.append((pos, rem))
                            break
                        segments.append((pos, chunk_len + overlap))
                        pos += chunk_len
                    chunk_outs: list[Path] = []
                    for idx, (start, seg_dur) in enumerate(segments):
                        c_in = root / f"seg_in_{idx}.wav"
                        c_out = root / f"seg_out_{idx}.wav"
                        await asyncio.to_thread(
                            _run,
                            ["ffmpeg", "-y", "-ss", f"{start:.3f}", "-t", f"{seg_dur:.3f}", "-i", str(ref_wav), "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(c_in)],
                            root,
                        )
                        used_v15_cover = await asyncio.to_thread(_run_cover_segment, c_in, c_out, seg_dur)
                        chunk_outs.append(c_out)
                    if len(chunk_outs) == 1:
                        out_wav.write_bytes(chunk_outs[0].read_bytes())
                    else:
                        cmd = ["ffmpeg", "-y"]
                        for co in chunk_outs:
                            cmd.extend(["-i", str(co)])
                        fc_parts = []
                        prev = "[0:a]"
                        for i in range(1, len(chunk_outs)):
                            out_lbl = "[aout]" if i == len(chunk_outs) - 1 else f"[m{i}]"
                            fc_parts.append(f"{prev}[{i}:a]acrossfade=d={overlap:.2f}:c1=tri:c2=tri{out_lbl}")
                            prev = out_lbl
                        cmd.extend(["-filter_complex", ";".join(fc_parts), "-map", "[aout]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(out_wav)])
                        await asyncio.to_thread(_run, cmd, root)
                if not out_wav.is_file() or out_wav.stat().st_size == 0:
                    raise HTTPException(502, "ACE-Step Audio2Audio returned no output audio.")
                final_out = out_wav
                media_type = "audio/wav"
                if fmt in ("mp3", "flac"):
                    final_out = await asyncio.to_thread(_encode_audio, out_wav, root / f"cover_out.{fmt}", fmt)
                    media_type = "audio/mpeg" if fmt == "mp3" else "audio/flac"
                elapsed = round(time.monotonic() - t0, 3)
                gpu_name = torch.cuda.get_device_name(0) if (torch and torch.cuda.is_available()) else "cpu"
                engine_hdr = f"ace-step-1.5-{ACE_STEP_V15_CONFIG}-cover-hot" if used_v15_cover else "ace-step-1.0-audio2audio-cover"
                return Response(
                    final_out.read_bytes(),
                    media_type=media_type,
                    headers={
                        "X-Inference-Duration-Sec": str(elapsed),
                        "X-GPU-Name": gpu_name,
                        "X-Music-Engine": engine_hdr,
                    },
                )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(502, f"ACE-Step Audio2Audio cover failed: {type(exc).__name__}: {exc}") from exc
        finally:
            _active_jobs -= 1

