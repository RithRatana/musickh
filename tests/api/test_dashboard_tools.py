"""Unit & integration tests for the 10 Official Dashboard Tools backend hardening."""

from __future__ import annotations

import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np
from app.core.config import Settings
from app.main import app
from app.schemas.common import SongUpdateRequest
from apps.workers.audio.processor import probe_audio


def _write_test_wav(path: Path, duration_sec: float = 2.0, freq: float = 440.0) -> Path:
    sr = 22050
    t = np.linspace(0, duration_sec, int(sr * duration_sec), endpoint=False)
    signal = 0.4 * np.sin(2 * np.pi * freq * t)
    pcm = np.int16(np.clip(signal, -0.95, 0.95) * 32767)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return path


def test_production_blocks_mock_ai_fallback(monkeypatch):
    # Keep this unit test independent from cached Admin Vault state in the test DB.
    from app.services import integrations_vault

    monkeypatch.setattr(integrations_vault, "resolve_integration_runtime_safe", lambda *args, **kwargs: {})
    prod_mock = Settings(APP_ENV="production", AI_MOCK_MODE=True, GPU_PROVIDER="mock")
    err = prod_mock.check_ai_provider_available("ACE-Step")
    assert err is not None
    assert "production cannot run in mock mode" in err.lower()

    prod_no_url = Settings(
        APP_ENV="production",
        AI_MOCK_MODE=False,
        GPU_PROVIDER="runpod_pod",
        RUNPOD_WORKER_URL="http://localhost:8100",
    )
    err2 = prod_no_url.check_ai_provider_available("Demucs")
    assert err2 is not None
    assert "runpod_worker_url" in err2.lower()

    prod_ready = Settings(
        APP_ENV="production",
        AI_MOCK_MODE=False,
        GPU_PROVIDER="runpod_pod",
        RUNPOD_WORKER_URL="https://gpu-worker.runpod.net",
    )
    assert prod_ready.check_ai_provider_available("ACE-Step") is None
    assert prod_ready.ai_execution_mode == "remote_gpu"


def test_dev_mode_allows_explicit_mock_mode():
    dev = Settings(APP_ENV="development", AI_MOCK_MODE=True, GPU_PROVIDER="mock")
    assert dev.check_ai_provider_available("ACE-Step") is None
    assert dev.ai_execution_mode == "mock_dev"


def test_all_10_tool_api_routes_registered():
    paths = {route.path for route in app.routes}
    expected = {
        "/api/v1/jobs/music",
        "/api/v1/jobs/rvc",
        "/api/v1/jobs/separation",
        "/api/v1/jobs/batch",
        "/api/v1/jobs/{job_type}/{job_id}/cancel",
        "/api/v1/jobs/{job_type}/{job_id}/retry",
        "/api/v1/song-conversion/models",
        "/api/v1/song-conversion/jobs",
        "/api/v1/audio-dsp/enhance",
        "/api/v1/audio-dsp/effects",
        "/api/v1/audio-dsp/edit",
        "/api/v1/library/songs",
        "/api/v1/library/songs/{song_id}",
        "/api/v1/library/upload",
        "/api/v1/library/files/{file_id}/download",
    }
    missing = expected - paths
    assert not missing, f"Missing expected API routes: {missing}"


def test_song_update_request_supports_genre_and_title():
    req = SongUpdateRequest(title="Mekong Night", genre="Khmer Pop", is_favorite=True)
    assert req.title == "Mekong Night"
    assert req.genre == "Khmer Pop"
    assert req.is_favorite is True


def test_real_ffmpeg_audio_enhancement_and_trim_pipeline():
    with tempfile.TemporaryDirectory(prefix="kh_dsp_test_") as tmp:
        tmp_p = Path(tmp)
        src = _write_test_wav(tmp_p / "input.wav", duration_sec=3.0)
        enhanced = tmp_p / "enhanced.mp3"
        trimmed = tmp_p / "trimmed.wav"

        # Real FFmpeg enhancement chain (highpass + equalizer + afftdn + loudnorm)
        proc1 = subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(src), "-vn",
                "-af", "highpass=f=80,equalizer=f=3200:t=q:w=1.2:g=2.5,afftdn=nf=-35,loudnorm=I=-16:TP=-1.5:LRA=11",
                "-acodec", "libmp3lame", "-b:a", "192k", str(enhanced),
            ],
            capture_output=True,
            text=True,
            timeout=60,
        )
        assert proc1.returncode == 0
        assert enhanced.exists() and enhanced.stat().st_size > 1000
        enh_meta = probe_audio(enhanced, max_duration_seconds=60)
        assert enh_meta.duration_seconds >= 2.5

        # Real FFmpeg trim + fade + volume chain
        proc2 = subprocess.run(
            [
                "ffmpeg", "-y", "-ss", "0.50", "-t", "1.50",
                "-i", str(src), "-vn",
                "-af", "volume=1.20,afade=t=in:st=0:d=0.30,afade=t=out:st=1.20:d=0.30",
                "-acodec", "pcm_s16le", str(trimmed),
            ],
            capture_output=True,
            text=True,
            timeout=60,
        )
        assert proc2.returncode == 0
        assert trimmed.exists() and trimmed.stat().st_size > 1000
        trim_meta = probe_audio(trimmed, max_duration_seconds=60)
        assert 1.3 <= trim_meta.duration_seconds <= 1.7
