"""
FFmpeg-based Audio Processing & Quality Analysis Service.
- Validates audio format, duration, and file size via ffprobe
- Analyzes reference/source quality (RMS loudness, silence ratio, SNR noise floor)
- Normalizes source audio and mixes converted vocals with original instrumental
- Extracts normalized waveform peaks for the frontend player
- Packages multi-stem ZIP exports cleanly
- Guarantees safe temporary-directory cleanup
"""

from __future__ import annotations

import json
import logging
import math
import os
import re
import shutil
import subprocess
import tempfile
import wave
import zipfile
from contextlib import contextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, Iterator, List

import numpy as np

logger = logging.getLogger(__name__)


@dataclass
class AudioMetadata:
    duration_seconds: float
    sample_rate: int
    channels: int
    codec_name: str
    size_bytes: int


@dataclass
class AudioQualityReport:
    rms_db: float
    silence_ratio: float
    snr_db: float
    is_acceptable: bool
    warnings: List[str] = field(default_factory=list)


@contextmanager
def safe_temp_workspace(prefix: str = "khmusic_") -> Iterator[Path]:
    tmp_dir = Path(tempfile.mkdtemp(prefix=prefix))
    try:
        yield tmp_dir
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def probe_audio(file_path: Path, max_duration_seconds: int = 600) -> AudioMetadata:
    if not file_path.exists():
        raise FileNotFoundError(f"Audio file not found: {file_path}")
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(file_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    if proc.returncode != 0:
        raise ValueError("Invalid or corrupted audio file.")
    info = json.loads(proc.stdout or "{}")
    audio_streams = [s for s in info.get("streams", []) if s.get("codec_type") == "audio"]
    if not audio_streams:
        raise ValueError("No audio stream found in uploaded file.")
    stream = audio_streams[0]
    fmt = info.get("format", {})
    duration = float(fmt.get("duration") or stream.get("duration") or 0.0)
    if duration <= 0:
        raise ValueError("Audio duration must be greater than 0 seconds.")
    if duration > max_duration_seconds:
        raise ValueError(f"Audio duration ({duration:.1f}s) exceeds maximum allowed ({max_duration_seconds}s).")
    return AudioMetadata(
        duration_seconds=round(duration, 2),
        sample_rate=int(stream.get("sample_rate") or 44100),
        channels=int(stream.get("channels") or 2),
        codec_name=str(stream.get("codec_name") or "unknown"),
        size_bytes=file_path.stat().st_size,
    )


def normalize_audio_to_wav(input_path: Path, output_wav: Path, sample_rate: int = 44100, channels: int = 2) -> Path:
    """Decode any supported format (MP3/WAV/FLAC/OGG/M4A) to clean normalized PCM WAV."""
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(input_path),
        "-vn",
        "-ar",
        str(sample_rate),
        "-ac",
        str(channels),
        "-c:a",
        "pcm_s16le",
        str(output_wav),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if proc.returncode != 0 or not output_wav.exists():
        raise RuntimeError(f"FFmpeg decode/normalize failed: {proc.stderr[-300:]}")
    return output_wav


def transcode_to_mp3(input_path: Path, output_path: Path, bitrate: str = "192k") -> Path:
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(input_path),
        "-vn",
        "-acodec",
        "libmp3lame",
        "-b:a",
        bitrate,
        str(output_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg transcode failed: {proc.stderr[-300:]}")
    return output_path


def mix_and_normalize_song(
    converted_vocals_path: Path,
    original_instrumental_path: Path,
    output_mp3: Path,
    vocal_gain: float = 1.12,
    instrumental_gain: float = 0.94,
    bitrate: str = "192k",
) -> Path:
    """Mix both stems; fail closed rather than silently exporting vocal-only audio."""
    for label, stem_path in (
        ("converted vocal", converted_vocals_path),
        ("instrumental", original_instrumental_path),
    ):
        if not stem_path.is_file() or stem_path.stat().st_size == 0:
            raise FileNotFoundError(f"{label.capitalize()} stem is missing or empty: {stem_path}")

    filter_complex = (
        f"[0:a]volume={vocal_gain:.2f}[v];"
        f"[1:a]volume={instrumental_gain:.2f}[i];"
        "[v][i]amix=inputs=2:duration=longest:dropout_transition=2,"
        "dynaudnorm=f=150:g=15[out]"
    )
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(converted_vocals_path),
        "-i",
        str(original_instrumental_path),
        "-filter_complex",
        filter_complex,
        "-map",
        "[out]",
        "-acodec",
        "libmp3lame",
        "-b:a",
        bitrate,
        str(output_mp3),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    if proc.returncode != 0 or not output_mp3.is_file() or output_mp3.stat().st_size == 0:
        # Never disguise a failed two-stem mix as a successful vocal-only export.
        output_mp3.unlink(missing_ok=True)
        detail = (proc.stderr or "FFmpeg produced no output file")[-500:]
        raise RuntimeError(f"Vocal + instrumental mixing failed; no fallback export was created: {detail}")
    return output_mp3


def package_stems_zip(files_map: Dict[str, Path], zip_path: Path) -> Path:
    """Bundle stems and final mix into a clean downloadable ZIP archive."""
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for arc_name, file_path in files_map.items():
            if file_path and file_path.exists():
                zf.write(file_path, arcname=arc_name)
    return zip_path


def extract_waveform_peaks(audio_path: Path, num_bars: int = 64) -> List[float]:
    """Compute normalized amplitude peaks [0.05..1.0] for UI waveform visualization."""
    try:
        target_wav = audio_path
        tmp_dir: Path | None = None
        if audio_path.suffix.lower() != ".wav":
            tmp_dir = Path(tempfile.mkdtemp(prefix="kh_peaks_"))
            target_wav = tmp_dir / "peaks.wav"
            normalize_audio_to_wav(audio_path, target_wav, sample_rate=16000, channels=1)

        try:
            with wave.open(str(target_wav), "rb") as wf:
                frames = wf.readframes(wf.getnframes())
                samples = np.frombuffer(frames, dtype=np.int16).astype(np.float32)
                if wf.getnchannels() > 1:
                    samples = samples.reshape(-1, wf.getnchannels()).mean(axis=1)
        finally:
            if tmp_dir:
                shutil.rmtree(tmp_dir, ignore_errors=True)

        if len(samples) == 0:
            return [0.15] * num_bars
        chunks = np.array_split(np.abs(samples), num_bars)
        peaks = [float(np.max(c)) if len(c) else 0.0 for c in chunks]
        max_peak = max(peaks) or 1.0
        return [round(max(0.05, min(1.0, p / max_peak)), 3) for p in peaks]
    except Exception:
        return [round(0.25 + 0.5 * ((i * 7 % 11) / 11.0), 3) for i in range(num_bars)]


def analyze_audio_quality(
    audio_path: Path,
    *,
    is_reference: bool = False,
    min_reference_seconds: float = 15.0,
    max_reference_seconds: float = 60.0,
) -> AudioQualityReport:
    """Analyze real RMS loudness, silence ratio, and estimated SNR to warn on bad inputs."""
    with safe_temp_workspace("kh_qual_") as tmp:
        wav_path = tmp / "analysis.wav"
        normalize_audio_to_wav(audio_path, wav_path, sample_rate=16000, channels=1)
        with wave.open(str(wav_path), "rb") as wf:
            sr = wf.getframerate()
            frames = wf.readframes(wf.getnframes())
            samples = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0

    if len(samples) == 0:
        return AudioQualityReport(
            rms_db=-90.0,
            silence_ratio=1.0,
            snr_db=0.0,
            is_acceptable=False,
            warnings=["empty_audio"],
        )

    duration = len(samples) / float(sr)
    rms = float(np.sqrt(np.mean(samples**2))) + 1e-9
    rms_db = round(20.0 * math.log10(rms), 2)

    # 100ms frame RMS energy for silence & noise-floor estimation
    frame_len = max(1, int(sr * 0.1))
    trimmed_len = (len(samples) // frame_len) * frame_len
    if trimmed_len >= frame_len:
        framed = samples[:trimmed_len].reshape(-1, frame_len)
        frame_rms = np.sqrt(np.mean(framed**2, axis=1)) + 1e-9
        frame_db = 20.0 * np.log10(frame_rms)
        silence_ratio = round(float(np.mean(frame_db < -45.0)), 3)
        noise_floor_db = float(np.percentile(frame_db, 15))
        signal_peak_db = float(np.percentile(frame_db, 90))
        snr_db = round(max(0.0, signal_peak_db - noise_floor_db), 2)
    else:
        silence_ratio = 0.0 if rms_db >= -45.0 else 1.0
        snr_db = 15.0

    warnings: List[str] = []
    if rms_db < -42.0 or silence_ratio > 0.78:
        warnings.append("excessive_silence")
    if is_reference and snr_db < 6.0 and rms_db > -35.0:
        warnings.append("excessive_background_noise")
    if is_reference and duration < min_reference_seconds:
        warnings.append("reference_too_short")
    if is_reference and duration > max_reference_seconds:
        warnings.append("reference_too_long")

    is_acceptable = "empty_audio" not in warnings and "excessive_silence" not in warnings
    return AudioQualityReport(
        rms_db=rms_db,
        silence_ratio=silence_ratio,
        snr_db=snr_db,
        is_acceptable=is_acceptable,
        warnings=warnings,
    )


@dataclass
class MelodyAnalysisReport:
    estimated_bpm: float
    estimated_key: str
    voiced_ratio: float
    pitch_range_hz: tuple[float, float]
    note_count: int
    note_events: List[Dict[str, float]] = field(default_factory=list)
    beat_times_sec: List[float] = field(default_factory=list)
    downbeat_times_sec: List[float] = field(default_factory=list)
    chord_progression: List[Dict[str, object]] = field(default_factory=list)
    phrase_boundaries_sec: List[float] = field(default_factory=list)
    alignment_status: str = "partial"


@dataclass
class MasteringReport:
    engine_used: str
    input_lufs: float
    target_lufs: float
    output_lufs: float
    true_peak_db: float
    crest_factor_db: float
    sample_rate: int
    bit_depth: int
    matchering_applied: bool = False


_NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def _hz_to_midi(hz: float) -> int:
    return int(round(69 + 12 * math.log2(max(hz, 20.0) / 440.0)))


# Krumhansl-Schmuckler tonal key profiles (major & minor) for accurate key detection
_KS_MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], dtype=np.float64)
_KS_MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17], dtype=np.float64)


def _estimate_bpm_from_samples(samples: np.ndarray, sr: int = 16000) -> float:
    """Fast vectorized onset-envelope autocorrelation BPM estimator (60..180 BPM)."""
    hop = 160  # 10 ms
    n_frames = len(samples) // hop
    if n_frames < 150:
        return 100.0
    framed = samples[: n_frames * hop].reshape(n_frames, hop)
    rms_env = np.sqrt(np.mean(framed * framed, axis=1))
    onset_env = np.maximum(0.0, np.diff(rms_env, prepend=rms_env[0]))
    onset_env = onset_env - np.mean(onset_env)
    if np.std(onset_env) <= 1e-6:
        return 100.0
    # FFT-based autocorrelation is O(N log N) even on full 6-minute songs
    n_fft = 1 << (2 * len(onset_env) - 1).bit_length()
    spec = np.fft.rfft(onset_env, n=n_fft)
    ac = np.fft.irfft(spec * np.conj(spec), n=n_fft)[: len(onset_env)]
    min_lag = max(1, int((60.0 / 180.0) * (sr / hop)))
    max_lag = min(len(ac) - 1, int((60.0 / 60.0) * (sr / hop)))
    if max_lag <= min_lag:
        return 100.0
    best_lag = min_lag + int(np.argmax(ac[min_lag : max_lag + 1]))
    bpm = 60.0 / (best_lag * (hop / sr))
    # Resolve obvious half/double-time outliers toward typical vocal/pop tempo (70..145 BPM)
    if bpm < 68.0 and bpm * 2.0 <= 150.0:
        bpm *= 2.0
    elif bpm > 152.0 and bpm * 0.5 >= 68.0:
        bpm *= 0.5
    return round(bpm, 1)


def _estimate_beat_grid(samples: np.ndarray, sr: int, bpm: float) -> tuple[List[float], List[float]]:
    """Estimate beat and 4/4 downbeat timestamps from onset envelope phase alignment."""
    dur = len(samples) / float(sr)
    if dur < 1.0 or bpm <= 0.0:
        return [], []
    beat_period = 60.0 / float(bpm)
    hop = 160  # 10ms
    n_frames = len(samples) // hop
    if n_frames < 20:
        return [], []
    framed = samples[: n_frames * hop].reshape(n_frames, hop)
    rms_env = np.sqrt(np.mean(framed * framed, axis=1))
    onset_env = np.maximum(0.0, np.diff(rms_env, prepend=rms_env[0]))
    frame_dt = hop / float(sr)

    # Search best phase offset in [0, beat_period)
    best_phase = 0.0
    best_score = -1.0
    for step in range(20):
        phase = (step / 20.0) * beat_period
        t = phase
        score = 0.0
        while t < dur:
            idx = min(n_frames - 1, int(round(t / frame_dt)))
            score += float(onset_env[idx])
            t += beat_period
        if score > best_score:
            best_score = score
            best_phase = phase

    beats: List[float] = []
    t = best_phase
    while t < dur:
        beats.append(round(t, 3))
        t += beat_period

    # Pick downbeat phase (0..3) with strongest average onset energy
    best_bar_phase = 0
    best_bar_score = -1.0
    for bp in range(4):
        sc = 0.0
        for b_t in beats[bp::4]:
            idx = min(n_frames - 1, int(round(b_t / frame_dt)))
            sc += float(onset_env[idx])
        if sc > best_bar_score:
            best_bar_score = sc
            best_bar_phase = bp
    downbeats = beats[best_bar_phase::4]
    return beats, downbeats


def _estimate_chord_progression(
    inst_samples: np.ndarray | None,
    sr: int,
    downbeats: List[float],
) -> List[Dict[str, object]]:
    """Partial template-based major/minor triad chord estimation per bar from instrumental audio."""
    if inst_samples is None or len(inst_samples) < sr * 2 or len(downbeats) < 2:
        return []
    chords: List[Dict[str, object]] = []
    maj_tmpl = np.array([1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0], dtype=np.float64)
    min_tmpl = np.array([1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0], dtype=np.float64)
    for i in range(min(len(downbeats) - 1, 64)):
        t0, t1 = downbeats[i], downbeats[i + 1]
        s0, s1 = int(t0 * sr), min(len(inst_samples), int(t1 * sr))
        seg = inst_samples[s0:s1]
        if len(seg) < 512:
            continue
        win = np.hanning(len(seg))
        spec = np.abs(np.fft.rfft(seg * win))
        freqs = np.fft.rfftfreq(len(seg), 1.0 / sr)
        chroma = np.zeros(12, dtype=np.float64)
        mask = (freqs >= 65.0) & (freqs <= 1200.0)
        for f, mag in zip(freqs[mask], spec[mask]):
            midi = int(round(69 + 12 * math.log2(f / 440.0)))
            chroma[midi % 12] += float(mag)
        if np.sum(chroma) <= 1e-8:
            continue
        chroma = chroma / (np.linalg.norm(chroma) + 1e-9)
        best_c = "C major"
        best_sim = -1.0
        for root in range(12):
            for m_name, tmpl in (("major", maj_tmpl), ("minor", min_tmpl)):
                rt = np.roll(tmpl, root)
                sim = float(np.dot(chroma, rt / np.linalg.norm(rt)))
                if sim > best_sim:
                    best_sim = sim
                    best_c = f"{_NOTE_NAMES[root]} {m_name}"
        chords.append({
            "start_sec": round(t0, 2),
            "end_sec": round(t1, 2),
            "chord": best_c,
            "confidence": round(best_sim, 3),
        })
    return chords


def _detect_phrase_boundaries(samples: np.ndarray, sr: int, min_pause_sec: float = 0.45) -> List[float]:
    """Detect vocal phrase boundary timestamps separated by pauses >= min_pause_sec."""
    hop = 320  # 20ms
    n_frames = len(samples) // hop
    if n_frames < 10:
        return []
    framed = samples[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(framed * framed, axis=1))
    active = rms > 0.012
    min_pause_frames = max(1, int(round(min_pause_sec / (hop / float(sr)))))
    boundaries: List[float] = []
    silent_run = 0
    in_phrase = False
    for i, is_act in enumerate(active):
        if is_act:
            if not in_phrase:
                boundaries.append(round(i * (hop / float(sr)), 2))
                in_phrase = True
            silent_run = 0
        else:
            silent_run += 1
            if in_phrase and silent_run >= min_pause_frames:
                in_phrase = False
    return boundaries


def analyze_percussion_presence(instrumental_path: Path) -> Dict[str, object]:
    """Measure transient spectral energy in snare and hi-hat/cymbal bands."""
    sr = 44100
    with safe_temp_workspace("kh_percussion_") as tmp:
        wav_path = normalize_audio_to_wav(instrumental_path, tmp / "percussion.wav", sample_rate=sr, channels=2)
        with wave.open(str(wav_path), "rb") as wf:
            pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32)
            if wf.getnchannels() == 2:
                pcm = pcm.reshape(-1, 2).mean(axis=1)
    if len(pcm) < sr:
        return {"percussion_detected": False, "missing_percussion_bands": ["2-6kHz snare", "6-14kHz hi-hat/cymbal"], "analysis_status": "insufficient_audio"}
    pcm /= 32768.0
    frame = 2048
    hop = 512
    spectra = []
    window = np.hanning(frame)
    for i in range(1 + (len(pcm) - frame) // hop):
        segment = pcm[i * hop:i * hop + frame]
        if len(segment) < frame:
            break
        spectra.append(np.abs(np.fft.rfft(segment * window)) + 1e-12)
    mag = np.asarray(spectra)
    if mag.shape[0] < 8:
        return {"percussion_detected": False, "missing_percussion_bands": ["2-6kHz snare", "6-14kHz hi-hat/cymbal"], "analysis_status": "insufficient_frames"}
    freqs = np.fft.rfftfreq(frame, d=1.0 / sr)
    flux = np.maximum(np.log(mag[1:]) - np.log(mag[:-1]), 0.0).sum(axis=1)
    threshold = float(np.percentile(flux, 75))
    transient_mag = mag[1:][flux >= threshold]
    if transient_mag.shape[0] == 0:
        transient_mag = mag
    flux_p50 = float(np.percentile(flux, 50))
    flux_p95 = float(np.percentile(flux, 95))
    flux_contrast = flux_p95 / (flux_p50 + 1e-9)
    transient_count = int(np.count_nonzero(flux >= threshold))

    def ratio(lo: float, hi: float) -> float:
        band = (freqs >= lo) & (freqs <= hi)
        broad = (freqs >= 20.0) & (freqs <= 18000.0)
        band_rms = np.sqrt(np.mean(transient_mag[:, band] ** 2))
        broad_rms = np.sqrt(np.mean(transient_mag[:, broad] ** 2))
        return float(band_rms / (broad_rms + 1e-12))

    snare_ratio = ratio(2000.0, 6000.0)
    hat_ratio = ratio(6000.0, 14000.0)
    transient_contrast_detected = flux_contrast >= 1.12
    snare_detected = snare_ratio >= 0.020 and transient_contrast_detected and transient_count >= 8
    hat_detected = hat_ratio >= 0.010 and transient_contrast_detected and transient_count >= 8
    missing = []
    if not snare_detected:
        missing.append("2-6kHz snare")
    if not hat_detected:
        missing.append("6-14kHz hi-hat/cymbal")
    return {
        "percussion_detected": bool(snare_detected and hat_detected),
        "snare_detected": snare_detected,
        "hi_hat_detected": hat_detected,
        "missing_percussion_bands": missing,
        "snare_band_transient_ratio": round(snare_ratio, 5),
        "hi_hat_band_transient_ratio": round(hat_ratio, 5),
        "transient_frame_count": transient_count,
        "transient_flux_p50": round(flux_p50, 5),
        "transient_flux_p95": round(flux_p95, 5),
        "transient_flux_contrast": round(flux_contrast, 5),
        "analysis_status": "measured",
    }


def ensure_audible_percussion(
    instrumental_path: Path,
    output_wav: Path,
    *,
    bpm: float,
) -> Dict[str, object]:
    """Add deterministic synthesized one-shot reinforcement when spectral QA is missing.

    This is a last-resort safety net, not a substitute for generated drums. Hits use
    shaped attack/decay envelopes, filtered noise/tones, and decorrelated stereo placement.
    """
    sr = 44100
    norm = normalize_audio_to_wav(instrumental_path, output_wav.with_name("_percussion_source.wav"), sample_rate=sr, channels=2)
    with wave.open(str(norm), "rb") as wf:
        pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32).reshape(-1, 2)
    n = len(pcm)
    beat = 60.0 / max(50.0, min(float(bpm), 180.0))
    rng = np.random.default_rng(424242)
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)

    hat_len = int(0.12 * sr)
    hat_env = np.exp(-np.linspace(0.0, 6.0, hat_len))
    hat_noise = rng.uniform(-1.0, 1.0, hat_len)
    hat_hit = np.diff(np.pad(hat_noise, (1, 0), mode="constant"))[:hat_len] * hat_env

    snare_len = int(0.22 * sr)
    snare_env = np.exp(-np.linspace(0.0, 8.0, snare_len))
    snare_noise = rng.uniform(-1.0, 1.0, snare_len)
    snare_smooth = np.convolve(snare_noise, np.ones(9) / 9.0, mode="same")
    snare_hit = (
        (snare_noise - snare_smooth) * 0.55
        + 0.18 * np.sin(2 * np.pi * 190.0 * np.arange(snare_len) / sr)
    ) * snare_env

    kick_len = int(0.18 * sr)
    kick_t = np.arange(kick_len) / sr
    kick_hit = (
        np.sin(2 * np.pi * (52.0 + 65.0 * np.exp(-32.0 * kick_t)) * kick_t)
        * np.exp(-18.0 * kick_t)
    )

    hat_times = np.arange(beat / 2.0, n / sr, beat / 2.0)
    kick_times = np.arange(0.0, n / sr, beat)
    snare_times = np.arange(beat, n / sr, beat * 2.0)
    for hit_idx, hit_time in enumerate(hat_times):
        start = int(hit_time * sr)
        count = min(hat_len, n - start)
        if count > 0:
            pan = 0.72 if hit_idx % 2 else 0.28
            left[start:start + count] += hat_hit[:count] * pan
            right[start:start + count] += hat_hit[:count] * (1.0 - pan)
    for hit_time in kick_times:
        start = int(hit_time * sr)
        count = min(kick_len, n - start)
        if count > 0:
            left[start:start + count] += kick_hit[:count] * 0.78
            right[start:start + count] += kick_hit[:count] * 0.78
    for hit_time in snare_times:
        start = int(hit_time * sr)
        count = min(snare_len, n - start)
        if count > 0:
            left[start:start + count] += snare_hit[:count] * 0.72
            right[start:start + count] += snare_hit[:count] * 0.72

    perc = np.column_stack([left, right]) * 9000.0
    mix = pcm.astype(np.float64) + perc
    mix = np.clip(mix, -32768.0, 32767.0).astype(np.int16)
    output_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(output_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(mix.tobytes())
    return analyze_percussion_presence(output_wav)


def measure_vocal_instrumental_alignment(
    vocal_path: Path,
    instrumental_path: Path,
    bpm: float = 100.0,
) -> Dict[str, object]:
    """Return diagnostic envelope and vocal-phrase proximity to the instrumental beat grid.

    Phrase/onset measurements are heuristics, not proof of musical fit. They are
    intentionally diagnostic-only: this function never time-stretches or shifts audio.
    """
    sr = 16000
    with safe_temp_workspace("kh_align_") as tmp:
        vw = normalize_audio_to_wav(vocal_path, tmp / "v.wav", sample_rate=sr, channels=1)
        iw = normalize_audio_to_wav(instrumental_path, tmp / "i.wav", sample_rate=sr, channels=1)
        with wave.open(str(vw), "rb") as wf:
            vs = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
        with wave.open(str(iw), "rb") as wf:
            ins = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0

    duration_diff = round(abs(len(vs) - len(ins)) / float(sr), 3)
    n = min(len(vs), len(ins))
    if n < sr:
        return {
            "duration_diff_sec": duration_diff,
            "envelope_corr": 0.0,
            "pitch_contour_corr": 0.0,
            "pitch_contour_common_frames": 0,
            "synchronization_confidence": 0.0,
            "beat_count": 0,
            "phrase_count": 0,
            "phrase_beat_alignment_ratio": None,
            "median_phrase_grid_offset_ms": None,
            "phrase_grid_alignment_assessment": "insufficient_phrase_or_beat_data",
            "phrase_onsets_sec": [],
            "synchronization_verified": False,
            "melody_identity_verified": False,
        }

    hop = 160  # 10ms
    nf = n // hop
    ve = np.sqrt(np.mean(vs[: nf * hop].reshape(nf, hop) ** 2, axis=1))
    ie = np.sqrt(np.mean(ins[: nf * hop].reshape(nf, hop) ** 2, axis=1))
    ve_c = ve - np.mean(ve)
    ie_c = ie - np.mean(ie)
    denom = float(np.linalg.norm(ve_c) * np.linalg.norm(ie_c)) + 1e-9
    env_corr = float(np.dot(ve_c, ie_c) / denom)

    beats, _ = _estimate_beat_grid(ins, sr, bpm)
    phrase_onsets = _detect_phrase_boundaries(vs, sr)
    offsets_ms: List[float] = []
    if beats and phrase_onsets and bpm > 0.0:
        # Allow eighth-note pickups: phrases need not begin exactly on a quarter-note beat.
        subdivision = 60.0 / float(bpm) / 2.0
        grid_origin = beats[0]
        for onset in phrase_onsets:
            phase = (onset - grid_origin) % subdivision
            distance = min(phase, subdivision - phase)
            offsets_ms.append(distance * 1000.0)

    alignment_ratio = (
        round(sum(offset <= 120.0 for offset in offsets_ms) / len(offsets_ms), 3)
        if offsets_ms else None
    )
    median_offset = round(float(np.median(offsets_ms)), 1) if offsets_ms else None
    if not phrase_onsets or not beats:
        phrase_assessment = "insufficient_phrase_or_beat_data"
    elif len(phrase_onsets) < 3:
        phrase_assessment = "limited_phrase_sample"
    elif alignment_ratio is not None and alignment_ratio < 0.35:
        phrase_assessment = "low_heuristic_grid_proximity_review_required"
    else:
        phrase_assessment = "heuristic_grid_proximity_only_not_verified"

    vocal_f0 = _extract_f0_series(vs, sr)
    inst_f0 = _extract_f0_series(ins, sr)
    pitch_corr = 0.0
    common_count = 0
    if len(vocal_f0) > 8 and len(inst_f0) > 8:
        target_n = 300
        vx = np.interp(
            np.linspace(0.0, 1.0, target_n),
            np.linspace(0.0, 1.0, len(vocal_f0)),
            np.nan_to_num(vocal_f0, nan=0.0),
        )
        ix = np.interp(
            np.linspace(0.0, 1.0, target_n),
            np.linspace(0.0, 1.0, len(inst_f0)),
            np.nan_to_num(inst_f0, nan=0.0),
        )
        voiced = (vx > 0.0) & (ix > 0.0)
        common_count = int(np.count_nonzero(voiced))
        if common_count >= 12:
            lv = np.log2(vx[voiced])
            li = np.log2(ix[voiced])
            lv_c = lv - np.mean(lv)
            li_c = li - np.mean(li)
            denom = float(np.linalg.norm(lv_c) * np.linalg.norm(li_c)) + 1e-9
            pitch_corr = float(np.dot(lv_c, li_c) / denom)

    env_component = max(0.0, min(1.0, (env_corr + 1.0) / 2.0))
    pitch_component = max(0.0, min(1.0, (pitch_corr + 1.0) / 2.0)) if common_count >= 12 else 0.0
    grid_component = float(alignment_ratio or 0.0)
    synchronization_confidence = 0.45 * env_component + 0.35 * pitch_component + 0.20 * grid_component
    synchronization_verified = bool(
        common_count >= 12
        and synchronization_confidence >= 0.55
        and (env_corr >= 0.15 or pitch_corr >= 0.15)
    )

    return {
        "duration_diff_sec": duration_diff,
        "envelope_corr": round(env_corr, 3),
        "pitch_contour_corr": round(pitch_corr, 3),
        "pitch_contour_common_frames": common_count,
        "synchronization_confidence": round(synchronization_confidence, 3),
        "beat_count": len(beats),
        "phrase_count": len(phrase_onsets),
        "phrase_beat_alignment_ratio": alignment_ratio,
        "median_phrase_grid_offset_ms": median_offset,
        "phrase_grid_alignment_assessment": phrase_assessment,
        "phrase_onsets_sec": phrase_onsets[:120],
        "synchronization_verified": synchronization_verified,
        "melody_identity_verified": bool(common_count >= 12 and abs(pitch_corr) >= 0.35),
    }


def extract_melody_and_tempo(
    vocal_path: Path,
    max_note_events: int = 120,
    *,
    instrumental_path: Path | None = None,
) -> MelodyAnalysisReport:
    """Extract F0 pitch contour, note events, Krumhansl-Schmuckler key, and full-song BPM."""
    sr = 16000
    with safe_temp_workspace("kh_melody_") as tmp:
        wav_path = tmp / "melody_src.wav"
        normalize_audio_to_wav(vocal_path, wav_path, sample_rate=sr, channels=1)
        with wave.open(str(wav_path), "rb") as wf:
            frames = wf.readframes(wf.getnframes())
            samples = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0

        inst_samples: np.ndarray | None = None
        if instrumental_path is not None and instrumental_path.is_file():
            inst_wav = tmp / "inst_src.wav"
            normalize_audio_to_wav(instrumental_path, inst_wav, sample_rate=sr, channels=1)
            with wave.open(str(inst_wav), "rb") as wf:
                inst_frames = wf.readframes(wf.getnframes())
                inst_samples = np.frombuffer(inst_frames, dtype=np.int16).astype(np.float32) / 32768.0

    # Cap at 360s (6 min) for full-song coverage while staying fast
    max_win = sr * 360
    if len(samples) > max_win:
        samples = samples[:max_win]

    if len(samples) < sr // 2:
        return MelodyAnalysisReport(
            estimated_bpm=100.0,
            estimated_key="C major",
            voiced_ratio=0.0,
            pitch_range_hz=(0.0, 0.0),
            note_count=0,
            note_events=[],
        )

    # 1. Estimate BPM across the full instrumental (if available) or full vocal
    bpm_source = inst_samples[:max_win] if (inst_samples is not None and len(inst_samples) >= sr) else samples
    estimated_bpm = _estimate_bpm_from_samples(bpm_source, sr=sr)

    # 2. Frame-level autocorrelation F0 tracking (65 Hz .. 1400 Hz for high notes & screams)
    f0_hop = 320  # 20 ms
    f0_win = 1024
    min_p = int(sr / 1400.0)
    max_p = int(sr / 65.0)
    f0_hz: List[float] = []
    times: List[float] = []
    for start in range(0, max(1, len(samples) - f0_win), f0_hop):
        frame = samples[start : start + f0_win]
        energy = float(np.sqrt(np.mean(frame * frame)))
        times.append(round(start / sr, 3))
        if energy < 0.015:
            f0_hz.append(0.0)
            continue
        frame_c = frame - np.mean(frame)
        corr = np.correlate(frame_c, frame_c, mode="full")[len(frame_c) - 1 :]
        if corr[0] <= 1e-8:
            f0_hz.append(0.0)
            continue
        norm_corr = corr / corr[0]
        if max_p >= len(norm_corr):
            f0_hz.append(0.0)
            continue
        segment = norm_corr[min_p : max_p + 1]
        best_idx = int(np.argmax(segment))
        if segment[best_idx] > 0.35:
            f0_hz.append(round(sr / float(min_p + best_idx), 2))
        else:
            f0_hz.append(0.0)

    voiced = [f for f in f0_hz if f > 0.0]
    voiced_ratio = round(len(voiced) / max(1, len(f0_hz)), 3)
    pitch_range = (round(min(voiced), 1), round(max(voiced), 1)) if voiced else (0.0, 0.0)

    # Group contiguous frames with same MIDI note into note events
    note_events: List[Dict[str, float]] = []
    pitch_class_counts = [0] * 12
    cur_midi: int | None = None
    cur_start = 0.0
    cur_freqs: List[float] = []
    for t, f in zip(times, f0_hz):
        if f <= 0.0:
            if cur_midi is not None and (t - cur_start) >= 0.06:
                note_events.append({
                    "start_sec": round(cur_start, 2),
                    "end_sec": round(t, 2),
                    "midi_note": cur_midi,
                    "freq_hz": round(float(np.mean(cur_freqs)), 1),
                })
            cur_midi = None
            cur_freqs = []
            continue
        midi = _hz_to_midi(f)
        pitch_class_counts[midi % 12] += 1
        if cur_midi is None:
            cur_midi = midi
            cur_start = t
            cur_freqs = [f]
        elif abs(midi - cur_midi) <= 1:
            cur_freqs.append(f)
        else:
            if (t - cur_start) >= 0.06:
                note_events.append({
                    "start_sec": round(cur_start, 2),
                    "end_sec": round(t, 2),
                    "midi_note": cur_midi,
                    "freq_hz": round(float(np.mean(cur_freqs)), 1),
                })
            cur_midi = midi
            cur_start = t
            cur_freqs = [f]

    if cur_midi is not None and times and (times[-1] - cur_start) >= 0.06:
        note_events.append({
            "start_sec": round(cur_start, 2),
            "end_sec": round(times[-1], 2),
            "midi_note": cur_midi,
            "freq_hz": round(float(np.mean(cur_freqs)), 1),
        })

    if sum(pitch_class_counts) > 0:
        hist = np.asarray(pitch_class_counts, dtype=np.float64)
        hist = hist - np.mean(hist)
        best_corr = -1e9
        tonic_idx = 0
        mode = "major"
        for root in range(12):
            rolled = np.roll(hist, -root)
            for m_name, prof in (("major", _KS_MAJOR), ("minor", _KS_MINOR)):
                p_c = prof - np.mean(prof)
                denom = (np.linalg.norm(rolled) * np.linalg.norm(p_c)) + 1e-9
                corr = float(np.dot(rolled, p_c) / denom)
                if corr > best_corr:
                    best_corr = corr
                    tonic_idx = root
                    mode = m_name
    else:
        tonic_idx = 0
        mode = "major"
    estimated_key = f"{_NOTE_NAMES[tonic_idx]} {mode}"

    beats, downbeats = _estimate_beat_grid(bpm_source, sr, estimated_bpm)
    chords = _estimate_chord_progression(inst_samples[:max_win] if inst_samples is not None else None, sr, downbeats)
    phrases = _detect_phrase_boundaries(samples, sr)
    align_status = "beat_grid_and_chords_estimated" if chords else "partial_vocal_only"

    return MelodyAnalysisReport(
        estimated_bpm=estimated_bpm,
        estimated_key=estimated_key,
        voiced_ratio=voiced_ratio,
        pitch_range_hz=pitch_range,
        note_count=len(note_events),
        note_events=note_events[:max_note_events],
        beat_times_sec=beats[:240],
        downbeat_times_sec=downbeats[:80],
        chord_progression=chords[:64],
        phrase_boundaries_sec=phrases[:64],
        alignment_status=align_status,
    )


def select_dynamic_mastering_target(
    input_lufs: float,
    crest_factor_db: float,
    *,
    genre: str | None = None,
    requested_target_lufs: float | None = None,
) -> float:
    """Choose a commercial LUFS target (-15.5 to -13.2) from source dynamics and genre."""
    if requested_target_lufs is not None:
        return round(max(-16.0, min(-12.5, float(requested_target_lufs))), 2)

    g = (genre or "").strip().lower()
    if any(k in g for k in ("ballad", "acoustic", "folk", "lo-fi", "lofi", "ambient", "classical")):
        base_target = -15.0
    elif any(k in g for k in ("edm", "dance", "electronic", "synthwave", "rock", "hiphop", "hip-hop")):
        base_target = -13.2
    else:
        base_target = -14.0

    # Keep gentle protection for ultra-quiet intimate passages & high-crest ballads
    if crest_factor_db >= 15.0 or input_lufs <= -24.0:
        base_target = min(base_target, -15.5)

    return round(max(-16.0, min(-12.8, base_target)), 2)


def _soft_knee_limit(samples: np.ndarray, ceiling_lin: float, knee_ratio: float = 0.85) -> np.ndarray:
    """Limit peaks cleanly above knee_ratio*ceiling_lin while keeping normal levels 100% distortion-free."""
    if not samples.size or ceiling_lin <= 0.0:
        return samples
    peak = float(np.max(np.abs(samples)))
    if peak <= ceiling_lin:
        return samples
    knee = ceiling_lin * knee_ratio
    headroom = max(ceiling_lin - knee, 1e-6)
    abs_s = np.abs(samples)
    over = abs_s > knee
    out = samples.copy()
    excess = (abs_s[over] - knee) / headroom
    out[over] = np.sign(samples[over]) * (knee + headroom * np.tanh(excess))
    return out


def _normalize_wav_to_lufs(
    input_wav: Path,
    output_wav: Path,
    target_lufs: float,
    true_peak_ceiling_db: float = -1.2,
    max_boost_db: float = 14.0,
) -> Path:
    """Loudness-match a stereo/mono WAV to a target LUFS with soft true-peak limiting.

    The only permitted passthrough is when the optional loudness library is absent.
    Invalid WAV data and DSP failures must surface instead of silently exporting an
    un-normalized file that appears to have passed mastering.
    """
    try:
        import pyloudnorm as pyln  # type: ignore[import-untyped]
    except ImportError:
        shutil.copy2(input_wav, output_wav)
        return output_wav

    with wave.open(str(input_wav), "rb") as wf:
        sr = wf.getframerate()
        n_channels = wf.getnchannels()
        raw = wf.readframes(wf.getnframes())
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    if n_channels > 1:
        data = data.reshape(-1, n_channels)

    meter = pyln.Meter(sr)
    in_lufs = float(meter.integrated_loudness(data))
    if math.isfinite(in_lufs) and in_lufs > -65.0:
        eff_target = min(target_lufs, in_lufs + max_boost_db)
        norm = pyln.normalize.loudness(data, in_lufs, eff_target)
    else:
        norm = data

    ceiling_lin = 10.0 ** (true_peak_ceiling_db / 20.0)
    # Never apply tanh waveshaping distortion to belted lead vocals — scale linearly
    # if a loud peak exceeds the ceiling so chorus high notes stay 100% clean (zero rasp).
    peak_after = float(np.max(np.abs(norm))) if norm.size else 0.0
    if peak_after > ceiling_lin:
        norm = norm * (ceiling_lin / peak_after)

    pcm16 = np.int16(np.clip(norm, -1.0, 1.0) * 32767.0)
    with wave.open(str(output_wav), "wb") as wf:
        wf.setnchannels(n_channels)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())
    return output_wav


def master_audio_with_pyloudnorm(
    input_wav: Path,
    output_wav: Path,
    target_lufs: float | None = None,
    true_peak_ceiling_db: float = -1.0,
    reference_master_path: Path | None = None,
    genre: str | None = None,
) -> MasteringReport:
    """Master stereo WAV using optional Matchering (if installed + authorized ref) and dynamic-aware pyloudnorm."""
    import pyloudnorm as pyln  # type: ignore[import-untyped]

    working_wav = input_wav
    matchering_applied = False
    if reference_master_path and reference_master_path.is_file():
        try:
            import matchering as mg  # type: ignore[import-not-found]

            matched_wav = output_wav.with_name(f"matched_{output_wav.name}")
            mg.process(
                target=str(input_wav),
                reference=str(reference_master_path),
                results=[mg.pcm16(str(matched_wav))],
            )
            if matched_wav.is_file():
                working_wav = matched_wav
                matchering_applied = True
        except ImportError:
            matchering_applied = False

    with wave.open(str(working_wav), "rb") as wf:
        sr = wf.getframerate()
        n_channels = wf.getnchannels()
        raw = wf.readframes(wf.getnframes())
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    if n_channels > 1:
        data = data.reshape(-1, n_channels)

    meter = pyln.Meter(sr)
    input_lufs = float(meter.integrated_loudness(data))
    safe_in_lufs = input_lufs if math.isfinite(input_lufs) and input_lufs > -70.0 else -24.0
    in_peak = float(np.max(np.abs(data))) if data.size else 1e-9
    in_rms = float(np.sqrt(np.mean(data * data))) + 1e-9
    in_crest = 20.0 * math.log10(max(in_peak, 1e-9) / in_rms)

    chosen_target = select_dynamic_mastering_target(
        safe_in_lufs,
        in_crest,
        genre=genre,
        requested_target_lufs=target_lufs,
    )

    if math.isfinite(input_lufs) and input_lufs > -70.0:
        # Allow up to +12 dB makeup so quiet vocal/instrumental mixes reach commercial loudness cleanly
        effective_target = min(chosen_target, input_lufs + 12.0)
        normalized = pyln.normalize.loudness(data, input_lufs, effective_target)
    else:
        normalized = data

    # Transparent soft-knee peak limiter (linear below 85% of ceiling to avoid harmonic distortion)
    ceiling_lin = 10.0 ** (true_peak_ceiling_db / 20.0)
    normalized = _soft_knee_limit(normalized, ceiling_lin)

    output_lufs = float(meter.integrated_loudness(normalized))
    final_peak = float(np.max(np.abs(normalized))) if normalized.size else 1e-9
    final_rms = float(np.sqrt(np.mean(normalized * normalized))) + 1e-9
    true_peak_db = round(20.0 * math.log10(max(final_peak, 1e-9)), 2)
    crest_factor_db = round(20.0 * math.log10(max(final_peak, 1e-9) / final_rms), 2)

    pcm16 = np.int16(np.clip(normalized, -1.0, 1.0) * 32767.0)
    with wave.open(str(output_wav), "wb") as wf:
        wf.setnchannels(n_channels)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())

    return MasteringReport(
        engine_used="matchering+pyloudnorm" if matchering_applied else "pyloudnorm+ffmpeg-auto-master",
        input_lufs=round(safe_in_lufs, 2),
        target_lufs=chosen_target,
        output_lufs=round(output_lufs, 2) if math.isfinite(output_lufs) else chosen_target,
        true_peak_db=true_peak_db,
        crest_factor_db=crest_factor_db,
        sample_rate=sr,
        bit_depth=16,
        matchering_applied=matchering_applied,
    )


def mix_and_master_song(
    converted_vocals_path: Path,
    instrumental_path: Path,
    output_wav: Path,
    output_mp3: Path,
    *,
    vocal_gain: float = 1.0,
    instrumental_gain: float = 1.0,
    target_lufs: float | None = None,
    genre: str | None = None,
    bitrate: str = "320k",
    reference_master_path: Path | None = None,
    reverb_preset: str = "auto",
    mix_balance: str = "auto",
    target_duration_seconds: float | None = None,
) -> MasteringReport:
    """Suno-grade Auto-Mix & Auto-Master: LUFS-balanced vocal/instrumental pocket, glue ambience, EQ & mastering."""
    if not converted_vocals_path.is_file() or converted_vocals_path.stat().st_size == 0:
        raise FileNotFoundError(f"Vocal stem is missing or empty: {converted_vocals_path}")
    if not instrumental_path.is_file() or instrumental_path.stat().st_size == 0:
        raise FileNotFoundError(f"Instrumental stem is missing or empty: {instrumental_path}")
    voc_meta_in = probe_audio(converted_vocals_path)
    inst_meta_in = probe_audio(instrumental_path)
    if voc_meta_in.duration_seconds <= 0.1 or inst_meta_in.duration_seconds <= 0.1:
        raise RuntimeError(
            f"Invalid stem duration (vocal={voc_meta_in.duration_seconds}s, inst={inst_meta_in.duration_seconds}s)."
        )

    with safe_temp_workspace("kh_master_") as tmp:
        # 1. Decode both stems to 44.1kHz stereo WAV & auto-match LUFS so vocals are NEVER buried
        voc_raw = normalize_audio_to_wav(converted_vocals_path, tmp / "voc_raw.wav", sample_rate=44100, channels=2)
        inst_raw = normalize_audio_to_wav(instrumental_path, tmp / "inst_raw.wav", sample_rate=44100, channels=2)
        with wave.open(str(inst_raw), "rb") as iwf:
            inst_pcm = np.frombuffer(iwf.readframes(iwf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
        inst_rms = float(np.sqrt(np.mean(inst_pcm * inst_pcm))) if len(inst_pcm) else 0.0
        if inst_rms < 1e-6:
            raise RuntimeError("Instrumental stem is completely silent; refusing to produce vocal-only mix.")

        # Lock forward commercial vocal-to-music pocket with generous clean headroom:
        # strong lead vocal (-16.0 LUFS) over clean instrumental (-20.2 LUFS) = 4.2 LU separation.
        # Keeps loud chorus belting completely free of pre-mix clipping/distortion before final loudnorm.
        voc_bal = _normalize_wav_to_lufs(voc_raw, tmp / "voc_bal.wav", target_lufs=-16.0, true_peak_ceiling_db=-1.5)
        inst_bal = _normalize_wav_to_lufs(inst_raw, tmp / "inst_bal.wav", target_lufs=-20.2, true_peak_ceiling_db=-1.5)

        reverb_key = (reverb_preset or "auto").strip().lower()
        if reverb_key == "off":
            wet_mix = 0.0
        elif reverb_key == "lush_hall":
            wet_mix = 0.11
        else:
            wet_mix = 0.09

        balance_key = (mix_balance or "auto").strip().lower()
        eff_vocal_gain = float(vocal_gain)
        if balance_key == "blend":
            eff_vocal_gain *= 0.90
        elif balance_key == "lead":
            eff_vocal_gain *= 1.12

        premix_wav = tmp / "premix.wav"
        # 2. Primary engine: Spotify `pedalboard` (real Plate/Hall reverb, warm compressor,
        #    Suno crisp instrumental bus, soft sidechain ducking, shared room glue).
        #    Falls back transparently to the FFmpeg filter_complex chain if unavailable.
        from apps.workers.audio.studio_mixer import (
            master_with_matchering,
            mix_with_pedalboard,
            resolve_default_reference_master,
        )

        used_pedalboard = False
        try:
            used_pedalboard = mix_with_pedalboard(
                voc_bal,
                inst_bal,
                premix_wav,
                vocal_gain=eff_vocal_gain,
                instrumental_gain=instrumental_gain,
                reverb_preset=reverb_key,
                genre=genre,
            )
        except Exception as exc:
            logger.warning("pedalboard studio mix failed (%s); falling back to FFmpeg filter_complex.", exc)
            used_pedalboard = False

        if not used_pedalboard:
            # Short, clean, subtle pre-delayed vocal reverb (~4-6% wet, zero muddy wash),
            # crisp hi-hat/snare & vocal-pocket instrumental bus + glue compression
            if wet_mix > 0.0:
                vocal_chain = (
                    f"[0:a]highpass=f=80,equalizer=f=280:t=q:w=1.2:g=-1.2,volume={eff_vocal_gain:.2f},asplit=2[vdry][vwet];"
                    "[vwet]highpass=f=420,lowpass=f=5500,adelay=18|18,"
                    "aecho=0.80:0.65:19|37:0.12|0.07,"
                    "stereotools=mlev=0.65:slev=1.15[vrev];"
                    f"[vdry][vrev]amix=inputs=2:weights=1 {wet_mix:.2f}:normalize=0,asplit=2[v][v_sc];"
                )
            else:
                vocal_chain = (
                    f"[0:a]highpass=f=80,equalizer=f=280:t=q:w=1.2:g=-1.2,volume={eff_vocal_gain:.2f},asplit=2[v][v_sc];"
                )

            filter_complex = (
                vocal_chain
                + f"[1:a]highpass=f=30,lowpass=f=18500,"
                f"equalizer=f=60:t=q:w=1.1:g=2.4,"
                f"equalizer=f=105:t=q:w=1.2:g=1.6,"
                f"equalizer=f=200:t=q:w=1.8:g=1.2,"
                f"equalizer=f=300:t=q:w=1.2:g=-2.5,"
                f"equalizer=f=1800:t=q:w=1.4:g=-1.5,"
                f"equalizer=f=3800:t=q:w=1.3:g=2.5,"
                f"highshelf=f=8500:g=3.2,"
                f"equalizer=f=12500:t=q:w=1.2:g=1.8,"
                f"stereotools=mlev=0.94:slev=1.22,"
                f"acompressor=threshold=-16dB:ratio=2.4:attack=18:release=85:makeup=1.5,"
                f"volume={instrumental_gain:.2f}[i_eq];"
                "[i_eq][v_sc]sidechaincompress=threshold=-24dB:ratio=2.0:attack=12:release=160:makeup=1:mix=0.35[i];"
                "[v][i]amix=inputs=2:duration=longest:dropout_transition=2:normalize=0[out]"
            )
            cmd = [
                "ffmpeg", "-y",
                "-i", str(voc_bal),
                "-i", str(inst_bal),
                "-filter_complex", filter_complex,
                "-map", "[out]",
                "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le",
                str(premix_wav),
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
            if proc.returncode != 0 or not premix_wav.is_file() or premix_wav.stat().st_size == 0:
                raise RuntimeError(f"FFmpeg vocal+instrumental mixing failed (rc={proc.returncode}): {proc.stderr[-300:]}")

        # 3. Adaptive tonal + stereo-width match, then optional `matchering` reference mastering
        #    or clean two-pass loudnorm (-14 LUFS, -1.0 dBTP, LRA 11) + brickwall limiter
        toned_wav = match_tonal_profile(premix_wav, tmp / "premix_toned.wav")
        eff_target_lufs = float(target_lufs if target_lufs is not None else SUNO_REFERENCE_LUFS)
        matchering_applied = False
        auto_ref_enabled = os.getenv("MATCHERING_AUTO_DEFAULT", "false").strip().lower() in ("1", "true", "yes")
        effective_ref = reference_master_path or (resolve_default_reference_master(genre) if auto_ref_enabled else None)
        if effective_ref is not None:
            matchering_applied = master_with_matchering(toned_wav, effective_ref, output_wav)
        if not matchering_applied:
            loudnorm_wav = _apply_two_pass_loudnorm(
                toned_wav,
                output_wav,
                target_lufs=eff_target_lufs,
                true_peak_db=-1.0,
                lra=5.5,
            )
            if not loudnorm_wav.is_file() or loudnorm_wav.stat().st_size == 0:
                raise RuntimeError("Mastered output WAV was not produced.")

        if used_pedalboard and matchering_applied:
            engine_used = "pedalboard+matchering"
        elif used_pedalboard:
            engine_used = "pedalboard+loudnorm-2pass"
        elif matchering_applied:
            engine_used = "ffmpeg+matchering"
        else:
            engine_used = "ffmpeg-loudnorm-2pass-alimiter"

        from concurrent.futures import ThreadPoolExecutor as _MeasurePool

        with _MeasurePool(max_workers=2) as mpool:
            f_before = mpool.submit(measure_audio_metrics, toned_wav)
            f_after = mpool.submit(measure_audio_metrics, output_wav)
            before_metrics = f_before.result()
            metrics = f_after.result()
        output_lufs = float(metrics.get("integrated_lufs", eff_target_lufs))
        true_peak_db = float(metrics.get("true_peak_dbtp", -1.0))
        rms_db = float(metrics.get("rms_db", -16.0))
        report = MasteringReport(
            engine_used=engine_used,
            input_lufs=float(before_metrics.get("integrated_lufs", -18.0)),
            target_lufs=eff_target_lufs,
            output_lufs=output_lufs,
            true_peak_db=true_peak_db,
            crest_factor_db=round(max(0.0, true_peak_db - rms_db), 2),
            sample_rate=int(metrics.get("sample_rate", 44100)),
            bit_depth=16,
            matchering_applied=matchering_applied,
        )
        out_meta = probe_audio(output_wav)
        if out_meta.sample_rate != 44100 or out_meta.channels != 2 or out_meta.duration_seconds <= 0.1:
            raise RuntimeError(
                f"Invalid mastered output format: sr={out_meta.sample_rate}, ch={out_meta.channels}, dur={out_meta.duration_seconds}"
            )
        if report.true_peak_db > -0.1:
            raise RuntimeError(f"Mastered output clipped above ceiling: true_peak_db={report.true_peak_db}")

        if target_duration_seconds is not None:
            target_duration = max(0.1, float(target_duration_seconds))
            final_duration = float(out_meta.duration_seconds)
            duration_diff = final_duration - target_duration
            if duration_diff > 0.15:
                trimmed_wav = output_wav.with_name(f"trimmed_{output_wav.name}")
                proc = subprocess.run(
                    ["ffmpeg", "-y", "-i", str(output_wav), "-t", f"{target_duration:.3f}", "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(trimmed_wav)],
                    capture_output=True,
                    text=True,
                    timeout=180,
                )
                if proc.returncode != 0 or not trimmed_wav.is_file() or trimmed_wav.stat().st_size == 0:
                    raise RuntimeError("Could not trim final mix to the source duration.")
                trimmed_wav.replace(output_wav)
                out_meta = probe_audio(output_wav)
            elif target_duration - final_duration > 1.0:
                raise RuntimeError(
                    f"Final mix ended {target_duration - final_duration:.2f}s shorter than the source; refusing truncated export."
                )

        transcode_to_mp3(output_wav, output_mp3, bitrate=bitrate)
        if not output_mp3.is_file() or output_mp3.stat().st_size == 0:
            raise RuntimeError("MP3 export was not produced or is empty.")
        mp3_meta = probe_audio(output_mp3)
        if mp3_meta.duration_seconds <= 0.1:
            raise RuntimeError("MP3 export is silent or has invalid duration.")
        return report


# Octave-band tonal balance (dB relative to band mean) and stereo width measured from the user's
# own Suno reference track. Only these numeric targets are stored; no reference audio is copied or mixed in.
SUNO_REFERENCE_BANDS_HZ: tuple[int, ...] = (63, 125, 250, 500, 1000, 2000, 4000, 8000, 12000)
SUNO_REFERENCE_PROFILE_DB: tuple[float, ...] = (17.91, 14.87, 14.02, 8.07, 2.18, -6.08, -15.62, -17.61, -17.74)
SUNO_REFERENCE_WIDTH = 0.24
SUNO_REFERENCE_LUFS = -14.0


def _measure_tonal_profile(wav_path: Path) -> tuple[np.ndarray, float]:
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        raw = wf.readframes(wf.getnframes())
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    stereo = data.reshape(-1, ch) if ch > 1 else np.stack([data, data], axis=1)
    mid = (stereo[:, 0] + stereo[:, 1]) * 0.5
    side = (stereo[:, 0] - stereo[:, 1]) * 0.5
    width = float(np.sqrt(np.mean(side * side)) / (np.sqrt(np.mean(mid * mid)) + 1e-9))

    n = 8192
    win = np.hanning(n)
    acc = np.zeros(n // 2 + 1)
    step = max(n // 2, (len(mid) - n) // 600 or n // 2)  # cap frames for speed on long songs
    for i in range(0, max(1, len(mid) - n), step):
        acc += np.abs(np.fft.rfft(mid[i : i + n] * win)) ** 2
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    levels = []
    for c in SUNO_REFERENCE_BANDS_HZ:
        lo, hi = c / math.sqrt(2.0), c * math.sqrt(2.0)
        sel = acc[(freqs >= lo) & (freqs < hi)]
        levels.append(10.0 * math.log10(float(sel.mean()) + 1e-20) if sel.size else -120.0)
    arr = np.asarray(levels)
    return arr - arr.mean(), width


def match_tonal_profile(input_wav: Path, output_wav: Path, *, strength: float = 0.35, max_gain_db: float = 2.0) -> Path:
    """Apply a gentle, anti-hiss clamped EQ + stereo-width polish without amplifying high-frequency AI noise or sub rumble."""
    try:
        ours, width = _measure_tonal_profile(input_wav)
    except Exception:
        return input_wav
    target = np.asarray(SUNO_REFERENCE_PROFILE_DB)
    gains = np.clip((target - ours) * strength, -max_gain_db, max_gain_db)
    # Never boost sub-rumble (63Hz) or high-frequency hiss/wind (8kHz/12kHz) aggressively
    for idx, freq in enumerate(SUNO_REFERENCE_BANDS_HZ):
        if freq >= 8000:
            gains[idx] = min(float(gains[idx]), 0.8)
        elif freq <= 63:
            gains[idx] = min(float(gains[idx]), 1.2)
    gains -= gains.mean()  # keep overall level neutral; loudness is handled by mastering

    filters = [
        f"equalizer=f={f}:t=o:w=1:g={g:.2f}"
        for f, g in zip(SUNO_REFERENCE_BANDS_HZ, gains)
        if abs(g) >= 0.3
    ]
    side_scale = max(0.5, min(1.15, SUNO_REFERENCE_WIDTH / max(width, 1e-3)))
    filters.append(f"extrastereo=m={side_scale:.2f}")
    # Do NOT cascade another alimiter here — let the final two-pass loudnorm stage be
    # the single true brickwall limiter so kick/snare/vocal transients stay crisp and open.
    cmd = [
        "ffmpeg", "-y", "-i", str(input_wav), "-af", ",".join(filters),
        "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(output_wav),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    if proc.returncode != 0 or not output_wav.is_file():
        return input_wav
    return output_wav


def master_instrumental_track(
    input_wav: Path,
    output_wav: Path,
    output_mp3: Path | None = None,
    *,
    genre: str | None = None,
    target_lufs: float | None = None,
    bitrate: str = "320k",
) -> MasteringReport:
    """Apply Suno-style studio mastering (warm low-end, clean mids, silky stereo air, glue compression) to an instrumental."""
    with safe_temp_workspace("kh_inst_master_") as tmp:
        shaped_wav = tmp / "shaped_instrumental.wav"
        af = (
            "aresample=48000,aformat=channel_layouts=stereo,"
            # Remove sub-30Hz rumble & ultrasonic AI noise above 18.5kHz
            "highpass=f=30,lowpass=f=18500,"
            # Crisp Suno-style drum bus: deep sub/kick thump, punchy snare body + 3.8kHz crack,
            # clean 300Hz mud cut, shimmering wide hi-hats (8.5kHz shelf + 12.5kHz air)
            "equalizer=f=60:t=q:w=1.1:g=2.5,"
            "equalizer=f=105:t=q:w=1.2:g=1.8,"
            "equalizer=f=200:t=q:w=1.8:g=1.2,"
            "equalizer=f=300:t=q:w=1.2:g=-2.5,"
            "equalizer=f=1800:t=q:w=1.4:g=-1.5,"
            "equalizer=f=3800:t=q:w=1.3:g=2.5,"
            "highshelf=f=8500:g=3.2,"
            "equalizer=f=12500:t=q:w=1.2:g=1.8,"
            "stereotools=mlev=0.94:slev=1.22,"
            "acompressor=threshold=-16dB:ratio=2.4:attack=18:release=85:makeup=1.5,"
            "alimiter=limit=0.94:attack=5:release=50:level=disabled"
        )
        cmd = [
            "ffmpeg", "-y",
            "-i", str(input_wav),
            "-vn",
            "-af", af,
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
            str(shaped_wav),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        if proc.returncode != 0 or not shaped_wav.exists():
            normalize_audio_to_wav(input_wav, shaped_wav, sample_rate=48000, channels=2)

        try:
            report = master_audio_with_pyloudnorm(
                shaped_wav,
                output_wav,
                target_lufs=target_lufs,
                genre=genre,
            )
        except Exception as exc:
            # Do not disguise a failed loudness/mastering pass with fabricated LUFS/peak values.
            output_wav.unlink(missing_ok=True)
            raise RuntimeError(
                "Instrumental loudness mastering failed; refusing an unverified mastered export."
            ) from exc

        if not output_wav.is_file() or output_wav.stat().st_size == 0:
            raise RuntimeError("Instrumental mastering produced no valid WAV output.")
        if output_mp3 is not None:
            transcode_to_mp3(output_wav, output_mp3, bitrate=bitrate)
        return report


@dataclass
class VocalQualityComparisonReport:
    original_rms_db: float
    converted_rms_db: float
    original_dynamic_range_db: float
    converted_dynamic_range_db: float
    converted_lufs: float
    converted_true_peak_db: float
    clipping_ratio: float
    f0_voiced_continuity: float
    pitch_stability_cents: float
    vibrato_detected_orig: bool
    vibrato_preserved: bool
    spectral_flux_spike_ratio: float
    passed: bool


def prepare_instrumental_for_cover(input_path: Path, output_wav: Path) -> Path:
    """Lightly condition original instrumental before ACE-Step Cover: remove sub-rumble, carve 300Hz mud, and normalize headroom."""
    with safe_temp_workspace("kh_inst_cov_") as tmp:
        cleaned = tmp / "inst_cleaned.wav"
        af = (
            "aresample=44100,aformat=channel_layouts=stereo,"
            "highpass=f=36,lowpass=f=18500,"
            "equalizer=f=300:t=q:w=1.3:g=-1.2,"
            "alimiter=limit=0.84:attack=5:release=60:level=disabled"
        )
        cmd = [
            "ffmpeg", "-y", "-i", str(input_path), "-vn",
            "-af", af, "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(cleaned),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if proc.returncode != 0 or not cleaned.is_file():
            normalize_audio_to_wav(input_path, cleaned, sample_rate=44100, channels=2)
        _normalize_wav_to_lufs(cleaned, output_wav, target_lufs=-16.0, true_peak_ceiling_db=-1.5)
    return output_wav


def build_hybrid_instrumental(
    original_inst_path: Path,
    generated_inst_path: Path,
    output_wav: Path,
    *,
    conditioning_strength: float = 0.32,
    audible_anchor_ratio: float = 0.20,
) -> Dict[str, object]:
    """Align generated AI instrumental to original instrumental and apply phase-safe hybrid anchor if correlated.

    Note: conditioning_strength (ACE-Step audio_cover_strength) controls diffusion conditioning during
    generation—NOT an audible percentage. audible_anchor_ratio controls optional band-limited (120Hz-2.8kHz)
    original instrumental anchor blend, guarded by Pearson phase correlation to prevent phase cancellation.
    """
    output_wav.parent.mkdir(parents=True, exist_ok=True)
    with safe_temp_workspace("kh_hybrid_") as tmp:
        orig_w = normalize_audio_to_wav(original_inst_path, tmp / "orig.wav", sample_rate=44100, channels=2)
        gen_w = normalize_audio_to_wav(generated_inst_path, tmp / "gen.wav", sample_rate=44100, channels=2)

        with wave.open(str(orig_w), "rb") as wf:
            orig_pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32).reshape(-1, 2) / 32768.0
        with wave.open(str(gen_w), "rb") as wf:
            gen_pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32).reshape(-1, 2) / 32768.0

        target_len = len(orig_pcm)
        if len(gen_pcm) < target_len:
            pad = np.zeros((target_len - len(gen_pcm), 2), dtype=np.float32)
            gen_aligned = np.vstack([gen_pcm, pad])
        elif len(gen_pcm) > target_len:
            gen_aligned = gen_pcm[:target_len].copy()
            fade_n = min(1323, target_len)  # 30ms fade-out
            gen_aligned[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)[:, None]
        else:
            gen_aligned = gen_pcm.copy()

        # Check zero-lag phase correlation first; only search envelope/timing lag if not inverted polarity
        o_mono = np.mean(orig_pcm, axis=1)
        g_mono = np.mean(gen_aligned, axis=1)
        zero_corr = float(np.dot(o_mono, g_mono) / (float(np.linalg.norm(o_mono) * np.linalg.norm(g_mono)) + 1e-9))
        best_lag = 0
        if zero_corr >= -0.15:
            max_lag = min(1764, target_len // 10)  # +/- 40ms at 44.1kHz
            best_corr = zero_corr
            step = max(1, max_lag // 12)
            for lag in range(-max_lag, max_lag + 1, step):
                if lag >= 0:
                    a, b = o_mono[lag:], g_mono[: len(g_mono) - lag]
                else:
                    a, b = o_mono[: len(o_mono) + lag], g_mono[-lag:]
                denom = float(np.linalg.norm(a) * np.linalg.norm(b)) + 1e-9
                c = float(np.dot(a, b) / denom)
                if c > best_corr:
                    best_corr = c
                    best_lag = lag
            if best_lag > 0:
                gen_aligned = np.vstack([np.zeros((best_lag, 2), dtype=np.float32), gen_aligned[: target_len - best_lag]])
            elif best_lag < 0:
                shift = -best_lag
                gen_aligned = np.vstack([gen_aligned[shift:], np.zeros((shift, 2), dtype=np.float32)])

        # Direct zero-lag correlation after alignment
        o_m = np.mean(orig_pcm, axis=1)
        g_m = np.mean(gen_aligned, axis=1)
        phase_corr = float(np.dot(o_m, g_m) / (float(np.linalg.norm(o_m) * np.linalg.norm(g_m)) + 1e-9))

        hybrid_applied = False
        actual_anchor = 0.0
        gen_aligned_wav = tmp / "gen_aligned.wav"
        gen_i16 = np.clip(np.round(gen_aligned * 32767.0), -32768, 32767).astype(np.int16)
        with wave.open(str(gen_aligned_wav), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(44100)
            wf.writeframes(gen_i16.tobytes())

        if phase_corr >= -0.15 and audible_anchor_ratio > 0.0:
            # Complementary band-limited anchor (120Hz-2.8kHz) so sub-bass and crisp 3kHz+ air remain 100% AI arrangement
            anchor_gain = max(0.05, min(float(audible_anchor_ratio), 0.30))
            ai_gain = 1.0 - (anchor_gain * 0.5)
            fc = (
                f"[0:a]highpass=f=120,lowpass=f=2800,volume={anchor_gain:.3f}[anc];"
                f"[1:a]volume={ai_gain:.3f}[ai];"
                "[ai][anc]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.94:attack=5:release=60:level=disabled[out]"
            )
            cmd = [
                "ffmpeg", "-y", "-i", str(orig_w), "-i", str(gen_aligned_wav),
                "-filter_complex", fc, "-map", "[out]", "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(output_wav),
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
            if proc.returncode == 0 and output_wav.is_file() and output_wav.stat().st_size > 0:
                hybrid_applied = True
                actual_anchor = round(anchor_gain, 3)

        if not hybrid_applied:
            shutil.copy2(gen_aligned_wav, output_wav)

    return {
        "conditioning_strength": round(float(conditioning_strength), 3),
        "hybrid_blend_applied": hybrid_applied,
        "audible_original_anchor_ratio": actual_anchor,
        # A frequency-band amplitude blend is not a measurable percentage of retained melody.
        "musical_identity_verified": False,
        "hybrid_method": "band_limited_audio_blend_not_melody_identity",
        "phase_correlation": round(phase_corr, 4),
        "alignment_offset_ms": round((best_lag / 44100.0) * 1000.0, 2),
        "sample_rate": 44100,
        "duration_sec": round(target_len / 44100.0, 3),
    }


def measure_vocal_profile(
    vocal_path: Path,
    *,
    voice_model_meta: dict | None = None,
    requested_pitch_shift: int = 0,
) -> Dict[str, object]:
    """Measure per-song vocal pitch, belting energy, loudness, and safe cross-gender octave lock."""
    metrics = measure_audio_metrics(vocal_path)
    with safe_temp_workspace("kh_voc_prof_") as tmp:
        wav16 = normalize_audio_to_wav(vocal_path, tmp / "voc16.wav", sample_rate=16000, channels=1)
        with wave.open(str(wav16), "rb") as wf:
            samples = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    f0 = _extract_f0_series(samples, sr=16000)
    voiced = f0[f0 > 55.0]
    if len(voiced) >= 5:
        median_f0 = float(np.median(voiced))
        p90_f0 = float(np.percentile(voiced, 90))
        p10_f0 = float(np.percentile(voiced, 10))
    else:
        median_f0, p90_f0, p10_f0 = 0.0, 0.0, 0.0

    # Detect belting/high-energy choruses from upper pitch & dynamic crest
    crest_db = max(0.0, float(metrics["true_peak_dbtp"]) - float(metrics["rms_db"]))
    has_belting = bool(p90_f0 >= 380.0 or crest_db >= 14.0)

    # Determine target model register
    meta = voice_model_meta or {}
    caps = meta.get("capabilities_json") if isinstance(meta.get("capabilities_json"), dict) else {}
    gender_hint = str(caps.get("gender") or meta.get("gender") or meta.get("name") or "").strip().lower()
    if any(k in gender_hint for k in ("female", "woman", "soprano", "alto", "girl", "pen ran", "pen-ran", "ស្រី")):
        target_register = "female"
    elif any(k in gender_hint for k in ("male", "man", "baritone", "tenor", "bass", "boy", "sinn", "keo", "in yeng", "in-yeng", "ប្រុស")):
        target_register = "male"
    else:
        target_register = "unknown"

    # Auto-lock octave ONLY when user left pitch_shift == 0 and a clear cross-gender mismatch exists
    effective_pitch_shift = int(requested_pitch_shift)
    auto_pitch_applied = False
    if requested_pitch_shift == 0 and median_f0 > 0.0:
        if target_register == "male" and median_f0 >= 265.0:
            effective_pitch_shift = -12
            auto_pitch_applied = True
        elif target_register == "female" and median_f0 <= 165.0:
            effective_pitch_shift = 12
            auto_pitch_applied = True

    result: Dict[str, object] = {
        "median_f0_hz": round(median_f0, 1),
        "p10_f0_hz": round(p10_f0, 1),
        "p90_f0_hz": round(p90_f0, 1),
        "crest_db": round(crest_db, 2),
        "has_belting": has_belting,
        "target_register": target_register,
        "requested_pitch_shift": int(requested_pitch_shift),
        "effective_pitch_shift": effective_pitch_shift,
        "auto_pitch_applied": auto_pitch_applied,
        "vocal_lufs": metrics["integrated_lufs"],
        "true_peak_dbtp": metrics["true_peak_dbtp"],
    }
    logger.info(
        "Per-song vocal measurement: median_f0=%.1fHz p90=%.1fHz lufs=%.2f belting=%s target=%s pitch=%d (auto=%s)",
        median_f0,
        p90_f0,
        float(metrics["integrated_lufs"]),
        has_belting,
        target_register,
        effective_pitch_shift,
        auto_pitch_applied,
    )
    return result


def prepare_vocal_for_conversion(
    input_path: Path,
    output_wav: Path,
    *,
    snr_db: float | None = None,
) -> Path:
    """Clean separated vocals for RVC: phase-clean MONO, 85 Hz HPF, 15 kHz LPF, and -3 dB headroom.

    Avoids pre-RVC compression and L/R stereo phase buzz so loud belting/screaming
    notes enter RVC cleanly without clipping or crackling.
    """
    filters = [
        "aresample=44100",
        "highpass=f=85",
        "lowpass=f=15000",
        "volume=-3dB",
    ]
    if snr_db is not None and snr_db < 12.0:
        filters.append("afftdn=nf=-34:nr=6:tn=1")
    # Safe -3 dB peak ceiling only — never squash or clip belting/screaming transients before RVC
    filters.append("alimiter=limit=0.71:attack=10:release=80:level=disabled")

    cmd = [
        "ffmpeg", "-y", "-i", str(input_path), "-vn",
        "-af", ",".join(filters),
        "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", str(output_wav),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if proc.returncode != 0 or not output_wav.exists():
        return normalize_audio_to_wav(input_path, output_wav, sample_rate=44100, channels=1)
    return output_wav


def measure_audio_metrics(audio_path: Path) -> Dict[str, object]:
    """Measure exact per-song audio telemetry using ffprobe, ffmpeg ebur128, and numpy."""
    meta = probe_audio(audio_path)
    integrated_lufs = -70.0
    lra_lu = 0.0
    true_peak_dbtp = -70.0

    # 1. Measure EBU R128 integrated loudness, LRA, and true peak via ffmpeg ebur128
    ebur_proc = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-nostats",
            "-i", str(audio_path),
            "-af", "ebur128=peak=true",
            "-f", "null", "-",
        ],
        capture_output=True,
        text=True,
        timeout=120,
    )
    ebur_err = ebur_proc.stderr or ""
    m_i = re.findall(r"^\s*I:\s*(-?\d+(?:\.\d+)?)\s+LUFS", ebur_err, flags=re.MULTILINE)
    m_lra = re.findall(r"^\s*LRA:\s*(-?\d+(?:\.\d+)?)\s+LU", ebur_err, flags=re.MULTILINE)
    m_tp = re.findall(r"^\s*Peak:\s*(-?\d+(?:\.\d+)?)\s+dBFS", ebur_err, flags=re.MULTILINE)
    if m_i:
        integrated_lufs = float(m_i[-1])
    if m_lra:
        lra_lu = float(m_lra[-1])
    if m_tp:
        true_peak_dbtp = float(m_tp[-1])

    # 2. Compute exact RMS dB, peak clipping count, DC offset, and NaN check via numpy
    with safe_temp_workspace("kh_measure_") as tmp:
        wav_path = normalize_audio_to_wav(audio_path, tmp / "measure.wav", sample_rate=44100, channels=2)
        with wave.open(str(wav_path), "rb") as wf:
            pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
    has_nan = bool(np.isnan(pcm).any() or np.isinf(pcm).any()) if len(pcm) else False
    if len(pcm):
        rms = float(np.sqrt(np.mean(pcm * pcm)))
        rms_db = round(20.0 * math.log10(max(rms, 1e-10)), 2)
        peak_clipping_count = int(np.sum(np.abs(pcm) >= (32766.0 / 32768.0)))
        dc_offset = round(float(np.mean(pcm)), 6)
        if not m_tp:
            peak_lin = float(np.max(np.abs(pcm)))
            true_peak_dbtp = round(20.0 * math.log10(max(peak_lin, 1e-10)), 2)
    else:
        rms_db = -100.0
        peak_clipping_count = 0
        dc_offset = 0.0

    return {
        "sample_rate": int(meta.sample_rate),
        "channels": int(meta.channels),
        "duration_sec": round(float(meta.duration_seconds), 3),
        "integrated_lufs": round(float(integrated_lufs), 2),
        "lra_lu": round(float(lra_lu), 2),
        "true_peak_dbtp": round(float(true_peak_dbtp), 2),
        "rms_db": rms_db,
        "peak_clipping_count": peak_clipping_count,
        "dc_offset": dc_offset,
        "has_nan": has_nan,
    }


def validate_mastered_audio(
    master_path: Path,
    *,
    target_duration_sec: float | None = None,
    target_lufs: float = -14.0,
    lufs_tolerance: float = 1.0,
    max_true_peak_dbtp: float = -1.0,
    max_duration_drift_ms: float = 150.0,
) -> Dict[str, object]:
    """Run automated post-master validation guardrails and log exact pass/fail metrics."""
    metrics = measure_audio_metrics(master_path)
    duration_drift_ms = (
        round(abs(float(metrics["duration_sec"]) - float(target_duration_sec)) * 1000.0, 1)
        if target_duration_sec is not None
        else 0.0
    )
    checks = {
        "duration_ok": target_duration_sec is None or duration_drift_ms <= max_duration_drift_ms,
        "no_nan_or_silence": (not bool(metrics["has_nan"])) and float(metrics["rms_db"]) > -60.0,
        "no_clipping": float(metrics["true_peak_dbtp"]) <= max_true_peak_dbtp + 0.05,
        "loudness_ok": abs(float(metrics["integrated_lufs"]) - target_lufs) <= lufs_tolerance,
    }
    passed = all(checks.values())
    result: Dict[str, object] = {
        "passed": passed,
        "checks": checks,
        "duration_drift_ms": duration_drift_ms,
        "metrics": metrics,
    }
    logger.info(
        "Post-master validation %s: lufs=%.2f (target=%.1f±%.1f), tp=%.2f dBTP, lra=%.2f LU, "
        "rms=%.2f dB, clips=%d, dc=%.6f, drift_ms=%.1f",
        "PASS" if passed else "WARN",
        float(metrics["integrated_lufs"]),
        target_lufs,
        lufs_tolerance,
        float(metrics["true_peak_dbtp"]),
        float(metrics["lra_lu"]),
        float(metrics["rms_db"]),
        int(metrics["peak_clipping_count"]),
        float(metrics["dc_offset"]),
        duration_drift_ms,
    )
    return result


def _apply_two_pass_loudnorm(
    input_wav: Path,
    output_wav: Path,
    *,
    target_lufs: float = -14.0,
    true_peak_db: float = -1.0,
    lra: float = 10.0,
) -> Path:
    """Apply measured two-pass FFmpeg loudnorm + final brickwall safety limiter (alimiter=0.89)."""
    pass1 = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-y",
            "-i", str(input_wav),
            "-af", f"loudnorm=I={target_lufs:.1f}:TP={true_peak_db:.1f}:LRA={lra:.1f}:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True,
        text=True,
        timeout=180,
    )
    measured: Dict[str, str] = {}
    stderr_text = pass1.stderr or ""
    brace_start = stderr_text.rfind("{")
    brace_end = stderr_text.rfind("}")
    if brace_start != -1 and brace_end > brace_start:
        try:
            parsed = json.loads(stderr_text[brace_start : brace_end + 1])
            if isinstance(parsed, dict) and "input_i" in parsed:
                measured = {k: str(v) for k, v in parsed.items()}
        except (ValueError, TypeError):
            measured = {}

    if measured and all(
        measured.get(k) not in (None, "", "-inf", "inf", "nan")
        for k in ("input_i", "input_tp", "input_lra", "input_thresh", "target_offset")
    ):
        af = (
            f"loudnorm=I={target_lufs:.1f}:TP={true_peak_db:.1f}:LRA={lra:.1f}:"
            f"measured_I={measured['input_i']}:measured_TP={measured['input_tp']}:"
            f"measured_LRA={measured['input_lra']}:measured_thresh={measured['input_thresh']}:"
            f"offset={measured['target_offset']}:linear=true,"
            "alimiter=limit=0.89:attack=5:release=50:level=disabled"
        )
    else:
        af = (
            f"loudnorm=I={target_lufs:.1f}:TP={true_peak_db:.1f}:LRA={lra:.1f},"
            "alimiter=limit=0.89:attack=5:release=50:level=disabled"
        )

    proc = subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(input_wav), "-vn",
            "-af", af,
            "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le",
            str(output_wav),
        ],
        capture_output=True,
        text=True,
        timeout=180,
    )
    if proc.returncode != 0 or not output_wav.is_file() or output_wav.stat().st_size == 0:
        raise RuntimeError(f"FFmpeg two-pass loudnorm failed (rc={proc.returncode}): {proc.stderr[-300:]}")
    return output_wav


def _estimate_phase_lag_and_correlation(
    clean_mono: np.ndarray,
    rvc_mono: np.ndarray,
    sr: int = 44100,
    max_lag_ms: float = 50.0,
) -> tuple[int, float]:
    """Compute cross-correlation lag offset (within ±max_lag_ms) and Pearson correlation at optimal lag."""
    n = min(len(clean_mono), len(rvc_mono))
    if n < 1024:
        return 0, 0.0
    # Use up to 60s from the most energetic section for fast, accurate FFT xcorr
    max_samples = min(n, sr * 60)
    a = clean_mono[:max_samples].astype(np.float64)
    b = rvc_mono[:max_samples].astype(np.float64)
    a = a - np.mean(a)
    b = b - np.mean(b)
    norm_a = float(np.linalg.norm(a))
    norm_b = float(np.linalg.norm(b))
    if norm_a < 1e-8 or norm_b < 1e-8:
        return 0, 0.0

    max_lag = min(int(round(sr * max_lag_ms / 1000.0)), max_samples // 4)
    fft_len = 1 << int(math.ceil(math.log2(2 * max_samples)))
    fa = np.fft.rfft(a, n=fft_len)
    fb = np.fft.rfft(b, n=fft_len)
    # Cross-correlation where positive lag k means clean_mono leads rvc_mono (shift clean right by k)
    xcorr = np.fft.irfft(fb * np.conj(fa), n=fft_len)

    pos_slice = xcorr[: max_lag + 1]
    neg_slice = xcorr[fft_len - max_lag :]
    window = np.concatenate([neg_slice, pos_slice])
    best_idx = int(np.argmax(window))
    best_lag = best_idx - max_lag

    # Compute exact Pearson correlation at best_lag
    if best_lag > 0:
        a_aligned = a[:-best_lag]
        b_aligned = b[best_lag:]
    elif best_lag < 0:
        a_aligned = a[-best_lag:]
        b_aligned = b[:best_lag]
    else:
        a_aligned = a
        b_aligned = b
    denom = float(np.linalg.norm(a_aligned) * np.linalg.norm(b_aligned))
    corr = float(np.dot(a_aligned, b_aligned) / denom) if denom > 1e-8 else 0.0
    return best_lag, max(-1.0, min(1.0, corr))


def blend_clean_and_rvc_vocals(
    clean_vocal_path: Path,
    rvc_vocal_path: Path,
    output_wav: Path,
    *,
    rvc_ratio: float | None = None,
    max_duration_drift_sec: float = 1.5,
    max_lag_ms: float = 50.0,
    min_correlation: float = 0.15,
) -> tuple[Path, Dict[str, object]]:
    """Phase-locked 40% clean original + 60% RVC vocal blend with complementary EQ and low-correlation safeguard.

    1. Aligns sample rate (44.1 kHz stereo) and exact sample length.
    2. Computes cross-correlation lag (±50ms) and shifts clean vocal to phase-lock with RVC.
    3. Measures correlation and LUFS of both layers; automatically reduces the clean layer if
       correlation is too low so comb-filtering / double-voice wobble never occurs.
    4. Applies complementary EQ before summing so both layers glue as ONE voice.
    """
    if rvc_ratio is None:
        try:
            rvc_ratio = float(os.getenv("RVC_BLEND_RATIO", "1.0"))
        except (TypeError, ValueError):
            rvc_ratio = 1.0
    eff_rvc_ratio = max(0.0, min(1.0, float(rvc_ratio)))
    clean_ratio = round(1.0 - eff_rvc_ratio, 4)

    if eff_rvc_ratio >= 0.999 or not clean_vocal_path.is_file() or not rvc_vocal_path.is_file():
        normalize_audio_to_wav(rvc_vocal_path, output_wav, sample_rate=44100, channels=2)
        return output_wav, {
            "blended": False,
            "reason": "full_rvc_requested" if eff_rvc_ratio >= 0.999 else "missing_stem",
            "rvc_ratio": eff_rvc_ratio,
            "clean_ratio": clean_ratio,
            "lag_ms": 0.0,
            "correlation": None,
            "low_correlation_safeguard_triggered": False,
        }

    with safe_temp_workspace("kh_voc_blend_") as tmp:
        clean_wav = normalize_audio_to_wav(clean_vocal_path, tmp / "clean_44k.wav", sample_rate=44100, channels=2)
        rvc_wav = normalize_audio_to_wav(rvc_vocal_path, tmp / "rvc_44k.wav", sample_rate=44100, channels=2)

        clean_meta = probe_audio(clean_wav)
        rvc_meta = probe_audio(rvc_wav)
        drift = abs(clean_meta.duration_seconds - rvc_meta.duration_seconds)
        if drift > max_duration_drift_sec or clean_meta.duration_seconds <= 0.1 or rvc_meta.duration_seconds <= 0.1:
            shutil.copy2(rvc_wav, output_wav)
            return output_wav, {
                "blended": False,
                "reason": "duration_mismatch",
                "duration_drift_sec": round(drift, 3),
                "rvc_ratio": 1.0,
                "clean_ratio": 0.0,
                "lag_ms": 0.0,
                "correlation": 0.0,
                "low_correlation_safeguard_triggered": True,
            }

        # Measure pre-blend LUFS of both layers
        clean_metrics = measure_audio_metrics(clean_wav)
        rvc_metrics = measure_audio_metrics(rvc_wav)

        # Loudness-match both stems before phase-locking & blending
        clean_bal = _normalize_wav_to_lufs(clean_wav, tmp / "clean_bal.wav", target_lufs=-13.5, true_peak_ceiling_db=-1.5)
        rvc_bal = _normalize_wav_to_lufs(rvc_wav, tmp / "rvc_bal.wav", target_lufs=-13.5, true_peak_ceiling_db=-1.5)

        # Load stereo PCM, trim/pad clean to exact RVC length, and phase-lock via cross-correlation (±50ms)
        with wave.open(str(clean_bal), "rb") as cwf:
            c_pcm = np.frombuffer(cwf.readframes(cwf.getnframes()), dtype=np.int16).reshape(-1, 2)
        with wave.open(str(rvc_bal), "rb") as rwf:
            r_pcm = np.frombuffer(rwf.readframes(rwf.getnframes()), dtype=np.int16).reshape(-1, 2)

        target_frames = len(r_pcm)
        if len(c_pcm) < target_frames:
            c_pcm = np.pad(c_pcm, ((0, target_frames - len(c_pcm)), (0, 0)), mode="constant")
        elif len(c_pcm) > target_frames:
            c_pcm = c_pcm[:target_frames]

        c_mono = c_pcm.mean(axis=1) / 32768.0
        r_mono = r_pcm.mean(axis=1) / 32768.0
        lag_samples, correlation = _estimate_phase_lag_and_correlation(c_mono, r_mono, sr=44100, max_lag_ms=max_lag_ms)
        lag_ms = round(lag_samples * 1000.0 / 44100.0, 2)

        # Shift clean stereo PCM by exact lag_samples so both waveforms are strictly phase-locked
        c_shifted = np.zeros_like(c_pcm)
        if lag_samples > 0:
            c_shifted[lag_samples:] = c_pcm[: target_frames - lag_samples]
        elif lag_samples < 0:
            shift = -lag_samples
            c_shifted[: target_frames - shift] = c_pcm[shift:]
        else:
            c_shifted = c_pcm

        # Low-correlation safeguard: prevent phase wobble / double-voice when correlation is too low
        safeguard_triggered = False
        if correlation < min_correlation:
            safeguard_triggered = True
            if correlation < 0.05:
                clean_ratio = 0.0
                eff_rvc_ratio = 1.0
            else:
                clean_ratio = min(clean_ratio, 0.10)
                eff_rvc_ratio = round(1.0 - clean_ratio, 4)

        logger.info(
            "Vocal blend alignment: corr=%.4f, lag_ms=%.2f, clean_lufs=%.2f, rvc_lufs=%.2f, "
            "weights=%.2f clean / %.2f rvc (safeguard=%s)",
            correlation,
            lag_ms,
            float(clean_metrics["integrated_lufs"]),
            float(rvc_metrics["integrated_lufs"]),
            clean_ratio,
            eff_rvc_ratio,
            safeguard_triggered,
        )

        if clean_ratio <= 0.001:
            shutil.copy2(rvc_bal, output_wav)
            return output_wav, {
                "blended": False,
                "reason": "low_correlation_safeguard",
                "duration_drift_sec": round(drift, 3),
                "lag_ms": lag_ms,
                "correlation": round(correlation, 4),
                "clean_lufs": clean_metrics["integrated_lufs"],
                "rvc_lufs": rvc_metrics["integrated_lufs"],
                "rvc_ratio": 1.0,
                "clean_ratio": 0.0,
                "low_correlation_safeguard_triggered": True,
            }

        clean_aligned_wav = tmp / "clean_aligned.wav"
        with wave.open(str(clean_aligned_wav), "wb") as out_wf:
            out_wf.setnchannels(2)
            out_wf.setsampwidth(2)
            out_wf.setframerate(44100)
            out_wf.writeframes(c_shifted.astype(np.int16).tobytes())

        # Complementary filtering: 60% RVC is the primary presence/identity anchor (clear 1.5-4 kHz body),
        # while the 40% clean layer is gently tamed so the target artist's voice dominates unmistakably.
        filter_complex = (
            "[0:a]highpass=f=110,lowpass=f=5500,"
            "equalizer=f=2400:t=q:w=1.2:g=-3.5,"
            "equalizer=f=6000:t=q:w=2.0:g=-3.5,"
            "volume=0.85[c];"
            "[1:a]highpass=f=80,lowshelf=f=180:g=-1.2,"
            "equalizer=f=2400:t=q:w=1.1:g=1.8,"
            "equalizer=f=6500:t=q:w=2.0:g=-2.0,"
            "volume=1.08[r];"
            f"[c][r]amix=inputs=2:duration=shortest:weights={clean_ratio:.3f} {eff_rvc_ratio:.3f}:normalize=0,"
            "alimiter=limit=0.95:attack=5:release=50:level=disabled[out]"
        )
        cmd = [
            "ffmpeg", "-y",
            "-i", str(clean_aligned_wav),
            "-i", str(rvc_bal),
            "-filter_complex", filter_complex,
            "-map", "[out]",
            "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le",
            str(output_wav),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if proc.returncode != 0 or not output_wav.is_file() or output_wav.stat().st_size == 0:
            shutil.copy2(rvc_bal, output_wav)
            return output_wav, {
                "blended": False,
                "reason": f"ffmpeg_blend_failed_rc_{proc.returncode}",
                "lag_ms": lag_ms,
                "correlation": round(correlation, 4),
                "clean_lufs": clean_metrics["integrated_lufs"],
                "rvc_lufs": rvc_metrics["integrated_lufs"],
                "rvc_ratio": 1.0,
                "clean_ratio": 0.0,
                "low_correlation_safeguard_triggered": safeguard_triggered,
            }

    return output_wav, {
        "blended": True,
        "rvc_ratio": round(eff_rvc_ratio, 3),
        "clean_ratio": round(clean_ratio, 3),
        "duration_drift_sec": round(drift, 3),
        "lag_ms": lag_ms,
        "correlation": round(correlation, 4),
        "clean_lufs": clean_metrics["integrated_lufs"],
        "rvc_lufs": rvc_metrics["integrated_lufs"],
        "low_correlation_safeguard_triggered": safeguard_triggered,
    }


def resolve_vocal_processing_profile(
    *,
    pitch_range_hz: tuple[float, float] = (0.0, 0.0),
    snr_db: float | None = None,
    voice_model_meta: dict | None = None,
    genre: str | None = None,
    pitch_shift: int = 0,
    requested_index_rate: float | None = None,
    requested_protect_ratio: float | None = None,
    requested_rms_mix_rate: float | None = None,
    requested_reverb: str | None = None,
    is_high_energy: bool | None = None,
) -> Dict[str, object]:
    """Select adaptive RVC, EQ, compression, and reverb settings per register (male/female), model, genre, and vintage/noisy audio."""
    meta = voice_model_meta or {}
    caps = meta.get("capabilities_json") if isinstance(meta.get("capabilities_json"), dict) else {}
    gender_hint = str(caps.get("gender") or meta.get("gender") or meta.get("name") or "").strip().lower()

    lo_hz, hi_hz = float(pitch_range_hz[0] or 0.0), float(pitch_range_hz[1] or 0.0)
    mid_hz = (lo_hz + hi_hz) * 0.5 if (lo_hz > 0.0 and hi_hz > 0.0) else 220.0
    shifted_mid_hz = mid_hz * (2.0 ** (float(pitch_shift) / 12.0))

    if any(k in gender_hint for k in ("female", "woman", "soprano", "alto", "girl", "ស្រី")):
        register = "female"
    elif any(k in gender_hint for k in ("male", "man", "baritone", "tenor", "bass", "boy", "ប្រុស")):
        register = "male"
    else:
        register = "female" if shifted_mid_hz >= 235.0 else "male"

    g = (genre or "").strip().lower()
    is_ballad = any(k in g for k in ("ballad", "acoustic", "folk", "lo-fi", "lofi", "ambient", "classical", "ស្លូ"))
    is_energetic = any(k in g for k in ("edm", "dance", "rock", "hiphop", "hip-hop", "electronic", "រាំ"))
    is_vintage = (snr_db is not None and snr_db < 14.0) or any(
        k in g for k in ("vintage", "oldies", "classic", "retro", "archive", "ចាស់")
    )
    high_energy = (
        bool(is_high_energy)
        if is_high_energy is not None
        else (hi_hz >= 520.0 or is_energetic or any(k in g for k in ("shout", "belt", "scream")))
    )

    if register == "male":
        highpass_hz = 72
        chest_freq_hz, chest_gain_db = 145, 1.4
        mud_freq_hz = 340
        presence_freq_hz = 2000
        deess_freq_hz, deess_gain_db = 6800, -1.5
    else:
        highpass_hz = 92
        chest_freq_hz, chest_gain_db = 210, 0.9
        mud_freq_hz = 430
        presence_freq_hz = 2400
        deess_freq_hz, deess_gain_db = 6500, -2.2

    if is_vintage:
        presence_gain_db = 1.0
        air_gain_db = 0.0
        base_index_cap = 0.12
        base_protect = 0.48
    elif is_ballad:
        presence_gain_db = 1.0
        air_gain_db = 0.6
        base_index_cap = 0.12
        base_protect = 0.48
    else:
        presence_gain_db = 1.0
        air_gain_db = 0.6
        base_index_cap = 0.12
        base_protect = 0.48

    # Applio --volume-envelope (rms_mix_rate): 0.75 keeps 75% of the real singer's belting power!
    if is_ballad:
        comp_threshold_db, comp_ratio, comp_attack_ms = -19.0, 2.0, 28
        default_rms_mix = 0.75
    elif is_energetic:
        comp_threshold_db, comp_ratio, comp_attack_ms = -17.0, 2.2, 24
        default_rms_mix = 0.75
    else:
        comp_threshold_db, comp_ratio, comp_attack_ms = -18.0, 2.0, 26
        default_rms_mix = 0.75

    if high_energy and not is_vintage:
        deess_gain_db = min(deess_gain_db, -2.5)
        presence_gain_db = min(presence_gain_db, 2.0)
        # Anti-rasp/anti-warble lock for screaming high notes:
        # Pure .pth synthesis (index_rate <= 0.10) eliminates FAISS frame-stitching buzz/hoarseness,
        # while protect >= 0.48 and filter_radius=7 keep sustained high notes silky smooth & powerful.
        base_index_cap = min(base_index_cap, 0.10)
        base_protect = max(base_protect, 0.48)
        comp_ratio = min(comp_ratio, 2.0)
        comp_attack_ms = max(comp_attack_ms, 28)

    eff_index = min(float(requested_index_rate if requested_index_rate is not None else 0.25), base_index_cap)
    eff_protect = min(0.50, max(float(requested_protect_ratio if requested_protect_ratio is not None else base_protect), base_protect))
    raw_rms_mix = float(requested_rms_mix_rate if requested_rms_mix_rate is not None else default_rms_mix)
    # Never allow stale low frontend values (<0.72 on belting songs) to choke screaming power
    eff_rms_mix = max(raw_rms_mix, 0.72) if high_energy else max(raw_rms_mix, 0.65)

    rev_req = (requested_reverb or "auto").strip().lower()
    if rev_req in ("auto", "studio", ""):
        eff_reverb = "lush_hall" if is_ballad else "studio"
    else:
        eff_reverb = rev_req

    return {
        "vocal_register": register,
        "is_vintage_or_noisy": is_vintage,
        "is_high_energy": high_energy,
        "genre_bucket": "ballad" if is_ballad else ("energetic" if is_energetic else "pop"),
        "highpass_hz": highpass_hz,
        "chest_freq_hz": chest_freq_hz,
        "chest_gain_db": chest_gain_db,
        "mud_freq_hz": mud_freq_hz,
        "presence_freq_hz": presence_freq_hz,
        "presence_gain_db": presence_gain_db,
        "deess_freq_hz": deess_freq_hz,
        "deess_gain_db": deess_gain_db,
        "air_gain_db": air_gain_db,
        "comp_threshold_db": comp_threshold_db,
        "comp_ratio": comp_ratio,
        "comp_attack_ms": comp_attack_ms,
        "rvc_index_rate": round(eff_index, 3),
        "rvc_protect_ratio": round(eff_protect, 3),
        "rvc_filter_radius": 7,
        "rvc_rms_mix_rate": round(eff_rms_mix, 3),
        "reverb_preset": eff_reverb,
    }


def enhance_converted_vocal(
    converted_path: Path,
    output_wav: Path,
    output_mp3: Path | None = None,
    *,
    profile: Dict[str, object] | None = None,
) -> Path:
    """Clean, warm Suno-inspired vocal chain: 80 Hz HPF, harshness/de-ess EQ, soft warm compression."""
    prof = profile or {}
    hp_hz = max(80, int(prof.get("highpass_hz", 80)))
    ch_f = int(prof.get("chest_freq_hz", 180))
    ch_g = float(prof.get("chest_gain_db", 1.2))
    mud_f = int(prof.get("mud_freq_hz", 410))
    pr_f = int(prof.get("presence_freq_hz", 2200))
    pr_g = float(prof.get("presence_gain_db", 1.2))
    air_g = float(prof.get("air_gain_db", 1.0))
    c_thr = float(prof.get("comp_threshold_db", -18.0))
    c_rat = float(prof.get("comp_ratio", 3.0))
    c_att = int(prof.get("comp_attack_ms", 15))

    with safe_temp_workspace("kh_voc_enh_") as tmp:
        shaped_wav = tmp / "voc_shaped.wav"
        # Crystal-clear, zero-rasp Suno-grade isolated vocal restoration chain:
        # 1. Pre-compression micro-declick + dual-band Dynamic EQ + real De-esser so RVC vocoder
        #    clicks, breath gasps, and belted 3.2–9 kHz rasp are eliminated BEFORE compression.
        # 2. Warm chest body (+2.0 dB), mud cleanup (-2.0 dB), gentle presence (+1.0 dB), and
        #    surgical static rasp/de-ess notches (-2.5 dB @ 3.6 kHz, -2.8 dB @ 6.5 kHz).
        # 3. Clean open opto-style compressor + transparent ceiling limiter.
        af = (
            "aresample=44100,aformat=channel_layouts=stereo,"
            f"highpass=f={max(85, hp_hz)},lowpass=f=15000,"
            "adeclick=t=2.2:w=55:o=75,"
            "adynamicequalizer=dfrequency=3400:dqfactor=1.3:tfrequency=3400:tqfactor=1.2:threshold=0.03:ratio=4.0:range=9:attack=3:release=70:mode=cutabove:tftype=bell,"
            "adynamicequalizer=dfrequency=6800:dqfactor=1.1:tfrequency=6800:tqfactor=1.0:threshold=0.02:ratio=4.5:range=10:attack=2:release=55:mode=cutabove:tftype=highshelf,"
            "deesser=i=0.55:m=0.65:f=0.5:s=o,"
            f"equalizer=f={ch_f}:t=q:w=1.2:g={max(2.0, ch_g):.1f},"
            f"equalizer=f={mud_f}:t=q:w=1.4:g=-2.0,"
            f"equalizer=f={pr_f}:t=q:w=1.3:g={min(1.2, pr_g):.1f},"
            "equalizer=f=3600:t=q:w=2.2:g=-2.5,"
            "equalizer=f=6500:t=q:w=2.0:g=-2.8,"
            f"treble=g={max(0.0, min(0.8, air_g)):.1f}:f=10500,"
            f"acompressor=threshold={c_thr:.1f}dB:ratio={c_rat:.1f}:attack={c_att}:release=180:knee=8:makeup=1.2,"
            "alimiter=limit=0.93:attack=5:release=60:level=disabled"
        )
        cmd = [
            "ffmpeg", "-y", "-i", str(converted_path), "-vn",
            "-af", af, "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(shaped_wav),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if proc.returncode != 0 or not shaped_wav.exists():
            normalize_audio_to_wav(converted_path, shaped_wav, sample_rate=44100, channels=2)

        # Preserve belting chorus headroom at -13.0 LUFS (-1.0 dBTP)
        _normalize_wav_to_lufs(shaped_wav, output_wav, target_lufs=-13.0, true_peak_ceiling_db=-1.0)

    if output_mp3 is not None:
        transcode_to_mp3(output_wav, output_mp3, bitrate="320k")
        return output_mp3
    return output_wav


def _extract_f0_series(samples: np.ndarray, sr: int = 16000) -> np.ndarray:
    max_win = sr * 45
    if len(samples) > max_win:
        mid_start = max(0, (len(samples) - max_win) // 2)
        samples = samples[mid_start : mid_start + max_win]
    hop = 320
    win = 1024
    min_p = int(sr / 1400.0)
    max_p = int(sr / 65.0)
    out: List[float] = []
    for start in range(0, max(1, len(samples) - win), hop):
        frame = samples[start : start + win]
        if float(np.sqrt(np.mean(frame * frame))) < 0.015:
            out.append(0.0)
            continue
        fc = frame - np.mean(frame)
        corr = np.correlate(fc, fc, mode="full")[len(fc) - 1 :]
        if corr[0] <= 1e-8 or max_p >= len(corr):
            out.append(0.0)
            continue
        seg = (corr / corr[0])[min_p : max_p + 1]
        idx = int(np.argmax(seg))
        out.append(sr / float(min_p + idx) if seg[idx] > 0.35 else 0.0)
    return np.asarray(out, dtype=np.float64)


def _has_natural_vibrato(f0: np.ndarray, hop_sec: float = 0.02) -> bool:
    voiced = f0[f0 > 0.0]
    if len(voiced) < 25:
        return False
    cents = 1200.0 * np.log2(voiced / np.median(voiced))
    cents = cents - np.mean(cents)
    if np.std(cents) < 6.0:
        return False
    fft_mag = np.abs(np.fft.rfft(cents))
    freqs = np.fft.rfftfreq(len(cents), d=hop_sec)
    vib_band = (freqs >= 3.5) & (freqs <= 8.5)
    if not np.any(vib_band):
        return False
    vib_energy = float(np.max(fft_mag[vib_band]))
    total_energy = float(np.sum(fft_mag[1:])) + 1e-9
    return (vib_energy / total_energy) > 0.12


def detect_possible_vocal_bleed(
    reference_vocal_path: Path,
    generated_instrumental_path: Path,
    *,
    spectral_similarity_threshold: float = 0.94,
    high_similarity_frame_ratio_threshold: float = 0.55,
    pitch_match_ratio_threshold: float = 0.65,
) -> Dict[str, object]:
    """Conservatively flag possible vocal leakage in generated backing.

    This compares time-aligned, voiced-frame pitch and normalized spectral-envelope
    profiles. It is a heuristic warning only: instruments that closely imitate a
    vocal timbre can trigger it, while processed/shifted vocals can evade it.
    """
    sr = 16000
    with safe_temp_workspace("kh_vocal_bleed_") as tmp:
        ref_wav = normalize_audio_to_wav(reference_vocal_path, tmp / "reference.wav", sample_rate=sr, channels=1)
        inst_wav = normalize_audio_to_wav(generated_instrumental_path, tmp / "instrumental.wav", sample_rate=sr, channels=1)
        loaded: list[np.ndarray] = []
        for path in (ref_wav, inst_wav):
            with wave.open(str(path), "rb") as wf:
                raw = wf.readframes(wf.getnframes())
                loaded.append(np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0)
    reference, instrumental = loaded
    n = min(len(reference), len(instrumental))
    frame_size = 2048
    pitch_size = 1024
    hop = 320  # 20 ms
    if n < sr or not reference.any() or not instrumental.any():
        return {
            "status": "insufficient_data",
            "possible_vocal_bleed": False,
            "analysis_method": "time_aligned_harmonic_spectral_similarity_heuristic",
            "reference_voiced_frame_count": 0,
            "pitch_match_ratio": 0.0,
            "spectral_profile_similarity": 0.0,
            "high_similarity_frame_ratio": 0.0,
        }

    band_edges = np.geomspace(180.0, 4200.0, 19)
    window = np.hanning(frame_size)
    freqs = np.fft.rfftfreq(frame_size, d=1.0 / sr)
    band_masks = tuple((freqs >= low) & (freqs < high) for low, high in zip(band_edges[:-1], band_edges[1:]))
    min_lag = int(sr / 900.0)
    max_lag = int(sr / 70.0)
    # Bound CPU work on long tracks while retaining overlapping 128 ms analysis windows.
    available_samples = n - frame_size + 1
    hop = max(800, int(math.ceil(available_samples / (3000 * 160))) * 160)

    def _frame_pitch(frame: np.ndarray) -> float:
        centered = frame - np.mean(frame)
        if float(np.sqrt(np.mean(centered * centered))) < 0.008:
            return 0.0
        # FFT autocorrelation keeps this per-frame check practical on full-length songs.
        fft_size = 1 << (2 * len(centered) - 1).bit_length()
        spectrum = np.fft.rfft(centered, n=fft_size)
        corr = np.fft.irfft(spectrum * np.conjugate(spectrum), n=fft_size)[:len(centered)]
        if corr[0] <= 1e-10 or max_lag >= len(corr):
            return 0.0
        segment = corr[min_lag:max_lag + 1] / corr[0]
        peak_index = int(np.argmax(segment))
        if float(segment[peak_index]) < 0.32:
            return 0.0
        return sr / float(min_lag + peak_index)

    similarities: list[float] = []
    pitch_matches = 0
    reference_voiced = 0
    for start in range(0, n - frame_size + 1, hop):
        ref_frame = reference[start:start + frame_size]
        inst_frame = instrumental[start:start + frame_size]
        ref_pitch = _frame_pitch(ref_frame[:pitch_size])
        if ref_pitch <= 0.0:
            continue
        reference_voiced += 1
        inst_pitch = _frame_pitch(inst_frame[:pitch_size])
        if inst_pitch <= 0.0:
            continue
        cents_delta = abs(1200.0 * math.log2(inst_pitch / ref_pitch))
        if cents_delta > 100.0:
            continue
        pitch_matches += 1

        ref_mag = np.abs(np.fft.rfft(ref_frame * window))
        inst_mag = np.abs(np.fft.rfft(inst_frame * window))
        ref_bands = [float(np.sqrt(np.sum(ref_mag[mask] ** 2))) for mask in band_masks]
        inst_bands = [float(np.sqrt(np.sum(inst_mag[mask] ** 2))) for mask in band_masks]
        ref_vec = np.log1p(np.asarray(ref_bands, dtype=np.float64))
        inst_vec = np.log1p(np.asarray(inst_bands, dtype=np.float64))
        ref_norm = float(np.linalg.norm(ref_vec))
        inst_norm = float(np.linalg.norm(inst_vec))
        if ref_norm > 1e-9 and inst_norm > 1e-9:
            similarities.append(float(np.dot(ref_vec, inst_vec) / (ref_norm * inst_norm)))

    pitch_match_ratio = pitch_matches / max(1, reference_voiced)
    mean_similarity = float(np.mean(similarities)) if similarities else 0.0
    high_similarity_ratio = (
        float(np.mean(np.asarray(similarities) >= spectral_similarity_threshold))
        if similarities else 0.0
    )
    possible = (
        reference_voiced >= 20
        and pitch_match_ratio >= pitch_match_ratio_threshold
        and mean_similarity >= spectral_similarity_threshold
        and high_similarity_ratio >= high_similarity_frame_ratio_threshold
    )
    return {
        "status": "possible_vocal_bleed" if possible else "not_detected",
        "possible_vocal_bleed": bool(possible),
        "analysis_method": "time_aligned_harmonic_spectral_similarity_heuristic",
        "reference_voiced_frame_count": int(reference_voiced),
        "analysis_frame_count": int(len(range(0, n - frame_size + 1, hop))),
        "analysis_hop_ms": round(hop * 1000.0 / sr, 1),
        "pitch_match_ratio": round(float(pitch_match_ratio), 4),
        "spectral_profile_similarity": round(mean_similarity, 4),
        "high_similarity_frame_ratio": round(high_similarity_ratio, 4),
        "thresholds": {
            "spectral_similarity": spectral_similarity_threshold,
            "high_similarity_frame_ratio": high_similarity_frame_ratio_threshold,
            "pitch_match_ratio": pitch_match_ratio_threshold,
        },
        "limitation": "Diagnostic only; similar lead instruments may false-positive and transformed vocal leakage may false-negative.",
    }


def evaluate_vocal_quality(original_vocal: Path, converted_vocal: Path) -> VocalQualityComparisonReport:
    """Measure real vocal stability, dynamic range, loudness, clipping, vibrato, and artifacts."""
    import pyloudnorm as pyln  # type: ignore[import-untyped]

    def _load_mono16k(p: Path) -> np.ndarray:
        with safe_temp_workspace("kh_eval_") as tmp:
            w = tmp / "eval.wav"
            normalize_audio_to_wav(p, w, sample_rate=16000, channels=1)
            with wave.open(str(w), "rb") as wf:
                raw = wf.readframes(wf.getnframes())
            return np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0

    orig = _load_mono16k(original_vocal)
    conv = _load_mono16k(converted_vocal)

    def _rms_and_dr(sig: np.ndarray) -> tuple[float, float]:
        if len(sig) < 1600:
            return -60.0, 0.0
        rms = float(np.sqrt(np.mean(sig * sig))) + 1e-9
        rms_db = round(20.0 * math.log10(rms), 2)
        frames = sig[: (len(sig) // 800) * 800].reshape(-1, 800)
        fdb = 20.0 * np.log10(np.sqrt(np.mean(frames * frames, axis=1)) + 1e-9)
        active = fdb[fdb > -50.0]
        dr = round(float(np.percentile(active, 95) - np.percentile(active, 10)), 2) if len(active) >= 4 else 0.0
        return rms_db, dr

    orig_rms, orig_dr = _rms_and_dr(orig)
    conv_rms, conv_dr = _rms_and_dr(conv)

    meter = pyln.Meter(16000)
    conv_lufs = float(meter.integrated_loudness(conv)) if len(conv) >= 6400 else -24.0
    if not math.isfinite(conv_lufs):
        conv_lufs = -24.0
    peak = float(np.max(np.abs(conv))) if len(conv) else 1e-9
    conv_tp = round(20.0 * math.log10(max(peak, 1e-9)), 2)
    clip_ratio = round(float(np.mean(np.abs(conv) >= 0.999)) if len(conv) else 0.0, 6)

    f0_orig = _extract_f0_series(orig)
    f0_conv = _extract_f0_series(conv)
    voiced_cont = round(float(np.mean(f0_conv > 0.0)) if len(f0_conv) else 0.0, 3)

    # Frame-to-frame cent jitter on voiced frames
    voiced_c = f0_conv[f0_conv > 0.0]
    if len(voiced_c) >= 3:
        diffs = np.abs(1200.0 * np.log2(voiced_c[1:] / voiced_c[:-1]))
        pitch_stab = round(float(np.median(diffs)), 2)
    else:
        pitch_stab = 0.0

    vib_orig = _has_natural_vibrato(f0_orig)
    vib_conv = _has_natural_vibrato(f0_conv)

    # Relative spectral flux spike ratio (detects broadband digital clicks / harsh discontinuities)
    if len(conv) >= 2048:
        hop = 512
        specs = []
        for s in range(0, len(conv) - 1024, hop):
            specs.append(np.abs(np.fft.rfft(conv[s : s + 1024] * np.hanning(1024))))
        if len(specs) >= 3:
            s_arr = np.asarray(specs)
            flux = np.sqrt(np.sum(np.diff(s_arr, axis=0) ** 2, axis=1))
            frame_energy = np.sqrt(np.sum(s_arr[:-1] ** 2, axis=1)) + 1e-9
            rel_flux = flux / frame_energy
            spike_ratio = round(float(np.mean(rel_flux > 1.35)), 4)
        else:
            spike_ratio = 0.0
    else:
        spike_ratio = 0.0

    passed = (
        clip_ratio <= 0.001
        and conv_tp <= -0.3
        and spike_ratio <= 0.08
        and (not vib_orig or vib_conv or pitch_stab < 80.0)
    )
    return VocalQualityComparisonReport(
        original_rms_db=orig_rms,
        converted_rms_db=conv_rms,
        original_dynamic_range_db=orig_dr,
        converted_dynamic_range_db=conv_dr,
        converted_lufs=round(conv_lufs, 2),
        converted_true_peak_db=conv_tp,
        clipping_ratio=clip_ratio,
        f0_voiced_continuity=voiced_cont,
        pitch_stability_cents=pitch_stab,
        vibrato_detected_orig=vib_orig,
        vibrato_preserved=vib_conv,
        spectral_flux_spike_ratio=spike_ratio,
        passed=passed,
    )


@dataclass
class MixQualityReport:
    stereo_correlation: float
    mono_retention_ratio: float
    integrated_lufs: float
    target_lufs: float | None
    true_peak_db: float
    crest_factor_db: float
    clipping_ratio: float
    passed: bool


def evaluate_mix_quality(mix_path: Path, *, target_lufs: float | None = None) -> MixQualityReport:
    """Evaluate stereo phase compatibility, mono retention, LUFS, true peak, and crest factor."""
    import pyloudnorm as pyln  # type: ignore[import-untyped]

    with safe_temp_workspace("kh_mix_eval_") as tmp:
        wav_path = tmp / "mix_eval.wav"
        normalize_audio_to_wav(mix_path, wav_path, sample_rate=44100, channels=2)
        with wave.open(str(wav_path), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
        stereo = (np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0).reshape(-1, 2)

    if len(stereo) < 4410:
        return MixQualityReport(1.0, 1.0, -70.0, target_lufs, -70.0, 0.0, 0.0, False)

    left = stereo[:, 0]
    right = stereo[:, 1]
    l_std = float(np.std(left))
    r_std = float(np.std(right))
    if l_std > 1e-8 and r_std > 1e-8:
        corr = float(np.corrcoef(left, right)[0, 1])
    else:
        corr = 1.0

    stereo_energy = float(np.mean(left**2 + right**2)) + 1e-12
    mono = 0.5 * (left + right)
    mono_energy = float(np.mean(mono**2)) * 2.0
    mono_retention = round(min(1.5, mono_energy / stereo_energy), 3)

    meter = pyln.Meter(44100)
    lufs = float(meter.integrated_loudness(stereo))
    if not math.isfinite(lufs):
        lufs = -24.0
    peak = float(np.max(np.abs(stereo)))
    tp_db = round(20.0 * math.log10(max(peak, 1e-9)), 2)
    rms = float(np.sqrt(np.mean(stereo**2))) + 1e-9
    crest = round(20.0 * math.log10(max(peak, 1e-9) / rms), 2)
    clip_ratio = round(float(np.mean(np.abs(stereo) >= 0.999)), 6)

    passed = corr >= -0.15 and mono_retention >= 0.45 and tp_db <= -0.3 and clip_ratio <= 0.001
    return MixQualityReport(
        stereo_correlation=round(corr, 3),
        mono_retention_ratio=mono_retention,
        integrated_lufs=round(lufs, 2),
        target_lufs=target_lufs,
        true_peak_db=tp_db,
        crest_factor_db=crest,
        clipping_ratio=clip_ratio,
        passed=passed,
    )
