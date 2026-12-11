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
        recreation_mode = str(settings_json.get("recreation_mode") or "original_composition")
        arrangement = settings_json.get("arrangement") or {}
        instruments = settings_json.get("instruments") or []
        payload = {
            "model": "ace-step",
            "prompt": prompt,
            "negative_prompt": negative_prompt or "",
            "duration_seconds": duration_seconds,
            "bpm": settings_json.get("bpm", 110),
            "genre": settings_json.get("genre", "pop"),
            "mood": settings_json.get("mood", "uplifting"),
            "instruments": instruments,
            "arrangement": arrangement,
            "recreation_mode": recreation_mode,
            "instrumental_only": True,
            "audio_conditioning_enabled": False,  # Never condition on original instrumental
            "guidance_scale": settings_json.get("guidance_scale", 7.5),
            "seed": settings_json.get("seed"),
        }
        with httpx.Client(timeout=600.0) as client:
            resp = client.post(f"{self.worker_url}/infer/music", json=payload, headers=headers)
            resp.raise_for_status()
            out_file = output_dir / "ace_step_output.wav"
            out_file.write_bytes(resp.content)

        return MusicGenResult(
            output_path=out_file,
            mime_type="audio/wav",
            duration_seconds=float(duration_seconds),
            engine_used="ace-step-remote-gpu",
        )


def build_instrumental_prompt(
    *,
    genre: str,
    mood: str,
    bpm: float,
    instruments: list[str] | None = None,
    arrangement: Dict[str, Any] | None = None,
    recreation_mode: str = "original_composition",
    melody_summary: Dict[str, Any] | None = None,
) -> str:
    """Build text-only ACE-Step conditioning prompt without ever referencing original instrumental audio."""
    arr = arrangement or {}
    inst_text = ", ".join(instruments) if instruments else "piano, bass, drums, synth pad"
    drums = arr.get("drums_style") or "modern studio drums"
    bass = arr.get("bass_style") or "warm rhythmic bassline"
    chords = arr.get("chord_progression") or "original harmonic progression"
    harmony = arr.get("harmony_texture") or "layered atmospheric pads"
    dynamics = arr.get("dynamics") or "dynamic verse-to-chorus build"
    structure = arr.get("structure") or "intro, verse, chorus, outro"

    parts = [
        f"Instrumental-only {genre} arrangement, {mood} mood, {round(float(bpm))} BPM.",
        f"Featured instruments: {inst_text}.",
        f"Drums & percussion: {drums}. Bass line: {bass}.",
        f"Chord progression: {chords}. Harmony & texture: {harmony}.",
        f"Song structure: {structure}. Dynamics: {dynamics}.",
    ]
    if recreation_mode == "authorized_melody_recreation" and melody_summary:
        key_hint = melody_summary.get("estimated_key")
        if key_hint:
            parts.append(f"Harmonic key alignment: {key_hint} (new original backing arrangement only, no vocals).")
    else:
        parts.append("Completely original composition, original melody and chord progression, no vocals.")
    return " ".join(parts)


class MockMusicAdapter(MusicEngineAdapter):
    """CPU/M1-safe mock adapter synthesizing a multi-layer arrangement (drums, bass, chords, pad) for local testing."""

    def generate(
        self,
        prompt: str,
        negative_prompt: Optional[str],
        duration_seconds: int,
        settings_json: Dict[str, Any],
        output_dir: Path,
    ) -> MusicGenResult:
        sr = 44100
        dur = min(max(int(duration_seconds), 4), 180)
        n_samples = int(sr * dur)
        t = np.linspace(0, dur, n_samples, endpoint=False)
        bpm = float(settings_json.get("bpm") or 105.0)
        bpm = max(60.0, min(180.0, bpm))
        beat_sec = 60.0 / bpm

        # Original chord progression (vi - IV - I - V or Khmer pentatonic progression)
        chords_hz = [
            (220.00, 261.63, 329.63),  # Am
            (174.61, 220.00, 261.63),  # F
            (261.63, 329.63, 392.00),  # C
            (196.00, 246.94, 293.66),  # G
        ]
        seed = abs(hash(prompt)) % len(chords_hz)
        bar_sec = beat_sec * 4.0
        signal = np.zeros(n_samples, dtype=np.float64)

        # Chords + Bass per sample block
        for i, chord in enumerate(chords_hz):
            root = chord[0] / 2.0
            mask = ((t // bar_sec).astype(int) + seed) % len(chords_hz) == i
            if not np.any(mask):
                continue
            tm = t[mask]
            pad_env = 0.5 + 0.5 * np.sin(np.pi * (tm % bar_sec) / bar_sec)
            chord_wave = (
                0.14 * np.sin(2 * np.pi * chord[0] * tm)
                + 0.11 * np.sin(2 * np.pi * chord[1] * tm)
                + 0.09 * np.sin(2 * np.pi * chord[2] * tm)
            ) * pad_env
            bass_env = np.exp(-3.5 * (tm % beat_sec))
            bass_wave = 0.22 * np.sin(2 * np.pi * root * tm) * bass_env
            signal[mask] += chord_wave + bass_wave

        # Kick + hi-hat percussion grid
        beat_phase = t % beat_sec
        kick = 0.28 * np.sin(2 * np.pi * (55.0 + 70.0 * np.exp(-25.0 * beat_phase)) * beat_phase) * np.exp(-12.0 * beat_phase)
        sub_phase = t % (beat_sec / 2.0)
        rng = np.random.default_rng(seed + 42)
        hat_noise = rng.uniform(-1.0, 1.0, size=n_samples)
        hihat = 0.045 * hat_noise * np.exp(-45.0 * sub_phase)
        signal += kick + hihat

        # Soft fade in/out for clean arrangement edges
        fade_len = min(int(0.05 * sr), n_samples // 4)
        if fade_len > 0:
            fade = np.linspace(0.0, 1.0, fade_len)
            signal[:fade_len] *= fade
            signal[-fade_len:] *= fade[::-1]

        pcm = np.int16(np.clip(signal, -0.92, 0.92) * 32767)

        wav_path = output_dir / "mock_music.wav"
        with wave.open(str(wav_path), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            stereo = np.column_stack([pcm, pcm]).ravel()
            wf.writeframes(stereo.tobytes())

        mp3_path = output_dir / "mock_music.mp3"
        try:
            transcode_to_mp3(wav_path, mp3_path, bitrate="192k")
            return MusicGenResult(mp3_path, "audio/mpeg", float(dur), "ace-step-mock-cpu")
        except Exception:
            return MusicGenResult(wav_path, "audio/wav", float(dur), "ace-step-mock-cpu")
