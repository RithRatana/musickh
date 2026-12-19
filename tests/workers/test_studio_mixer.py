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
