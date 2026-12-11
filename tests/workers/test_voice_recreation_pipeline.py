"""Real audio pipeline tests for Melody Extraction, Arrangement Generation, pyloudnorm Mastering & Copyright Governance."""

from __future__ import annotations

import math
import sys
import unittest
import wave
import zipfile
from pathlib import Path
from unittest.mock import patch

import httpx
import numpy as np

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(ROOT_DIR / "apps" / "api"))

from apps.workers.audio.processor import (
    extract_melody_and_tempo,
    mix_and_master_song,
    normalize_audio_to_wav,
    package_stems_zip,
    probe_audio,
    safe_temp_workspace,
)
from apps.workers.music.ace_step_adapter import MockMusicAdapter, build_instrumental_prompt
from apps.workers.rvc.rvc_adapter import MockRVCAdapter
from apps.workers.separation.demucs_adapter import BSRoFormerRemoteAdapter, MockSeparationAdapter


def _write_melody_wav(path: Path, sr: int = 44100) -> Path:
    """Synthesize a clean 4-second C-major vocal melody (C4-E4-G4-C5) for real F0 & tempo testing."""
    notes = [(261.63, 1.0), (329.63, 1.0), (392.00, 1.0), (523.25, 1.0)]
    segments = []
    for freq, dur in notes:
        t = np.linspace(0, dur, int(sr * dur), endpoint=False)
        env = np.sin(np.pi * t / dur) ** 0.35
        sig = 0.45 * np.sin(2 * math.pi * freq * t) * env
        segments.append(sig)
    full = (np.concatenate(segments) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(full.tobytes())
    return path


class VoiceRecreationPipelineTests(unittest.TestCase):
    def test_melody_and_tempo_extraction_on_real_audio(self):
        with safe_temp_workspace("test_melody_") as tmp:
            vocal_wav = _write_melody_wav(tmp / "melody.wav")
            report = extract_melody_and_tempo(vocal_wav)
            self.assertGreater(report.voiced_ratio, 0.5)
            self.assertGreaterEqual(report.note_count, 3)
            self.assertGreater(report.pitch_range_hz[1], report.pitch_range_hz[0])
            self.assertGreaterEqual(report.estimated_bpm, 55.0)
            self.assertLessEqual(report.estimated_bpm, 190.0)

    def test_end_to_end_recreation_mix_and_pyloudnorm_mastering(self):
        with safe_temp_workspace("test_recreate_") as tmp:
            source_wav = _write_melody_wav(tmp / "source_song.wav")
            ref_wav = _write_melody_wav(tmp / "ref_voice.wav")

            norm_wav = normalize_audio_to_wav(source_wav, tmp / "norm.wav")
            sep_res = MockSeparationAdapter().separate(norm_wav, "bs_roformer", "2stems", tmp)
            self.assertTrue(sep_res.vocals_path.exists())
            self.assertTrue(sep_res.instrumental_path.exists())

            melody = extract_melody_and_tempo(sep_res.vocals_path)
            conv_res = MockRVCAdapter().convert(
                source_path=sep_res.vocals_path,
                model_path="/models/authorized.pth",
                index_path=None,
                pitch_shift=0,
                index_rate=0.75,
                protect_ratio=0.33,
                f0_method="rmvpe",
                output_dir=tmp,
                reference_path=ref_wav,
            )
            self.assertTrue(conv_res.output_path.exists())

            prompt = build_instrumental_prompt(
                genre="Khmer Pop",
                mood="Uplifting",
                bpm=108,
                instruments=["Piano", "Bass Guitar", "Studio Drums"],
                arrangement={"drums_style": "modern_kit", "bass_style": "warm_sub"},
                recreation_mode="original_composition",
                melody_summary={"estimated_key": melody.estimated_key},
            )
            self.assertIn("Completely original composition", prompt)

            inst_res = MockMusicAdapter().generate(
                prompt=prompt,
                negative_prompt="vocals",
                duration_seconds=4,
                settings_json={"bpm": 108, "recreation_mode": "original_composition"},
                output_dir=tmp,
            )
            self.assertTrue(inst_res.output_path.exists())

            out_wav = tmp / "final_master.wav"
            out_mp3 = tmp / "final_master.mp3"
            master_report = mix_and_master_song(
                conv_res.output_path,
                inst_res.output_path,
                out_wav,
                out_mp3,
                target_lufs=-14.0,
            )
            self.assertTrue(out_wav.exists())
            self.assertTrue(out_mp3.exists())
            self.assertEqual(master_report.engine_used, "pyloudnorm+ffmpeg")
            self.assertEqual(master_report.sample_rate, 44100)
            self.assertAlmostEqual(master_report.output_lufs, -14.0, delta=2.0)
            self.assertLessEqual(master_report.true_peak_db, -0.5)

            wav_meta = probe_audio(out_wav)
            mp3_meta = probe_audio(out_mp3)
            self.assertGreaterEqual(wav_meta.duration_seconds, 3.8)
            self.assertGreaterEqual(mp3_meta.duration_seconds, 3.8)

            zip_path = package_stems_zip(
                {
                    "final_mixed_song.mp3": out_mp3,
                    "final_mixed_song.wav": out_wav,
                    "converted_vocals.mp3": conv_res.output_path,
                    "generated_instrumental.mp3": inst_res.output_path,
                    "original_vocals.mp3": sep_res.vocals_path,
                    "original_instrumental.mp3": sep_res.instrumental_path,
                },
                tmp / "stems.zip",
            )
            with zipfile.ZipFile(zip_path, "r") as zf:
                names = set(zf.namelist())
                self.assertIn("final_mixed_song.wav", names)
                self.assertIn("final_mixed_song.mp3", names)
                self.assertIn("generated_instrumental.mp3", names)

    def test_bs_roformer_adapter_falls_back_to_demucs_on_503(self):
        with safe_temp_workspace("test_roformer_") as tmp:
            src = _write_melody_wav(tmp / "src.wav")
            req = httpx.Request("POST", "http://worker/infer/separate")
            resp_503 = httpx.Response(503, request=req)
            fallback_result = MockSeparationAdapter().separate(src, "demucs_htdemucs", "2stems", tmp)

            calls: list[str] = []

            def fake_separate(self_arg, source_path, engine_name, stems_mode, output_dir):
                calls.append(engine_name)
                if engine_name == "bs_roformer":
                    raise httpx.HTTPStatusError("unavailable", request=req, response=resp_503)
                return fallback_result

            with patch("apps.workers.separation.demucs_adapter.DemucsRemoteAdapter.separate", new=fake_separate):
                res = BSRoFormerRemoteAdapter("http://worker", "secret").separate(src, "bs_roformer", "2stems", tmp)
            self.assertEqual(calls, ["bs_roformer", "demucs_htdemucs"])
            self.assertEqual(res.vocals_path, fallback_result.vocals_path)


if __name__ == "__main__":
    unittest.main()
