"""Studio-grade mixing & mastering powered by Spotify `pedalboard` and optional `matchering`.

Replaces boxy FFmpeg `aecho` with real stereo Plate/Hall algorithmic reverb, warm
studio vocal compression, shared acoustic room glue between vocal & instrumental,
and optional Suno-style reference track mastering via `matchering`.

Degrades gracefully (returns False) if optional packages are unavailable.
"""

from __future__ import annotations

import logging
import wave
from pathlib import Path
from typing import Optional

import numpy as np

logger = logging.getLogger(__name__)


def is_pedalboard_available() -> bool:
    try:
        import pedalboard  # noqa: F401
        return True
    except ImportError:
        return False


def is_matchering_available() -> bool:
    try:
        import matchering  # noqa: F401
        return True
    except ImportError:
        return False


def _read_stereo_float32(wav_path: Path) -> tuple[np.ndarray, int]:
    """Read a 16-bit PCM WAV file into float32 shape (channels, samples) in [-1, 1]."""
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        frames = wf.readframes(wf.getnframes())
    pcm = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    if ch == 1:
        stereo = np.vstack([pcm, pcm])
    else:
        reshaped = pcm.reshape(-1, ch).T
        stereo = reshaped[:2] if ch >= 2 else np.vstack([reshaped[0], reshaped[0]])
    return np.ascontiguousarray(stereo, dtype=np.float32), int(sr)


def _write_stereo_pcm16(wav_path: Path, audio: np.ndarray, sample_rate: int) -> None:
    """Write float32 shape (channels, samples) to 16-bit PCM stereo WAV."""
    arr = np.asarray(audio, dtype=np.float32)
    if arr.ndim == 1:
        arr = np.vstack([arr, arr])
    elif arr.shape[0] == 1:
        arr = np.vstack([arr[0], arr[0]])
    else:
        arr = arr[:2]
    arr = np.nan_to_num(arr, nan=0.0, posinf=0.0, neginf=0.0)
    pcm = np.clip(arr.T * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(int(sample_rate))
        wf.writeframes(pcm.tobytes())


def _apply_soft_sidechain_duck(
    inst: np.ndarray,
    vocal: np.ndarray,
    sample_rate: int,
    max_duck_db: float = 2.0,
) -> np.ndarray:
    """Gently duck the instrumental by up to ~2 dB when the lead vocal sings so the voice sits clearly."""
    n = min(inst.shape[1], vocal.shape[1])
    if n == 0:
        return inst
    v_env = np.abs(vocal[:, :n].mean(axis=0))
    # Smooth envelope follower (~45ms window) using fast cumsum moving average
    win = max(64, int(sample_rate * 0.045))
    padded = np.pad(v_env, (win // 2, win - 1 - win // 2), mode="edge")
    csum = np.cumsum(np.concatenate([[0.0], padded]))
    smooth = (csum[win:] - csum[:-win]) / float(win)
    # Normalize threshold gently: only duck during active singing
    thr = max(0.03, float(np.percentile(smooth, 55)) * 0.85)
    over = np.clip((smooth - thr) / max(thr * 2.5, 1e-4), 0.0, 1.0)
    gain_lin = 10.0 ** ((-abs(max_duck_db) * over) / 20.0)
    out = inst.copy()
    out[:, :n] = out[:, :n] * gain_lin[np.newaxis, :]
    return out


def mix_with_pedalboard(
    voc_wav: Path,
    inst_wav: Path,
    output_wav: Path,
    *,
    vocal_gain: float = 1.0,
    instrumental_gain: float = 1.0,
    reverb_preset: str = "auto",
) -> bool:
    """Run Spotify `pedalboard` studio vocal + instrumental + shared room glue mixing.

    Returns True on success, False if `pedalboard` is not installed.
    """
    try:
        from pedalboard import (
            Compressor,
            Delay,
            HighShelfFilter,
            HighpassFilter,
            Limiter,
            LowShelfFilter,
            LowpassFilter,
            PeakFilter,
            Pedalboard,
            Reverb,
        )
    except ImportError:
        return False

    voc, v_sr = _read_stereo_float32(voc_wav)
    inst, i_sr = _read_stereo_float32(inst_wav)
    if v_sr != i_sr:
        raise RuntimeError(f"Sample rate mismatch in pedalboard mixer: vocal={v_sr} inst={i_sr}")
    sr = v_sr

    rev_key = (reverb_preset or "auto").strip().lower()
    if rev_key == "off":
        rev_wet = 0.0
        rev_room = 0.35
        delay_mix = 0.0
    elif rev_key == "lush_hall":
        rev_wet = 0.16
        rev_room = 0.68
        delay_mix = 0.05
    else:
        rev_wet = 0.12
        rev_room = 0.52
        delay_mix = 0.035

    # 1. Studio vocal chain: warm chest body, anti-mud, forward presence, gentle anti-rasp notch,
    #    open opto-style compressor, subtle stereo slap delay, and real lush Plate/Hall Reverb.
    vocal_plugins = [
        HighpassFilter(cutoff_frequency_hz=82.0),
        LowpassFilter(cutoff_frequency_hz=15500.0),
        PeakFilter(cutoff_frequency_hz=185.0, gain_db=1.8, q=1.1),
        PeakFilter(cutoff_frequency_hz=320.0, gain_db=-1.8, q=1.4),
        PeakFilter(cutoff_frequency_hz=2300.0, gain_db=1.8, q=1.2),
        PeakFilter(cutoff_frequency_hz=3600.0, gain_db=-2.0, q=2.5),
        PeakFilter(cutoff_frequency_hz=6500.0, gain_db=-2.2, q=2.2),
        HighShelfFilter(cutoff_frequency_hz=10500.0, gain_db=0.6),
        Compressor(threshold_db=-19.0, ratio=2.0, attack_ms=26.0, release_ms=170.0),
    ]
    if delay_mix > 0.0:
        vocal_plugins.append(Delay(delay_seconds=0.19, feedback=0.14, mix=delay_mix))
    if rev_wet > 0.0:
        vocal_plugins.append(
            Reverb(room_size=rev_room, damping=0.58, wet_level=rev_wet, dry_level=1.0, width=0.92)
        )
    vocal_board = Pedalboard(vocal_plugins)

    # 2. Suno-style crisp instrumental bus: deep sub/kick, clean 300Hz mud cut, vocal pocket,
    #    snappy 3.8kHz snare crack, wide shimmering hi-hats, and transient-preserving glue compressor.
    inst_board = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=30.0),
        LowShelfFilter(cutoff_frequency_hz=78.0, gain_db=2.2),
        PeakFilter(cutoff_frequency_hz=200.0, gain_db=1.0, q=1.6),
        PeakFilter(cutoff_frequency_hz=300.0, gain_db=-2.4, q=1.2),
        PeakFilter(cutoff_frequency_hz=1800.0, gain_db=-1.6, q=1.3),
        PeakFilter(cutoff_frequency_hz=3800.0, gain_db=2.4, q=1.3),
        HighShelfFilter(cutoff_frequency_hz=8500.0, gain_db=3.0),
        PeakFilter(cutoff_frequency_hz=12500.0, gain_db=1.5, q=1.1),
        Compressor(threshold_db=-16.0, ratio=2.3, attack_ms=18.0, release_ms=90.0),
    ])

    voc_proc = vocal_board(voc, sr) * float(vocal_gain)
    inst_proc = inst_board(inst, sr) * float(instrumental_gain)

    # Match length cleanly so tails never cut prematurely
    target_len = max(voc_proc.shape[1], inst_proc.shape[1])
    if voc_proc.shape[1] < target_len:
        voc_proc = np.pad(voc_proc, ((0, 0), (0, target_len - voc_proc.shape[1])), mode="constant")
    if inst_proc.shape[1] < target_len:
        inst_proc = np.pad(inst_proc, ((0, 0), (0, target_len - inst_proc.shape[1])), mode="constant")

    # Gentle vocal-pocket sidechain ducking (~2 dB max)
    inst_ducked = _apply_soft_sidechain_duck(inst_proc, voc_proc, sr, max_duck_db=2.0)

    # 3. Sum + shared subtle room glue reverb (vocal & beat sit in the SAME studio room like Suno!)
    combined = voc_proc + inst_ducked
    master_bus = Pedalboard([
        Reverb(room_size=0.32, damping=0.72, wet_level=0.04, dry_level=1.0, width=0.85),
        Compressor(threshold_db=-14.0, ratio=1.5, attack_ms=25.0, release_ms=160.0),
        Limiter(threshold_db=-1.0, release_ms=80.0),
    ])
    mastered = master_bus(combined, sr)
    # Spotify pedalboard's Limiter normalizes its output ceiling up to 0 dBFS.
    # Pull peak down cleanly to <= -1.0 dBFS headroom so downstream mastering never clips.
    max_abs = float(np.max(np.abs(mastered))) if mastered.size else 0.0
    ceiling_lin = 10.0 ** (-1.0 / 20.0)  # ~0.89125 (-1.0 dBFS)
    if max_abs > ceiling_lin:
        mastered = mastered * (ceiling_lin / max_abs)
    _write_stereo_pcm16(output_wav, mastered, sr)
    logger.info("Studio mix completed via Spotify pedalboard (sr=%d, rev_wet=%.2f, len=%d).", sr, rev_wet, target_len)
    return True


def master_with_matchering(
    target_wav: Path,
    reference_path: Optional[Path],
    output_wav: Path,
) -> bool:
    """Apply `matchering` reference mastering (EQ, stereo width, RMS, limiter) when a reference track exists.

    Returns True on success, False if skipped or unavailable.
    """
    if reference_path is None or not Path(reference_path).is_file():
        return False
    try:
        import matchering as mg
    except ImportError:
        return False

    try:
        mg.process(
            target=str(target_wav),
            reference=str(reference_path),
            results=[mg.pcm16(str(output_wav))],
        )
        ok = output_wav.is_file() and output_wav.stat().st_size > 0
        if ok:
            logger.info("Applied matchering reference mastering using %s", Path(reference_path).name)
        return ok
    except Exception as exc:
        logger.warning("matchering reference pass skipped (%s); falling back to two-pass loudnorm.", exc)
        return False
