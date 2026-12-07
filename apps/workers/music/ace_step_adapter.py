"""
Modular AI Music Generation Adapter.
- ACEStepRemoteAdapter: Calls a remote NVIDIA GPU worker running ACE-Step.
- MockMusicAdapter: Local CPU / Apple Silicon M1 safe mode that synthesizes a real,
  playable harmonic WAV/MP3 track using numpy + FFmpeg so full end-to-end workflows
  (queue -> storage -> library -> waveform player -> download) can be tested locally.
"""

from __future__ import annotations

import wave
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Optional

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
    """Remote NVIDIA GPU inference adapter for ACE-Step."""

    def __init__(self, worker_url: str, shared_secret: str) -> None:
        self.worker_url = worker_url.rstrip("/")
        self.shared_secret = shared_secret

    def generate(
        self,
        prompt: str,
        negative_prompt: Optional[str],
        duration_seconds: int,
        settings_json: Dict[str, Any],
        output_dir: Path,
    ) -> MusicGenResult:
        headers = {"X-Worker-Secret": self.shared_secret} if self.shared_secret else {}
        payload = {
            "model": "ace-step",
            "prompt": prompt,
            "negative_prompt": negative_prompt or "",
            "duration_seconds": duration_seconds,
            "bpm": settings_json.get("bpm", 110),
            "guidance_scale": settings_json.get("guidance_scale", 7.5),
            "seed": settings_json.get("seed"),
        }
        with httpx.Client(timeout=600.0) as client:
            resp = client.post(f"{self.worker_url}/infer/music", json=payload, headers=headers)
            resp.raise_for_status()
            out_file = output_dir / "ace_step_output.wav"
            out_file.write_bytes(resp.content)

        mp3_path = output_dir / "ace_step_output.mp3"
        transcode_to_mp3(out_file, mp3_path)
        return MusicGenResult(
            output_path=mp3_path,
            mime_type="audio/mpeg",
            duration_seconds=float(duration_seconds),
            engine_used="ace-step-remote-gpu",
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
