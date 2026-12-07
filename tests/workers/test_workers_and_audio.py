import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "apps" / "api"))

from apps.workers.audio.processor import extract_waveform_peaks, probe_audio, safe_temp_workspace
from apps.workers.music.ace_step_adapter import MockMusicAdapter
from apps.workers.rvc.rvc_adapter import MockRVCAdapter
from apps.workers.separation.demucs_adapter import MockSeparationAdapter


class WorkerAndAudioTests(unittest.TestCase):
    def test_mock_music_rvc_separation_and_audio_pipeline(self):
        with safe_temp_workspace("test_kh_") as tmp:
            # 1. Mock AI Music Generation
            music_res = MockMusicAdapter().generate(
                prompt="Khmer acoustic guitar melody",
                negative_prompt="distortion",
                duration_seconds=5,
                settings_json={"bpm": 100},
                output_dir=tmp,
            )
            self.assertTrue(music_res.output_path.exists())
            meta = probe_audio(music_res.output_path, max_duration_seconds=60)
            self.assertGreater(meta.duration_seconds, 1.0)

            wav_path = tmp / "mock_music.wav"
            peaks = extract_waveform_peaks(wav_path, num_bars=32)
            self.assertEqual(len(peaks), 32)

            # 2. Mock RVC Voice Conversion
            rvc_res = MockRVCAdapter().convert(
                source_path=music_res.output_path,
                model_path="models/rvc/mekong_acoustic_male.pth",
                index_path=None,
                pitch_shift=2,
                index_rate=0.75,
                protect_ratio=0.33,
                f0_method="rmvpe",
                output_dir=tmp,
            )
            self.assertTrue(rvc_res.output_path.exists())
            self.assertGreater(rvc_res.output_path.stat().st_size, 1000)

            # 3. Mock Vocal Separation
            sep_res = MockSeparationAdapter().separate(
                source_path=music_res.output_path,
                engine_name="demucs_htdemucs",
                stems_mode="2stems",
                output_dir=tmp,
            )
            self.assertTrue(sep_res.vocals_path.exists())
            self.assertTrue(sep_res.instrumental_path.exists())

        # Verify temp workspace was cleaned up
        self.assertFalse(tmp.exists())


if __name__ == "__main__":
    unittest.main()
