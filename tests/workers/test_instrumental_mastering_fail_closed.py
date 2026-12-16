"""Regression tests for fail-closed instrumental mastering."""

from __future__ import annotations

import math
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np

from apps.workers.audio.processor import master_instrumental_track


class InstrumentalMasteringFailClosedTests(unittest.TestCase):
    def test_loudness_mastering_failure_does_not_emit_fake_success_report(self):
        with tempfile.TemporaryDirectory(prefix="kh_inst_master_test_") as tmp:
            root = Path(tmp)
            source = root / "instrumental.wav"
            output = root / "mastered.wav"

            sr = 44100
            t = np.arange(sr * 2, dtype=np.float64) / sr
            signal = 0.2 * np.sin(2.0 * math.pi * 220.0 * t)
            stereo = np.column_stack((signal, signal))
            pcm = np.int16(np.clip(stereo, -1.0, 1.0) * 32767.0)
            with wave.open(str(source), "wb") as wf:
                wf.setnchannels(2)
                wf.setsampwidth(2)
                wf.setframerate(sr)
                wf.writeframes(pcm.tobytes())

            with patch(
                "apps.workers.audio.processor.master_audio_with_pyloudnorm",
                side_effect=RuntimeError("simulated loudness engine failure"),
            ):
                with self.assertRaisesRegex(RuntimeError, "loudness mastering failed"):
                    master_instrumental_track(source, output)

            self.assertFalse(output.exists(), "A failed mastering pass must not leave a fake mastered WAV.")


if __name__ == "__main__":
    unittest.main()
