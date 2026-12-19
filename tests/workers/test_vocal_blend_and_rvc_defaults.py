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
    enhance_converted_vocal,
    measure_audio_metrics,
    measure_vocal_profile,
    mix_and_master_song,
    prepare_vocal_for_conversion,
    resolve_vocal_processing_profile,
    validate_mastered_audio,
)
from apps.workers.rvc.rvc_adapter import RVCRemoteAdapter


def _write_pcm_wav(path: Path, samples_mono: np.ndarray, sr: int = 44100) -> None:
    stereo = np.column_stack([samples_mono, samples_mono])
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def _make_vocal_signal(duration_sec: float = 2.0, sr: int = 44100) -> np.ndarray:
    t = np.linspace(0.0, duration_sec, int(sr * duration_sec), endpoint=False, dtype=np.float32)
    env = 0.5 + 0.5 * np.sin(2.0 * np.pi * 1.5 * t)
    sig = env * (
        0.28 * np.sin(2.0 * np.pi * 220.0 * t)
        + 0.14 * np.sin(2.0 * np.pi * 440.0 * t)
        + 0.08 * np.sin(2.0 * np.pi * 880.0 * t)
    )
    return sig.astype(np.float32)


def test_rvc_inference_defaults_match_steady_pitch_spec():
    sig = inspect.signature(gpu_server.infer_rvc)
    assert sig.parameters["index_rate"].default.default == 0.25
    assert sig.parameters["protect_ratio"].default.default == 0.40
    assert sig.parameters["filter_radius"].default.default == 7
    assert sig.parameters["rms_mix_rate"].default.default == 0.75
    assert sig.parameters["autotune_mode"].default.default == "off"

    adapter_sig = inspect.signature(RVCRemoteAdapter.convert)
    assert adapter_sig.parameters["index_rate"].default == 0.25
    assert adapter_sig.parameters["protect_ratio"].default == 0.40
    assert adapter_sig.parameters["filter_radius"].default == 7
    assert adapter_sig.parameters["rms_mix_rate"].default == 0.75
    assert adapter_sig.parameters["autotune_mode"].default == "off"

    prof = resolve_vocal_processing_profile(genre="khmer ballad")
    assert prof["rvc_index_rate"] == 0.12
    assert prof["rvc_protect_ratio"] == 0.48
    assert prof["rvc_filter_radius"] == 7
    assert prof["rvc_rms_mix_rate"] == 0.75


def test_measure_audio_metrics_returns_exact_telemetry():
    with tempfile.TemporaryDirectory() as tmp:
        wav_path = Path(tmp) / "tone.wav"
        _write_pcm_wav(wav_path, _make_vocal_signal(2.0))
        metrics = measure_audio_metrics(wav_path)

        assert metrics["sample_rate"] == 44100
        assert metrics["channels"] == 2
        assert abs(float(metrics["duration_sec"]) - 2.0) < 0.05
        assert -40.0 < float(metrics["integrated_lufs"]) < 0.0
        assert float(metrics["lra_lu"]) >= 0.0
        assert float(metrics["true_peak_dbtp"]) <= 0.0
        assert -40.0 < float(metrics["rms_db"]) < 0.0
        assert int(metrics["peak_clipping_count"]) == 0
        assert abs(float(metrics["dc_offset"])) < 0.01
        assert metrics["has_nan"] is False


def test_phase_locked_40_60_blend_and_low_correlation_safeguard():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        sr = 44100
        clean_sig = _make_vocal_signal(2.0, sr=sr)
        # Shift RVC signal by +12ms (~529 samples) to simulate inference latency
        shift_samples = int(round(0.012 * sr))
        rvc_sig = np.zeros_like(clean_sig)
        rvc_sig[shift_samples:] = clean_sig[:-shift_samples]

        clean_wav = root / "clean.wav"
        rvc_wav = root / "rvc.wav"
        out_wav = root / "blended.wav"
        _write_pcm_wav(clean_wav, clean_sig, sr=sr)
        _write_pcm_wav(rvc_wav, rvc_sig, sr=sr)

        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("RVC_BLEND_RATIO", None)
            # Default is now 100% pure RVC artist voice (no double-voice buzz)
            pure_path, pure_report = blend_clean_and_rvc_vocals(clean_wav, rvc_wav, out_wav)
        assert pure_path.is_file()
        assert pure_report["blended"] is False
        assert pure_report["rvc_ratio"] == 1.0

        # Explicit 40/60 blend remains phase-locked when requested
        out_blend = root / "blended_40_60.wav"
        result_path, report = blend_clean_and_rvc_vocals(clean_wav, rvc_wav, out_blend, rvc_ratio=0.60)

        assert result_path.is_file()
        assert report["blended"] is True
        assert report["rvc_ratio"] == 0.6
        assert report["clean_ratio"] == 0.4
        assert report["low_correlation_safeguard_triggered"] is False
        assert abs(float(report["lag_ms"]) - 12.0) <= 2.0
        assert float(report["correlation"]) > 0.85
        assert "clean_lufs" in report and "rvc_lufs" in report

        # Low-correlation safeguard: uncorrelated random noise must suppress clean layer
        rng = np.random.default_rng(42)
        uncorr_sig = (0.2 * rng.standard_normal(len(clean_sig))).astype(np.float32)
        uncorr_wav = root / "uncorr.wav"
        out_safe = root / "safe.wav"
        _write_pcm_wav(uncorr_wav, uncorr_sig, sr=sr)
        safe_path, safe_report = blend_clean_and_rvc_vocals(clean_wav, uncorr_wav, out_safe, rvc_ratio=0.60)
        assert safe_path.is_file()
        assert safe_report["low_correlation_safeguard_triggered"] is True
        assert float(safe_report["clean_ratio"]) <= 0.10


def test_crisp_mix_and_master_passes_post_master_validation():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        sr = 44100
        dur = 3.0
        t = np.linspace(0.0, dur, int(sr * dur), endpoint=False, dtype=np.float32)
        voc_sig = _make_vocal_signal(dur, sr=sr)
        inst_sig = (
            0.22 * np.sin(2.0 * np.pi * 65.0 * t)
            + 0.14 * np.sin(2.0 * np.pi * 261.63 * t)
            + 0.08 * np.sin(2.0 * np.pi * 329.63 * t)
            + 0.04 * np.sin(2.0 * np.pi * 10000.0 * t)
        ).astype(np.float32)

        voc_wav = root / "voc.wav"
        inst_wav = root / "inst.wav"
        out_wav = root / "master.wav"
        out_mp3 = root / "master.mp3"
        _write_pcm_wav(voc_wav, voc_sig, sr=sr)
        _write_pcm_wav(inst_wav, inst_sig, sr=sr)

        mix_and_master_song(
            voc_wav,
            inst_wav,
            out_wav,
            out_mp3,
            genre="khmer pop ballad",
            target_duration_seconds=dur,
        )
        validation = validate_mastered_audio(
            out_wav,
            target_duration_sec=dur,
            target_lufs=-14.0,
            lufs_tolerance=1.0,
            max_true_peak_dbtp=-1.0,
            max_duration_drift_ms=150.0,
        )
        assert validation["passed"] is True, validation
        assert validation["checks"]["duration_ok"] is True
        assert validation["checks"]["no_nan_or_silence"] is True
        assert validation["checks"]["no_clipping"] is True
        assert validation["checks"]["loudness_ok"] is True
        assert float(validation["metrics"]["true_peak_dbtp"]) <= -1.0


def test_per_song_vocal_measurement_octave_lock_and_belting_leveling():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        sr = 44100
        t = np.linspace(0.0, 2.0, sr * 2, endpoint=False, dtype=np.float32)

        # Female high vocal (~330 Hz) -> Male model (Sinn Sisamouth) auto-locks -12 semitones
        female_wav = root / "female_belting.wav"
        _write_pcm_wav(female_wav, (0.3 * np.sin(2.0 * np.pi * 330.0 * t)).astype(np.float32), sr=sr)
        prof_f2m = measure_vocal_profile(
            female_wav,
            voice_model_meta={"name": "Sinn Sisamouth", "capabilities_json": {"gender": "male"}},
            requested_pitch_shift=0,
        )
        assert prof_f2m["auto_pitch_applied"] is True
        assert prof_f2m["effective_pitch_shift"] == -12

        # Male low vocal (~130 Hz) -> Female model (Pen Ran) auto-locks +12 semitones
        male_wav = root / "male_low.wav"
        _write_pcm_wav(male_wav, (0.3 * np.sin(2.0 * np.pi * 130.0 * t)).astype(np.float32), sr=sr)
        prof_m2f = measure_vocal_profile(
            male_wav,
            voice_model_meta={"name": "Pen Ran", "capabilities_json": {"gender": "female"}},
            requested_pitch_shift=0,
        )
        assert prof_m2f["auto_pitch_applied"] is True
        assert prof_m2f["effective_pitch_shift"] == 12

        # Pre-RVC clean step preserves real dynamic level (no pre-compression squashing) with zero clipping
        pre_rvc_wav = root / "pre_rvc.wav"
        prepare_vocal_for_conversion(female_wav, pre_rvc_wav)
        pre_metrics = measure_audio_metrics(pre_rvc_wav)
        assert -24.0 <= float(pre_metrics["integrated_lufs"]) <= -8.0
        assert float(pre_metrics["true_peak_dbtp"]) <= -1.0

        # Post-RVC open opto-style vocal chain locks at -13 LUFS with zero clipping and full belting headroom
        post_rvc_wav = root / "post_rvc.wav"
        enhance_converted_vocal(pre_rvc_wav, post_rvc_wav, profile=resolve_vocal_processing_profile(genre="khmer ballad"))
        post_metrics = measure_audio_metrics(post_rvc_wav)
        assert -15.0 <= float(post_metrics["integrated_lufs"]) <= -11.0
        assert float(post_metrics["true_peak_dbtp"]) <= -0.9
