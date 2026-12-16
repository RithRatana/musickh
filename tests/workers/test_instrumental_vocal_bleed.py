"""Regression tests for instrumental vocal-bleed diagnostics."""

from __future__ import annotations

import math
import sys
import unittest
import wave
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(ROOT_DIR / "apps" / "api"))

from apps.workers.audio.processor import detect_possible_vocal_bleed


def _write_wav(path: Path, signal: np.ndarray, sample_rate: int = 16000) -> Path:
    pcm = np.clip(np.round(signal * 32767.0), -32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm.tobytes())
    return path


class InstrumentalVocalBleedTests(unittest.TestCase):
    def test_identical_vocal_reference_in_backing_is_flagged(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            sr = 16000
            t = np.arange(sr * 4, dtype=np.float64) / sr
            # Harmonic, slowly modulated voice-like synthetic reference.
            fundamental = 220.0 * (1.0 + 0.015 * np.sin(2.0 * math.pi * 5.0 * t))
            phase = 2.0 * math.pi * np.cumsum(fundamental) / sr
            envelope = 0.5 + 0.25 * np.sin(2.0 * math.pi * 1.3 * t)
            vocal = envelope * (
                0.55 * np.sin(phase)
                + 0.25 * np.sin(2.0 * phase)
                + 0.12 * np.sin(3.0 * phase)
                + 0.08 * np.sin(4.0 * phase)
            )
            ref = _write_wav(root / "vocal.wav", vocal)
            leaked = _write_wav(root / "backing_with_leak.wav", vocal)

            report = detect_possible_vocal_bleed(ref, leaked)

            self.assertTrue(report["possible_vocal_bleed"])
            self.assertEqual(report["status"], "possible_vocal_bleed")
            self.assertGreaterEqual(report["pitch_match_ratio"], 0.65)

    def test_different_instrumental_timbre_is_not_flagged_by_pitch_alone(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            sr = 16000
            t = np.arange(sr * 4, dtype=np.float64) / sr
            fundamental = 220.0 * (1.0 + 0.015 * np.sin(2.0 * math.pi * 5.0 * t))
            phase = 2.0 * math.pi * np.cumsum(fundamental) / sr
            envelope = 0.5 + 0.25 * np.sin(2.0 * math.pi * 1.3 * t)
            vocal = envelope * (
                0.55 * np.sin(phase)
                + 0.25 * np.sin(2.0 * phase)
                + 0.12 * np.sin(3.0 * phase)
                + 0.08 * np.sin(4.0 * phase)
            )
            # Same fundamental contour, but a spectrally sparse sine lead.
            instrument = 0.45 * np.sin(phase)
            ref = _write_wav(root / "vocal.wav", vocal)
            backing = _write_wav(root / "instrumental.wav", instrument)

            report = detect_possible_vocal_bleed(ref, backing)

            self.assertFalse(report["possible_vocal_bleed"])
            self.assertEqual(report["status"], "not_detected")

