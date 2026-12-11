from pathlib import Path
from tempfile import TemporaryDirectory
import asyncio
import unittest
from unittest.mock import patch

from fastapi import HTTPException

from apps.workers import gpu_server


class AceStepWorkerTests(unittest.TestCase):
    def test_request_parameters_are_written_for_official_sampler(self):
        params = gpu_server._ace_step_input_params(
            {
                "seed": 41,
                "infer_step": 200,
                "instrumental_only": False,
                "lyrics": "Original test lyrics",
            },
            "Original test prompt",
            12,
            7.0,
        )

        self.assertEqual(params["prompt"], "Original test prompt")
        self.assertEqual(params["audio_duration"], 12)
        self.assertEqual(params["actual_seeds"], [41])
        self.assertEqual(params["infer_step"], 120)
        self.assertEqual(params["lyrics"], "Original test lyrics")

    def test_checkpoint_lookup_accepts_hugging_face_snapshot_layout(self):
        required = (
            "ace_step_transformer/diffusion_pytorch_model.safetensors",
            "music_dcae_f8c8/diffusion_pytorch_model.safetensors",
            "music_vocoder/diffusion_pytorch_model.safetensors",
            "umt5-base/model.safetensors",
        )
        with TemporaryDirectory() as temp_dir:
            snapshot = Path(temp_dir) / "models--ACE-Music--ACE-Step-v1-3.5B" / "snapshots" / "revision"
            for name in required:
                checkpoint = snapshot / name
                checkpoint.parent.mkdir(parents=True, exist_ok=True)
                checkpoint.touch()

            with patch.object(gpu_server, "ACE_STEP_MODEL_DIR", Path(temp_dir)):
                self.assertEqual(gpu_server._ace_step_checkpoint_path(), snapshot.resolve())

    def test_invalid_seed_is_rejected(self):
        with self.assertRaises(HTTPException) as error:
            gpu_server._ace_step_input_params(
                {"seed": "not-an-integer"},
                "Original test prompt",
                12,
                7.0,
            )

        self.assertEqual(error.exception.status_code, 400)

    def test_infer_music_invokes_soundfile_fallback_runner(self):
        captured_command = []

        def run_ace_step(command, *args, **kwargs):
            captured_command.extend(command)
            output_path = Path(command[command.index("--output_path") + 1])
            output_path.write_bytes(b"RIFFfakewav")

        with (
            patch.object(gpu_server, "_auth"),
            patch.object(gpu_server, "_status", return_value={"checks": {"ace_step_ready": True}}),
            patch.object(gpu_server, "_ace_step_checkpoint_path", return_value=Path("/opt/ace-step/checkpoints")),
            patch.object(gpu_server, "_run", side_effect=run_ace_step),
            patch.object(gpu_server, "torch", None),
        ):
            response = asyncio.run(
                gpu_server.infer_music(
                    payload={"prompt": "Warm piano chords", "duration_seconds": 8, "seed": 20261211},
                    x_worker_secret=None,
                )
            )

        self.assertEqual(captured_command[:2], [gpu_server.ACE_STEP_PYTHON, "-c"])
        self.assertIn("soundfile as _sf", captured_command[2])
        self.assertEqual(captured_command[3], str(gpu_server.ACE_STEP_CLI))
        self.assertEqual(response.media_type, "audio/wav")
        self.assertEqual(response.body, b"RIFFfakewav")


if __name__ == "__main__":
    unittest.main()
