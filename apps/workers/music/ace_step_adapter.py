"""
Modular AI Music Generation Adapter.
- ACEStepRemoteAdapter: Calls a remote NVIDIA GPU worker running ACE-Step 1.5
  (with automatic backward-compatible fallback to ACE-Step v1 if staged).
- MockMusicAdapter: Local CPU / Apple Silicon M1 safe mode that synthesizes a real,
  playable harmonic WAV/MP3 track using numpy + FFmpeg so full end-to-end workflows
  (queue -> storage -> library -> waveform player -> download) can be tested locally.
"""

from __future__ import annotations

import subprocess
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

    def generate_cover(
        self,
        *,
        reference_audio_path: Path,
        prompt: str,
        duration_seconds: float,
        output_dir: Path,
        ref_audio_strength: float = 0.55,
        infer_step: int = 27,
        guidance_scale: float = 12.0,
        seed: int = 42,
        bpm: float | None = None,
        key_scale: str = "",
    ) -> MusicGenResult:
        """Suno-style Audio2Audio cover re-synthesis conditioned on an original template.

        The worker supplies the separated original instrumental as template conditioning.
        Its default strength represents approximately 40% original harmonic/tempo identity;
        prompt freedom represents the remaining approximately 60% new arrangement. The model
        strength scalar is deliberately not represented as an exact measurable audio percentage.
        Automatically chunks songs > 200s with
        seamless crossfade so 5-6 minute Khmer songs cover the full duration.
        """
        import subprocess

        headers = {"X-Worker-Secret": self.shared_secret} if self.shared_secret else {}
        output_dir.mkdir(parents=True, exist_ok=True)
        total_dur = max(5.0, float(duration_seconds))
        chunk_len = 220.0
        overlap = 2.0

        def _call_chunk(chunk_in: Path, seg_dur: float, out_wav: Path) -> str:
            upload_path = chunk_in
            temp_mp3: Path | None = None
            if chunk_in.suffix.lower() == ".wav" and chunk_in.stat().st_size > 12 * 1024 * 1024:
                candidate = output_dir / f"_{chunk_in.stem}_up.flac"
                proc = subprocess.run(
                    ["ffmpeg", "-y", "-i", str(chunk_in), "-vn", "-acodec", "flac", "-compression_level", "2", str(candidate)],
                    capture_output=True,
                    timeout=60,
                )
                if proc.returncode == 0 and candidate.is_file():
                    upload_path = candidate
                    temp_mp3 = candidate
            try:
                with upload_path.open("rb") as fh:
                    ext_up = upload_path.suffix.lower()
                    mime = "audio/flac" if ext_up == ".flac" else ("audio/mpeg" if ext_up == ".mp3" else "audio/wav")
                    files = {"audio": (upload_path.name, fh, mime)}
                    data = {
                        "prompt": prompt,
                        "duration_seconds": str(max(5, min(int(round(seg_dur)), 240))),
                        "ref_audio_strength": str(ref_audio_strength),
                        "infer_step": str(infer_step),
                        "guidance_scale": str(guidance_scale),
                        "seed": str(seed),
                        "bpm": str(round(float(bpm), 1)) if bpm else "",
                        "key_scale": str(key_scale or ""),
                        "output_format": "flac",
                    }
                    timeout = httpx.Timeout(connect=30.0, read=600.0, write=300.0, pool=30.0)
                    with httpx.Client(timeout=timeout) as client:
                        resp = client.post(
                            f"{self.worker_url}/infer/music-cover",
                            data=data,
                            files=files,
                            headers=headers,
                        )
                        resp.raise_for_status()
                        ctype = resp.headers.get("content-type", "").lower()
                        if "mpeg" in ctype or "mp3" in ctype or "flac" in ctype:
                            dl_ext = ".flac" if "flac" in ctype else ".mp3"
                            tmp_dl = out_wav.with_suffix(dl_ext)
                            tmp_dl.write_bytes(resp.content)
                            subprocess.run(
                                ["ffmpeg", "-y", "-i", str(tmp_dl), "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(out_wav)],
                                check=True,
                                capture_output=True,
                            )
                            tmp_dl.unlink(missing_ok=True)
                        else:
                            out_wav.write_bytes(resp.content)
                        return resp.headers.get("X-Music-Engine", "ace-step-1.0-audio2audio-cover")
            finally:
                if temp_mp3 and temp_mp3.exists():
                    temp_mp3.unlink(missing_ok=True)

        final_wav = output_dir / "ace_step_cover_instrumental.wav"
        if total_dur <= 230.0:
            engine = _call_chunk(reference_audio_path, total_dur, final_wav)
        else:
            segments: list[tuple[float, float]] = []
            pos = 0.0
            while pos < total_dur:
                rem = total_dur - pos
                if rem <= chunk_len + 15.0:
                    segments.append((pos, rem))
                    break
                segments.append((pos, chunk_len + overlap))
                pos += chunk_len

            chunk_outs: list[Path] = []
            engine = "ace-step-1.0-audio2audio-cover"
            for idx, (start, seg_dur) in enumerate(segments):
                c_in = output_dir / f"_a2a_in_{idx}.flac"
                c_out = output_dir / f"_a2a_out_{idx}.wav"
                subprocess.run(
                    [
                        "ffmpeg", "-y", "-ss", f"{start:.3f}", "-t", f"{seg_dur:.3f}",
                        "-i", str(reference_audio_path), "-vn", "-ar", "48000", "-ac", "2",
                        "-acodec", "flac", "-compression_level", "2", str(c_in),
                    ],
                    check=True,
                    capture_output=True,
                )
                engine = _call_chunk(c_in, seg_dur, c_out)
                chunk_outs.append(c_out)

            if len(chunk_outs) == 1:
                final_wav.write_bytes(chunk_outs[0].read_bytes())
            else:
                cmd = ["ffmpeg", "-y"]
                for co in chunk_outs:
                    cmd.extend(["-i", str(co)])
                fc_parts = []
                prev = "[0:a]"
                for i in range(1, len(chunk_outs)):
                    out_lbl = "[aout]" if i == len(chunk_outs) - 1 else f"[m{i}]"
                    fc_parts.append(f"{prev}[{i}:a]acrossfade=d={overlap:.2f}:c1=qsin:c2=qsin{out_lbl}")
                    prev = out_lbl
                cmd.extend(["-filter_complex", ";".join(fc_parts), "-map", "[aout]", "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(final_wav)])
                subprocess.run(cmd, check=True, capture_output=True)

        return MusicGenResult(
            output_path=final_wav,
            mime_type="audio/wav",
            duration_seconds=total_dur,
            engine_used=engine,
        )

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

        req_dur = max(5, min(int(duration_seconds), 240))
        payload = {
            "model": str(settings_json.get("model") or "ace-step-1.5"),
            "prompt": enriched_prompt,
            "lyrics": lyrics,
            "duration_seconds": req_dur,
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
            "infer_step": int(settings_json.get("infer_step", 12)),
            "guidance_scale": float(settings_json.get("guidance_scale", 7.0)),
            "seed": settings_json.get("seed"),
            "output_format": "flac",
        }
        with httpx.Client(timeout=600.0) as client:
            resp = client.post(f"{self.worker_url}/infer/music", json=payload, headers=headers)
            resp.raise_for_status()
            out_file = output_dir / "ace_step_output.wav"
            ctype = resp.headers.get("content-type", "").lower()
            if "mpeg" in ctype or "mp3" in ctype or "flac" in ctype:
                dl_ext = ".flac" if "flac" in ctype else ".mp3"
                tmp_dl = output_dir / f"_ace_step_dl{dl_ext}"
                tmp_dl.write_bytes(resp.content)
                subprocess.run(
                    ["ffmpeg", "-y", "-i", str(tmp_dl), "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(out_file)],
                    check=True,
                    capture_output=True,
                )
                tmp_dl.unlink(missing_ok=True)
            else:
                out_file.write_bytes(resp.content)
            engine_header = resp.headers.get("X-Music-Engine", "ace-step-1.5-remote-gpu")

        # If target song exceeds ACE-Step's 240s single-pass cap, generate a fresh continuation section
        # with the same BPM/key (never self-looping identical bars) and crossfade to exact target length.
        if float(duration_seconds) > float(req_dur) + 1.0:
            rem_dur = max(10, min(int(round(float(duration_seconds) - float(req_dur) + 4.0)), 240))
            ext_payload = dict(payload)
            ext_payload["duration_seconds"] = rem_dur
            ext_payload["lyrics"] = "[bridge]\n\n[chorus]\n\n[outro]"
            if ext_payload.get("seed") is not None:
                ext_payload["seed"] = int(ext_payload["seed"]) + 1
            seg2_wav = output_dir / "ace_step_seg2.wav"
            with httpx.Client(timeout=600.0) as client:
                resp2 = client.post(f"{self.worker_url}/infer/music", json=ext_payload, headers=headers)
                resp2.raise_for_status()
                ctype2 = resp2.headers.get("content-type", "").lower()
                if "mpeg" in ctype2 or "mp3" in ctype2 or "flac" in ctype2:
                    dl_ext2 = ".flac" if "flac" in ctype2 else ".mp3"
                    tmp_dl2 = output_dir / f"_ace_step_dl2{dl_ext2}"
                    tmp_dl2.write_bytes(resp2.content)
                    subprocess.run(
                        ["ffmpeg", "-y", "-i", str(tmp_dl2), "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(seg2_wav)],
                        check=True,
                        capture_output=True,
                    )
                    tmp_dl2.unlink(missing_ok=True)
                else:
                    seg2_wav.write_bytes(resp2.content)
            ext_wav = output_dir / "ace_step_extended.wav"
            xfade = 4.0
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", str(out_file), "-i", str(seg2_wav),
                    "-filter_complex", f"[0:a][1:a]acrossfade=d={xfade:.1f}:c1=qsin:c2=qsin[out]",
                    "-map", "[out]", "-t", f"{float(duration_seconds):.2f}",
                    "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(ext_wav),
                ],
                check=True,
                capture_output=True,
            )
            if ext_wav.is_file() and ext_wav.stat().st_size > 0:
                out_file = ext_wav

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
            auto_genre = "Modern Pop Ballad"
            auto_mood = "emotional, dramatic, warm" if is_minor else "romantic, uplifting, warm"
            auto_insts = [
                "punchy live drums",
                "deep kick drum",
                "crisp snare",
                "deep warm electric bass",
                "grand piano",
                "acoustic guitar",
                "lush strings",
            ]
            auto_arr = {
                "drums_style": "punchy live studio drums, deep kick drum, crisp snare, driving ballad beat",
                "bass_style": "deep punchy electric bass guitar",
                "chord_progression": "rich emotional chord progression",
                "harmony_texture": "wide stereo strings and grand piano chords",
                "structure": "full band groove, strong chorus drop",
                "dynamics": "powerful full-band chorus with tight kick and bass",
            }
        elif final_bpm <= 114:
            auto_genre = "Modern Pop, R&B Soul"
            auto_mood = "soulful, emotional, groovy" if is_minor else "warm, uplifting, groovy"
            auto_insts = [
                "punchy modern drums",
                "tight kick drum",
                "crisp snare",
                "punchy bass guitar",
                "electric piano",
                "clean electric guitar",
                "warm synth pads",
            ]
            auto_arr = {
                "drums_style": "punchy modern studio drums, tight kick drum, crisp snare, groovy hi-hats",
                "bass_style": "deep punchy melodic bassline",
                "chord_progression": "modern soulful chord progression",
                "harmony_texture": "wide stereo pads and rhythmic guitar",
                "structure": "full band groove, punchy chorus",
                "dynamics": "driving beat with clean vocal space",
            }
        else:
            auto_genre = "Modern Pop, Dance Pop"
            auto_mood = "energetic, passionate, driving" if is_minor else "energetic, euphoric, driving"
            auto_insts = [
                "hard-hitting pop drums",
                "punchy kick drum",
                "snappy snare",
                "punchy sub bass",
                "bright piano chords",
                "shimmering synth pads",
                "rhythmic electric guitar",
            ]
            auto_arr = {
                "drums_style": "hard-hitting modern pop drums, punchy kick, snappy snare, driving groove",
                "bass_style": "deep punchy synth bass and electric bass",
                "chord_progression": "uplifting commercial pop chord progression",
                "harmony_texture": "wide stereo synths and rich harmonic layers",
                "structure": "high-energy full band groove, explosive chorus",
                "dynamics": "punchy commercial pop mix",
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


def is_vocal_reference_conditioning_ready(checks: Dict[str, Any] | None) -> bool:
    """Audio2Audio cover requires a healthy v1.5 cover daemon or a ready v1.0 fallback."""
    ready = checks or {}
    return bool((ready.get("ace_step_v15_ready") and ready.get("ace_step_v15_daemon_ready")) or ready.get("ace_step_v1_ready"))


def merge_instrumental_style_prompt(base_prompt: str, custom_style_prompt: str | None) -> str:
    """Add user style direction without discarding mandatory recreation-mode constraints."""
    custom = str(custom_style_prompt or "").strip()
    base = str(base_prompt or "").strip()
    if not custom:
        return base
    if not base:
        return custom
    return f"{custom}, {base}"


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
    """Build crisp comma-separated ACE-Step studio tags with punchy drums, deep bass, and full-band groove."""
    arr = arrangement or {}
    genre_clean = (genre or "Modern Pop Ballad").strip()
    mood_clean = (mood or "emotional").strip()

    if instruments:
        inst_text = ", ".join(instruments)
    else:
        inst_text = "punchy live drums, deep kick drum, crisp snare, deep electric bass, grand piano, acoustic guitar, lush strings"

    drum_mode = str(arr.get("drum_mode") or "auto").strip().lower()
    drums = arr.get("drums_style") or "punchy live studio drums, deep kick drum, crisp snare, strong rhythmic beat"
    if drum_mode == "off":
        drums = "no drums, no snare, no percussion, no drum machine, no 808"
    elif drum_mode == "on":
        drums = f"prominent rhythmic drums: {drums}"
    bass = arr.get("bass_style") or "deep punchy electric bass"
    key_hint = (melody_summary or {}).get("estimated_key")

    tags = [
        "studio instrumental backing track",
        "no vocals",
        "rich melody and harmony",
        "full band arrangement",
        genre_clean,
        mood_clean,
        f"{round(float(bpm))} bpm",
        inst_text,
        drums,
        bass,
        "warm commercial studio master",
        "crystal clear stereo mix",
        "ultra clean lossless studio recording",
        "zero background noise",
        "crisp high frequencies",
        "prominent audible eighth-note hi-hats and bright 6-14kHz cymbal transients",
        "clear snare backbeat with audible 2-6kHz noise-band crack",
        "full professionally produced drum kit, punchy kick, crisp snare, continuous hi-hats",
        "percussion must remain audible throughout every section",
    ]
    if key_hint:
        tags.append(f"key of {key_hint}")
    if recreation_mode in ("authorized_melody_recreation", "classic_cover"):
        tags.extend([
            "preserve the supplied vocal melody contour, note order, and phrase timing as the lead",
            "compose a fresh backing arrangement around the converted vocal melody",
            "harmonize the vocal melody with compatible chords and bass movement",
            "do not create a competing lead melody or counter-melody",
            "new rhythm section, bass, chords, textures, and complementary instrumentation",
        ])
        melody_guide = str((melody_summary or {}).get("vocal_melody_guide") or "").strip()
        if melody_guide:
            tags.append(f"vocal melody guide: {melody_guide}")
        chord_guide = str((melody_summary or {}).get("chord_progression_guide") or "").strip()
        if chord_guide:
            tags.append(f"harmonic guide: {chord_guide}")
        phrase_guide = str((melody_summary or {}).get("phrase_timing_guide") or "").strip()
        if phrase_guide:
            tags.append(f"vocal phrase timing guide: {phrase_guide}")
    elif recreation_mode == "original_composition":
        # The converted vocal still carries the source vocal melody. Compose a new backing
        # around that melody; generating a competing new lead melody breaks synchronization.
        tags.extend([
            "completely original instrumental composition around the supplied vocal melody",
            "preserve the supplied vocal melody contour, note order, phrasing, and phrase timing",
            "support the vocal melody with compatible chords and harmonic movement",
            "do not create a competing lead melody or counter-melody",
            "do not reuse or imitate the original instrumental arrangement",
            "fresh instrumentation, rhythm section, bass, harmony, and production",
        ])
        melody_guide = str((melody_summary or {}).get("vocal_melody_guide") or "").strip()
        if melody_guide:
            tags.append(f"vocal melody guide: {melody_guide}")
        chord_guide = str((melody_summary or {}).get("chord_progression_guide") or "").strip()
        if chord_guide:
            tags.append(f"harmonic guide: {chord_guide}")
        phrase_guide = str((melody_summary or {}).get("phrase_timing_guide") or "").strip()
        if phrase_guide:
            tags.append(f"vocal phrase timing guide: {phrase_guide}")
    else:
        # Unknown modes must not silently claim either source-melody preservation or originality.
        tags.extend([
            "instrumental backing track",
            "follow the supplied genre, mood, tempo, and instrumentation",
            "coherent original arrangement",
        ])
    return ", ".join(t for t in tags if t)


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
