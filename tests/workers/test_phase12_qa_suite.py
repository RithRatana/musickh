"""Phase 12: Production Audio Quality Assurance & Intelligent Optimization Test Suite.

Strictly separated into:
- Category A: Unit tests
- Category B: Objective DSP tests
- Category C: Integration & reliability tests (mocked/synthetic, temp-cleanup verified)
- Category D: Live GPU inference tests (skipped unless RUN_LIVE_GPU_TESTS=1)
- Category E: Human listening evaluation (skipped unless RUN_HUMAN_LISTENING_QA=1)
"""

from __future__ import annotations

import json
import math
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import time
import unittest
import wave

import numpy as np

from apps.workers.audio.processor import (
    _normalize_wav_to_lufs,
    analyze_audio_quality,
    enhance_converted_vocal,
    mix_and_master_song,
    safe_temp_workspace,
)
from apps.workers.audio.quality_assurance import (
    build_structured_quality_report,
    check_vocal_instrumental_integration,
    evaluate_vocal_qc,
    recommend_adaptive_processing,
)


def _write_test_wav(
    path: Path,
    *,
    freq_hz: float = 220.0,
    duration_sec: float = 3.0,
    sr: int = 44100,
    channels: int = 2,
    amp: float = 0.22,
    noise_amp: float = 0.0,
    include_breath: bool = False,
    add_click: bool = False,
) -> Path:
    rng = np.random.default_rng(42)
    n = int(sr * duration_sec)
    t = np.linspace(0.0, duration_sec, n, endpoint=False, dtype=np.float64)
    env = 0.65 + 0.35 * np.maximum(0.0, np.sin(2.0 * math.pi * 1.8 * t))
    sig = amp * env * np.sin(2.0 * math.pi * freq_hz * t)
    if include_breath and n > sr:
        # Soft breath tail (-34 dBFS) in the final 0.6s
        tail_n = int(0.6 * sr)
        sig[-tail_n:] = 0.02 * rng.standard_normal(tail_n)
    if noise_amp > 0.0:
        sig = sig + noise_amp * rng.standard_normal(n)
    if add_click and n > 2000:
        # Inject sharp digital click discontinuities
        for idx in range(1000, n - 10, 4000):
            sig[idx] = 0.95
            sig[idx + 1] = -0.95
    pcm = np.clip(np.round(sig * 32767.0), -32768, 32767).astype(np.int16)
    if channels == 2:
        pcm = np.column_stack([pcm, pcm]).reshape(-1)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return path


class Phase12UnitTests(unittest.TestCase):
    """Category A: Adaptive processing & unit checks."""

    def test_source_upload_quality_analysis_flags_silent_audio(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            quiet_source = _write_test_wav(
                root / "quiet_source.wav",
                freq_hz=220.0,
                duration_sec=3.0,
                amp=0.0001,
            )
            report = analyze_audio_quality(quiet_source, is_reference=False)
            self.assertFalse(report.is_acceptable)
            self.assertIn("excessive_silence", report.warnings)
            self.assertLess(report.rms_db, -42.0)

    def test_loudness_normalizer_does_not_silently_copy_corrupt_wav(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            corrupt = root / "corrupt.wav"
            output = root / "normalized.wav"
            corrupt.write_bytes(b"not a valid wav file")
            with self.assertRaises((wave.Error, EOFError)):
                _normalize_wav_to_lufs(corrupt, output, target_lufs=-14.0)
            self.assertFalse(output.exists())

    def test_adaptive_processing_differs_across_voices_genres_and_noise(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            clean_voc = _write_test_wav(root / "clean.wav", freq_hz=260.0, amp=0.25, noise_amp=0.0)
            noisy_voc = _write_test_wav(root / "noisy.wav", freq_hz=180.0, amp=0.06, noise_amp=0.04)

            rec_male_ballad = recommend_adaptive_processing(
                vocal_path=clean_voc,
                voice_model_meta={"name": "Keo Sarath", "capabilities_json": {"gender": "male"}},
                genre="ballad",
                pitch_range_hz=(110.0, 310.0),
            )
            rec_female_rock = recommend_adaptive_processing(
                vocal_path=clean_voc,
                voice_model_meta={"name": "Pen Ran", "capabilities_json": {"gender": "female"}},
                genre="rock",
                pitch_range_hz=(220.0, 580.0),
            )
            rec_vintage = recommend_adaptive_processing(
                vocal_path=noisy_voc,
                voice_model_meta={"name": "Sinn Sisamouth", "capabilities_json": {"gender": "male"}},
                genre="vintage ballad",
                pitch_range_hz=(110.0, 290.0),
            )

            self.assertNotEqual(
                rec_male_ballad["profile"]["highpass_hz"],
                rec_female_rock["profile"]["highpass_hz"],
            )
            self.assertEqual(rec_male_ballad["profile"]["reverb_preset"], "lush_hall")
            self.assertTrue(rec_female_rock["profile"]["is_high_energy"])
            self.assertTrue(rec_vintage["profile"]["is_vintage_or_noisy"])
            self.assertTrue(rec_vintage["apply_gentle_denoise"])


class Phase12ObjectiveDspTests(unittest.TestCase):
    """Category B: Objective DSP Vocal QC, Integration & Structured QA Report tests."""

    def test_vocal_qc_preserves_breath_and_detects_clicks(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            orig = _write_test_wav(root / "orig.wav", freq_hz=240.0, include_breath=True)
            conv_good = _write_test_wav(root / "conv_good.wav", freq_hz=240.0, include_breath=True)
            conv_bad = _write_test_wav(root / "conv_bad.wav", freq_hz=240.0, add_click=True)

            qc_good = evaluate_vocal_qc(orig, conv_good)
            self.assertTrue(qc_good["breath_preserved"])
            self.assertTrue(qc_good["passed"])

            qc_bad = evaluate_vocal_qc(orig, conv_bad)
            self.assertTrue(len(qc_bad["warnings"]) > 0)

    def test_integration_and_structured_qa_report(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            src = _write_test_wav(root / "source_song.wav", freq_hz=220.0, duration_sec=3.0)
            voc = _write_test_wav(root / "vocal.wav", freq_hz=330.0, duration_sec=3.0, amp=0.22, include_breath=True)
            inst = _write_test_wav(root / "inst.wav", freq_hz=110.0, duration_sec=3.0, amp=0.16)
            out_wav = root / "final_mix.wav"
            out_mp3 = root / "final_mix.mp3"

            mix_and_master_song(voc, inst, out_wav, out_mp3, genre="pop")
            integ = check_vocal_instrumental_integration(voc, inst, out_wav, bpm=108.0)
            self.assertTrue(integ["integration_passed"])
            self.assertGreater(integ["vocal_center_focus_ratio"], 0.65)
            # Phrase-to-beat proximity is a heuristic diagnostic, never a pass/fail proof.
            self.assertGreaterEqual(integ["alignment"]["phrase_count"], 1)
            self.assertIn("phrase_beat_alignment_ratio", integ["alignment"])
            self.assertFalse(integ["synchronization_verified"])

            report = build_structured_quality_report(
                source_path=src,
                vocal_orig_path=voc,
                vocal_conv_path=voc,
                instrumental_path=inst,
                final_mix_path=out_wav,
                processing_config={"genre": "pop", "recreation_mode": "authorized_melody_recreation"},
                model_provider_used={"voice_model": "Pen Ran", "voice_engine": "rvc-v2"},
                melody_summary={"estimated_bpm": 108.0, "estimated_key": "C major", "voiced_ratio": 0.8},
            )
            for req_key in (
                "source_audio_properties",
                "processing_configuration",
                "model_provider_used",
                "bpm_key_analysis",
                "vocal_instrumental_alignment",
                "integrated_lufs",
                "true_peak_db",
                "clipping_detected",
                "noise_artifact_indicators",
                "processing_errors",
                "validation_status",
            ):
                self.assertIn(req_key, report)
            self.assertIn(report["validation_status"], ("PASS", "WARN"))
            self.assertEqual(report["validation_status"], "WARN")
            self.assertFalse(report["musical_synchronization_verified"])
            self.assertEqual(
                report["synchronization_assessment"],
                "diagnostic_only_requires_phrase_level_or_human_qa",
            )
            # DSP envelope/duration checks are not proof of musical phrase synchronization.
            self.assertIn(
                "musical_synchronization_not_verified_by_dsp_metrics",
                report["noise_artifact_indicators"]["integration_warnings"],
            )
            # Privacy check: no local temp path leaked in serialized report
            serialized = json.dumps(report)
            self.assertNotIn(str(root), serialized)


class Phase12IntegrationAndReliabilityTests(unittest.TestCase):
    """Category C: Multi-song/4-model matrix & temp-file cleanup reliability tests."""

    def test_multi_song_four_khmer_models_and_temp_cleanup(self):
        t0 = time.monotonic()
        scenarios = [
            ("Sinn Sisamouth", "male", "vintage ballad", 110.0, 0.08, 0.03),
            ("Pen Ran", "female", "pop", 330.0, 0.22, 0.0),
            ("Keo Sarath", "male", "ballad", 145.0, 0.14, 0.005),
            ("In Yeng", "male", "rock", 290.0, 0.28, 0.0),
        ]
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            for idx, (model_name, gender, genre, freq, amp, noise) in enumerate(scenarios):
                voc = _write_test_wav(root / f"v_{idx}.wav", freq_hz=freq, amp=amp, noise_amp=noise, include_breath=True)
                inst = _write_test_wav(root / f"i_{idx}.wav", freq_hz=110.0, amp=0.16)
                enh_w = root / f"enh_{idx}.wav"
                enh_m = root / f"enh_{idx}.mp3"
                enhance_converted_vocal(voc, enh_w, enh_m)
                out_w = root / f"mix_{idx}.wav"
                out_m = root / f"mix_{idx}.mp3"
                mix_and_master_song(enh_w, inst, out_w, out_m, genre=genre)
                rep = build_structured_quality_report(
                    source_path=voc,
                    vocal_orig_path=voc,
                    vocal_conv_path=enh_w,
                    instrumental_path=inst,
                    final_mix_path=out_w,
                    processing_config={"genre": genre},
                    model_provider_used={"voice_model": model_name, "gender": gender},
                    melody_summary={"estimated_bpm": 100.0, "estimated_key": "C major", "voiced_ratio": 0.75},
                )
                self.assertIn(rep["validation_status"], ("PASS", "WARN"))
                self.assertFalse(rep["clipping_detected"])

        # Verify safe_temp_workspace cleans up temporary directory
        leaked_path: Path | None = None
        with safe_temp_workspace("kh_p12_cleanup_") as tw:
            leaked_path = tw
            (tw / "probe.txt").write_text("ok", encoding="utf-8")
            self.assertTrue(tw.exists())
        self.assertIsNotNone(leaked_path)
        self.assertFalse(leaked_path.exists())
        elapsed = time.monotonic() - t0
        self.assertLess(elapsed, 30.0)


class Phase12LiveGpuTests(unittest.TestCase):
    """Category D: Live GPU/model inference tests (skipped without live GPU server)."""

    @unittest.skipUnless(os.getenv("RUN_LIVE_GPU_TESTS") == "1", "Requires live GPU server and trained Khmer models")
    def test_live_gpu_four_models_end_to_end(self):
        self.fail("Configure GPU_WORKER_URL and real Khmer test audio to execute live GPU validation.")


class Phase12HumanListeningTests(unittest.TestCase):
    """Category E: Human listening evaluation (skipped unless manual listening sign-off provided)."""

    @unittest.skipUnless(os.getenv("RUN_HUMAN_LISTENING_QA") == "1", "Requires human listening evaluation on real Khmer songs")
    def test_human_listening_signoff(self):
        self.fail("Human listening evaluation has not been executed yet.")


if __name__ == "__main__":
    unittest.main()
