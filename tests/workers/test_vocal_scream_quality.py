"""8-Scenario Real Audio Quality Tests for Powerful Vocals, Screams, High Notes & Vibrato."""

from __future__ import annotations

import math
import sys
import unittest
import wave
from pathlib import Path

import numpy as np

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(ROOT_DIR / "apps" / "api"))

from apps.workers.audio.processor import (
    enhance_converted_vocal,
    evaluate_mix_quality,
    evaluate_vocal_quality,
    extract_melody_and_tempo,
    mix_and_master_song,
    prepare_vocal_for_conversion,
    safe_temp_workspace,
)
from apps.workers.music.ace_step_adapter import MockMusicAdapter
from apps.workers.rvc.rvc_adapter import MockRVCAdapter
from apps.workers.soulx.prepare_f0 import stabilize_f0_contour


def _write_wav(path: Path, samples: np.ndarray, sr: int = 44100) -> Path:
    pcm = np.int16(np.clip(samples, -1.0, 1.0) * 32767.0)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return path


def _synth_vocal(
    sr: int,
    dur: float,
    freq_fn,
    amp_fn,
    harmonics: tuple[float, ...] = (1.0, 0.35, 0.18),
) -> np.ndarray:
    t = np.linspace(0.0, dur, int(sr * dur), endpoint=False)
    freqs = np.asarray(freq_fn(t), dtype=np.float64)
    phase = 2.0 * math.pi * np.cumsum(freqs) / float(sr)
    sig = np.zeros_like(t)
    for idx, h_amp in enumerate(harmonics, start=1):
        sig += h_amp * np.sin(idx * phase)
    sig /= max(1.0, sum(harmonics))
    return sig * np.asarray(amp_fn(t), dtype=np.float64)


class VocalScreamQualityTests(unittest.TestCase):
    def _run_pipeline_and_eval(self, samples: np.ndarray, pitch_shift: int = 0):
        with safe_temp_workspace("test_vq_") as tmp:
            orig_wav = _write_wav(tmp / "orig.wav", samples)
            cond_wav = prepare_vocal_for_conversion(orig_wav, tmp / "cond.wav")
            conv_res = MockRVCAdapter().convert(
                source_path=cond_wav,
                model_path="/models/authorized.pth",
                index_path=None,
                pitch_shift=pitch_shift,
                index_rate=0.75,
                protect_ratio=0.33,
                f0_method="rmvpe",
                output_dir=tmp,
            )
            enh_mp3 = enhance_converted_vocal(
                conv_res.output_path,
                tmp / "enh.wav",
                tmp / "enh.mp3",
            )
            report = evaluate_vocal_quality(orig_wav, enh_mp3)
            melody = extract_melody_and_tempo(enh_mp3)
            return report, melody

    def test_1_normal_singing(self):
        sig = _synth_vocal(44100, 2.5, lambda t: np.full_like(t, 261.63), lambda t: np.full_like(t, 0.35))
        report, _ = self._run_pipeline_and_eval(sig)
        self.assertTrue(report.passed)
        self.assertEqual(report.clipping_ratio, 0.0)
        self.assertGreater(report.f0_voiced_continuity, 0.8)

    def test_2_powerful_singing(self):
        sig = _synth_vocal(44100, 2.5, lambda t: np.full_like(t, 392.0), lambda t: np.full_like(t, 0.72), (1.0, 0.45, 0.25))
        report, _ = self._run_pipeline_and_eval(sig)
        self.assertTrue(report.passed)
        self.assertGreater(report.converted_rms_db, -18.0)
        self.assertLessEqual(report.converted_true_peak_db, -0.3)

    def test_3_loud_screaming_no_clipping_or_weakness(self):
        sig = _synth_vocal(
            44100,
            2.5,
            lambda t: 620.0 + 18.0 * np.sin(2.0 * math.pi * 6.0 * t),
            lambda t: np.full_like(t, 0.96),
            (1.0, 0.55, 0.35, 0.20),
        )
        report, _ = self._run_pipeline_and_eval(sig)
        self.assertTrue(report.passed)
        self.assertEqual(report.clipping_ratio, 0.0)
        self.assertLessEqual(report.converted_true_peak_db, -0.3)
        self.assertGreater(report.converted_rms_db, -16.0)

    def test_4_high_notes_up_to_c6(self):
        sig = _synth_vocal(44100, 2.5, lambda t: np.full_like(t, 1046.5), lambda t: np.full_like(t, 0.65))
        report, melody = self._run_pipeline_and_eval(sig)
        self.assertTrue(report.passed)
        self.assertGreater(melody.pitch_range_hz[1], 900.0)
        self.assertLess(report.pitch_stability_cents, 35.0)

    def test_5_long_sustained_notes(self):
        sig = _synth_vocal(44100, 4.0, lambda t: np.full_like(t, 440.0), lambda t: np.full_like(t, 0.55))
        report, _ = self._run_pipeline_and_eval(sig)
        self.assertTrue(report.passed)
        self.assertGreater(report.f0_voiced_continuity, 0.9)
        self.assertLess(report.pitch_stability_cents, 20.0)

    def test_6_fast_pitch_transitions(self):
        notes = [261.63, 329.63, 392.0, 523.25, 440.0, 392.0]
        def _freq(t):
            idx = np.clip((t / 0.4).astype(int), 0, len(notes) - 1)
            return np.asarray([notes[i] for i in idx], dtype=np.float64)
        sig = _synth_vocal(44100, 2.4, _freq, lambda t: np.full_like(t, 0.5))
        report, melody = self._run_pipeline_and_eval(sig)
        self.assertTrue(report.passed)
        self.assertGreaterEqual(melody.note_count, 4)

    def test_7_natural_vibrato_preserved(self):
        # 5.5 Hz vibrato with +/- 35 cents (~2.0% frequency deviation)
        sig = _synth_vocal(
            44100,
            3.0,
            lambda t: 440.0 * (2.0 ** ((35.0 * np.sin(2.0 * math.pi * 5.5 * t)) / 1200.0)),
            lambda t: np.full_like(t, 0.55),
        )
        report, _ = self._run_pipeline_and_eval(sig, pitch_shift=2)
        self.assertTrue(report.passed)
        self.assertTrue(report.vibrato_detected_orig)
        self.assertTrue(report.vibrato_preserved)

    def test_8_soft_to_loud_vocal_transitions_preserve_dynamics(self):
        # Crescendo from 0.05 (-26 dBFS) to 0.85 (-1.4 dBFS)
        sig = _synth_vocal(
            44100,
            3.0,
            lambda t: np.full_like(t, 349.23),
            lambda t: 0.05 + 0.80 * (t / 3.0),
        )
        report, _ = self._run_pipeline_and_eval(sig)
        self.assertTrue(report.passed)
        self.assertGreater(report.converted_dynamic_range_db, 8.0)
        self.assertEqual(report.clipping_ratio, 0.0)

    def test_soulx_f0_stabilizer_fixes_octave_jumps_and_preserves_vibrato(self):
        t = np.arange(0, 1.0, 0.02, dtype=np.float32)
        vibrato = 440.0 * (2.0 ** ((35.0 * np.sin(2.0 * math.pi * 5.5 * t)) / 1200.0))
        corrupted = vibrato.copy()
        corrupted[10] = vibrato[10] * 2.0  # Single-frame octave jump up
        corrupted[20] = 0.0                # Single-frame unvoiced dropout
        corrupted[30] = vibrato[30] * 0.5  # Single-frame octave jump down

        fixed = stabilize_f0_contour(corrupted)
        self.assertTrue(np.all(fixed > 400.0))
        self.assertTrue(np.all(fixed < 480.0))
        # Natural vibrato std should remain intact (~9 Hz at 440 Hz +/-35 cents)
        self.assertGreater(float(np.std(fixed)), 5.0)

    def test_9_full_mix_stereo_phase_and_scream_balance(self):
        # Loud scream + high note mixed with full instrumental arrangement
        sig = _synth_vocal(
            44100,
            4.0,
            lambda t: 587.33 + 12.0 * np.sin(2.0 * math.pi * 5.5 * t),
            lambda t: np.full_like(t, 0.90),
            (1.0, 0.50, 0.30),
        )
        with safe_temp_workspace("test_fullmix_sq_") as tmp:
            orig_wav = _write_wav(tmp / "orig.wav", sig)
            cond_wav = prepare_vocal_for_conversion(orig_wav, tmp / "cond.wav", snr_db=14.0)
            enh_wav = enhance_converted_vocal(cond_wav, tmp / "enh.wav")
            inst_res = MockMusicAdapter().generate(
                prompt="Khmer Pop uplifting arrangement",
                negative_prompt="vocals",
                duration_seconds=4,
                settings_json={"bpm": 108},
                output_dir=tmp,
            )
            out_wav = tmp / "master.wav"
            out_mp3 = tmp / "master.mp3"
            master = mix_and_master_song(enh_wav, inst_res.output_path, out_wav, out_mp3, target_lufs=-14.0)
            mix_q = evaluate_mix_quality(out_wav)
            self.assertTrue(mix_q.passed)
            self.assertGreaterEqual(mix_q.stereo_correlation, 0.5)
            self.assertGreaterEqual(mix_q.mono_retention_ratio, 0.7)
            self.assertEqual(mix_q.clipping_ratio, 0.0)
            self.assertLessEqual(master.true_peak_db, -0.5)
            self.assertAlmostEqual(master.output_lufs, -14.0, delta=2.0)

    def test_10_dynamic_aware_mastering_ballad_vs_pop_vs_edm(self):
        from apps.workers.audio.processor import master_audio_with_pyloudnorm, select_dynamic_mastering_target

        self.assertEqual(select_dynamic_mastering_target(-24.0, 15.0, genre="Modern Ballad"), -15.5)
        self.assertEqual(select_dynamic_mastering_target(-16.0, 9.0, genre="Khmer Pop"), -14.0)
        self.assertEqual(select_dynamic_mastering_target(-12.0, 8.0, genre="EDM / Dance"), -13.2)

        # Quiet acoustic ballad fixture: -24 dBFS, dynamic crest
        quiet_sig = _synth_vocal(44100, 3.0, lambda t: np.full_like(t, 293.66), lambda t: 0.06 + 0.08 * np.sin(math.pi * t / 3.0))
        with safe_temp_workspace("test_ballad_master_") as tmp:
            in_wav = _write_wav(tmp / "quiet.wav", quiet_sig)
            out_wav = tmp / "quiet_master.wav"
            rep = master_audio_with_pyloudnorm(in_wav, out_wav, genre="Acoustic Folk")
            self.assertLessEqual(rep.target_lufs, -15.5)
            self.assertLessEqual(rep.true_peak_db, -0.5)
            self.assertGreater(rep.crest_factor_db, 2.5)


if __name__ == "__main__":
    unittest.main()
