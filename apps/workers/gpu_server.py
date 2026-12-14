"""Real, fail-closed GPU worker for RVC, separation, SoulX-Singer-SVC and ACE-Step."""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path
from typing import Optional

try:
    import torch
except ImportError:  # The worker image must provide PyTorch; local checks may not.
    torch = None  # type: ignore[assignment]
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import Response

app = FastAPI(title="MusicKH AI — Authenticated Song Cover GPU Worker")
MAX_UPLOAD_BYTES = int(os.getenv("GPU_WORKER_MAX_UPLOAD_BYTES", str(100 * 1024 * 1024)))
INFERENCE_TIMEOUT_SECONDS = int(os.getenv("GPU_WORKER_INFERENCE_TIMEOUT_SECONDS", "600"))
MAX_CONCURRENT_JOBS = max(1, int(os.getenv("GPU_WORKER_MAX_CONCURRENT_JOBS", "2")))
MAX_AUDIO_SECONDS = int(os.getenv("GPU_WORKER_MAX_AUDIO_SECONDS", "600"))
WORKER_SECRET = os.getenv("GPU_WORKER_SHARED_SECRET", "").strip()
REQUIRED_GPU_NAME = os.getenv("GPU_WORKER_REQUIRED_GPU_NAME", "").strip().lower()
RVC_ROOT = Path(os.getenv("RVC_RUNTIME_ROOT", "/opt/rvc")).resolve()
RVC_CLI = Path(os.getenv("RVC_CLI_PATH", str(RVC_ROOT / "infer" / "cli.py"))).resolve()
RVC_MODELS = Path(os.getenv("RVC_MODEL_ROOT", str(RVC_ROOT / "assets" / "weights"))).resolve()
RVC_HUBERT_ROOT = Path(os.getenv("RVC_HUBERT_ROOT", str(RVC_ROOT / "assets" / "hubert_base"))).resolve()
RVC_RMVPE_FILE = Path(os.getenv("RVC_RMVPE_FILE", str(RVC_ROOT / "assets" / "rmvpe" / "rmvpe.pt"))).resolve()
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
BS_ROFORMER_ENABLED = os.getenv("BS_ROFORMER_ENABLED", "false").strip().lower() == "true"
BS_ROFORMER_MODEL = os.getenv("BS_ROFORMER_MODEL", "model_bs_roformer_ep_317_sdr_12.9755.ckpt").strip()
BS_ROFORMER_MODEL_DIR = Path(os.getenv("BS_ROFORMER_MODEL_DIR", "/opt/bs-roformer-models")).resolve()
BS_ROFORMER_PYTHON = os.getenv("BS_ROFORMER_PYTHON", sys.executable).strip()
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
ACE_STEP_V15_OFFLOAD_TO_CPU = os.getenv("ACE_STEP_V15_OFFLOAD_TO_CPU", "true").strip().lower() == "true"
_slots = asyncio.Semaphore(MAX_CONCURRENT_JOBS)
_active_jobs = 0
_loaded_rvc: set[str] = set()
_loaded_demucs: set[str] = set()


class MusicInferRequest:
    """Compatibility marker for the legacy music endpoint."""

    pass


def _inside(path: str, root: Path, label: str) -> Path:
    resolved = (root / path if not Path(path).is_absolute() else Path(path)).resolve()
    if resolved != root and root not in resolved.parents:
        raise HTTPException(400, f"{label} must be inside the configured model root.")
    return resolved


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
        infer_step = max(20, min(int(payload.get("infer_step", 60)), 120))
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
        cuda_version = torch.version.cuda
        gpu = torch.cuda.get_device_name(0) if cuda else None
        vram_alloc_mb = round(torch.cuda.memory_allocated(0) / (1024 * 1024), 1) if cuda else 0.0
        vram_total_mb = round(torch.cuda.get_device_properties(0).total_memory / (1024 * 1024), 1) if cuda else 0.0
        torch_error = None
    except Exception as exc:  # pragma: no cover
        cuda, cuda_version, gpu, vram_alloc_mb, vram_total_mb, torch_error = False, None, None, 0.0, 0.0, type(exc).__name__
    gpu_name_ok = not REQUIRED_GPU_NAME or (gpu is not None and REQUIRED_GPU_NAME in gpu.lower())
    soulx_model = _inside(SOULX_MODEL, SOULX_MODEL_ROOT, "SOULX_MODEL_PATH") if SOULX_MODEL else SOULX_MODEL_ROOT / "missing"
    checks = {
        "shared_secret_configured": bool(WORKER_SECRET),
        "cuda_available": cuda,
        "torch_cuda_version": cuda_version,
        "gpu_name": gpu,
        "vram_allocated_mb": vram_alloc_mb,
        "vram_total_mb": vram_total_mb,
        "required_gpu_name": REQUIRED_GPU_NAME or None,
        "gpu_name_matches_requirement": gpu_name_ok,
        "torch_error": torch_error,
        "rvc_runtime": RVC_ROOT.is_dir() and RVC_CLI.is_file(),
        "rvc_model_repository": _has_files(RVC_MODELS, RVC_MARKER),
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
            "shared_secret_configured", "cuda_available", "demucs_runtime",
            "demucs_model_repository", "demucs_model_file",
            "gpu_name_matches_requirement", "ffprobe_available",
        )
    )
    checks["rvc_ready"] = all(
        checks[key] for key in (
            "shared_secret_configured", "cuda_available", "rvc_runtime",
            "rvc_model_repository", "rvc_hubert_assets", "rvc_rmvpe_asset",
            "gpu_name_matches_requirement", "ffprobe_available",
        )
    )
    return {
        "ready": checks["demucs_ready"] and (checks["rvc_ready"] or (checks["soulx_enabled"] and checks["soulx_ready"])),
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
    audio: UploadFile = File(...),
    model_path: str = Form(...),
    index_path: str = Form(default=""),
    pitch_shift: int = Form(default=0),
    index_rate: float = Form(default=0.80),
    protect_ratio: float = Form(default=0.25),
    f0_method: str = Form(default="rmvpe"),
    output_format: str = Form(default="wav"),
    x_worker_secret: Optional[str] = Header(default=None),
):
    _auth(x_worker_secret)
    if not _status()["checks"]["rvc_ready"]:
        raise HTTPException(503, "GPU worker is not ready for RVC inference.")
    model = _inside(model_path, RVC_MODELS, "model_path")
    index = _inside(index_path, RVC_MODELS, "index_path") if index_path else None
    if not model.is_file() or (index and not index.is_file()):
        raise HTTPException(503, "Required RVC model files are missing.")
    if not -24 <= pitch_shift <= 24 or not 0 <= index_rate <= 1 or not 0 <= protect_ratio <= 0.5:
        raise HTTPException(400, "RVC parameters are outside the allowed range.")
    fmt = output_format.strip().lower()
    if fmt not in ("wav", "mp3", "flac"):
        fmt = "wav"
    global _active_jobs
    async with _slots:
        _active_jobs += 1
        t0 = time.monotonic()
        try:
            with tempfile.TemporaryDirectory(prefix="musickh-rvc-") as tmp:
                root = Path(tmp)
                ext = Path(audio.filename or "input.wav").suffix.lower() or ".wav"
                raw_source = root / f"raw_input{ext}"
                source, output = root / "input.wav", root / "output.wav"
                await _save(audio, raw_source)
                _validate_audio_duration(raw_source)
                if ext != ".wav":
                    await asyncio.to_thread(_ensure_wav, raw_source, source)
                else:
                    source = raw_source
                command = [sys.executable, str(RVC_CLI), "--model", str(model),
                           "--input", str(source), "--output", str(output),
                           "--pitch", str(pitch_shift), "--f0-method", f0_method,
                           "--index-rate", str(index_rate), "--protect", str(protect_ratio),
                           "--overwrite"]
                if index:
                    command.extend(["--index", str(index)])
                await asyncio.to_thread(
                    _run,
                    command,
                    RVC_ROOT,
                    {"PYTHONPATH": f"{RVC_ROOT}:{os.environ.get('PYTHONPATH', '')}"},
                )
                if not output.is_file():
                    raise HTTPException(502, "RVC runtime returned no output audio.")
                _loaded_rvc.add(model.name)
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
                    headers={"X-Inference-Duration-Sec": str(dur), "X-GPU-Name": gpu_name},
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
    audio: UploadFile = File(...),
    engine_name: str = Form(default="demucs_htdemucs"),
    stems_mode: str = Form(default="2stems"),
    output_format: str = Form(default="wav"),
    x_worker_secret: Optional[str] = Header(default=None),
):
    _auth(x_worker_secret)
    status = _status()
    if stems_mode != "2stems":
        raise HTTPException(400, "Only 2stems vocal/instrumental separation is supported.")
    fmt = output_format.strip().lower()
    if fmt not in ("wav", "mp3", "flac"):
        fmt = "wav"

    use_roformer = engine_name == "bs_roformer"
    if use_roformer:
        if not status["checks"]["bs_roformer_ready"]:
            raise HTTPException(503, "GPU worker is not ready for BS-RoFormer separation.")
    else:
        if not status["checks"]["demucs_ready"]:
            raise HTTPException(503, "GPU worker is not ready for Demucs inference.")
        model = engine_name.removeprefix("demucs_")
        if model != DEMUCS_NAME:
            raise HTTPException(400, "Only the configured local Demucs two-stem model is enabled.")

    global _active_jobs
    async with _slots:
        _active_jobs += 1
        t0_sep = time.monotonic()
        try:
            with tempfile.TemporaryDirectory(prefix="musickh-sep-") as tmp:
                root = Path(tmp)
                ext = Path(audio.filename or "input.wav").suffix.lower() or ".wav"
                raw_source = root / f"raw_input{ext}"
                source, out_dir = root / "input.wav", root / "out"
                out_dir.mkdir(parents=True, exist_ok=True)
                await _save(audio, raw_source)
                _validate_audio_duration(raw_source)
                if ext != ".wav":
                    await asyncio.to_thread(_ensure_wav, raw_source, source)
                else:
                    source = raw_source
                if use_roformer:
                    command = [
                        BS_ROFORMER_PYTHON, "-c",
                        "from audio_separator.utils.cli import main; main()",
                        str(source),
                        "--model_filename", BS_ROFORMER_MODEL,
                        "--model_file_dir", str(BS_ROFORMER_MODEL_DIR),
                        "--output_dir", str(out_dir),
                        "--output_format", "WAV",
                    ]
                    await asyncio.to_thread(_run, command)
                    vocals = next((p for p in out_dir.rglob("*.wav") if "vocal" in p.name.lower()), None)
                    instrumental = next((p for p in out_dir.rglob("*.wav") if "instrumental" in p.name.lower() or "no_vocal" in p.name.lower()), None)
                else:
                    command = [sys.executable, "-m", "demucs", "--repo", str(DEMUCS_MODELS),
                               "-n", DEMUCS_NAME, "--two-stems=vocals",
                               "-o", str(out_dir), str(source)]
                    await asyncio.to_thread(_run, command)
                    vocals = next(out_dir.rglob("vocals.wav"), None)
                    instrumental = next(out_dir.rglob("no_vocals.wav"), None)
                    if instrumental is None:
                        instrumental = next(out_dir.rglob("instrumental.wav"), None)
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
    use_v15 = bool(status["checks"]["ace_step_v15_ready"])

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
                    v15_params = {
                        "caption": prompt,
                        "lyrics": str(payload.get("lyrics") or "[intro]\n\n[verse]\n\n[chorus]\n\n[guitar solo]\n\n[outro]"),
                        "instrumental": bool(payload.get("instrumental_only", True)),
                        "duration": duration_seconds,
                        "bpm": payload.get("bpm"),
                        "keyscale": payload.get("keyscale") or payload.get("key_scale") or "",
                        "timesignature": payload.get("timesignature") or "4",
                        "thinking": bool(payload.get("thinking", True)),
                        "inference_steps": max(8, min(int(payload.get("infer_step", 50)), 100)),
                        "guidance_scale": guidance,
                        "seed": payload.get("seed"),
                    }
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
                    engine_label = f"ace-step-1.5-{ACE_STEP_V15_CONFIG}"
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
                    command = [
                        ACE_STEP_PYTHON, "-c", _ACE_STEP_RUNNER, str(ACE_STEP_CLI),
                        "--checkpoint_path", str(checkpoint_path),
                        "--bf16", "true",
                        "--torch_compile", "false",
                        "--cpu_offload", "true",
                        "--overlapped_decode", "true",
                        "--device_id", "0",
                        "--output_path", str(out_wav),
                    ]
                    await asyncio.to_thread(_run, command, root)
                    engine_label = "ace-step-1.0-studio"

                if not out_wav.is_file() or out_wav.stat().st_size == 0:
                    raise HTTPException(502, "ACE-Step runtime returned no output audio.")
                dur = round(time.monotonic() - t0_music, 3)
                gpu_name = torch.cuda.get_device_name(0) if (torch and torch.cuda.is_available()) else "cpu"
                return Response(
                    out_wav.read_bytes(),
                    media_type="audio/wav",
                    headers={
                        "X-Inference-Duration-Sec": str(dur),
                        "X-GPU-Name": gpu_name,
                        "X-Music-Engine": engine_label,
                    },
                )
        finally:
            _active_jobs -= 1

