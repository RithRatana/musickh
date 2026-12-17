import tempfile
import unittest
import wave
from pathlib import Path

import numpy as np

from apps.workers.audio.processor import analyze_percussion_presence


class PercussionDetectionTests(unittest.TestCase):
    def _write_wav(self, path: Path, samples: np.ndarray, sr: int = 44100) -> None:
        pcm = np.clip(samples * 32767.0, -32768.0, 32767.0).astype("<i2")
        with wave.open(str(path), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            wf.writeframes(pcm.tobytes())

    def test_percussive_render_and_drumless_ambient(self):
        sr = 44100
        dur = 4.0
        t = np.arange(int(sr * dur)) / sr
        rng = np.random.default_rng(123)
        ambient = 0.08 * np.sin(2 * np.pi * 220 * t) + 0.025 * rng.normal(size=len(t))
        drums = np.zeros_like(t)
        for onset in np.arange(0.25, dur, 0.5):
            phase = t - onset
            mask = (phase >= 0) & (phase < 0.08)
            drums[mask] += (
                rng.uniform(-1, 1, int(np.count_nonzero(mask)))
                * np.exp(-35 * phase[mask])
            )

        with tempfile.TemporaryDirectory() as td:
            ambient_path = Path(td) / "ambient.wav"
            drums_path = Path(td) / "drums.wav"
            self._write_wav(ambient_path, ambient)
            self._write_wav(drums_path, ambient + drums)

            ambient_qa = analyze_percussion_presence(ambient_path)
            drums_qa = analyze_percussion_presence(drums_path)

        self.assertFalse(ambient_qa["percussion_detected"])
        self.assertTrue(drums_qa["percussion_detected"])


if __name__ == "__main__":
    unittest.main()
