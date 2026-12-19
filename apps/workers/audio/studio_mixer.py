"""Studio-grade mixing & mastering powered by Spotify `pedalboard` and optional `matchering`.

Replaces boxy FFmpeg `aecho` with real stereo Plate/Hall algorithmic reverb, warm
studio vocal compression, shared acoustic room glue between vocal & instrumental,
and optional Suno-style reference track mastering via `matchering`.

Degrades gracefully (returns False) if optional packages are unavailable.
"""

from __future__ import annotations

import logging
import os
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import numpy as np

logger = logging.getLogger(__name__)

_DEFAULT_REF_DIRS = (
    Path("/app/infrastructure/audio/references"),
    Path(__file__).resolve().parents[3] / "infrastructure" / "audio" / "references",
)


@dataclass(frozen=True)
class GenreMixPreset:
    name: str
    # Vocal
    voc_chest_db: float
    voc_mud_cut_db: float
    voc_presence_db: float
    voc_rasp_cut_db: float
    voc_deess_db: float
    voc_air_db: float
    voc_comp_thresh_db: float
    voc_comp_ratio: float
    rev_room: float
    rev_damping: float
    rev_wet: float
    delay_mix: float
    # Chorus lift, subtle stereo doubler & key-safe octave harmony bed
    chorus_lift_db: float
    chorus_doubler_wet: float
    # Instrumental
    inst_sub_db: float
    inst_punch_db: float
    inst_mud_cut_db: float
    inst_pocket_cut_db: float
    inst_snare_db: float
    inst_hihat_db: float
    inst_sparkle_db: float
    inst_comp_thresh_db: float
    inst_comp_ratio: float
    sidechain_duck_db: float
    # Stereo imaging (Mono Bass + Wide Highs)
    mono_bass_hz: float
    high_stereo_width: float
    # Master glue
    glue_rev_wet: float
    chorus_harmony_wet: float = 0.08


GENRE_PRESETS: dict[str, GenreMixPreset] = {
    "pop": GenreMixPreset(
        name="pop",
        voc_chest_db=2.2,
        voc_mud_cut_db=-1.6,
        voc_presence_db=1.5,
        voc_rasp_cut_db=-2.2,
        voc_deess_db=-2.4,
        voc_air_db=1.0,
        voc_comp_thresh_db=-18.5,
        voc_comp_ratio=2.2,
        rev_room=0.48,
        rev_damping=0.60,
        rev_wet=0.09,
        delay_mix=0.025,
        chorus_lift_db=1.1,
        chorus_doubler_wet=0.07,
        inst_sub_db=2.0,
        inst_punch_db=0.9,
        inst_mud_cut_db=-2.8,
        inst_pocket_cut_db=-2.6,
        inst_snare_db=1.9,
        inst_hihat_db=1.6,
        inst_sparkle_db=0.6,
        inst_comp_thresh_db=-16.5,
        inst_comp_ratio=2.2,
        sidechain_duck_db=3.2,
        mono_bass_hz=120.0,
        high_stereo_width=1.14,
        glue_rev_wet=0.025,
        chorus_harmony_wet=0.06,
    ),
    "ballad": GenreMixPreset(
        name="ballad",
        voc_chest_db=2.5,
        voc_mud_cut_db=-1.5,
        voc_presence_db=1.3,
        voc_rasp_cut_db=-2.4,
        voc_deess_db=-2.4,
        voc_air_db=0.9,
        voc_comp_thresh_db=-19.0,
        voc_comp_ratio=2.1,
        rev_room=0.58,
        rev_damping=0.58,
        rev_wet=0.11,
        delay_mix=0.03,
        chorus_lift_db=1.2,
        chorus_doubler_wet=0.08,
        inst_sub_db=1.5,
        inst_punch_db=0.6,
        inst_mud_cut_db=-2.6,
        inst_pocket_cut_db=-2.8,
        inst_snare_db=1.5,
        inst_hihat_db=1.4,
        inst_sparkle_db=0.5,
        inst_comp_thresh_db=-17.5,
        inst_comp_ratio=2.0,
        sidechain_duck_db=3.0,
        mono_bass_hz=110.0,
        high_stereo_width=1.15,
        glue_rev_wet=0.03,
        chorus_harmony_wet=0.07,
    ),
    "remix": GenreMixPreset(
        name="remix",
        voc_chest_db=1.9,
        voc_mud_cut_db=-2.0,
        voc_presence_db=1.6,
        voc_rasp_cut_db=-2.2,
        voc_deess_db=-2.6,
        voc_air_db=1.1,
        voc_comp_thresh_db=-17.5,
        voc_comp_ratio=2.4,
        rev_room=0.38,
        rev_damping=0.66,
        rev_wet=0.07,
        delay_mix=0.02,
        chorus_lift_db=1.0,
        chorus_doubler_wet=0.06,
        inst_sub_db=2.6,
        inst_punch_db=1.3,
        inst_mud_cut_db=-3.0,
        inst_pocket_cut_db=-2.4,
        inst_snare_db=2.2,
        inst_hihat_db=1.9,
        inst_sparkle_db=0.8,
        inst_comp_thresh_db=-15.5,
        inst_comp_ratio=2.5,
        sidechain_duck_db=3.5,
        mono_bass_hz=130.0,
        high_stereo_width=1.18,
        glue_rev_wet=0.02,
        chorus_harmony_wet=0.05,
    ),
    "vintage": GenreMixPreset(
        name="vintage",
        voc_chest_db=2.6,
        voc_mud_cut_db=-1.4,
        voc_presence_db=1.2,
        voc_rasp_cut_db=-2.5,
        voc_deess_db=-2.3,
        voc_air_db=0.5,
        voc_comp_thresh_db=-19.0,
        voc_comp_ratio=2.0,
        rev_room=0.44,
        rev_damping=0.68,
        rev_wet=0.09,
        delay_mix=0.015,
        chorus_lift_db=1.0,
        chorus_doubler_wet=0.05,
        inst_sub_db=1.2,
        inst_punch_db=0.8,
        inst_mud_cut_db=-2.2,
        inst_pocket_cut_db=-2.5,
        inst_snare_db=1.3,
        inst_hihat_db=1.1,
        inst_sparkle_db=0.3,
        inst_comp_thresh_db=-18.0,
        inst_comp_ratio=1.9,
        sidechain_duck_db=2.6,
        mono_bass_hz=105.0,
        high_stereo_width=1.08,
        glue_rev_wet=0.025,
        chorus_harmony_wet=0.04,
    ),
}


def resolve_genre_preset(genre: str | None) -> GenreMixPreset:
    """Map a free-form genre label to the closest Suno-grade studio mixing preset."""
    text = (genre or "").strip().lower()
    if any(tok in text for tok in ("remix", "edm", "dance", "club", "house", "hip", "trap", "kantrum", "romvong")):
        return GENRE_PRESETS["remix"]
    if any(tok in text for tok in ("vintage", "oldie", "classic", "retro", "golden", "60s", "70s")):
        return GENRE_PRESETS["vintage"]
    if any(tok in text for tok in ("ballad", "slow", "sad", "acoustic", "piano", "bolero", "romantic")):
        return GENRE_PRESETS["ballad"]
    return GENRE_PRESETS["pop"]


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


def _smooth_envelope(signal_1d: np.ndarray, win_samples: int) -> np.ndarray:
    """Fast moving-average envelope follower for dynamic DSP."""
    win = max(16, int(win_samples))
    padded = np.pad(np.abs(signal_1d), (win // 2, win - 1 - win // 2), mode="edge")
    csum = np.cumsum(np.concatenate([[0.0], padded]))
    return ((csum[win:] - csum[:-win]) / float(win)).astype(np.float32)


def _apply_vocal_deharsh_and_deess(
    vocal: np.ndarray,
    sample_rate: int,
    *,
    rasp_max_cut_db: float = 5.5,
    deess_max_cut_db: float = 6.5,
    click_jump_threshold: float = 0.45,
) -> np.ndarray:
    """Dynamically tame vocal rasp (3.0–5.4 kHz), sibilance (5.6–9.8 kHz), and digital clicks.

    Only ducks loud harsh/sibilant peaks so quiet verses and natural air remain clear.
    Degrades gracefully (returns input unchanged) if `scipy` is unavailable or audio is too short.
    """
    if vocal.ndim != 2 or vocal.shape[1] < 512:
        return vocal

    out = vocal.astype(np.float32, copy=True)

    # 1. Soft micro-declick: interpolate isolated abrupt sample-to-sample jumps (vocoder/clipping clicks)
    if click_jump_threshold > 0.0 and out.shape[1] > 4:
        for ch in range(out.shape[0]):
            diffs = np.abs(np.diff(out[ch]))
            jump_idx = np.where(diffs > click_jump_threshold)[0]
            if jump_idx.size > 0 and jump_idx.size < out.shape[1] // 20:
                for idx in jump_idx:
                    i = int(idx) + 1
                    if 1 <= i < out.shape[1] - 1:
                        out[ch, i] = 0.5 * (out[ch, i - 1] + out[ch, i + 1])

    try:
        from scipy.signal import butter, sosfiltfilt
    except ImportError:
        return out

    nyq = 0.5 * float(sample_rate)
    if nyq <= 10500.0:
        return out

    def _dynamic_band_duck(
        audio: np.ndarray,
        lo_hz: float,
        hi_hz: float,
        max_cut_db: float,
        win_sec: float,
        min_thr: float,
        pct: float,
    ) -> np.ndarray:
        if max_cut_db <= 0.0 or hi_hz >= nyq * 0.95:
            return audio
        try:
            sos = butter(2, [lo_hz / nyq, hi_hz / nyq], btype="bandpass", output="sos")
            band = sosfiltfilt(sos, audio, axis=1).astype(np.float32)
        except Exception as exc:
            logger.debug("Dynamic band duck skipped (%s).", exc)
            return audio

        mono_band = band.mean(axis=0)
        env = _smooth_envelope(mono_band, int(sample_rate * win_sec))
        active = env[env > 0.002]
        if active.size < 32:
            return audio
        # Anchor threshold to a calibrated physical ceiling so sustained raspy belting
        # is still tamed (not ignored by an overly high percentile threshold).
        adaptive_thr = float(np.percentile(active, pct)) * 0.85
        thr = min(min_thr * 1.8, max(min_thr, adaptive_thr))
        over = np.clip((env - thr) / max(thr * 1.8, 1e-4), 0.0, 1.0)
        gain_lin = 10.0 ** ((-abs(max_cut_db) * over) / 20.0)
        # Subtract only the attenuated portion of the target band (preserves phase & other bands)
        return (audio - band * (1.0 - gain_lin)[np.newaxis, :]).astype(np.float32)

    out = _dynamic_band_duck(
        out,
        lo_hz=3000.0,
        hi_hz=5400.0,
        max_cut_db=rasp_max_cut_db,
        win_sec=0.022,
        min_thr=0.022,
        pct=65.0,
    )
    out = _dynamic_band_duck(
        out,
        lo_hz=5600.0,
        hi_hz=9800.0,
        max_cut_db=deess_max_cut_db,
        win_sec=0.012,
        min_thr=0.014,
        pct=70.0,
    )
    return out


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


def _apply_mid_side_imaging(
    audio: np.ndarray,
    sample_rate: int,
    *,
    mono_bass_hz: float = 120.0,
    high_stereo_width: float = 1.20,
) -> np.ndarray:
    """Force bass/kick strictly mono below `mono_bass_hz` and widen highs like Suno.

    Uses zero-phase Butterworth crossover (`scipy.signal.sosfiltfilt`) when available.
    """
    if audio.ndim != 2 or audio.shape[0] < 2 or audio.shape[1] < 256:
        return audio
    try:
        from scipy.signal import butter, sosfiltfilt
    except ImportError:
        return audio

    nyq = 0.5 * float(sample_rate)
    cutoff = float(np.clip(mono_bass_hz, 60.0, min(250.0, nyq * 0.5)))
    norm_cut = cutoff / nyq
    try:
        sos_lp = butter(4, norm_cut, btype="lowpass", output="sos")
        sos_hp = butter(4, norm_cut, btype="highpass", output="sos")
        low = sosfiltfilt(sos_lp, audio, axis=1).astype(np.float32)
        high = sosfiltfilt(sos_hp, audio, axis=1).astype(np.float32)
    except Exception as exc:
        logger.debug("Mid/side imaging skipped (%s).", exc)
        return audio

    # Strictly mono low end (kick & sub stay tight in the center)
    low_mono = 0.5 * (low[0] + low[1])
    low_out = np.vstack([low_mono, low_mono])

    # Gently widen high frequencies (hi-hats, synths, reverb shimmer)
    width = float(np.clip(high_stereo_width, 0.85, 1.45))
    mid = 0.5 * (high[0] + high[1])
    side = 0.5 * (high[0] - high[1]) * width
    high_out = np.vstack([mid + side, mid - side])

    return (low_out + high_out).astype(np.float32)


def resolve_default_reference_master(genre: str | None = None) -> Optional[Path]:
    """Locate an optional default Suno/Studio reference master WAV/MP3 for `matchering`.

    Priority:
    1. `DEFAULT_REFERENCE_MASTER_PATH` env var (explicit file override)
    2. `REFERENCE_MASTERS_DIR` env var (or repo/container `infrastructure/audio/references/`)
       checking `<preset>.wav`/`.mp3`/`.flac` first, then `default.wav`/`.mp3`/`.flac`.
    """
    explicit = os.getenv("DEFAULT_REFERENCE_MASTER_PATH", "").strip()
    if explicit:
        p = Path(explicit)
        if p.is_file() and p.stat().st_size > 0:
            return p

    env_dir = os.getenv("REFERENCE_MASTERS_DIR", "").strip()
    if env_dir:
        search_dirs = [Path(env_dir)]
    else:
        search_dirs = list(_DEFAULT_REF_DIRS)

    preset_name = resolve_genre_preset(genre).name
    candidates = (preset_name, "default")
    exts = (".wav", ".flac", ".mp3")
    for base in search_dirs:
        if not base.is_dir():
            continue
        for name in candidates:
            for ext in exts:
                path = base / f"{name}{ext}"
                if path.is_file() and path.stat().st_size > 0:
                    return path
    return None


def _apply_chorus_lift_and_doubler(
    vocal: np.ndarray,
    sample_rate: int,
    *,
    lift_db: float = 1.2,
    doubler_wet: float = 0.10,
    harmony_wet: float = 0.08,
) -> np.ndarray:
    """Add subtle energy-aware chorus lift, wide Haas micro-doubling, and key-safe octave harmony.

    Only engages smoothly during high-energy vocal sections (chorus/belting) so verses
    stay intimate and clean without comb-filtering or double-voice wobble.
    Octave-down (-12) warm chest + octave-up (+12) airy shimmer NEVER clash with any key or scale.
    """
    n = vocal.shape[1]
    if n < max(1024, int(sample_rate * 0.25)):
        return vocal
    if lift_db <= 0.0 and doubler_wet <= 0.0 and harmony_wet <= 0.0:
        return vocal

    # Smooth RMS-like vocal envelope (~120ms window)
    win = max(256, int(sample_rate * 0.12))
    v_abs = np.abs(vocal.mean(axis=0)).astype(np.float32)
    padded = np.pad(v_abs, (win // 2, win - 1 - win // 2), mode="edge")
    csum = np.cumsum(np.concatenate([[0.0], padded]))
    env = ((csum[win:] - csum[:-win]) / float(win)).astype(np.float32)

    active = env[env > 0.015]
    if active.size < 64:
        return vocal
    p25 = float(np.percentile(active, 25))
    p85 = float(np.percentile(active, 85))
    if p85 - p25 < 0.025:
        return vocal
    low_thr = max(p25 * 1.15, float(np.percentile(active, 45)) * 0.90)
    high_thr = max(low_thr + 0.03, p85)
    mask = np.clip((env - low_thr) / (high_thr - low_thr), 0.0, 1.0)

    out = vocal.copy()
    if lift_db > 0.0:
        gain_lin = 10.0 ** ((float(np.clip(lift_db, 0.0, 2.5)) * mask) / 20.0)
        out *= gain_lin[np.newaxis, :]

    if doubler_wet > 0.0:
        # Band-limited subtle L/R micro-shift (11ms / 17ms) inverted in phase on one side for width
        wet = float(np.clip(doubler_wet, 0.0, 0.18))
        d_l = max(1, int(sample_rate * 0.011))
        d_r = max(1, int(sample_rate * 0.017))
        mono_v = 0.5 * (vocal[0] + vocal[1])
        try:
            from scipy.signal import butter, sosfilt
            nyq = 0.5 * float(sample_rate)
            sos_bp = butter(2, [450.0 / nyq, min(4800.0 / nyq, 0.9)], btype="bandpass", output="sos")
            mono_bp = sosfilt(sos_bp, mono_v).astype(np.float32)
        except Exception:
            mono_bp = mono_v

        dbl_l = np.zeros_like(mono_bp)
        dbl_r = np.zeros_like(mono_bp)
        if d_l < n:
            dbl_l[d_l:] = mono_bp[:-d_l]
        if d_r < n:
            dbl_r[d_r:] = -mono_bp[:-d_r]

        weight = wet * mask
        out[0] += dbl_l * weight
        out[1] += dbl_r * weight

    if harmony_wet > 0.0 and float(np.max(mask)) > 0.05:
        try:
            from pedalboard import HighpassFilter, LowpassFilter, Pedalboard, PitchShift

            h_wet = float(np.clip(harmony_wet, 0.0, 0.14))
            sub_board = Pedalboard([
                PitchShift(semitones=-12.0),
                HighpassFilter(cutoff_frequency_hz=120.0),
                LowpassFilter(cutoff_frequency_hz=2600.0),
            ])
            air_board = Pedalboard([
                PitchShift(semitones=12.0),
                HighpassFilter(cutoff_frequency_hz=600.0),
                LowpassFilter(cutoff_frequency_hz=5200.0),
            ])
            sub_oct = sub_board(vocal, sample_rate)
            air_oct = air_board(vocal, sample_rate)
            # Stereo-spread subtle backing bed: warm octave-down centered, airy octave-up wide
            w_sub = (h_wet * 0.72) * mask
            w_air = (h_wet * 0.45) * mask
            out[0] += sub_oct[0, :n] * w_sub + air_oct[0, :n] * w_air
            out[1] += sub_oct[1, :n] * w_sub - air_oct[1, :n] * w_air
        except Exception as exc:
            logger.debug("Chorus octave harmony skipped (%s).", exc)

    return out


def mix_with_pedalboard(
    voc_wav: Path,
    inst_wav: Path,
    output_wav: Path,
    *,
    vocal_gain: float = 1.0,
    instrumental_gain: float = 1.0,
    reverb_preset: str = "auto",
    genre: str | None = None,
) -> bool:
    """Run Spotify `pedalboard` studio vocal + instrumental + shared room glue mixing.

    Includes genre-specific presets (`ballad`, `pop`, `remix`, `vintage`),
    energy-aware chorus dynamic lift + subtle stereo doubler, and
    Mono Bass (< 120 Hz) + Wide Highs Mid/Side imaging.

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

    preset = resolve_genre_preset(genre)
    rev_key = (reverb_preset or "auto").strip().lower()
    if rev_key == "off":
        rev_wet = 0.0
        rev_room = preset.rev_room
        delay_mix = 0.0
    elif rev_key == "lush_hall":
        rev_wet = max(preset.rev_wet, 0.16)
        rev_room = max(preset.rev_room, 0.68)
        delay_mix = max(preset.delay_mix, 0.05)
    else:
        rev_wet = preset.rev_wet
        rev_room = preset.rev_room
        delay_mix = preset.delay_mix

    # 1. Studio vocal chain tuned to the active genre preset
    vocal_plugins = [
        HighpassFilter(cutoff_frequency_hz=82.0),
        LowpassFilter(cutoff_frequency_hz=15500.0),
        PeakFilter(cutoff_frequency_hz=185.0, gain_db=preset.voc_chest_db, q=1.1),
        PeakFilter(cutoff_frequency_hz=320.0, gain_db=preset.voc_mud_cut_db, q=1.4),
        PeakFilter(cutoff_frequency_hz=2300.0, gain_db=preset.voc_presence_db, q=1.2),
        PeakFilter(cutoff_frequency_hz=3600.0, gain_db=preset.voc_rasp_cut_db, q=2.5),
        PeakFilter(cutoff_frequency_hz=6500.0, gain_db=preset.voc_deess_db, q=2.2),
        HighShelfFilter(cutoff_frequency_hz=10500.0, gain_db=preset.voc_air_db),
        Compressor(threshold_db=preset.voc_comp_thresh_db, ratio=preset.voc_comp_ratio, attack_ms=26.0, release_ms=170.0),
    ]
    if delay_mix > 0.0:
        vocal_plugins.append(Delay(delay_seconds=0.19, feedback=0.14, mix=delay_mix))
    if rev_wet > 0.0:
        vocal_plugins.append(
            Reverb(room_size=rev_room, damping=preset.rev_damping, wet_level=rev_wet, dry_level=1.0, width=0.92)
        )
    vocal_board = Pedalboard(vocal_plugins)

    # 2. Clean, silky Suno-style instrumental bus: deep sub/kick, low-mid mud cut, generous vocal pocket,
    #    controlled crisp snare & hi-hat (zero fizzy hiss), and smooth LowpassFilter(15.5kHz) cleanup.
    inst_board = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=32.0),
        LowpassFilter(cutoff_frequency_hz=15500.0),
        LowShelfFilter(cutoff_frequency_hz=78.0, gain_db=preset.inst_sub_db),
        PeakFilter(cutoff_frequency_hz=200.0, gain_db=preset.inst_punch_db, q=1.6),
        PeakFilter(cutoff_frequency_hz=300.0, gain_db=preset.inst_mud_cut_db, q=1.2),
        PeakFilter(cutoff_frequency_hz=1800.0, gain_db=preset.inst_pocket_cut_db, q=1.25),
        PeakFilter(cutoff_frequency_hz=3800.0, gain_db=preset.inst_snare_db, q=1.3),
        HighShelfFilter(cutoff_frequency_hz=9500.0, gain_db=preset.inst_hihat_db),
        PeakFilter(cutoff_frequency_hz=12500.0, gain_db=preset.inst_sparkle_db, q=1.1),
        Compressor(threshold_db=preset.inst_comp_thresh_db, ratio=preset.inst_comp_ratio, attack_ms=18.0, release_ms=90.0),
    ])

    # Pre-clean vocal rasp (3–5.4 kHz), sharp sibilance (5.6–9.8 kHz), and digital clicks dynamically
    voc_clean = _apply_vocal_deharsh_and_deess(voc, sr)

    # Give the lead vocal a clean +1.0 dB forward lift so it sits clearly without harshness
    voc_proc = vocal_board(voc_clean, sr) * (float(vocal_gain) * 1.12)
    # Keep the lead vocal 100% pure on chorus belts: NO phase-inverted Haas comb-filtering
    # doubler and NO granular PitchShift(-12/+12) shifter, which add metallic rasp on high notes.
    voc_proc = _apply_chorus_lift_and_doubler(
        voc_proc,
        sr,
        lift_db=preset.chorus_lift_db,
        doubler_wet=0.0,
        harmony_wet=0.0,
    )
    inst_proc = inst_board(inst, sr) * float(instrumental_gain)

    # Match length cleanly so tails never cut prematurely
    target_len = max(voc_proc.shape[1], inst_proc.shape[1])
    if voc_proc.shape[1] < target_len:
        voc_proc = np.pad(voc_proc, ((0, 0), (0, target_len - voc_proc.shape[1])), mode="constant")
    if inst_proc.shape[1] < target_len:
        inst_proc = np.pad(inst_proc, ((0, 0), (0, target_len - inst_proc.shape[1])), mode="constant")

    # Gentle vocal-pocket sidechain ducking
    inst_ducked = _apply_soft_sidechain_duck(inst_proc, voc_proc, sr, max_duck_db=preset.sidechain_duck_db)

    # 3. Sum + Mono Bass (<120Hz) & Wide Highs + shared subtle room glue + bus compressor + limiter
    combined = voc_proc + inst_ducked
    combined = _apply_mid_side_imaging(
        combined,
        sr,
        mono_bass_hz=preset.mono_bass_hz,
        high_stereo_width=preset.high_stereo_width,
    )
    # Shared subtle room glue + gentle bus compressor ONLY (NO intermediate brickwall Limiter!).
    # Leaving limiting exclusively to the final two-pass loudnorm stage preserves punchy
    # kick/snare transients and natural vocal consonant clarity.
    master_bus = Pedalboard([
        Reverb(room_size=0.32, damping=0.72, wet_level=preset.glue_rev_wet if rev_key != "off" else 0.0, dry_level=1.0, width=0.85),
        Compressor(threshold_db=-14.0, ratio=1.5, attack_ms=25.0, release_ms=160.0),
    ])
    mastered = master_bus(combined, sr)
    # Transparent linear peak safety clamp to <= -1.0 dBFS headroom (zero distortion, zero pumping).
    max_abs = float(np.max(np.abs(mastered))) if mastered.size else 0.0
    ceiling_lin = 10.0 ** (-1.0 / 20.0)  # ~0.89125 (-1.0 dBFS)
    if max_abs > ceiling_lin:
        mastered = mastered * (ceiling_lin / max_abs)
    _write_stereo_pcm16(output_wav, mastered, sr)
    logger.info(
        "Studio mix completed via Spotify pedalboard (preset=%s, sr=%d, rev_wet=%.2f, mono_bass=%.0fHz, width=%.2f, len=%d).",
        preset.name,
        sr,
        rev_wet,
        preset.mono_bass_hz,
        preset.high_stereo_width,
        target_len,
    )
    return True


def master_with_matchering(
    target_wav: Path,
    reference_path: Optional[Path],
    output_wav: Path,
) -> bool:
    """Apply `matchering` reference mastering (EQ, stereo width, RMS, limiter) when a reference track exists.

    Applies a transparent 4x-oversampled True-Peak safety ceiling (-1.0 dBTP) after `matchering`
    because `matchering`'s built-in sample-peak limiter can leave inter-sample peaks above 0 dBTP.

    Returns True on success, False if skipped or unavailable.
    """
    if reference_path is None or not Path(reference_path).is_file():
        return False
    try:
        import matchering as mg
    except ImportError:
        return False

    import subprocess

    raw_out = output_wav.with_name(f"_mg_raw_{output_wav.name}")
    try:
        mg.process(
            target=str(target_wav),
            reference=str(reference_path),
            results=[mg.pcm16(str(raw_out))],
        )
        ok = raw_out.is_file() and raw_out.stat().st_size > 0
        if not ok:
            return False

        # Enforce strict <= -1.0 dBTP True-Peak ceiling via 4x oversampled lookahead limiter
        proc = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(raw_out),
                "-af",
                "aresample=176400,alimiter=limit=-1.0dB:attack=2:release=40:level=false,aresample=44100",
                "-ar",
                "44100",
                "-ac",
                "2",
                "-c:a",
                "pcm_s16le",
                str(output_wav),
            ],
            capture_output=True,
            text=True,
            timeout=120,
        )
        if proc.returncode != 0 or not output_wav.is_file() or output_wav.stat().st_size == 0:
            # Fallback: uniform -1.2 dB headroom trim if ffmpeg fails
            audio, sr = _read_stereo_float32(raw_out)
            ceiling_lin = 10.0 ** (-1.2 / 20.0)
            max_abs = float(np.max(np.abs(audio))) if audio.size else 0.0
            if max_abs > ceiling_lin:
                audio = audio * (ceiling_lin / max_abs)
            _write_stereo_pcm16(output_wav, audio, sr)

        logger.info("Applied matchering reference mastering (-1.0 dBTP ceiling) using %s", Path(reference_path).name)
        return output_wav.is_file() and output_wav.stat().st_size > 0
    except Exception as exc:
        logger.warning("matchering reference pass skipped (%s); falling back to two-pass loudnorm.", exc)
        return False
    finally:
        raw_out.unlink(missing_ok=True)
