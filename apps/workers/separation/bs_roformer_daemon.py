"""Persistent hot-VRAM BS-RoFormer vocal separation daemon (eliminates 12-15s cold load per song).

Run inside `/opt/bs-roformer-venv`:
    uvicorn bs_roformer_daemon:app --host 127.0.0.1 --port 8102
"""
from __future__ import annotations

import os
import threading
import time
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

MODEL_NAME = os.getenv("BS_ROFORMER_MODEL", "model_bs_roformer_ep_317_sdr_12.9755.ckpt").strip()
MODEL_DIR = os.getenv("BS_ROFORMER_MODEL_DIR", "/opt/bs-roformer-models").strip()

app = FastAPI(title="MusicKH Hot BS-RoFormer Daemon", version="1.0.0")

_LOCK = threading.Lock()
_SEPARATOR: Any = None
_READY = False
_INIT_ERROR: Optional[str] = None


class SeparateRequest(BaseModel):
    input_path: str
    output_dir: str


@app.on_event("startup")
def _startup_load() -> None:
    global _SEPARATOR, _READY, _INIT_ERROR
    try:
        from audio_separator.separator import Separator

        overlap = int(os.getenv("BS_ROFORMER_OVERLAP", "4"))
        sep_kwargs = {
            "model_file_dir": MODEL_DIR,
            "output_format": "WAV",
            "use_autocast": True,
            "sample_rate": 44100,
            "normalization_threshold": 0.95,
            "mdxc_params": {"segment_size": 256, "overlap": overlap, "batch_size": 1},
        }
        try:
            sep = Separator(**sep_kwargs)
        except TypeError:
            sep = Separator(
                model_file_dir=MODEL_DIR,
                output_format="WAV",
                use_autocast=True,
            )
        sep.load_model(MODEL_NAME)
        _SEPARATOR = sep
        _READY = True
    except Exception as exc:
        _INIT_ERROR = f"{type(exc).__name__}: {exc}"
        _READY = False


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok" if _READY else "degraded",
        "ready": _READY,
        "model": MODEL_NAME,
        "error": _INIT_ERROR,
    }


@app.post("/separate")
def separate(req: SeparateRequest) -> dict[str, Any]:
    if not _READY or _SEPARATOR is None:
        raise HTTPException(503, f"BS-RoFormer daemon not ready: {_INIT_ERROR or 'initializing'}")
    src = Path(req.input_path).resolve()
    out_dir = Path(req.output_dir).resolve()
    if not src.is_file():
        raise HTTPException(400, f"Source audio not found: {src}")
    out_dir.mkdir(parents=True, exist_ok=True)
    t0 = time.monotonic()
    with _LOCK:
        _SEPARATOR.output_dir = str(out_dir)
        if getattr(_SEPARATOR, "model_instance", None) is not None:
            _SEPARATOR.model_instance.output_dir = str(out_dir)
        outputs = _SEPARATOR.separate(str(src))
        # Ensure all returned files reside inside out_dir
        import shutil
        final_outputs: list[str] = []
        for p_str in outputs:
            p = Path(p_str)
            if not p.is_absolute():
                p = (out_dir / p.name) if (out_dir / p.name).is_file() else (Path.cwd() / p)
            if p.is_file() and p.parent.resolve() != out_dir:
                dst = out_dir / p.name
                shutil.move(str(p), str(dst))
                p = dst
            final_outputs.append(str(p))
    elapsed = round(time.monotonic() - t0, 3)
    return {"ok": True, "outputs": final_outputs, "elapsed_sec": elapsed}
