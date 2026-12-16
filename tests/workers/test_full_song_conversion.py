"""End-to-end tests for Full-Song Singing Voice Conversion audio pipeline, quality checks, mixing & ZIP stems."""

from __future__ import annotations

import math
import sys
import unittest
from unittest.mock import patch
from types import SimpleNamespace
import wave
import zipfile
from pathlib import Path

import numpy as np

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(ROOT_DIR / "apps" / "api"))

from apps.workers.audio.processor import (
    analyze_audio_quality,
    build_hybrid_instrumental,
    extract_waveform_peaks,
    mix_and_normalize_song,
    normalize_audio_to_wav,
    package_stems_zip,
    probe_audio,
    safe_temp_workspace,
)
from apps.workers.rvc.rvc_adapter import MockRVCAdapter
from apps.workers.separation.demucs_adapter import MockSeparationAdapter


def _write_test_wav(path: Path, duration_sec: float = 3.0, freq: float = 440.0, amp: float = 0.4, sr: int = 44100) -> Path:
    n_samples = int(sr * duration_sec)
    t = np.linspace(0, duration_sec, n_samples, endpoint=False)
    signal = (amp * np.sin(2 * math.pi * freq * t) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(signal.tobytes())
    return path


class FullSongConversionPipelineTests(unittest.TestCase):
    def test_audio_quality_detects_silence_and_short_reference(self):
        with safe_temp_workspace("test_qual_") as tmp:
            silent_wav = _write_test_wav(tmp / "silent.wav", duration_sec=2.0, amp=0.0)
            q_silent = analyze_audio_quality(silent_wav, is_reference=True, min_reference_seconds=15.0)
            self.assertFalse(q_silent.is_acceptable)
            self.assertIn("excessive_silence", q_silent.warnings)
            self.assertIn("reference_too_short", q_silent.warnings)

            clean_wav = _write_test_wav(tmp / "clean.wav", duration_sec=2.5, freq=330.0, amp=0.5)
            q_clean = analyze_audio_quality(clean_wav, is_reference=False)
            self.assertTrue(q_clean.is_acceptable)
            self.assertEqual(q_clean.warnings, [])

    def test_full_song_separation_conversion_mix_and_stems_zip(self):
        with safe_temp_workspace("test_fullsong_") as tmp:
            source_wav = _write_test_wav(tmp / "song.wav", duration_sec=3.0, freq=440.0, amp=0.45)
            ref_wav = _write_test_wav(tmp / "ref.wav", duration_sec=2.0, freq=261.63, amp=0.45)

            meta = probe_audio(source_wav)
            self.assertGreaterEqual(meta.duration_seconds, 2.9)

            norm_wav = normalize_audio_to_wav(source_wav, tmp / "norm.wav")
            self.assertTrue(norm_wav.exists())

            sep_res = MockSeparationAdapter().separate(norm_wav, "demucs_htdemucs", "2stems", tmp)
            self.assertTrue(sep_res.vocals_path.exists())
            self.assertTrue(sep_res.instrumental_path.exists())

            conv_res = MockRVCAdapter().convert(
                source_path=sep_res.vocals_path,
                model_path="/models/authorized.pth",
                index_path=None,
                pitch_shift=2,
                index_rate=0.75,
                protect_ratio=0.33,
                f0_method="rmvpe",
                output_dir=tmp,
                reference_path=ref_wav,
            )
            self.assertTrue(conv_res.output_path.exists())

            mixed_mp3 = mix_and_normalize_song(conv_res.output_path, sep_res.instrumental_path, tmp / "mixed.mp3")
            self.assertTrue(mixed_mp3.exists())
            self.assertGreater(mixed_mp3.stat().st_size, 1000)

            mixed_meta = probe_audio(mixed_mp3)
            self.assertAlmostEqual(mixed_meta.duration_seconds, meta.duration_seconds, delta=0.6)

            peaks = extract_waveform_peaks(mixed_mp3, num_bars=32)
            self.assertEqual(len(peaks), 32)

            zip_path = package_stems_zip(
                {
                    "final_mixed_song.mp3": mixed_mp3,
                    "converted_vocals.mp3": conv_res.output_path,
                    "original_vocals.mp3": sep_res.vocals_path,
                    "original_instrumental.mp3": sep_res.instrumental_path,
                },
                tmp / "stems.zip",
            )
            self.assertTrue(zip_path.exists())
            with zipfile.ZipFile(zip_path, "r") as zf:
                names = set(zf.namelist())
                self.assertEqual(
                    names,
                    {"final_mixed_song.mp3", "converted_vocals.mp3", "original_vocals.mp3", "original_instrumental.mp3"},
                )

    def test_mix_failure_never_falls_back_to_vocal_only(self):
        with safe_temp_workspace("test_mix_fail_closed_") as tmp:
            vocal = _write_test_wav(tmp / "vocal.wav", duration_sec=2.0, freq=330.0)
            instrumental = _write_test_wav(tmp / "instrumental.wav", duration_sec=2.0, freq=110.0)
            output = tmp / "failed_mix.mp3"

            def fail_mix(cmd, *args, **kwargs):
                if isinstance(cmd, (list, tuple)) and "-filter_complex" in cmd:
                    return SimpleNamespace(returncode=1, stderr="simulated mix failure")
                raise AssertionError("A vocal-only fallback must never be attempted")

            with patch("apps.workers.audio.processor.subprocess.run", side_effect=fail_mix):
                with self.assertRaisesRegex(RuntimeError, "mixing failed"):
                    mix_and_normalize_song(vocal, instrumental, output)

            self.assertFalse(output.exists())

    def test_mix_requires_both_stems(self):
        with safe_temp_workspace("test_mix_missing_stem_") as tmp:
            vocal = _write_test_wav(tmp / "vocal.wav", duration_sec=2.0)
            with self.assertRaisesRegex(FileNotFoundError, "Instrumental stem"):
                mix_and_normalize_song(vocal, tmp / "missing_instrumental.wav", tmp / "out.mp3")

    def test_hybrid_report_does_not_claim_musical_identity_from_band_blend(self):
        with safe_temp_workspace("test_hybrid_identity_") as tmp:
            original = _write_test_wav(tmp / "original.wav", duration_sec=3.0, freq=220.0)
            generated = _write_test_wav(tmp / "generated.wav", duration_sec=3.0, freq=330.0)
            output = tmp / "hybrid.wav"

            report = build_hybrid_instrumental(original, generated, output)

            self.assertTrue(output.is_file())
            self.assertGreater(output.stat().st_size, 1000)
            self.assertFalse(report["musical_identity_verified"])
            self.assertEqual(report["hybrid_method"], "band_limited_audio_blend_not_melody_identity")

    def test_song_conversion_request_schema_and_routes_registered(self):
        from app.main import app

        paths = {route.path for route in app.routes}
        self.assertIn("/api/v1/song-conversion/models", paths)
        self.assertIn("/api/v1/song-conversion/analyze-upload", paths)
        self.assertIn("/api/v1/song-conversion/jobs", paths)
        self.assertIn("/api/v1/song-conversion/jobs/{job_id}/cancel", paths)
        self.assertIn("/api/v1/song-conversion/jobs/{job_id}/retry", paths)
        self.assertIn("/api/v1/song-conversion/abuse-report", paths)
        self.assertIn("/api/v1/audio-dsp/enhance", paths)
        self.assertIn("/api/v1/audio-dsp/effects", paths)
        self.assertIn("/api/v1/audio-dsp/edit", paths)


if __name__ == "__main__":
    unittest.main()
