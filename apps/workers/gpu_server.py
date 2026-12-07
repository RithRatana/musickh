"""Real, fail-closed RVC, Demucs and SoulX-Singer-SVC GPU worker for Song Cover."""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import importlib.util
import os
import shutil
import subprocess
import sys
import tempfile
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


def _status() -> dict:
    try:
        if torch is None:
            raise RuntimeError("PyTorch is not installed")
        cuda = bool(torch.cuda.is_available())
        cuda_version = torch.version.cuda
        gpu = torch.cuda.get_device_name(0) if cuda else None
        torch_error = None
    except Exception as exc:  # pragma: no cover
        cuda, cuda_version, gpu, torch_error = False, None, None, type(exc).__name__
    gpu_name_ok = not REQUIRED_GPU_NAME or (gpu is not None and REQUIRED_GPU_NAME in gpu.lower())
    soulx_model = _inside(SOULX_MODEL, SOULX_MODEL_ROOT, "SOULX_MODEL_PATH") if SOULX_MODEL else SOULX_MODEL_ROOT / "missing"
    checks = {
        "shared_secret_configured": bool(WORKER_SECRET),
        "cuda_available": cuda,
        "torch_cuda_version": cuda_version,
        "gpu_name": gpu,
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
    }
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
        digest = hashlib.sha256((exc.stderr or "").encode()).hexdigest()[:12]
        raise HTTPException(502, f"GPU inference runtime failed (diagnostic {digest}).") from exc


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


@app.post("/infer/rvc")
async def infer_rvc(
    audio: UploadFile = File(...),
    model_path: str = Form(...),
    index_path: str = Form(default=""),
    pitch_shift: int = Form(default=0),
    index_rate: float = Form(default=0.75),
    protect_ratio: float = Form(default=0.33),
    f0_method: str = Form(default="rmvpe"),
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
    global _active_jobs
    async with _slots:
        _active_jobs += 1
        try:
            with tempfile.TemporaryDirectory(prefix="musickh-rvc-") as tmp:
                root = Path(tmp)
                source, output = root / "input.wav", root / "output.wav"
                await _save(audio, source)
                _validate_audio_duration(source)
                command = [sys.executable, str(RVC_CLI), "--model", str(model),
                           "--input", str(source), "--output", str(output),
                           "--pitch", str(pitch_shift), "--f0-method", f0_method,
                           "--index-rate", str(index_rate), "--protect", str(protect_ratio),
                           "--overwrite"]
                if index:
                    command.extend(["--index", str(index)])
                await asyncio.to_thread(_run, command)
                if not output.is_file():
                    raise HTTPException(502, "RVC runtime returned no output audio.")
                _loaded_rvc.add(model.name)
                return Response(output.read_bytes(), media_type="audio/wav")
        finally:
            _active_jobs -= 1


@app.post("/infer/soulx-svc")
async def infer_soulx_svc(
    audio: UploadFile = File(...),
    reference: UploadFile = File(...),
    model_path: str = Form(default=SOULX_MODEL),
    pitch_shift: int = Form(default=0),
    x_worker_secret: Optional[str] = Header(default=None),
):
    """Run the official SoulX-Singer-SVC CLI with local, pre-staged assets."""
    _auth(x_worker_secret)
    status = _status()
    if not status["checks"]["soulx_enabled"] or not status["checks"]["soulx_ready"]:
        raise HTTPException(503, "GPU worker is not ready for SoulX-Singer-SVC inference.")
    if not -24 <= pitch_shift <= 24:
        raise HTTPException(400, "SoulX pitch shift is outside the allowed range.")
    model = _inside(model_path, SOULX_MODEL_ROOT, "model_path")
    if not model.is_file():
        raise HTTPException(503, "Required SoulX-Singer-SVC checkpoint is missing.")

    global _active_jobs
    async with _slots:
        _active_jobs += 1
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
                await asyncio.to_thread(
                    _run,
                    [SOULX_PYTHON, str(SOULX_CLI), "--device", "cuda", "--model_path", str(model),
                     "--config", str(SOULX_CONFIG), "--prompt_wav_path", str(prompt),
                     "--target_wav_path", str(source), "--prompt_f0_path", str(prompt_f0),
                     "--target_f0_path", str(target_f0), "--save_dir", str(output_dir),
                     "--auto_shift", "--pitch_shift", str(pitch_shift), "--n_steps", str(SOULX_N_STEPS), "--fp16"],
                    SOULX_ROOT,
                    {"PYTHONPATH": f"{SOULX_ROOT}:{os.environ.get('PYTHONPATH', '')}"},
                )
                output = output_dir / "generated.wav"
                if not output.is_file() or output.stat().st_size == 0:
                    raise HTTPException(502, "SoulX-Singer-SVC returned no output audio.")
                return Response(output.read_bytes(), media_type="audio/wav")
        finally:
            _active_jobs -= 1


@app.post("/infer/separate")
async def infer_separate(
    audio: UploadFile = File(...),
    engine_name: str = Form(default="demucs_htdemucs"),
    stems_mode: str = Form(default="2stems"),
    x_worker_secret: Optional[str] = Header(default=None),
):
    _auth(x_worker_secret)
    if not _status()["checks"]["demucs_ready"]:
        raise HTTPException(503, "GPU worker is not ready for Demucs inference.")
    model = engine_name.removeprefix("demucs_")
    if model != DEMUCS_NAME or stems_mode != "2stems":
        raise HTTPException(400, "Only the configured local Demucs two-stem model is enabled.")
    global _active_jobs
    async with _slots:
        _active_jobs += 1
        try:
            with tempfile.TemporaryDirectory(prefix="musickh-demucs-") as tmp:
                root = Path(tmp)
                source, out_dir = root / "input.wav", root / "out"
                await _save(audio, source)
                _validate_audio_duration(source)
                command = [sys.executable, "-m", "demucs", "--repo", str(DEMUCS_MODELS),
                           "-n", DEMUCS_NAME, "--two-stems=vocals", "--mp3",
                           "-o", str(out_dir), str(source)]
                await asyncio.to_thread(_run, command)
                vocals = next(out_dir.rglob("vocals.mp3"), None)
                instrumental = next(out_dir.rglob("no_vocals.mp3"), None)
                if instrumental is None:
                    instrumental = next(out_dir.rglob("instrumental.mp3"), None)
                if vocals is None or instrumental is None:
                    raise HTTPException(502, "Demucs runtime returned incomplete stems.")
                _loaded_demucs.add(DEMUCS_NAME)
                archive = root / "stems.zip"
                with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zf:
                    zf.write(vocals, "vocals.mp3")
                    zf.write(instrumental, "instrumental.mp3")
                return Response(
                    archive.read_bytes(),
                    media_type="application/zip",
                    headers={"Content-Disposition": 'attachment; filename="stems.zip"'},
                )
        finally:
            _active_jobs -= 1


@app.post("/infer/music")
def infer_music(x_worker_secret: Optional[str] = Header(default=None)):
    """Preserve the legacy route while keeping ACE-Step outside Song Cover."""
    _auth(x_worker_secret)
    raise HTTPException(501, "ACE-Step is not part of the Song Cover worker contract.")

