"""Phase 12: Automated Audio Quality Assurance, Vocal/Instrumental Integration & Structured QA Reporting.

Provides objective DSP measurements without inventing a universal subjective score.
Never logs or embeds private user file paths, credentials, or PII.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any, Dict, List, Optional
import wave

import numpy as np

from apps.workers.audio.processor import (
    analyze_audio_quality,
    evaluate_mix_quality,
    evaluate_vocal_quality,
    measure_vocal_instrumental_alignment,
    normalize_audio_to_wav,
    probe_audio,
    resolve_vocal_processing_profile,
    safe_temp_workspace,
)


def _load_wav_stereo_44k(path: Path) -> np.ndarray:
    with safe_temp_workspace("kh_qa_load_") as tmp:
        w = tmp / "audio_44k.wav"
        normalize_audio_to_wav(path, w, sample_rate=44100, channels=2)
        with wave.open(str(w), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
        if not raw:
            return np.zeros((0, 2), dtype=np.float64)
        return (np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0).reshape(-1, 2)


def _band_energy_ratios(mono: np.ndarray, sr: int = 44100) -> Dict[str, float]:
    """Compute objective spectral band energy ratios across sub/low, mid, presence, and air."""
    if len(mono) < 4096:
        return {
            "low_20_250_ratio": 0.0,
            "mud_200_400_ratio": 0.0,
            "mid_250_4k_ratio": 0.0,
            "presence_2k_5k_ratio": 0.0,
            "harsh_3k_6k_ratio": 0.0,
            "consonant_4k_9k_ratio": 0.0,
            "high_4k_18k_ratio": 0.0,
            "air_8k_14k_ratio": 0.0,
        }
    # Cap FFT window to max 30s center/representative slice for deterministic speed
    max_n = min(len(mono), sr * 30)
    seg = mono[:max_n]
    win = np.hanning(len(seg))
    mag2 = np.abs(np.fft.rfft(seg * win)) ** 2
    freqs = np.fft.rfftfreq(len(seg), d=1.0 / sr)
    total = float(np.sum(mag2[(freqs >= 20.0) & (freqs <= 18500.0)])) + 1e-12

    def _ratio(lo: float, hi: float) -> float:
        m = (freqs >= lo) & (freqs < hi)
        return round(float(np.sum(mag2[m])) / total, 4)

    return {
        "low_20_250_ratio": _ratio(20.0, 250.0),
        "mud_200_400_ratio": _ratio(200.0, 400.0),
        "mid_250_4k_ratio": _ratio(250.0, 4000.0),
        "presence_2k_5k_ratio": _ratio(2000.0, 5000.0),
        "harsh_3k_6k_ratio": _ratio(3000.0, 6000.0),
        "consonant_4k_9k_ratio": _ratio(4000.0, 9000.0),
        "high_4k_18k_ratio": _ratio(4000.0, 18500.0),
        "air_8k_14k_ratio": _ratio(8000.0, 14000.0),
    }


def _measure_silence_and_discontinuities(mono: np.ndarray, sr: int = 44100) -> Dict[str, Any]:
    """Measure leading/trailing silence, internal silence ratio, and step-jump click/chunk discontinuities."""
    if len(mono) < sr // 4:
        return {
            "duration_sec": round(len(mono) / float(sr), 3),
            "leading_silence_sec": 0.0,
            "trailing_silence_sec": 0.0,
            "internal_silence_ratio": 1.0,
            "click_discontinuity_count": 0,
        }
    hop = 441  # 10ms at 44.1kHz
    n_frames = len(mono) // hop
    frames = mono[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(frames * frames, axis=1))
    active = rms > 0.0025  # ~ -52 dBFS

    if not np.any(active):
        return {
            "duration_sec": round(len(mono) / float(sr), 3),
            "leading_silence_sec": round(len(mono) / float(sr), 3),
            "trailing_silence_sec": 0.0,
            "internal_silence_ratio": 1.0,
            "click_discontinuity_count": 0,
        }

    first_idx = int(np.argmax(active))
    last_idx = int(len(active) - 1 - np.argmax(active[::-1]))
    internal = active[first_idx : last_idx + 1]
    internal_silence = float(np.mean(~internal)) if len(internal) else 0.0

    # Detect abrupt sample-to-sample step jumps > 0.35 (clicks / chunk boundary pops)
    diffs = np.abs(np.diff(mono))
    click_count = int(np.sum(diffs > 0.65))

    return {
        "duration_sec": round(len(mono) / float(sr), 3),
        "leading_silence_sec": round(first_idx * (hop / float(sr)), 3),
        "trailing_silence_sec": round((len(active) - 1 - last_idx) * (hop / float(sr)), 3),
        "internal_silence_ratio": round(internal_silence, 4),
        "click_discontinuity_count": click_count,
    }


def evaluate_vocal_qc(
    original_vocal_path: Path,
    converted_vocal_path: Path,
) -> Dict[str, Any]:
    """Objective vocal quality control: pitch stability, vibrato, breaths, consonants, harshness, artifacts."""
    comp = evaluate_vocal_quality(original_vocal_path, converted_vocal_path)
    stereo = _load_wav_stereo_44k(converted_vocal_path)
    mono = np.mean(stereo, axis=1) if len(stereo) else np.zeros(0, dtype=np.float64)
    bands = _band_energy_ratios(mono, 44100)

    # Breath preservation check: fraction of soft active frames (-48 dBFS .. -22 dBFS)
    hop = 882  # 20ms
    breath_preserved = True
    if len(mono) >= hop * 10:
        frames = mono[: (len(mono) // hop) * hop].reshape(-1, hop)
        fdb = 20.0 * np.log10(np.sqrt(np.mean(frames * frames, axis=1)) + 1e-9)
        soft_frames = float(np.mean((fdb >= -48.0) & (fdb <= -22.0)))
        # If song has active singing yet zero soft frames, aggressive noise gating may have stripped breaths
        breath_preserved = soft_frames > 0.01 or comp.f0_voiced_continuity < 0.05
    else:
        soft_frames = 0.0

    warnings: List[str] = []
    if comp.clipping_ratio > 0.001 or comp.converted_true_peak_db > -0.2:
        warnings.append("vocal_clipping_detected")
    if bands["harsh_3k_6k_ratio"] > 0.38:
        warnings.append("vocal_harshness_3k_6k_elevated")
    if comp.spectral_flux_spike_ratio > 0.08:
        warnings.append("vocal_artifact_flux_spikes")
    if comp.pitch_stability_cents > 95.0:
        warnings.append("vocal_pitch_jitter_high")
    if not breath_preserved:
        warnings.append("soft_breath_frames_suppressed")

    return {
        "pitch_stability_cents": comp.pitch_stability_cents,
        "f0_voiced_continuity": comp.f0_voiced_continuity,
        "vibrato_detected_orig": comp.vibrato_detected_orig,
        "vibrato_preserved": comp.vibrato_preserved,
        "dynamic_range_db": comp.converted_dynamic_range_db,
        "converted_lufs": comp.converted_lufs,
        "true_peak_db": comp.converted_true_peak_db,
        "clipping_ratio": comp.clipping_ratio,
        "spectral_flux_spike_ratio": comp.spectral_flux_spike_ratio,
        "soft_breath_frame_ratio": round(soft_frames, 4),
        "breath_preserved": breath_preserved,
        "presence_2k_5k_ratio": bands["presence_2k_5k_ratio"],
        "harsh_3k_6k_ratio": bands["harsh_3k_6k_ratio"],
        "consonant_4k_9k_ratio": bands["consonant_4k_9k_ratio"],
        "warnings": warnings,
        "passed": comp.passed and ("vocal_clipping_detected" not in warnings),
    }


def check_vocal_instrumental_integration(
    vocal_path: Path,
    instrumental_path: Path,
    mix_path: Path,
    *,
    bpm: float = 100.0,
) -> Dict[str, Any]:
    """Verify beat/phrase sync, stereo focus, frequency masking, and LUFS pocket between vocal & instrumental."""
    import pyloudnorm as pyln  # type: ignore[import-untyped]

    align = measure_vocal_instrumental_alignment(vocal_path, instrumental_path, bpm=bpm)
    voc_st = _load_wav_stereo_44k(vocal_path)
    inst_st = _load_wav_stereo_44k(instrumental_path)
    mix_eval = evaluate_mix_quality(mix_path)

    meter = pyln.Meter(44100)
    voc_lufs = float(meter.integrated_loudness(voc_st)) if len(voc_st) >= 17640 else -24.0
    inst_lufs = float(meter.integrated_loudness(inst_st)) if len(inst_st) >= 17640 else -24.0
    if not math.isfinite(voc_lufs):
        voc_lufs = -24.0
    if not math.isfinite(inst_lufs):
        inst_lufs = -24.0
    lufs_diff = round(voc_lufs - inst_lufs, 2)

    # Vocal center focus (mid vs total stereo energy)
    v_mid = 0.5 * (voc_st[:, 0] + voc_st[:, 1])
    v_side = 0.5 * (voc_st[:, 0] - voc_st[:, 1])
    v_tot = float(np.mean(v_mid**2 + v_side**2)) + 1e-12
    vocal_center_focus = round(float(np.mean(v_mid**2)) / v_tot, 4)

    # Masking check: compare vocal vs instrumental 250Hz-4kHz energy
    v_bands = _band_energy_ratios(np.mean(voc_st, axis=1), 44100)
    i_bands = _band_energy_ratios(np.mean(inst_st, axis=1), 44100)

    warnings: List[str] = []
    corrective: Dict[str, float] = {}
    if align["duration_diff_sec"] > 2.0:
        warnings.append("vocal_instrumental_duration_mismatch")
    if lufs_diff < -1.0:
        warnings.append("vocal_buried_under_instrumental")
        corrective["recommended_vocal_gain_db"] = round(min(4.0, 1.5 - lufs_diff), 2)
    elif lufs_diff > 7.5:
        warnings.append("vocal_too_loud_over_instrumental")
        corrective["recommended_vocal_gain_db"] = round(max(-4.0, 4.0 - lufs_diff), 2)
    if vocal_center_focus < 0.65:
        warnings.append("vocal_stereo_focus_wide")
    if align.get("phrase_grid_alignment_assessment") == "low_heuristic_grid_proximity_review_required":
        warnings.append("vocal_phrase_onsets_have_low_beat_grid_proximity")
    if not mix_eval.passed:
        warnings.append("mix_stereo_or_peak_check_failed")

    # These checks assess duration, level, and stereo/mix integrity only.
    # They do NOT prove phrase-level musical synchronization; that requires a
    # dedicated alignment model and/or human listening against the generated arrangement.
    passed = (
        align["duration_diff_sec"] <= 2.0
        and mix_eval.passed
        and (-1.5 <= lufs_diff <= 8.5)
    )
    warnings.append("musical_synchronization_not_verified_by_dsp_metrics")
    return {
        "alignment": align,
        "synchronization_verified": False,
        "synchronization_assessment": "diagnostic_only_requires_phrase_level_or_human_qa",
        "vocal_lufs": round(voc_lufs, 2),
        "instrumental_lufs": round(inst_lufs, 2),
        "vocal_to_inst_lufs_diff_db": lufs_diff,
        "vocal_center_focus_ratio": vocal_center_focus,
        "vocal_mid_ratio": v_bands["mid_250_4k_ratio"],
        "instrumental_mid_ratio": i_bands["mid_250_4k_ratio"],
        "mix_stereo_correlation": mix_eval.stereo_correlation,
        "mix_mono_retention_ratio": mix_eval.mono_retention_ratio,
        "warnings": warnings,
        "corrective_recommendations": corrective,
        "integration_passed": passed,
    }


def recommend_adaptive_processing(
    *,
    vocal_path: Path,
    voice_model_meta: dict | None = None,
    genre: str | None = None,
    pitch_range_hz: tuple[float, float] = (0.0, 0.0),
    pitch_shift: int = 0,
    requested_index_rate: float | None = None,
    requested_protect_ratio: float | None = None,
    requested_rms_mix_rate: float | None = None,
    requested_reverb: str | None = None,
) -> Dict[str, Any]:
    """Compute adaptive processing decisions grounded in measured source audio characteristics."""
    src_q = analyze_audio_quality(vocal_path, is_reference=False)
    st = _load_wav_stereo_44k(vocal_path)
    mono = np.mean(st, axis=1) if len(st) else np.zeros(0, dtype=np.float64)
    rms = float(np.sqrt(np.mean(mono * mono))) + 1e-9 if len(mono) else 1e-9
    peak = float(np.max(np.abs(mono))) if len(mono) else 1e-9
    crest_db = round(20.0 * math.log10(max(peak, 1e-9) / rms), 2)
    is_high_energy = (pitch_range_hz[1] >= 520.0) or (crest_db >= 16.0 and src_q.snr_db >= 14.0)

    profile = resolve_vocal_processing_profile(
        pitch_range_hz=pitch_range_hz,
        snr_db=src_q.snr_db,
        voice_model_meta=voice_model_meta,
        genre=genre,
        pitch_shift=pitch_shift,
        requested_index_rate=requested_index_rate,
        requested_protect_ratio=requested_protect_ratio,
        requested_rms_mix_rate=requested_rms_mix_rate,
        requested_reverb=requested_reverb,
        is_high_energy=is_high_energy,
    )
    return {
        "source_snr_db": src_q.snr_db,
        "source_crest_factor_db": crest_db,
        "apply_gentle_denoise": bool(src_q.snr_db < 12.0),
        "profile": profile,
    }


def build_structured_quality_report(
    *,
    source_path: Path,
    vocal_orig_path: Optional[Path],
    vocal_conv_path: Optional[Path],
    instrumental_path: Optional[Path],
    final_mix_path: Path,
    processing_config: Dict[str, Any],
    model_provider_used: Dict[str, Any],
    melody_summary: Dict[str, Any],
    processing_errors: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Generate privacy-safe structured QA report for a processed song (no private paths or secrets)."""
    src_meta = probe_audio(source_path) if source_path.is_file() else None
    src_q = analyze_audio_quality(source_path, is_reference=False) if source_path.is_file() else None

    mix_st = _load_wav_stereo_44k(final_mix_path)
    mix_mono = np.mean(mix_st, axis=1) if len(mix_st) else np.zeros(0, dtype=np.float64)
    mix_eval = evaluate_mix_quality(final_mix_path)
    mix_bands = _band_energy_ratios(mix_mono, 44100)
    mix_sil = _measure_silence_and_discontinuities(mix_mono, 44100)

    vocal_qc = None
    if vocal_orig_path and vocal_conv_path and vocal_orig_path.is_file() and vocal_conv_path.is_file():
        vocal_qc = evaluate_vocal_qc(vocal_orig_path, vocal_conv_path)

    integration = None
    if vocal_conv_path and instrumental_path and vocal_conv_path.is_file() and instrumental_path.is_file():
        integration = check_vocal_instrumental_integration(
            vocal_conv_path,
            instrumental_path,
            final_mix_path,
            bpm=float(melody_summary.get("estimated_bpm") or 100.0),
        )

    errors = list(processing_errors or [])
    clipping_detected = bool(mix_eval.clipping_ratio > 0.001 or mix_eval.true_peak_db > -0.2)
    if clipping_detected:
        errors.append("output_clipping_detected")
    if mix_sil["click_discontinuity_count"] > 25:
        errors.append("abrupt_waveform_discontinuities_detected")
    if src_meta and abs(src_meta.duration_seconds - mix_sil["duration_sec"]) > 2.0:
        errors.append("final_mix_source_duration_mismatch")
    if mix_sil["trailing_silence_sec"] > 8.0:
        errors.append("excessive_trailing_silence")

    if errors or not mix_eval.passed or (integration is not None and not integration["integration_passed"]):
        status = "FAIL"
    elif (
        (vocal_qc and vocal_qc["warnings"])
        or (integration and integration["warnings"])
        or not bool(processing_config.get("human_listening_approved", False))
    ):
        # Objective DSP checks alone cannot certify musical coherence or perceived vocal blend.
        status = "WARN"
    else:
        status = "PASS"

    return {
        "source_audio_properties": {
            "duration_seconds": src_meta.duration_seconds if src_meta else None,
            "sample_rate": src_meta.sample_rate if src_meta else None,
            "channels": src_meta.channels if src_meta else None,
            "snr_db": src_q.snr_db if src_q else None,
            "noise_floor_db": getattr(src_q, "noise_floor_db", None) if src_q else None,
        },
        "processing_configuration": dict(processing_config),
        "model_provider_used": dict(model_provider_used),
        "bpm_key_analysis": {
            "estimated_bpm": melody_summary.get("estimated_bpm"),
            "estimated_key": melody_summary.get("estimated_key"),
            "voiced_ratio": melody_summary.get("voiced_ratio"),
            "alignment_status": melody_summary.get("alignment_status", "partial"),
        },
        "vocal_instrumental_alignment": integration["alignment"] if integration else None,
        "musical_synchronization_verified": bool(integration and integration.get("synchronization_verified", False)),
        "synchronization_assessment": (
            integration.get("synchronization_assessment")
            if integration else "unavailable_missing_stems"
        ),
        "integrated_lufs": mix_eval.integrated_lufs,
        "true_peak_db": mix_eval.true_peak_db,
        "clipping_detected": clipping_detected,
        "clipping_ratio": mix_eval.clipping_ratio,
        "noise_artifact_indicators": {
            "mix_stereo_correlation": mix_eval.stereo_correlation,
            "mix_mono_retention_ratio": mix_eval.mono_retention_ratio,
            "mix_crest_factor_db": mix_eval.crest_factor_db,
            "spectral_balance": mix_bands,
            "silence_and_discontinuities": mix_sil,
            "vocal_qc": vocal_qc,
            "integration_warnings": integration["warnings"] if integration else [],
        },
        "processing_errors": errors,
        "validation_status": status,
    }
