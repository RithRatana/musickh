import asyncio
import io
import zipfile
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

from fastapi import UploadFile

from apps.workers import gpu_server


class BsRoformerWorkerTests(TestCase):
    def test_separation_invokes_audio_separator_entry_point(self):
        captured_command = []

        async def save_upload(upload, destination):
            Path(destination).write_bytes(await upload.read())

        def run_separator(command, *args, **kwargs):
            captured_command.extend(command)
            output_dir = Path(command[command.index("--output_dir") + 1])
            (output_dir / "input_(Vocals)_model.wav").write_bytes(b"vocal wav")
            (output_dir / "input_(Instrumental)_model.wav").write_bytes(b"instrumental wav")

        with (
            patch.object(gpu_server, "_auth"),
            patch.object(gpu_server, "_status", return_value={"checks": {"bs_roformer_ready": True}}),
            patch.object(gpu_server, "_save", side_effect=save_upload),
            patch.object(gpu_server, "_validate_audio_duration"),
            patch.object(gpu_server, "_run", side_effect=run_separator),
            patch.object(gpu_server, "torch", None),
        ):
            response = asyncio.run(
                gpu_server.infer_separate(
                    audio=UploadFile(filename="input.wav", file=io.BytesIO(b"input audio")),
                    engine_name="bs_roformer",
                    stems_mode="2stems",
                    x_worker_secret=None,
                )
            )

        self.assertEqual(captured_command[:2], [gpu_server.BS_ROFORMER_PYTHON, "-c"])
        self.assertIn("from audio_separator.utils.cli import main; main()", captured_command[2])
        self.assertEqual(
            captured_command[captured_command.index("--model_filename") + 1],
            gpu_server.BS_ROFORMER_MODEL,
        )
        with zipfile.ZipFile(io.BytesIO(response.body)) as archive:
            self.assertEqual(set(archive.namelist()), {"vocals.wav", "instrumental.wav"})


if __name__ == "__main__":
    import unittest

    unittest.main()
