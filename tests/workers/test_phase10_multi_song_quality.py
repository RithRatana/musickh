"""Phase 10 Multi-Song, Multi-Voice & Multi-Genre Quality Verification Suite."""

from __future__ import annotations

import math
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np

from apps.workers.audio.processor import (
    _soft_knee_limit,
    enhance_converted_vocal,
    evaluate_mix_quality,
    evaluate_vocal_quality,
    extract_melody_and_tempo,
    mix_and_master_song,
    prepare_instrumental_for_cover,
    prepare_vocal_for_conversion,
    resolve_vocal_processing_profile,
    safe_temp_workspace,
)
from apps.workers.music.ace_step_adapter import MockMusicAdapter
from apps.workers.rvc.rvc_adapter import MockRVCAdapter, RVCResult, RVCRemoteAdapter


def _write_stereo_wav(path: Path, samples: np.ndarray, sr: int = 44100) -> Path:
    if samples.ndim == 1:
        stereo = np.column_stack([samples, samples])
    else:
        stereo = samples
    pcm = np.int16(np.clip(stereo, -1.0, 1.0) * 32767.0).ravel()
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return path


def _synth_vocal_phrase(sr: int, dur: float, base_hz: float, amp: float = 0.55, noise_amp: float = 0.0) -> np.ndarray:
    t = np.linspace(0.0, dur, int(sr * dur), endpoint=False)
    vib = base_hz * (2.0 ** ((30.0 * np.sin(2.0 * math.pi * 5.2 * t)) / 1200.0))
    phase = 2.0 * math.pi * np.cumsum(vib) / float(sr)
    sig = amp * (0.65 * np.sin(phase) + 0.25 * np.sin(2 * phase) + 0.10 * np.sin(3 * phase))
    if noise_amp > 0.0:
        rng = np.random.default_rng(123)
        sig = sig + noise_amp * rng.normal(0.0, 1.0, size=len(t))
    return sig


def _synth_beat_inst(sr: int, dur: float, bpm: float) -> np.ndarray:
    t = np.linspace(0.0, dur, int(sr * dur), endpoint=False)
    beat_sec = 60.0 / bpm
    phase = t % beat_sec
    kick = 0.60 * np.sin(2.0 * math.pi * 62.0 * phase) * np.exp(-15.0 * phase)
    pad = 0.15 * np.sin(2.0 * math.pi * 220.0 * t)
    return kick + pad


class Phase10MultiSongQualityTests(unittest.TestCase):
    def test_multi_genre_multi_voice_full_mix_quality(self):
        scenarios = [
            {
                "name": "male_ballad",
                "base_hz": 146.83,  # D3
                "amp": 0.50,
                "noise": 0.0,
                "snr_db": 24.0,
                "model_meta": {"name": "Male Ballad Singer"},
                "genre": "Modern Pop Ballad",
                "bpm": 76,
                "expected_reg": "male",
                "expected_reverb": "lush_hall",
            },
            {
                "name": "female_pop",
                "base_hz": 329.63,  # E4
                "amp": 0.60,
                "noise": 0.0,
                "snr_db": 26.0,
                "model_meta": {"name": "Female Pop Vocal"},
                "genre": "Khmer Pop",
                "bpm": 106,
                "expected_reg": "female",
                "expected_reverb": "studio",
            },
            {
                "name": "edm_scream",
                "base_hz": 587.33,  # D5
                "amp": 0.88,
                "noise": 0.0,
                "snr_db": 22.0,
                "model_meta": {"name": "Female Power"},
                "genre": "EDM / Dance",
                "bpm": 128,
                "expected_reg": "female",
                "expected_reverb": "studio",
            },
            {
                "name": "vintage_noisy_oldie",
                "base_hz": 164.81,  # E3
                "amp": 0.45,
                "noise": 0.05,
                "snr_db": 10.0,
                "model_meta": {"name": "Classic Male"},
                "genre": "Vintage Oldies",
                "bpm": 88,
                "expected_reg": "male",
                "expected_reverb": "studio",
            },
        ]

        sr = 44100
        dur = 4.0
        for sc in scenarios:
            with self.subTest(scenario=sc["name"]):
                with safe_temp_workspace(f"p10_{sc['name']}_") as tmp:
                    voc_sig = _synth_vocal_phrase(sr, dur, sc["base_hz"], sc["amp"], sc["noise"])
                    voc_wav = _write_stereo_wav(tmp / "voc.wav", voc_sig, sr)

                    prof = resolve_vocal_processing_profile(
                        pitch_range_hz=(sc["base_hz"] * 0.9, sc["base_hz"] * 1.15),
                        snr_db=sc["snr_db"],
                        voice_model_meta=sc["model_meta"],
                        genre=sc["genre"],
                    )
                    self.assertEqual(prof["vocal_register"], sc["expected_reg"])
                    self.assertEqual(prof["reverb_preset"], sc["expected_reverb"])

                    cond_voc = prepare_vocal_for_conversion(voc_wav, tmp / "cond.wav", snr_db=sc["snr_db"])
                    conv = MockRVCAdapter().convert(
                        source_path=cond_voc,
                        model_path="/models/test.pth",
                        index_path=None,
                        pitch_shift=0,
                        index_rate=float(prof["rvc_index_rate"]),
                        protect_ratio=float(prof["rvc_protect_ratio"]),
                        f0_method="rmvpe",
                        output_dir=tmp,
                    )
                    enh_wav = enhance_converted_vocal(conv.output_path, tmp / "enh.wav", profile=prof)
                    vq = evaluate_vocal_quality(voc_wav, enh_wav)
                    self.assertTrue(vq.passed, f"Vocal quality failed for {sc['name']}: {vq}")
                    self.assertEqual(vq.clipping_ratio, 0.0)

                    inst_res = MockMusicAdapter().generate(
                        prompt=f"{sc['genre']} studio backing",
                        negative_prompt=None,
                        duration_seconds=int(dur),
                        settings_json={"bpm": sc["bpm"]},
                        output_dir=tmp,
                    )
                    cond_inst = prepare_instrumental_for_cover(inst_res.output_path, tmp / "cond_inst.wav")
                    mix_wav = tmp / "final.wav"
                    mix_mp3 = tmp / "final.mp3"
                    master = mix_and_master_song(
                        enh_wav,
                        cond_inst,
                        mix_wav,
                        mix_mp3,
                        genre=sc["genre"],
                        reverb_preset=str(prof["reverb_preset"]),
                    )
                    mq = evaluate_mix_quality(mix_wav, target_lufs=master.target_lufs)
                    self.assertTrue(mq.passed, f"Mix quality failed for {sc['name']}: {mq}")
                    self.assertGreaterEqual(mq.stereo_correlation, 0.5)
                    self.assertGreaterEqual(mq.mono_retention_ratio, 0.7)
                    self.assertLessEqual(mq.true_peak_db, -0.5)
                    self.assertEqual(mq.clipping_ratio, 0.0)

    def test_melody_bpm_and_key_across_tempos_and_keys(self):
        cases = [
            (82.0, [261.63, 329.63, 392.00, 349.23, 261.63], "C major"),   # C E G F C
            (108.0, [440.00, 523.25, 659.25, 587.33, 440.00], "A minor"),  # A C E D A
            (128.0, [329.63, 392.00, 493.88, 440.00, 329.63], "E minor"),  # E G B A E
        ]
        sr = 44100
        dur = 10.0
        t = np.linspace(0.0, dur, int(sr * dur), endpoint=False)
        for bpm, notes, expected_key in cases:
            with self.subTest(bpm=bpm, expected_key=expected_key):
                with safe_temp_workspace("p10_mel_") as tmp:
                    inst_wav = _write_stereo_wav(tmp / "inst.wav", _synth_beat_inst(sr, dur, bpm), sr)
                    voc_sig = np.zeros_like(t)
                    seg_len = len(t) // len(notes)
                    for i, f in enumerate(notes):
                        s, e = i * seg_len, (i + 1) * seg_len
                        voc_sig[s:e] = 0.45 * np.sin(2.0 * math.pi * f * t[s:e])
                    voc_wav = _write_stereo_wav(tmp / "voc.wav", voc_sig, sr)
                    rep = extract_melody_and_tempo(voc_wav, instrumental_path=inst_wav)
                    self.assertAlmostEqual(rep.estimated_bpm, bpm, delta=2.5)
                    self.assertEqual(rep.estimated_key, expected_key)

    def test_rvc_chunking_lossless_zero_timing_drift(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            sr = 44100
            dur = 6.0
            t = np.linspace(0.0, dur, int(sr * dur), endpoint=False)
            src = _write_stereo_wav(tmp_dir / "long_voc.wav", 0.35 * np.sin(2.0 * math.pi * 440.0 * t), sr)

            adapter = RVCRemoteAdapter("http://127.0.0.1:9999", "secret")
            adapter.CHUNK_THRESHOLD_SECONDS = 3.0
            adapter.CHUNK_SECONDS = 2.5

            def _fake_single(source_path, model_path, index_path, pitch_shift, index_rate, protect_ratio, f0_method, output_dir, output_stem="rvc_output", **kwargs):
                self.assertEqual(source_path.suffix, ".flac")
                out = output_dir / f"{output_stem}.flac"
                out.write_bytes(source_path.read_bytes())
                return RVCResult(output_path=out, mime_type="audio/flac", engine_used="test")

            with patch.object(adapter, "_convert_single", side_effect=_fake_single):
                res = adapter.convert(src, "m.pth", None, 0, 0.45, 0.38, "rmvpe", tmp_dir)

            out_dur = adapter._probe_duration(res.output_path)
            self.assertAlmostEqual(out_dur, dur, delta=0.05)

    def test_soft_knee_limiter_transparent_below_knee(self):
        ceiling = 0.89125
        x = np.array([0.0, 0.25, -0.5, 1.3, -1.3], dtype=np.float64)
        y = _soft_knee_limit(x, ceiling)
        self.assertTrue(np.allclose(y[:3], x[:3]))
        self.assertLessEqual(float(np.max(np.abs(y))), ceiling)


if __name__ == "__main__":
    unittest.main()
