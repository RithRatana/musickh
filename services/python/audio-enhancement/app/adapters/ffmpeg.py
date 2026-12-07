"""Safe async FFmpeg execution primitives shared by CPU services."""
from __future__ import annotations

import asyncio
import os
import shutil
from pathlib import Path
from typing import Sequence


def resolve_input(uri: str) -> Path:
    if uri.startswith("s3://"):
        raise RuntimeError("S3/R2 input requires object-storage credentials and is not configured on this host.")
    if uri.startswith("file://"):
        uri = uri[7:]
    path = Path(uri).expanduser().resolve()
    allowed_root = Path(os.getenv("AUDIO_INPUT_ROOT", "/")).resolve()
    if not path.exists() or not path.is_file():
        raise FileNotFoundError("Input audio file was not found.")
    if allowed_root != Path("/") and allowed_root not in path.parents and path != allowed_root:
        raise PermissionError("Input audio path is outside AUDIO_INPUT_ROOT.")
    return path


async def run_ffmpeg(command: Sequence[str], semaphore: asyncio.Semaphore, timeout: int) -> tuple[str, str]:
    if shutil.which("ffmpeg") is None:
        raise RuntimeError("FFmpeg is not installed on this host.")
    async with semaphore:
        proc = await asyncio.create_subprocess_exec(*command, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
        try:
            stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=timeout)
        except asyncio.TimeoutError:
            proc.kill()
            await proc.wait()
            raise RuntimeError("FFmpeg job timed out.")
        if proc.returncode != 0:
            raise RuntimeError((stderr.decode(errors="replace") or stdout.decode(errors="replace"))[-500:])
        return stdout.decode(errors="replace"), stderr.decode(errors="replace")
