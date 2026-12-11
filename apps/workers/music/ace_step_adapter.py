"""
ACE-Step 1.5 remote inference adapter plus a development-only synthetic adapter.

The remote adapter speaks the official asynchronous ACE-Step API:
POST /release_task -> POST /query_result -> GET /v1/audio.
It is intentionally separate from the RVC/Demucs GPU worker API.
"""

from __future__ import annotations

import json
import time
import wave
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Any, Dict, Optional
from urllib.parse import parse_qs, urlencode, urlsplit

import httpx
import numpy as np

from apps.workers.audio.processor import transcode_to_mp3


@dataclass
class MusicGenResult:
    output_path: Path
    mime_type: str
    duration_seconds: float
    engine_used: str


class MusicEngineAdapter(ABC):
    @abstractmethod
    def generate(
        self,
        prompt: str,
        negative_prompt: Optional[str],
        duration_seconds: int,
        settings_json: Dict[str, Any],
        output_dir: Path,
    ) -> MusicGenResult:
        raise NotImplementedError


class ACEStepRemoteAdapter(MusicEngineAdapter):
    """Client for the official ACE-Step 1.5 asynchronous REST API."""

    _AUDIO_MIME_EXTENSIONS = {
        "audio/mpeg": (".mp3", "audio/mpeg"),
        "audio/wav": (".wav", "audio/wav"),
        "audio/x-wav": (".wav", "audio/wav"),
        "audio/flac": (".flac", "audio/flac"),
        "audio/ogg": (".ogg", "audio/ogg"),
        "audio/aac": (".aac", "audio/aac"),
        "application/octet-stream": (".mp3", "audio/mpeg"),
    }

    def __init__(
        self,
        api_url: str,
        api_key: str,
        *,
        model_id: str = "acestep-v15-turbo",
        thinking: bool = True,
        poll_interval_seconds: float = 3.0,
        generation_timeout_seconds: int = 840,
        transport: Optional[httpx.BaseTransport] = None,
    ) -> None:
        parsed = urlsplit(api_url.strip())
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            raise ValueError("ACE-Step API URL must be an absolute HTTP(S) URL.")
        if parsed.username or parsed.password or parsed.query or parsed.fragment:
            raise ValueError("ACE-Step API URL must not contain credentials, query, or fragment.")
        self.api_url = api_url.strip().rstrip("/")
        self.api_key = api_key.strip()
        self.model_id = model_id.strip() or "acestep-v15-turbo"
        self.thinking = bool(thinking)
        self.poll_interval_seconds = max(0.0, float(poll_interval_seconds))
        self.generation_timeout_seconds = max(1, int(generation_timeout_seconds))
        self.transport = transport

    def _headers(self) -> dict[str, str]:
        headers = {"Accept": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        return headers

    @staticmethod
    def _unwrap_response(response: httpx.Response, operation: str) -> Any:
        response.raise_for_status()
        try:
            body = response.json()
        except ValueError as exc:
            raise RuntimeError(f"ACE-Step {operation} returned invalid JSON.") from exc
        if not isinstance(body, dict):
            raise RuntimeError(f"ACE-Step {operation} returned an invalid response.")
        if body.get("error"):
            raise RuntimeError(f"ACE-Step {operation} failed: {str(body['error'])[:300]}")
        code = body.get("code")
        if code is not None and str(code) not in ("0", "200"):
            raise RuntimeError(f"ACE-Step {operation} failed with service code {code}.")
        return body.get("data", body)

    @staticmethod
    def _task_record(data: Any, task_id: str) -> dict[str, Any]:
        records = data if isinstance(data, list) else [data]
        for record in records:
            if isinstance(record, dict) and str(record.get("task_id", "")) == task_id:
                return record
        for record in records:
            if isinstance(record, dict):
                return record
        raise RuntimeError("ACE-Step returned no task status record.")

    @staticmethod
    def _result_record(record: dict[str, Any]) -> dict[str, Any]:
        result = record.get("result")
        if isinstance(result, str):
            try:
                result = json.loads(result)
            except ValueError as exc:
                raise RuntimeError("ACE-Step returned malformed generation result JSON.") from exc
        if isinstance(result, list):
            result = result[0] if result else None
        if not isinstance(result, dict):
            raise RuntimeError("ACE-Step completed without an audio result.")
        return result

    @staticmethod
    def _audio_endpoint(file_value: str) -> str:
        parsed = urlsplit(file_value.strip())
        # Ignore any host returned by the worker. Only call the configured
        # ACE-Step origin and the documented audio endpoint.
        if parsed.path != "/v1/audio" or not parsed.query:
            raise RuntimeError("ACE-Step returned an invalid audio download location.")
        try:
            query = parse_qs(parsed.query, strict_parsing=True)
        except ValueError as exc:
            raise RuntimeError("ACE-Step returned a malformed audio download query.") from exc
        paths = query.get("path") or []
        if set(query) != {"path"} or len(paths) != 1:
            raise RuntimeError("ACE-Step audio location must contain exactly one path parameter.")
        audio_path = paths[0]
        safe_path = PurePosixPath(audio_path)
        if (
            not audio_path.startswith("/")
            or ".." in safe_path.parts
            or safe_path.suffix.lower() != ".mp3"
        ):
            raise RuntimeError("ACE-Step returned an unsafe or unsupported audio file path.")
        return f"/v1/audio?{urlencode({'path': audio_path})}"

    def generate(
        self,
        prompt: str,
        negative_prompt: Optional[str],
        duration_seconds: int,
        settings_json: Dict[str, Any],
        output_dir: Path,
    ) -> MusicGenResult:
        seed = settings_json.get("seed")
        payload: dict[str, Any] = {
            "prompt": prompt,
            "lyrics": settings_json.get("lyrics") or "",
            "vocal_language": settings_json.get("vocal_language") or "km",
            "audio_duration": int(duration_seconds),
            "audio_format": "mp3",
            "model": self.model_id,
            "thinking": self.thinking,
            "inference_steps": 8,
            "batch_size": 1,
            "use_random_seed": seed is None,
            "seed": int(seed) if seed is not None else -1,
            "use_cot_caption": True,
            "use_cot_language": True,
        }
        bpm = settings_json.get("bpm")
        if bpm is not None:
            payload["bpm"] = int(bpm)
        if settings_json.get("guidance_scale") is not None:
            payload["guidance_scale"] = float(settings_json["guidance_scale"])
        if negative_prompt:
            if self.thinking:
                payload["lm_negative_prompt"] = str(negative_prompt)[:1000]
            else:
                payload["prompt"] = f"{prompt}\nAvoid: {str(negative_prompt)[:1000]}"

        timeout = httpx.Timeout(connect=15.0, read=120.0, write=30.0, pool=15.0)
        with httpx.Client(timeout=timeout, transport=self.transport) as client:
            health_response = client.get(
                f"{self.api_url}/health",
                headers=self._headers(),
            )
            health_data = self._unwrap_response(health_response, "health check")
            if not isinstance(health_data, dict) or str(health_data.get("status", "")).lower() != "ok":
                raise RuntimeError("ACE-Step health check did not report a healthy service.")

            submit_response = client.post(
                f"{self.api_url}/release_task",
                json=payload,
                headers=self._headers(),
            )
            submit_data = self._unwrap_response(submit_response, "task submission")
            if not isinstance(submit_data, dict) or not submit_data.get("task_id"):
                raise RuntimeError("ACE-Step did not return a generation task ID.")
            task_id = str(submit_data["task_id"])

            deadline = time.monotonic() + self.generation_timeout_seconds
            result_record: Optional[dict[str, Any]] = None
            while time.monotonic() < deadline:
                query_response = client.post(
                    f"{self.api_url}/query_result",
                    json={"task_id_list": [task_id]},
                    headers=self._headers(),
                )
                query_data = self._unwrap_response(query_response, "task polling")
                record = self._task_record(query_data, task_id)
                try:
                    task_status = int(record.get("status", 0))
                except (TypeError, ValueError):
                    raise RuntimeError("ACE-Step returned an invalid task status.")
                if task_status == 1:
                    result_record = self._result_record(record)
                    break
                if task_status == 2:
                    failure = record.get("error") or record.get("message") or record.get("result") or "generation failed"
                    raise RuntimeError(f"ACE-Step generation failed: {str(failure)[:300]}")
                if task_status != 0:
                    raise RuntimeError(f"ACE-Step returned unsupported task status {task_status}.")
                time.sleep(self.poll_interval_seconds)

            if result_record is None:
                raise TimeoutError(
                    f"ACE-Step generation exceeded {self.generation_timeout_seconds} seconds."
                )

            file_value = result_record.get("file")
            if not isinstance(file_value, str) or not file_value:
                raise RuntimeError("ACE-Step completed without an audio file URL.")
            audio_endpoint = self._audio_endpoint(file_value)
            download_headers = (
                {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
            )
            with client.stream(
                "GET",
                f"{self.api_url}{audio_endpoint}",
                headers=download_headers,
            ) as audio_response:
                audio_response.raise_for_status()
                mime_type = audio_response.headers.get(
                    "content-type", "audio/mpeg"
                ).split(";", 1)[0].lower()
                extension, normalized_mime = self._AUDIO_MIME_EXTENSIONS.get(
                    mime_type, (".mp3", "audio/mpeg")
                )
                output_path = output_dir / f"ace_step_output{extension}"
                downloaded_bytes = 0
                try:
                    with output_path.open("wb") as output_file:
                        for chunk in audio_response.iter_bytes(chunk_size=1024 * 1024):
                            downloaded_bytes += len(chunk)
                            if downloaded_bytes > 250 * 1024 * 1024:
                                raise RuntimeError("ACE-Step audio output exceeds the 250 MB limit.")
                            output_file.write(chunk)
                    if downloaded_bytes == 0:
                        raise RuntimeError("ACE-Step audio output is empty.")
                except Exception:
                    output_path.unlink(missing_ok=True)
                    raise

        metas = result_record.get("metas") or {}
        actual_duration = metas.get("duration") if isinstance(metas, dict) else None
        try:
            result_duration = float(actual_duration or duration_seconds)
        except (TypeError, ValueError):
            result_duration = float(duration_seconds)
        return MusicGenResult(
            output_path=output_path,
            mime_type=normalized_mime,
            duration_seconds=result_duration,
            engine_used="ace-step-1.5-remote",
        )


class MockMusicAdapter(MusicEngineAdapter):
    """CPU/M1-safe mock adapter producing real playable pentatonic/harmonic audio."""

    def generate(
        self,
        prompt: str,
        negative_prompt: Optional[str],
        duration_seconds: int,
        settings_json: Dict[str, Any],
        output_dir: Path,
    ) -> MusicGenResult:
        sr = 22050
        dur = min(max(int(duration_seconds), 5), 30)  # Cap local mock synthesis to 30s for fast dev
        t = np.linspace(0, dur, int(sr * dur), endpoint=False)
        # Khmer pentatonic-inspired chord progression (C, D, E, G, A)
        freqs = [261.63, 293.66, 329.63, 392.00, 440.00]
        seed = abs(hash(prompt)) % len(freqs)
        base_f = freqs[seed]
        envelope = np.sin(np.pi * (t % 2.0) / 2.0) ** 0.7
        signal = (
            0.35 * np.sin(2 * np.pi * base_f * t)
            + 0.20 * np.sin(2 * np.pi * (base_f * 1.5) * t)
            + 0.12 * np.sin(2 * np.pi * (base_f * 2.0) * t)
        ) * envelope
        pcm = np.int16(np.clip(signal, -0.95, 0.95) * 32767)

        wav_path = output_dir / "mock_music.wav"
        with wave.open(str(wav_path), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            wf.writeframes(pcm.tobytes())

        mp3_path = output_dir / "mock_music.mp3"
        try:
            transcode_to_mp3(wav_path, mp3_path)
            return MusicGenResult(mp3_path, "audio/mpeg", float(dur), "ace-step-mock-cpu")
        except Exception:
            return MusicGenResult(wav_path, "audio/wav", float(dur), "ace-step-mock-cpu")
