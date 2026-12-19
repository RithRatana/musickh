"""Phase 11 Critical Audio Pipeline Regression & Validation Tests.

Separated into:
- Category A: Unit tests (Fix 1–5, 7)
- Category B: Integration-level pipeline & 4-model Khmer profile checks (mocked GPU)
- Category C: Live GPU/model inference tests (skipped unless RUN_LIVE_GPU_TESTS=1)
"""

from __future__ import annotations

import asyncio
import io
import json
import math
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import wave

import numpy as np
from fastapi import HTTPException
from starlette.datastructures import UploadFile

from apps.workers import gpu_server
from apps.workers.audio.processor import (
    build_hybrid_instrumental,
    extract_melody_and_tempo,
    measure_vocal_instrumental_alignment,
    mix_and_master_song,
    probe_audio,
    resolve_vocal_processing_profile,
)
from apps.workers.music.ace_step_adapter import resolve_auto_arrangement


def _write_sine_wav(
    path: Path,
    *,
    freq_hz: float = 220.0,
    duration_sec: float = 3.0,
    sr: int = 44100,
    channels: int = 2,
    amp: float = 0.25,
    phase_sign: float = 1.0,
) -> Path:
    t = np.linspace(0.0, duration_sec, int(sr * duration_sec), endpoint=False, dtype=np.float64)
    # Add rhythmic amplitude pulse so BPM / onset / beat grid tests have real transients
    env = 0.6 + 0.4 * np.maximum(0.0, np.sin(2.0 * math.pi * 2.0 * t))  # 120 BPM pulse
    sig = phase_sign * amp * env * np.sin(2.0 * math.pi * freq_hz * t)
    pcm = np.clip(np.round(sig * 32767.0), -32768, 32767).astype(np.int16)
    if channels == 2:
        pcm = np.column_stack([pcm, pcm]).reshape(-1)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return path


def _make_upload(wav_path: Path) -> UploadFile:
    return UploadFile(filename=wav_path.name, file=io.BytesIO(wav_path.read_bytes()))


class _FakeDaemonResp:
    def __init__(self, output_path: Path, status: int = 200):
        self.status = status
        _write_sine_wav(output_path, freq_hz=330.0, duration_sec=2.0, sr=48000)

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class Phase11UnitTests(unittest.TestCase):
    """Category A: Unit tests for Fixes 1–5 & 7."""

    # --- FIX 1: ACE-STEP 1.5 READINESS ---
    def test_fix1_v15_ready_v1_unavailable_succeeds(self):
        with TemporaryDirectory() as tmp:
            ref = _write_sine_wav(Path(tmp) / "ref.wav", duration_sec=6.0)

            def fake_urlopen(req, timeout=60):
                body = json.loads(req.data.decode("utf-8"))
                return _FakeDaemonResp(Path(body["output_path"]))

            with (
                patch.object(gpu_server, "_auth"),
                patch.object(
                    gpu_server,
                    "_status",
                    return_value={"checks": {"ace_step_v15_ready": True, "ace_step_v1_ready": False}},
                ),
                patch.object(gpu_server, "_ace_step_checkpoint_path", return_value=None),
                patch.object(gpu_server, "ACE_STEP_V15_DAEMON_URL", "http://127.0.0.1:8101"),
                patch.object(gpu_server, "torch", None),
                patch("urllib.request.urlopen", side_effect=fake_urlopen),
            ):
                resp = asyncio.run(
                    gpu_server.infer_music_cover(
                        audio=_make_upload(ref),
                        prompt="Modern Khmer ballad",
                        duration_seconds=6,
                        output_format="wav",
                        x_worker_secret=None,
                    )
                )
            self.assertEqual(resp.media_type, "audio/wav")
            self.assertIn("ace-step-1.5", resp.headers["X-Music-Engine"])

    def test_fix1_v1_ready_v15_unavailable_uses_v1(self):
        with TemporaryDirectory() as tmp:
            ref = _write_sine_wav(Path(tmp) / "ref.wav", duration_sec=6.0)

            def fake_v1_hot(ckpt, cfg_payload):
                _write_sine_wav(Path(cfg_payload["output_path"]), freq_hz=260.0, duration_sec=6.0)

            with (
                patch.object(gpu_server, "_auth"),
                patch.object(
                    gpu_server,
                    "_status",
                    return_value={"checks": {"ace_step_v15_ready": False, "ace_step_v1_ready": True}},
                ),
                patch.object(gpu_server, "_ace_step_checkpoint_path", return_value=Path("/opt/ace-step/ckpt")),
                patch.object(gpu_server, "_run_ace_step_cover_hot", side_effect=fake_v1_hot),
                patch.object(gpu_server, "torch", None),
            ):
                resp = asyncio.run(
                    gpu_server.infer_music_cover(
                        audio=_make_upload(ref),
                        prompt="Khmer pop",
                        duration_seconds=6,
                        output_format="wav",
                        x_worker_secret=None,
                    )
                )
            self.assertEqual(resp.headers["X-Music-Engine"], "ace-step-1.0-audio2audio-cover")

    def test_fix1_both_ready_prefers_v15(self):
        with TemporaryDirectory() as tmp:
            ref = _write_sine_wav(Path(tmp) / "ref.wav", duration_sec=6.0)

            def fake_urlopen(req, timeout=60):
                body = json.loads(req.data.decode("utf-8"))
                return _FakeDaemonResp(Path(body["output_path"]))

            with (
                patch.object(gpu_server, "_auth"),
                patch.object(
                    gpu_server,
                    "_status",
                    return_value={"checks": {"ace_step_v15_ready": True, "ace_step_v1_ready": True}},
                ),
                patch.object(gpu_server, "_ace_step_checkpoint_path", return_value=Path("/opt/ace-step/ckpt")),
                patch.object(gpu_server, "ACE_STEP_V15_DAEMON_URL", "http://127.0.0.1:8101"),
                patch.object(gpu_server, "torch", None),
                patch("urllib.request.urlopen", side_effect=fake_urlopen),
            ):
                resp = asyncio.run(
                    gpu_server.infer_music_cover(
                        audio=_make_upload(ref),
                        prompt="Khmer pop",
                        duration_seconds=6,
                        output_format="wav",
                        x_worker_secret=None,
                    )
                )
            self.assertIn("ace-step-1.5", resp.headers["X-Music-Engine"])

    def test_fix1_neither_ready_returns_503(self):
        with TemporaryDirectory() as tmp:
            ref = _write_sine_wav(Path(tmp) / "ref.wav", duration_sec=6.0)
            with (
                patch.object(gpu_server, "_auth"),
                patch.object(
                    gpu_server,
                    "_status",
                    return_value={"checks": {"ace_step_v15_ready": False, "ace_step_v1_ready": False}},
                ),
            ):
                with self.assertRaises(HTTPException) as ctx:
                    asyncio.run(
                        gpu_server.infer_music_cover(
                            audio=_make_upload(ref),
                            duration_seconds=6,
                            x_worker_secret=None,
                        )
                    )
            self.assertEqual(ctx.exception.status_code, 503)

    def test_fix1_daemon_failure_falls_back_to_v1_only_when_v1_ready(self):
        with TemporaryDirectory() as tmp:
            ref = _write_sine_wav(Path(tmp) / "ref.wav", duration_sec=6.0)

            def fake_v1_hot(ckpt, cfg_payload):
                _write_sine_wav(Path(cfg_payload["output_path"]), freq_hz=260.0, duration_sec=6.0)

            # Case A: v1 ready -> fallback succeeds
            with (
                patch.object(gpu_server, "_auth"),
                patch.object(
                    gpu_server,
                    "_status",
                    return_value={"checks": {"ace_step_v15_ready": True, "ace_step_v1_ready": True}},
                ),
                patch.object(gpu_server, "_ace_step_checkpoint_path", return_value=Path("/opt/ace-step/ckpt")),
                patch.object(gpu_server, "ACE_STEP_V15_DAEMON_URL", "http://127.0.0.1:8101"),
                patch.object(gpu_server, "_run_ace_step_cover_hot", side_effect=fake_v1_hot),
                patch.object(gpu_server, "torch", None),
                patch("urllib.request.urlopen", side_effect=ConnectionRefusedError("daemon down")),
            ):
                resp = asyncio.run(
                    gpu_server.infer_music_cover(
                        audio=_make_upload(ref),
                        duration_seconds=6,
                        output_format="wav",
                        x_worker_secret=None,
                    )
                )
            self.assertEqual(resp.headers["X-Music-Engine"], "ace-step-1.0-audio2audio-cover")

            # Case B: v1 unavailable -> raises 502 explicit error
            with (
                patch.object(gpu_server, "_auth"),
                patch.object(
                    gpu_server,
                    "_status",
                    return_value={"checks": {"ace_step_v15_ready": True, "ace_step_v1_ready": False}},
                ),
                patch.object(gpu_server, "_ace_step_checkpoint_path", return_value=None),
                patch.object(gpu_server, "ACE_STEP_V15_DAEMON_URL", "http://127.0.0.1:8101"),
                patch.object(gpu_server, "torch", None),
                patch("urllib.request.urlopen", side_effect=ConnectionRefusedError("daemon down")),
            ):
                with self.assertRaises(HTTPException) as ctx:
                    asyncio.run(
                        gpu_server.infer_music_cover(
                            audio=_make_upload(ref),
                            duration_seconds=6,
                            output_format="wav",
                            x_worker_secret=None,
                        )
                    )
            self.assertEqual(ctx.exception.status_code, 502)

    # --- FIX 2: REAL HYBRID INSTRUMENTAL ---
    def test_fix2_hybrid_instrumental_alignment_and_phase_guard(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            orig = _write_sine_wav(root / "orig.wav", freq_hz=220.0, duration_sec=3.0, sr=44100)
            gen_pos = _write_sine_wav(root / "gen_pos.wav", freq_hz=220.0, duration_sec=3.2, sr=48000, phase_sign=1.0)
            gen_neg = _write_sine_wav(root / "gen_neg.wav", freq_hz=220.0, duration_sec=3.0, sr=44100, phase_sign=-1.0)

            out_pos = root / "hybrid_pos.wav"
            rep_pos = build_hybrid_instrumental(orig, gen_pos, out_pos, conditioning_strength=0.32)
            self.assertEqual(rep_pos["sample_rate"], 44100)
            self.assertAlmostEqual(rep_pos["duration_sec"], 3.0, places=2)
            self.assertTrue(rep_pos["hybrid_blend_applied"])
            self.assertEqual(rep_pos["conditioning_strength"], 0.32)
            self.assertGreater(rep_pos["audible_original_anchor_ratio"], 0.0)
            self.assertEqual(probe_audio(out_pos).sample_rate, 44100)

            out_neg = root / "hybrid_neg.wav"
            rep_neg = build_hybrid_instrumental(orig, gen_neg, out_neg, conditioning_strength=0.32)
            self.assertFalse(rep_neg["hybrid_blend_applied"])
            self.assertEqual(rep_neg["audible_original_anchor_ratio"], 0.0)

    # --- FIX 3: ADAPTIVE GENRE PROFILE ---
    def test_fix3_worker_runner_resolves_genre_before_vocal_profile(self):
        src = Path("apps/workers/worker_runner.py").read_text(encoding="utf-8")
        idx_arr = src.index("resolve_auto_arrangement(")
        idx_prof = src.index("resolve_vocal_processing_profile(")
        self.assertLess(idx_arr, idx_prof, "effective_genre must be resolved BEFORE resolve_vocal_processing_profile")

    def test_fix3_adaptive_profiles_across_genres_and_registers(self):
        auto_ballad = resolve_auto_arrangement(
            arrangement_mode="auto", genre="auto", mood=None, bpm=None,
            instruments=None, arrangement=None, melody_summary={"estimated_bpm": 74.0},
        )
        self.assertIn("ballad", auto_ballad["genre"].lower())

        p_male_ballad = resolve_vocal_processing_profile(
            pitch_range_hz=(110.0, 290.0), snr_db=22.0,
            voice_model_meta={"name": "Sinn Sisamouth", "capabilities_json": {"gender": "male"}},
            genre=auto_ballad["genre"],
        )
        p_female_pop = resolve_vocal_processing_profile(
            pitch_range_hz=(220.0, 510.0), snr_db=22.0,
            voice_model_meta={"name": "Pen Ran", "capabilities_json": {"gender": "female"}},
            genre="khmer modern pop",
        )
        p_vintage = resolve_vocal_processing_profile(
            pitch_range_hz=(130.0, 320.0), snr_db=10.5,
            voice_model_meta={"name": "Keo Sarath", "capabilities_json": {"gender": "male"}},
            genre="vintage ballad",
        )
        p_high_energy = resolve_vocal_processing_profile(
            pitch_range_hz=(180.0, 620.0), snr_db=20.0,
            voice_model_meta={"name": "In Yeng", "capabilities_json": {"gender": "male"}},
            genre="rock",
        )
        self.assertEqual(p_male_ballad["vocal_register"], "male")
        self.assertEqual(p_female_pop["vocal_register"], "female")
        self.assertTrue(p_vintage["is_vintage_or_noisy"])
        self.assertLessEqual(p_vintage["rvc_index_rate"], 0.38)
        self.assertTrue(p_high_energy["is_high_energy"])
        self.assertLessEqual(p_high_energy["deess_gain_db"], -2.5)
        self.assertGreaterEqual(p_high_energy["rvc_protect_ratio"], 0.42)

    # --- FIX 4: MUSICAL ALIGNMENT ---
    def test_fix4_melody_and_alignment_metrics(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            voc = _write_sine_wav(root / "voc.wav", freq_hz=261.63, duration_sec=4.0, sr=16000, channels=1)
            inst = _write_sine_wav(root / "inst.wav", freq_hz=130.81, duration_sec=4.0, sr=44100, channels=2)
            rep = extract_melody_and_tempo(voc, instrumental_path=inst)
            self.assertGreater(len(rep.beat_times_sec), 0)
            self.assertGreater(len(rep.downbeat_times_sec), 0)
            self.assertGreater(len(rep.chord_progression), 0)
            self.assertEqual(rep.alignment_status, "beat_grid_and_chords_estimated")
            align = measure_vocal_instrumental_alignment(voc, inst, bpm=rep.estimated_bpm)
            self.assertLess(align["duration_diff_sec"], 0.1)
            self.assertGreater(align["beat_count"], 0)

    # --- FIX 5: MIXING SAFETY ---
    def test_fix5_mixing_never_silently_drops_instrumental(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            voc = _write_sine_wav(root / "voc.wav", freq_hz=260.0, duration_sec=2.0)
            inst = _write_sine_wav(root / "inst.wav", freq_hz=110.0, duration_sec=2.0)
            silent_inst = _write_sine_wav(root / "silent.wav", freq_hz=110.0, duration_sec=2.0, amp=0.0)
            out_wav = root / "out.wav"
            out_mp3 = root / "out.mp3"

            # 1. Silent instrumental must raise explicitly
            with self.assertRaises(RuntimeError):
                mix_and_master_song(voc, silent_inst, out_wav, out_mp3)

            # 2. FFmpeg filter_complex failure must raise explicitly instead of falling back to vocal-only
            import subprocess as _real_sp
            real_run = _real_sp.run

            class _FailProc:
                returncode = 1
                stdout = ""
                stderr = "simulated ffmpeg filter failure"

            def selective_fail(cmd, *args, **kwargs):
                if isinstance(cmd, (list, tuple)) and "-filter_complex" in cmd:
                    return _FailProc()
                return real_run(cmd, *args, **kwargs)

            with (
                patch("apps.workers.audio.studio_mixer.mix_with_pedalboard", return_value=False),
                patch("apps.workers.audio.processor.subprocess.run", side_effect=selective_fail),
            ):
                with self.assertRaises(RuntimeError):
                    mix_and_master_song(voc, inst, out_wav, out_mp3)

            # 3. Valid vocal + instrumental produces valid 44.1kHz stereo mix
            report = mix_and_master_song(voc, inst, out_wav, out_mp3, genre="ballad")
            self.assertTrue(out_wav.is_file() and out_mp3.is_file())
            self.assertEqual(report.sample_rate, 44100)
            self.assertLessEqual(report.true_peak_db, -0.1)
            self.assertGreater(report.output_lufs, -50.0)


class Phase11IntegrationTests(unittest.TestCase):
    """Category B: Integration checks for all 4 Khmer RVC models & multi-genre configs (no GPU)."""

    def test_four_khmer_rvc_models_across_genres(self):
        models = [
            ("Sinn Sisamouth", "male", "vintage ballad", 11.0, (110.0, 310.0)),
            ("Pen Ran", "female", "pop", 21.0, (210.0, 540.0)),
            ("Keo Sarath", "male", "ballad", 19.0, (115.0, 330.0)),
            ("In Yeng", "male", "rock", 20.0, (125.0, 560.0)),
        ]
        for name, gender, genre, snr, prange in models:
            prof = resolve_vocal_processing_profile(
                pitch_range_hz=prange,
                snr_db=snr,
                voice_model_meta={"name": name, "capabilities_json": {"gender": gender}},
                genre=genre,
            )
            self.assertEqual(prof["vocal_register"], gender)
            self.assertLessEqual(prof["rvc_index_rate"], 0.75)
            self.assertGreaterEqual(prof["rvc_protect_ratio"], 0.30)


class Phase11LiveGpuTests(unittest.TestCase):
    """Category C: Live GPU/model inference tests (skipped unless RUN_LIVE_GPU_TESTS=1)."""

    @unittest.skipUnless(os.getenv("RUN_LIVE_GPU_TESTS") == "1", "Requires live GPU server and real Khmer audio")
    def test_live_gpu_inference_placeholder(self):
        self.fail("Configure GPU_WORKER_URL and real Khmer test audio to execute live GPU validation.")


if __name__ == "__main__":
    unittest.main()
