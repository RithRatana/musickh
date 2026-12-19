from __future__ import annotations

import builtins
import wave
from pathlib import Path

import numpy as np
import pytest

from apps.workers.audio import studio_mixer
from apps.workers.audio.processor import mix_and_master_song


def _write_test_wav(path: Path, freq_hz: float, duration_s: float = 1.5, sr: int = 44100, amp: float = 0.25) -> Path:
    t = np.linspace(0.0, duration_s, int(sr * duration_s), endpoint=False, dtype=np.float32)
    sig = amp * np.sin(2.0 * np.pi * freq_hz * t)
    stereo = np.stack([sig, sig * 0.95], axis=1)
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return path


def _read_wav_stats(path: Path) -> tuple[int, int, float, float, bool]:
    with wave.open(str(path), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        frames = wf.readframes(wf.getnframes())
    pcm = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    has_nan = bool(np.isnan(pcm).any())
    peak = float(np.max(np.abs(pcm))) if len(pcm) else 0.0
    rms = float(np.sqrt(np.mean(pcm * pcm))) if len(pcm) else 0.0
    peak_db = 20.0 * np.log10(max(peak, 1e-9))
    return sr, ch, peak_db, rms, has_nan


@pytest.mark.parametrize("reverb_preset", ["auto", "lush_hall", "off"])
def test_mix_with_pedalboard_presets(tmp_path: Path, reverb_preset: str) -> None:
    if not studio_mixer.is_pedalboard_available():
        pytest.skip("pedalboard is not installed in this environment")

    voc = _write_test_wav(tmp_path / "voc.wav", freq_hz=440.0, duration_s=1.2, amp=0.35)
    inst = _write_test_wav(tmp_path / "inst.wav", freq_hz=110.0, duration_s=1.2, amp=0.30)
    out = tmp_path / f"mix_{reverb_preset}.wav"

    ok = studio_mixer.mix_with_pedalboard(voc, inst, out, vocal_gain=1.0, instrumental_gain=1.0, reverb_preset=reverb_preset)
    assert ok is True
    assert out.is_file() and out.stat().st_size > 0

    sr, ch, peak_db, rms, has_nan = _read_wav_stats(out)
    assert sr == 44100
    assert ch == 2
    assert has_nan is False
    assert rms > 0.01
    assert peak_db <= -0.9


def test_mix_with_pedalboard_graceful_fallback_when_missing(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    voc = _write_test_wav(tmp_path / "voc.wav", freq_hz=440.0, duration_s=0.5)
    inst = _write_test_wav(tmp_path / "inst.wav", freq_hz=110.0, duration_s=0.5)
    out = tmp_path / "out.wav"

    real_import = builtins.__import__

    def fake_import(name, *args, **kwargs):
        if name == "pedalboard":
            raise ImportError("mocked missing pedalboard")
        return real_import(name, *args, **kwargs)

    monkeypatch.setattr(builtins, "__import__", fake_import)
    assert studio_mixer.mix_with_pedalboard(voc, inst, out) is False


def test_master_with_matchering_skips_missing_reference(tmp_path: Path) -> None:
    target = _write_test_wav(tmp_path / "target.wav", freq_hz=220.0, duration_s=0.5)
    out = tmp_path / "master.wav"
    assert studio_mixer.master_with_matchering(target, None, out) is False
    assert studio_mixer.master_with_matchering(target, tmp_path / "does_not_exist.wav", out) is False


def test_mix_and_master_song_engine_selection(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    voc = _write_test_wav(tmp_path / "voc.wav", freq_hz=330.0, duration_s=1.2, amp=0.25)
    inst = _write_test_wav(tmp_path / "inst.wav", freq_hz=110.0, duration_s=1.2, amp=0.25)

    out_wav_1 = tmp_path / "out1.wav"
    out_mp3_1 = tmp_path / "out1.mp3"
    report_1 = mix_and_master_song(voc, inst, out_wav_1, out_mp3_1)
    assert out_wav_1.is_file() and out_mp3_1.is_file()
    if studio_mixer.is_pedalboard_available():
        assert report_1.engine_used == "pedalboard+loudnorm-2pass"
    else:
        assert report_1.engine_used == "ffmpeg-loudnorm-2pass-alimiter"

    monkeypatch.setattr(studio_mixer, "mix_with_pedalboard", lambda *args, **kwargs: False)
    out_wav_2 = tmp_path / "out2.wav"
    out_mp3_2 = tmp_path / "out2.mp3"
    report_2 = mix_and_master_song(voc, inst, out_wav_2, out_mp3_2)
    assert out_wav_2.is_file() and out_mp3_2.is_file()
    assert report_2.engine_used == "ffmpeg-loudnorm-2pass-alimiter"


@pytest.mark.parametrize(
    ("label", "expected"),
    [
        ("Khmer Slow Ballad", "ballad"),
        ("EDM Remix Club", "remix"),
        ("Kantrum Dance", "remix"),
        ("Vintage 60s Classic", "vintage"),
        ("Modern Pop", "pop"),
        (None, "pop"),
    ],
)
def test_resolve_genre_preset(label: str | None, expected: str) -> None:
    assert studio_mixer.resolve_genre_preset(label).name == expected


def test_mid_side_imaging_mono_bass_and_wide_highs() -> None:
    sr = 44100
    t = np.linspace(0.0, 1.5, int(sr * 1.5), endpoint=False, dtype=np.float32)
    # 70 Hz hard-panned bass (must become mono after imaging)
    bass_l = 0.4 * np.sin(2.0 * np.pi * 70.0 * t)
    bass_r = np.zeros_like(bass_l)
    # 6000 Hz stereo hi-hat-like tone (side energy must widen)
    hi_l = 0.25 * np.sin(2.0 * np.pi * 6000.0 * t)
    hi_r = -0.25 * np.sin(2.0 * np.pi * 6000.0 * t)

    bass_out = studio_mixer._apply_mid_side_imaging(
        np.vstack([bass_l, bass_r]), sr, mono_bass_hz=120.0, high_stereo_width=1.25
    )
    bass_side_rms = float(np.sqrt(np.mean((bass_out[0] - bass_out[1]) ** 2)))
    assert bass_side_rms < 0.02

    hi_in = np.vstack([hi_l, hi_r])
    hi_out = studio_mixer._apply_mid_side_imaging(hi_in, sr, mono_bass_hz=120.0, high_stereo_width=1.25)
    in_side_rms = float(np.sqrt(np.mean((hi_in[0] - hi_in[1]) ** 2)))
    out_side_rms = float(np.sqrt(np.mean((hi_out[0] - hi_out[1]) ** 2)))
    assert out_side_rms > in_side_rms * 1.15


def test_chorus_lift_and_doubler_lifts_loud_section() -> None:
    sr = 44100
    t_v = np.linspace(0.0, 1.0, sr, endpoint=False, dtype=np.float32)
    verse = 0.08 * np.sin(2.0 * np.pi * 300.0 * t_v)
    chorus = 0.45 * np.sin(2.0 * np.pi * 440.0 * t_v)
    mono = np.concatenate([verse, chorus])
    stereo_in = np.vstack([mono, mono])

    out = studio_mixer._apply_chorus_lift_and_doubler(stereo_in, sr, lift_db=1.4, doubler_wet=0.10)
    assert not np.isnan(out).any()
    in_chorus_rms = float(np.sqrt(np.mean(stereo_in[:, sr:] ** 2)))
    out_chorus_rms = float(np.sqrt(np.mean(out[:, sr:] ** 2)))
    assert out_chorus_rms > in_chorus_rms * 1.08


@pytest.mark.parametrize("genre", ["ballad", "pop", "remix", "vintage"])
def test_mix_with_pedalboard_genre_presets(tmp_path: Path, genre: str) -> None:
    if not studio_mixer.is_pedalboard_available():
        pytest.skip("pedalboard is not installed in this environment")
    voc = _write_test_wav(tmp_path / "voc.wav", freq_hz=440.0, duration_s=1.2, amp=0.35)
    inst = _write_test_wav(tmp_path / "inst.wav", freq_hz=110.0, duration_s=1.2, amp=0.30)
    out = tmp_path / f"mix_{genre}.wav"
    assert studio_mixer.mix_with_pedalboard(voc, inst, out, genre=genre) is True
    sr, ch, peak_db, rms, has_nan = _read_wav_stats(out)
    assert sr == 44100 and ch == 2 and not has_nan
    assert rms > 0.01
    assert peak_db <= -0.9


def test_resolve_default_reference_master(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DEFAULT_REFERENCE_MASTER_PATH", raising=False)
    monkeypatch.setenv("REFERENCE_MASTERS_DIR", str(tmp_path))
    assert studio_mixer.resolve_default_reference_master("ballad") is None

    default_ref = _write_test_wav(tmp_path / "default.wav", freq_hz=220.0, duration_s=0.3)
    assert studio_mixer.resolve_default_reference_master("ballad") == default_ref

    ballad_ref = _write_test_wav(tmp_path / "ballad.wav", freq_hz=220.0, duration_s=0.3)
    assert studio_mixer.resolve_default_reference_master("Slow Khmer Ballad") == ballad_ref
    assert studio_mixer.resolve_default_reference_master("Modern Pop") == default_ref

    explicit_ref = _write_test_wav(tmp_path / "explicit.wav", freq_hz=220.0, duration_s=0.3)
    monkeypatch.setenv("DEFAULT_REFERENCE_MASTER_PATH", str(explicit_ref))
    assert studio_mixer.resolve_default_reference_master("Slow Khmer Ballad") == explicit_ref


def test_vocal_deharsh_and_deess_tames_rasp_sibilance_and_clicks() -> None:
    sr = 44100
    n = sr
    t = np.linspace(0.0, 1.0, n, endpoint=False, dtype=np.float32)

    # Clean 440 Hz vocal body + burst of harsh 4 kHz rasp & 7.2 kHz sibilance in second half
    body = 0.25 * np.sin(2.0 * np.pi * 440.0 * t)
    rasp_burst = np.zeros_like(t)
    rasp_burst[n // 2 :] = 0.30 * np.sin(2.0 * np.pi * 4000.0 * t[n // 2 :])
    sib_burst = np.zeros_like(t)
    sib_burst[n // 2 :] = 0.25 * np.sin(2.0 * np.pi * 7200.0 * t[n // 2 :])

    sig = body + rasp_burst + sib_burst
    sig[10000] = 0.95  # isolated digital click spike
    stereo = np.vstack([sig, sig]).astype(np.float32)

    cleaned = studio_mixer._apply_vocal_deharsh_and_deess(stereo, sr)
    assert cleaned.shape == stereo.shape
    assert not np.isnan(cleaned).any()

    # Click spike should be smoothed down significantly
    assert abs(float(cleaned[0, 10000])) < 0.65

    # Loud harsh burst in second half should have lower RMS than raw input while first half stays intact
    rms_first_before = float(np.sqrt(np.mean(stereo[:, : n // 3] ** 2)))
    rms_first_after = float(np.sqrt(np.mean(cleaned[:, : n // 3] ** 2)))
    assert abs(rms_first_after - rms_first_before) / rms_first_before < 0.08

    rms_second_before = float(np.sqrt(np.mean(stereo[:, (2 * n) // 3 :] ** 2)))
    rms_second_after = float(np.sqrt(np.mean(cleaned[:, (2 * n) // 3 :] ** 2)))
    assert rms_second_after < rms_second_before * 0.92
