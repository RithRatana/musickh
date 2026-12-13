"""
Modular AI Music Generation Adapter.
- ACEStepRemoteAdapter: Calls a remote NVIDIA GPU worker running ACE-Step 1.5
  (with automatic backward-compatible fallback to ACE-Step v1 if staged).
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


def build_instrumental_structure_tags(
    duration_seconds: int,
    arrangement: Dict[str, Any] | None = None,
) -> str:
    """Build Suno-like instrumental section tags so ACE-Step creates dynamic verse/chorus/solo structure."""
    arr = arrangement or {}
    custom_structure = str(arr.get("structure") or "").strip()
    if custom_structure and "[" in custom_structure and "]" in custom_structure:
        return custom_structure

    dur = max(10, int(duration_seconds))
    if dur <= 45:
        return "[intro]\n\n[verse]\n\n[chorus]\n\n[outro]"
    if dur <= 120:
        return "[intro]\n\n[verse 1]\n\n[chorus]\n\n[instrumental break]\n\n[chorus]\n\n[outro]"
    return (
        "[intro]\n\n"
        "[verse 1]\n\n"
        "[pre-chorus]\n\n"
        "[chorus]\n\n"
        "[verse 2]\n\n"
        "[chorus]\n\n"
        "[guitar solo]\n\n"
        "[bridge]\n\n"
        "[chorus]\n\n"
        "[outro]"
    )


class ACEStepRemoteAdapter(MusicEngineAdapter):
    """Remote NVIDIA GPU inference adapter for ACE-Step 1.5 (and v1 fallback)."""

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
        instrumental_only = bool(settings_json.get("instrumental_only", True))
        lyrics = (
            build_instrumental_structure_tags(duration_seconds, arrangement)
            if instrumental_only
            else str(settings_json.get("lyrics") or "")
        )
        # Ensure original copyright-safe text-only conditioning (never pass negative_prompt to fail 400)
        enriched_prompt = prompt.strip()
        if instrumental_only and "no vocals" not in enriched_prompt.lower() and "instrumental" not in enriched_prompt.lower():
            enriched_prompt = f"{enriched_prompt}, strictly instrumental, no vocals, studio stereo master"

        payload = {
            "model": str(settings_json.get("model") or "ace-step-1.5"),
            "prompt": enriched_prompt,
            "lyrics": lyrics,
            "duration_seconds": duration_seconds,
            "bpm": settings_json.get("bpm", 86),
            "keyscale": settings_json.get("key_scale") or settings_json.get("keyscale") or "",
            "timesignature": settings_json.get("time_signature") or "4",
            "genre": settings_json.get("genre", "ballad"),
            "mood": settings_json.get("mood", "emotional"),
            "instruments": instruments,
            "arrangement": arrangement,
            "recreation_mode": recreation_mode,
            "instrumental_only": instrumental_only,
            "audio_conditioning_enabled": False,  # Never condition on original copyrighted instrumental
            "thinking": bool(settings_json.get("thinking", True)),
            "infer_step": int(settings_json.get("infer_step", 60)),
            "guidance_scale": float(settings_json.get("guidance_scale", 7.5)),
            "seed": settings_json.get("seed"),
        }
        with httpx.Client(timeout=600.0) as client:
            resp = client.post(f"{self.worker_url}/infer/music", json=payload, headers=headers)
            resp.raise_for_status()
            out_file = output_dir / "ace_step_output.wav"
            out_file.write_bytes(resp.content)
            engine_header = resp.headers.get("X-Music-Engine", "ace-step-1.5-remote-gpu")

        return MusicGenResult(
            output_path=out_file,
            mime_type="audio/wav",
            duration_seconds=float(duration_seconds),
            engine_used=engine_header,
        )


def resolve_auto_arrangement(
    *,
    arrangement_mode: str,
    genre: str | None,
    mood: str | None,
    bpm: float | None,
    instruments: list[str] | None,
    arrangement: Dict[str, Any] | None,
    melody_summary: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    """Automatically choose a cohesive, Suno-grade original arrangement from detected tempo & key when in Auto mode."""
    detected_bpm = float((melody_summary or {}).get("estimated_bpm") or 92.0)
    detected_key = str((melody_summary or {}).get("estimated_key") or "")
    is_minor = "minor" in detected_key.lower()

    is_auto = (arrangement_mode or "auto").strip().lower() == "auto" or (genre or "").strip().lower() == "auto"
    final_bpm = detected_bpm if (is_auto or not bpm) else float(bpm)
    final_bpm = max(62.0, min(176.0, final_bpm))

    if is_auto:
        if final_bpm < 88:
            auto_genre = "Modern Cinematic Pop Ballad"
            auto_mood = "Deeply Emotional & Warm" if is_minor else "Romantic & Uplifting"
            auto_insts = [
                "grand studio piano",
                "warm fingerstyle acoustic guitar",
                "lush cinematic orchestral strings",
                "deep warm electric bass",
                "soft dynamic live ballad drums",
            ]
            auto_arr = {
                "drums_style": "soft dynamic studio ballad drums with expressive cymbal swells in the chorus",
                "bass_style": "warm melodic electric bass anchoring the chords",
                "chord_progression": "rich original emotional chord progression with smooth voice-leading",
                "harmony_texture": "wide stereo orchestral strings and delicate ambient piano pads",
                "structure": "intimate intro, gentle verse, soaring full-band chorus, expressive melodic bridge, grand final chorus, warm outro",
                "dynamics": "intimate verse building effortlessly into a powerful, radio-ready chorus",
            }
        elif final_bpm <= 114:
            auto_genre = "Modern Studio Pop / R&B Soul"
            auto_mood = "Soulful & Emotional" if is_minor else "Warm & Uplifting"
            auto_insts = [
                "warm Rhodes electric piano",
                "clean expressive electric guitar",
                "silky atmospheric synth pads",
                "tight melodic bass guitar",
                "crisp modern studio live drums",
            ]
            auto_arr = {
                "drums_style": "crisp modern pocket studio drums with tight kick and silky hi-hats",
                "bass_style": "warm punchy melodic bassline",
                "chord_progression": "modern original soulful chord progression with lush seventh voicings",
                "harmony_texture": "wide stereo layered pads and subtle counter-melody guitar fills",
                "structure": "clean intro, groovy verse, anthemic chorus, melodic instrumental break, final chorus, smooth outro",
                "dynamics": "smooth verse-to-chorus lift leaving clean midrange pocket for lead vocals",
            }
        else:
            auto_genre = "Modern Pop / Synth-Pop"
            auto_mood = "Passionate & Driving" if is_minor else "Energetic & Euphoric"
            auto_insts = [
                "bright studio piano chords",
                "wide shimmering synth pads",
                "clean rhythmic electric guitar",
                "punchy modern sub bass",
                "tight energetic pop drums",
            ]
            auto_arr = {
                "drums_style": "tight punchy modern pop drums with crisp snare and driving groove",
                "bass_style": "punchy warm synth and electric bass",
                "chord_progression": "uplifting original commercial pop chord progression",
                "harmony_texture": "wide crystalline stereo synths and rich harmonic sheen",
                "structure": "hook intro, rhythmic verse, explosive anthemic chorus, dynamic bridge, big final chorus, clean outro",
                "dynamics": "high-energy polished commercial build with clear vocal headroom",
            }
        return {
            "genre": auto_genre,
            "mood": auto_mood,
            "bpm": round(final_bpm, 1),
            "instruments": auto_insts,
            "arrangement": auto_arr,
        }

    return {
        "genre": (genre or "Modern Pop").strip(),
        "mood": (mood or "Emotional").strip(),
        "bpm": round(final_bpm, 1),
        "instruments": list(instruments or []),
        "arrangement": dict(arrangement or {}),
    }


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
    """Build Suno-grade text-only ACE-Step 1.5 studio prompt — 100% original copyright-free music, zero artifacts."""
    arr = arrangement or {}
    genre_clean = (genre or "Modern Pop Ballad").strip()
    mood_clean = (mood or "Emotional").strip()
    is_ballad = any(k in genre_clean.lower() for k in ("ballad", "khmer", "acoustic", "romantic", "sad", "slow"))

    if instruments:
        inst_text = ", ".join(instruments)
    elif is_ballad:
        inst_text = (
            "grand studio piano, warm fingerstyle acoustic guitar, lush cinematic orchestral strings, "
            "clean electric guitar melodic fills, warm electric bass, soft dynamic studio live drums"
        )
    else:
        inst_text = "warm piano, expressive clean electric guitar, deep melodic studio bass, crisp modern live drums, lush wide synth pads"

    drums = arr.get("drums_style") or ("soft dynamic ballad drums with gentle cymbal swells" if is_ballad else "modern punchy studio drums")
    bass = arr.get("bass_style") or "warm melodic bassline"
    chords = arr.get("chord_progression") or "rich emotive original chord progression"
    harmony = arr.get("harmony_texture") or "lush wide stereo strings and warm harmonic layers"
    dynamics = arr.get("dynamics") or "gentle intimate intro building smoothly into an emotional full-band chorus"
    structure = arr.get("structure") or "intro, verse, chorus, instrumental bridge, final chorus, warm outro"

    key_hint = (melody_summary or {}).get("estimated_key")
    parts = [
        f"Flawless commercial studio-mastered instrumental-only {genre_clean} production, {mood_clean} mood, {round(float(bpm))} BPM.",
        f"Instruments: {inst_text}.",
        f"Rhythm & bass: {drums}; {bass}.",
        f"Harmony: {chords}; {harmony}.",
        f"Structure & dynamics: {structure}; {dynamics}.",
    ]
    if key_hint:
        parts.append(f"Harmonic key: {key_hint} (aligned cleanly for lead vocal accompaniment).")
    if recreation_mode == "authorized_melody_recreation":
        parts.append("100% newly performed original backing arrangement only, strictly instrumental.")
    else:
        parts.append("100% original copyright-free composition, brand-new original melody and chord progression, strictly instrumental.")
    parts.append(
        "Crystal clear commercial mix, cohesive musical phrasing, pristine stereo separation, warm analog depth, "
        "clean midrange space for lead vocals, zero noise, zero distortion, no vocals, no singing, no backing vocals, no humming."
    )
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
