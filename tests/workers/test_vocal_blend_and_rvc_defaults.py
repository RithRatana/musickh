import inspect
import os
import tempfile
import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np

from apps.workers import gpu_server
from apps.workers.audio.processor import (
    blend_clean_and_rvc_vocals,
    resolve_vocal_processing_profile,
)


def _write_sine_wav(path: Path, duration_sec: float = 1.0, freq_hz: float = 220.0, sr: int = 44100) -> None:
    t = np.linspace(0.0, duration_sec, int(sr * duration_sec), endpoint=False, dtype=np.float32)
    wave_mono = (0.35 * np.sin(2.0 * np.pi * freq_hz * t)).astype(np.float32)
    stereo = np.column_stack([wave_mono, wave_mono])
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def test_rvc_inference_defaults_match_clean_ballad_spec():
    sig = inspect.signature(gpu_server.infer_rvc)
    assert sig.parameters["index_rate"].default.default == 0.45
    assert sig.parameters["protect_ratio"].default.default == 0.45
    assert sig.parameters["filter_radius"].default.default == 3
    assert sig.parameters["rms_mix_rate"].default.default == 0.25

    prof = resolve_vocal_processing_profile(genre="khmer ballad")
    assert prof["rvc_index_rate"] == 0.45
    assert prof["rvc_protect_ratio"] == 0.45
    assert prof["rvc_filter_radius"] == 3
    assert prof["rvc_rms_mix_rate"] == 0.25


def test_blend_clean_and_rvc_vocals_default_40_60_and_mismatch_fallback():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        clean_wav = root / "clean.wav"
        rvc_wav = root / "rvc.wav"
        out_wav = root / "blended.wav"
        _write_sine_wav(clean_wav, duration_sec=1.2, freq_hz=220.0)
        _write_sine_wav(rvc_wav, duration_sec=1.2, freq_hz=330.0)

        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("RVC_BLEND_RATIO", None)
            result_path, report = blend_clean_and_rvc_vocals(clean_wav, rvc_wav, out_wav)

        assert result_path.is_file()
        assert result_path.stat().st_size > 0
        assert report["blended"] is True
        assert report["rvc_ratio"] == 0.6
        assert report["clean_ratio"] == 0.4

        # Mismatched duration > 1.5s falls back safely to 100% RVC
        short_rvc = root / "short_rvc.wav"
        out_fallback = root / "fallback.wav"
        _write_sine_wav(short_rvc, duration_sec=3.5, freq_hz=330.0)
        fb_path, fb_report = blend_clean_and_rvc_vocals(clean_wav, short_rvc, out_fallback)
        assert fb_path.is_file()
        assert fb_report["blended"] is False
        assert fb_report["reason"] == "duration_mismatch"
