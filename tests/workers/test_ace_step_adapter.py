import json

import httpx
import pytest

from apps.workers.music.ace_step_adapter import ACEStepRemoteAdapter


def test_ace_step_remote_adapter_submits_polls_and_downloads_audio(tmp_path):
    requests = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        if request.url.path == "/health":
            return httpx.Response(200, json={"data": {"status": "ok"}, "code": 200})
        if request.url.path == "/release_task":
            body = json.loads(request.content)
            assert body["prompt"] == "Khmer pop ballad"
            assert body["lyrics"] == "[Verse 1] Hello"
            assert body["vocal_language"] == "km"
            assert body["audio_duration"] == 30
            assert body["model"] == "acestep-v15-turbo"
            assert body["thinking"] is True
            assert body["lm_negative_prompt"] == "no distortion"
            assert request.headers["Authorization"] == "Bearer test-api-key"
            return httpx.Response(200, json={"data": {"task_id": "task-123"}, "code": 200})
        if request.url.path == "/query_result":
            assert json.loads(request.content) == {"task_id_list": ["task-123"]}
            return httpx.Response(
                200,
                json={
                    "data": [
                        {
                            "task_id": "task-123",
                            "status": 1,
                            "result": json.dumps(
                                [
                                    {
                                        "file": "https://untrusted.invalid/v1/audio?path=%2Ftmp%2Fgenerated.mp3",
                                        "metas": {"duration": 29.8},
                                    }
                                ]
                            ),
                        }
                    ],
                    "code": 200,
                },
            )
        if request.url.path == "/v1/audio":
            assert request.url.host == "music-gpu.internal"
            assert request.url.params["path"] == "/tmp/generated.mp3"
            return httpx.Response(
                200,
                content=b"ID3-real-generated-audio",
                headers={"content-type": "audio/mpeg"},
            )
        raise AssertionError(f"Unexpected ACE-Step request: {request.url}")

    adapter = ACEStepRemoteAdapter(
        "https://music-gpu.internal",
        "test-api-key",
        poll_interval_seconds=0,
        generation_timeout_seconds=5,
        transport=httpx.MockTransport(handler),
    )
    result = adapter.generate(
        prompt="Khmer pop ballad",
        negative_prompt="no distortion",
        duration_seconds=30,
        settings_json={
            "lyrics": "[Verse 1] Hello",
            "vocal_language": "km",
            "bpm": 105,
            "seed": 123,
        },
        output_dir=tmp_path,
    )

    assert result.output_path.read_bytes() == b"ID3-real-generated-audio"
    assert result.mime_type == "audio/mpeg"
    assert result.duration_seconds == pytest.approx(29.8)
    assert result.engine_used == "ace-step-1.5-remote"
    assert [request.url.path for request in requests] == [
        "/health",
        "/release_task",
        "/query_result",
        "/v1/audio",
    ]


def test_ace_step_remote_adapter_raises_on_failed_generation(tmp_path):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/health":
            return httpx.Response(200, json={"data": {"status": "ok"}, "code": 200})
        if request.url.path == "/release_task":
            return httpx.Response(200, json={"data": {"task_id": "task-fail"}, "code": 200})
        return httpx.Response(
            200,
            json={
                "data": [{"task_id": "task-fail", "status": 2, "error": "model out of memory"}],
                "code": 200,
            },
        )

    adapter = ACEStepRemoteAdapter(
        "https://music-gpu.internal",
        "test-api-key",
        poll_interval_seconds=0,
        generation_timeout_seconds=5,
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(RuntimeError, match="model out of memory"):
        adapter.generate(
            prompt="test song",
            negative_prompt=None,
            duration_seconds=30,
            settings_json={},
            output_dir=tmp_path,
        )


def test_ace_step_remote_adapter_rejects_untrusted_download_path(tmp_path):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/health":
            return httpx.Response(200, json={"data": {"status": "ok"}, "code": 200})
        if request.url.path == "/release_task":
            return httpx.Response(200, json={"data": {"task_id": "task-unsafe"}, "code": 200})
        return httpx.Response(
            200,
            json={
                "data": [
                    {
                        "task_id": "task-unsafe",
                        "status": 1,
                        "result": json.dumps([{"file": "https://attacker.invalid/steal?token=x"}]),
                    }
                ],
                "code": 200,
            },
        )

    adapter = ACEStepRemoteAdapter(
        "https://music-gpu.internal",
        "test-api-key",
        poll_interval_seconds=0,
        generation_timeout_seconds=5,
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(RuntimeError, match="invalid audio download location"):
        adapter.generate(
            prompt="test song",
            negative_prompt=None,
            duration_seconds=30,
            settings_json={},
            output_dir=tmp_path,
        )


def test_ace_step_remote_adapter_rejects_path_traversal(tmp_path):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/health":
            return httpx.Response(200, json={"data": {"status": "ok"}, "code": 200})
        if request.url.path == "/release_task":
            return httpx.Response(200, json={"data": {"task_id": "task-traversal"}, "code": 200})
        return httpx.Response(
            200,
            json={
                "data": [
                    {
                        "task_id": "task-traversal",
                        "status": 1,
                        "result": json.dumps(
                            [{"file": "/v1/audio?path=%2Ftmp%2F..%2Fprivate.mp3"}]
                        ),
                    }
                ],
                "code": 200,
            },
        )

    adapter = ACEStepRemoteAdapter(
        "https://music-gpu.internal",
        "test-api-key",
        poll_interval_seconds=0,
        generation_timeout_seconds=5,
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(RuntimeError, match="unsafe or unsupported audio file path"):
        adapter.generate(
            prompt="test song",
            negative_prompt=None,
            duration_seconds=30,
            settings_json={},
            output_dir=tmp_path,
        )
