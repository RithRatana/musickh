import asyncio
import io
import zipfile
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

from fastapi import UploadFile
from fastapi.testclient import TestClient
import httpx

from apps.workers import gpu_server
from apps.workers.separation.demucs_adapter import (
    BSRoFormerRemoteAdapter,
    DemucsRemoteAdapter,
    SeparationResult,
)


class BsRoformerWorkerTests(TestCase):
    def test_adapter_falls_back_to_demucs_after_bs_roformer_http_502(self):
        source = Path("source.wav")
        output_dir = Path("output")
        request = httpx.Request("POST", "https://worker/infer/separate")

        def fake_separate(adapter, source_path, engine_name, stems_mode, dest):
            if engine_name == "bs_roformer":
                response = httpx.Response(502, request=request)
                raise httpx.HTTPStatusError("inference failed", request=request, response=response)
            return SeparationResult(Path("vocals.flac"), Path("instrumental.flac"), "audio/flac", engine_name)

        with patch.object(DemucsRemoteAdapter, "separate", new=fake_separate):
            result = BSRoFormerRemoteAdapter("https://worker", "secret").separate(
                source, "bs_roformer", "2stems", output_dir
            )

        self.assertIn("fallback-after-bs_roformer-http_502", result.engine_used)

    def test_adapter_falls_back_to_demucs_when_bs_roformer_worker_is_unreachable(self):
        def fake_separate(adapter, source_path, engine_name, stems_mode, dest):
            if engine_name == "bs_roformer":
                raise httpx.ConnectError("worker unavailable")
            return SeparationResult(Path("vocals.flac"), Path("instrumental.flac"), "audio/flac", engine_name)

        with patch.object(DemucsRemoteAdapter, "separate", new=fake_separate):
            result = BSRoFormerRemoteAdapter("https://worker", "secret").separate(
                Path("source.wav"), "bs_roformer", "2stems", Path("output")
            )

        self.assertIn("fallback-after-bs_roformer-ConnectError", result.engine_used)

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

    def test_applio_rvc_uses_rmvpe_index_and_model_arguments(self):
        import tempfile

        captured = {}

        def fake_run(command, **kwargs):
            captured["command"] = command
            captured["kwargs"] = kwargs
            output = Path(command[command.index("--output-path") + 1])
            output.write_bytes(b"WAVE")
            return type("Completed", (), {"returncode": 0, "stderr": ""})()

        with tempfile.TemporaryDirectory(prefix="musickh-applio-test-") as tmp:
            root = Path(tmp)
            model = root / "keo-sarath.pth"
            index = root / "keo-sarath.index"
            source = root / "source.wav"
            output = root / "output.wav"
            model.write_bytes(b"model")
            index.write_bytes(b"index")
            source.write_bytes(b"source")

            with patch.object(gpu_server.subprocess, "run", side_effect=fake_run):
                gpu_server._run_rvc_applio(
                    model_path=model,
                    index_path=index,
                    source_path=source,
                    output_path=output,
                    pitch_shift=2,
                    f0_method="rmvpe",
                    index_rate=0.65,
                    rms_mix_rate=0.35,
                    protect_ratio=0.38,
                    autotune_strength="0.25",
                )

            command = captured["command"]
            self.assertEqual(command[command.index("--pth-path") + 1], str(model))
            self.assertEqual(command[command.index("--index-path") + 1], str(index))
            self.assertEqual(command[command.index("--f0-method") + 1], "rmvpe")
            self.assertEqual(command[command.index("--pitch") + 1], "2")
            self.assertEqual(command[command.index("--index-rate") + 1], "0.65")
            self.assertEqual(command[command.index("--protect") + 1], "0.38")
            self.assertIn("--f0-autotune", command)

    def test_post_infer_separate_accepts_demucs_adapter_payload_and_file_aliases(self):
        async def save_upload(upload, destination):
            Path(destination).write_bytes(await upload.read())

        def fake_demucs_hot(source_path, out_dir):
            voc = Path(out_dir) / "vocals.wav"
            inst = Path(out_dir) / "no_vocals.wav"
            voc.write_bytes(b"RIFFvocal")
            inst.write_bytes(b"RIFFinst")
            return voc, inst

        def fake_encode(src_wav, dst, fmt):
            Path(dst).write_bytes(Path(src_wav).read_bytes())
            return Path(dst)

        client = TestClient(gpu_server.app)
        with (
            patch.object(gpu_server, "_auth"),
            patch.object(gpu_server, "_status", return_value={"checks": {"demucs_ready": True, "bs_roformer_ready": False}}),
            patch.object(gpu_server, "_save", side_effect=save_upload),
            patch.object(gpu_server, "_validate_audio_duration"),
            patch.object(gpu_server, "_run_demucs_hot", side_effect=fake_demucs_hot),
            patch.object(gpu_server, "_encode_audio", side_effect=fake_encode),
            patch.object(gpu_server, "torch", None),
        ):
            # Exact payload sent by DemucsRemoteAdapter.separate()
            resp = client.post(
                "/infer/separate",
                data={"engine_name": "demucs_htdemucs", "stems_mode": "2stems", "output_format": "flac"},
                files={"audio": ("normalized_source.wav", b"RIFFfakewav", "application/octet-stream")},
            )
            self.assertEqual(resp.status_code, 200, resp.text)
            with zipfile.ZipFile(io.BytesIO(resp.content)) as zf:
                self.assertEqual(set(zf.namelist()), {"vocals.flac", "instrumental.flac"})

            # Alias payload using file / model / mode
            resp_alias = client.post(
                "/infer/separate",
                data={"model": "htdemucs", "mode": "2stems", "output_format": "wav"},
                files={"file": ("normalized_source.wav", b"RIFFfakewav", "application/octet-stream")},
            )
            self.assertEqual(resp_alias.status_code, 200, resp_alias.text)
            with zipfile.ZipFile(io.BytesIO(resp_alias.content)) as zf:
                self.assertEqual(set(zf.namelist()), {"vocals.wav", "instrumental.wav"})

    def test_demucs_adapter_retries_with_file_field_on_422(self):
        import tempfile

        zip_buf = io.BytesIO()
        with zipfile.ZipFile(zip_buf, "w") as zf:
            zf.writestr("vocals.flac", b"fLaCvocal")
            zf.writestr("instrumental.flac", b"fLaCinst")
        zip_bytes = zip_buf.getvalue()

        seen_calls: list[dict] = []

        class _CompatServerClient:
            def __init__(self, **_kwargs) -> None:
                pass

            def __enter__(self):
                return self

            def __exit__(self, *_args) -> None:
                return None

            def post(self, url, data=None, files=None, headers=None):
                seen_calls.append({"url": url, "data": dict(data or {}), "file_keys": list((files or {}).keys())})
                req = httpx.Request("POST", url)
                if "file" not in (files or {}):
                    return httpx.Response(
                        422,
                        request=req,
                        json={"detail": [{"loc": ["body", "file"], "msg": "Field required", "type": "missing"}]},
                    )
                return httpx.Response(200, request=req, content=zip_bytes)

        with tempfile.TemporaryDirectory(prefix="musickh-sep-retry-") as tmp:
            root = Path(tmp)
            src = root / "normalized_source.wav"
            src.write_bytes(b"RIFFfake")
            with patch("apps.workers.separation.demucs_adapter.httpx.Client", _CompatServerClient):
                res = DemucsRemoteAdapter("https://demo.trycloudflare.com", "secret-val").separate(
                    src, "demucs_htdemucs", "2stems", root
                )
            self.assertTrue(res.vocals_path.is_file())
            self.assertTrue(res.instrumental_path.is_file())
            self.assertEqual(len(seen_calls), 2)
            self.assertEqual(seen_calls[0]["file_keys"], ["audio"])
            self.assertEqual(seen_calls[1]["file_keys"], ["file"])
            self.assertEqual(seen_calls[1]["data"]["stems"], "2stems")


if __name__ == "__main__":
    import unittest

    unittest.main()
