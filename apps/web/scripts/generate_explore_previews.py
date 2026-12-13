#!/usr/bin/env python3
"""Procedurally synthesizes the 15-second instrumental style previews used by /explore.

These are original, deterministic, synthesized instrumental clips (no samples, no
third-party audio, no AI vocals). Run with any Python that has numpy + ffmpeg on PATH:

    python3 apps/web/scripts/generate_explore_previews.py
"""
import math
import os
import subprocess
import tempfile
import wave

import numpy as np

SR = 44100
DUR = 15.0
N = int(SR * DUR)
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "public", "audio", "explore")

QUAL = {
    "m": [0, 3, 7],
    "M": [0, 4, 7],
    "m7": [0, 3, 7, 10],
    "M7": [0, 4, 7, 11],
}
RHYTHMS = [
    [(0, 3), (3, 1), (4, 2), (6, 2), (8, 3), (11, 1), (12, 4)],
    [(0, 2), (2, 2), (4, 4), (8, 2), (10, 2), (12, 4)],
    [(0, 4), (4, 2), (6, 2), (8, 4), (12, 2), (14, 2)],
    [(2, 2), (4, 2), (6, 1), (7, 1), (8, 4), (12, 4)],
]


def mf(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tt(d):
    return np.arange(max(1, int(SR * d))) / SR


def env(t, dur, atk=0.01, rel=0.1):
    a = np.minimum(t / max(atk, 1e-4), 1.0)
    r = np.clip((dur - t) / max(rel, 1e-4), 0.0, 1.0)
    return a * r


# ------------------------------------------------------------ instruments
def roneat(f, d=1.1):
    t = tt(d)
    s = np.zeros_like(t)
    for ratio, amp, dec in ((1, 1.0, 4.0), (2.76, 0.5, 9.0), (5.4, 0.22, 15.0), (8.93, 0.1, 22.0)):
        s += amp * np.exp(-dec * t) * np.sin(2 * np.pi * f * ratio * t)
    s *= np.minimum(t / 0.003, 1)
    return s * 0.55


def pluck(f, d=1.6):
    t = tt(d)
    s = np.zeros_like(t)
    for k in range(1, 13):
        s += (1.0 / k ** 1.1) * np.exp(-(1.4 + 0.55 * k) * t) * np.sin(2 * np.pi * f * k * t * (1 + 0.0004 * k * k))
    return s * np.minimum(t / 0.002, 1) * 0.6


def piano(f, d=2.0):
    t = tt(d)
    s = np.zeros_like(t)
    for k in range(1, 11):
        dec = 1.1 + 0.45 * k
        for det in (-0.0006, 0.0006):
            s += (1.0 / k ** 1.25) * np.exp(-dec * t) * np.sin(2 * np.pi * f * k * (1 + det) * t)
    s *= np.minimum(t / 0.004, 1)
    return s * 0.32


def pad(f, d=3.0):
    t = tt(d)
    s = np.zeros_like(t)
    for det in (-0.004, 0.0, 0.004):
        for k in range(1, 8):
            s += (1.0 / k ** 1.6) * np.sin(2 * np.pi * f * k * (1 + det) * t + det * 40)
    trem = 1 + 0.06 * np.sin(2 * np.pi * 0.35 * t)
    return s * trem * env(t, d, atk=min(0.7, d * 0.4), rel=min(0.9, d * 0.4)) * 0.16


def bell(f, d=2.4):
    t = tt(d)
    idx = 2.6 * np.exp(-3.0 * t)
    s = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * 3.5 * t))
    return s * np.exp(-1.6 * t) * np.minimum(t / 0.002, 1) * 0.35


def bass(f, d=0.6):
    t = tt(d)
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-6 * t)
    return np.tanh(1.4 * s) * env(t, d, atk=0.006, rel=0.12) * 0.55


def saw_pluck(f, d=0.5):
    t = tt(d)
    s = np.zeros_like(t)
    for k in range(1, 15):
        s += (1.0 / k) * np.exp(-(2.5 + 0.9 * k) * t) * np.sin(2 * np.pi * f * k * t)
    return s * env(t, d, atk=0.004, rel=0.08) * 0.42


def kick(d=0.4):
    t = tt(d)
    fr = 45 + 90 * np.exp(-30 * t)
    ph = 2 * np.pi * np.cumsum(fr) / SR
    return np.sin(ph) * np.exp(-9 * t) * 0.95


def tom(f=150, d=0.35):
    t = tt(d)
    fr = f * (1 + 0.6 * np.exp(-25 * t))
    ph = 2 * np.pi * np.cumsum(fr) / SR
    return np.sin(ph) * np.exp(-11 * t) * 0.7


def snare(rng, d=0.22):
    t = tt(d)
    noise = rng.standard_normal(len(t))
    return (noise * np.exp(-22 * t) * 0.5 + np.sin(2 * np.pi * 190 * t) * np.exp(-18 * t) * 0.4)


def hat(rng, d=0.06, vol=0.25):
    t = tt(d)
    n = np.diff(rng.standard_normal(len(t) + 1))
    return n * np.exp(-70 * t) * vol


# ------------------------------------------------------------ mixing
class Mix:
    def __init__(self):
        self.L = np.zeros(N)
        self.R = np.zeros(N)
        self.sL = np.zeros(N)
        self.sR = np.zeros(N)

    def add(self, start, sig, pan=0.0, gain=1.0, send=0.0):
        i = int(start * SR)
        if i >= N or i < 0:
            return
        sig = sig[: N - i] * gain
        ang = (pan + 1) * math.pi / 4
        l, r = math.cos(ang), math.sin(ang)
        self.L[i : i + len(sig)] += sig * l
        self.R[i : i + len(sig)] += sig * r
        if send:
            self.sL[i : i + len(sig)] += sig * l * send
            self.sR[i : i + len(sig)] += sig * r * send


def reverb(rng, sig_l, sig_r, secs=2.0):
    n_ir = int(SR * secs)
    t = np.arange(n_ir) / SR
    out = []
    for sig in (sig_l, sig_r):
        ir = rng.standard_normal(n_ir) * np.exp(-3.4 * t)
        ir = np.diff(np.concatenate(([0.0], ir)))  # darker tail rolloff via differencing then smoothing
        ir = np.convolve(ir, np.ones(6) / 6, mode="same")
        size = 1 << int(np.ceil(np.log2(len(sig) + n_ir)))
        y = np.fft.irfft(np.fft.rfft(sig, size) * np.fft.rfft(ir, size), size)[: len(sig)]
        out.append(y * 0.08)
    return out


# ------------------------------------------------------------ composition
def ladder(root, scale, i):
    return root + 12 * (i // len(scale)) + scale[i % len(scale)]


def make_melody(rng, scale, rhythm_ids, lo, hi, start_idx):
    """4 bars: A, B, A, B' (resolved onto tonic). Returns list of bars of (step, idx, len)."""
    bars = []
    cur = start_idx
    for bi, rid in enumerate((rhythm_ids[0], rhythm_ids[1])):
        bar = []
        for step, ln in RHYTHMS[rid]:
            cur = int(np.clip(cur + rng.choice([-2, -1, -1, 0, 1, 1, 2]), lo, hi))
            bar.append((step, cur, ln))
        bars.append(bar)
    a, b = bars
    b2 = list(b[:-1]) + [(b[-1][0], start_idx, b[-1][2] + 0)]
    return [a, b, a, b2]


def chord_midis(root, off, qual, octave_shift=0):
    return [root + off + 12 * octave_shift + x for x in QUAL[qual]]


def render(cfg, seed):
    rng = np.random.default_rng(seed)
    bpm = cfg["bpm"]
    step = 60.0 / bpm / 4  # 16th
    bar = step * 16
    nbars = int(math.ceil(DUR / bar))
    root = cfg["root"]
    scale = cfg["scale"]
    chords = cfg["chords"]
    mix = Mix()
    melody = make_melody(rng, scale, cfg["rhythms"], cfg["mel_lo"], cfg["mel_hi"], cfg["mel_start"])
    melody_inst = {"roneat": roneat, "pluck": pluck, "piano": piano, "bell": bell, "saw": saw_pluck}[cfg["melody"]]
    swing = cfg.get("swing", 0.0)

    for b in range(nbars):
        t0 = b * bar
        off, qual = chords[b % 4]
        base = root + off

        # pad / chord bed
        if cfg["chord_mode"] == "pad" or cfg.get("pad_bed"):
            for m in chord_midis(root, off, qual, 1):
                mix.add(t0, pad(mf(m), bar + 0.6), pan=rng.uniform(-0.5, 0.5), gain=cfg.get("pad_gain", 1.0), send=0.5)
        if cfg["chord_mode"] in ("piano_arp", "pluck_arp"):
            tones = chord_midis(root, off, qual, 0) + chord_midis(root, off, qual, 1)
            order = [0, 2, 1, 3, 2, 4, 1, 3] if len(tones) > 4 else [0, 1, 2, 3, 2, 1, 0, 1]
            inst = piano if cfg["chord_mode"] == "piano_arp" else pluck
            for k in range(8):
                tone = tones[order[k] % len(tones)]
                mix.add(t0 + k * 2 * step + (swing * step if k % 2 else 0), inst(mf(tone), 1.8),
                        pan=-0.25 + 0.05 * (k % 3), gain=0.8, send=0.25)
        if cfg["chord_mode"] == "strum":
            for st in (0, 6, 10, 12):
                for j, m in enumerate(chord_midis(root, off, qual, 1)):
                    mix.add(t0 + st * step + j * 0.012, pluck(mf(m), 1.0), pan=-0.3, gain=0.7, send=0.2)

        # melody
        if b >= cfg.get("mel_from", 0):
            for st, idx, ln in melody[b % 4]:
                f = mf(ladder(root, scale, idx))
                inst_d = ln * step * 1.6 + 0.4
                sig = melody_inst(f, max(inst_d, 0.8))
                mix.add(t0 + st * step + (swing * step if st % 2 else 0), sig, pan=0.22, gain=cfg.get("mel_gain", 1.0), send=0.3)
                if cfg.get("echo"):
                    mix.add(t0 + st * step + step * 3, sig, pan=-0.4, gain=0.3, send=0.3)

        # sparkle
        if cfg.get("sparkle") and b >= 1:
            for st in (0, 8):
                m = ladder(root + 12, scale, int(rng.integers(2, 9)))
                mix.add(t0 + st * step, bell(mf(m), 2.4), pan=rng.uniform(-0.7, 0.7), gain=0.35, send=0.6)

        # bass
        bm = cfg.get("bass")
        if bm and b >= cfg.get("bass_from", 0):
            bf = mf(base - 24)
            if bm == "long":
                mix.add(t0, bass(bf, bar), gain=0.9)
            elif bm == "root":
                for st in (0, 3, 6, 8, 11, 14):
                    mix.add(t0 + st * step, bass(bf, step * 2.2), gain=0.9)
            elif bm == "off":
                for st in (2, 6, 10, 14):
                    mix.add(t0 + st * step, bass(bf, step * 1.8), gain=0.95)

        # drums
        dm = cfg.get("drums")
        if dm and b >= cfg.get("drums_from", 0):
            for s in range(16):
                tm = t0 + s * step + (swing * step if s % 2 else 0)
                if dm == "romvong":
                    if s in (0, 8):
                        mix.add(tm, kick(), gain=0.8)
                    if s in (4, 12):
                        mix.add(tm, tom(170), pan=-0.2, gain=0.7)
                    if s in (6, 14):
                        mix.add(tm, tom(120), pan=0.2, gain=0.5)
                    if s % 2 == 0:
                        mix.add(tm, hat(rng), pan=0.4, gain=0.8)
                elif dm == "festive":
                    if s in (0, 6, 8):
                        mix.add(tm, kick(), gain=0.75)
                    if s in (4, 12):
                        mix.add(tm, snare(rng), gain=0.55, send=0.15)
                    if s in (2, 3, 10, 11, 14):
                        mix.add(tm, tom(210), pan=0.25, gain=0.45)
                    mix.add(tm, hat(rng), pan=0.4, gain=0.6)
                elif dm == "four":
                    if s % 4 == 0:
                        mix.add(tm, kick(), gain=0.95)
                    if s in (4, 12):
                        mix.add(tm, snare(rng), gain=0.55, send=0.2)
                    if s % 4 == 2:
                        mix.add(tm, hat(rng, 0.12, 0.35), pan=0.3, gain=1.0)
                    elif s % 2 == 1:
                        mix.add(tm, hat(rng, 0.04, 0.12), pan=-0.3, gain=1.0)
                elif dm == "pop":
                    if s in (0, 7, 8):
                        mix.add(tm, kick(), gain=0.8)
                    if s in (4, 12):
                        mix.add(tm, snare(rng), gain=0.6, send=0.25)
                    if s % 2 == 0:
                        mix.add(tm, hat(rng), pan=0.3, gain=0.8)
                elif dm == "lofi":
                    if s in (0, 10):
                        mix.add(tm, kick(), gain=0.7)
                    if s in (4, 12):
                        mix.add(tm, snare(rng) * 0.7, gain=0.55, send=0.2)
                    if s % 2 == 0:
                        mix.add(tm, hat(rng, 0.05, 0.2), pan=0.3, gain=0.8)

    # textures
    t = np.arange(N) / SR
    tex = cfg.get("texture")
    if tex == "tape":
        n = rng.standard_normal(N) * 0.004
        mix.L += n
        mix.R += np.roll(n, 77)
    elif tex == "vinyl":
        crack = (rng.random(N) > 0.9996) * rng.standard_normal(N) * 0.08
        mix.L += crack + rng.standard_normal(N) * 0.0025
        mix.R += np.roll(crack, 31) + rng.standard_normal(N) * 0.0025
    elif tex == "rain":
        n = np.convolve(rng.standard_normal(N), np.ones(4) / 4, mode="same") * 0.012
        mix.L += n
        mix.R += np.roll(n, 211)
    elif tex == "water":
        n = np.convolve(rng.standard_normal(N), np.ones(40) / 40, mode="same") * 0.07
        n *= 0.6 + 0.4 * np.sin(2 * np.pi * 0.17 * t)
        mix.L += n
        mix.R += np.roll(n, 500)

    wl, wr = reverb(rng, mix.sL, mix.sR, cfg.get("reverb", 2.0))
    L = mix.L * 0.9 + wl
    R = mix.R * 0.9 + wr

    # master: soft-clip, normalize, fades
    out = np.stack([L, R], axis=1)
    out = np.tanh(out * 1.0)
    out /= max(np.max(np.abs(out)), 1e-6)
    out *= 0.7
    fi = int(SR * 0.04)
    fo = int(SR * 1.2)
    out[:fi] *= np.linspace(0, 1, fi)[:, None]
    out[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return (out * 32767).astype(np.int16)


MP = [0, 3, 5, 7, 10]  # minor pentatonic
MJ = [0, 2, 4, 7, 9]  # major pentatonic

TRACKS = {
    "romvong": dict(bpm=105, root=57, scale=MP, chords=[(0, "m"), (-4, "M"), (3, "M"), (-2, "M")], rhythms=(0, 3),
                    melody="roneat", mel_lo=5, mel_hi=11, mel_start=5, chord_mode="pad", pad_gain=0.8,
                    bass="root", drums="romvong", drums_from=1, echo=True, reverb=1.6),
    "wedding": dict(bpm=112, root=55, scale=MJ, chords=[(0, "M"), (5, "M"), (7, "M"), (0, "M")], rhythms=(1, 0),
                    melody="roneat", mel_lo=5, mel_hi=12, mel_start=5, chord_mode="strum", bass="root",
                    drums="festive", drums_from=1, echo=True, reverb=1.4),
    "kantrum": dict(bpm=124, root=57, scale=MP, chords=[(0, "m"), (-4, "M"), (3, "M"), (-2, "M")], rhythms=(1, 3),
                    melody="saw", mel_lo=5, mel_hi=11, mel_start=5, chord_mode="pad", pad_gain=0.7, bass="off",
                    drums="four", drums_from=1, echo=True, sparkle=True),
    "songkran": dict(bpm=128, root=60, scale=MJ, chords=[(0, "M"), (7, "M"), (9, "m"), (5, "M")], rhythms=(3, 1),
                     melody="saw", mel_lo=5, mel_hi=12, mel_start=5, chord_mode="pad", pad_gain=0.6, bass="off",
                     drums="four", drums_from=0, echo=True, sparkle=True),
    "nightdrive": dict(bpm=110, root=52, scale=MP, chords=[(0, "m"), (-4, "M"), (3, "M"), (-2, "M")], rhythms=(2, 1),
                       melody="saw", mel_lo=5, mel_hi=11, mel_start=5, chord_mode="pad", pad_gain=1.0, bass="long",
                       drums="pop", drums_from=1, echo=True, reverb=2.6, mel_gain=0.9),
    "pop": dict(bpm=92, root=60, scale=MJ, chords=[(0, "M"), (7, "M"), (9, "m"), (5, "M")], rhythms=(2, 0),
                melody="piano", mel_lo=5, mel_hi=11, mel_start=5, chord_mode="pad", pad_gain=0.9, bass="long",
                drums="pop", drums_from=2, reverb=2.2),
    "sunset": dict(bpm=100, root=62, scale=MJ, chords=[(0, "M"), (7, "M"), (9, "m"), (5, "M")], rhythms=(0, 1),
                   melody="pluck", mel_lo=5, mel_hi=12, mel_start=5, chord_mode="piano_arp", bass="root",
                   drums="pop", drums_from=1, echo=True, reverb=1.8),
    "mekong": dict(bpm=85, root=55, scale=MJ, chords=[(0, "M"), (9, "m"), (5, "M"), (7, "M")], rhythms=(3, 2),
                   melody="pluck", mel_lo=5, mel_hi=11, mel_start=5, mel_from=1, chord_mode="pluck_arp",
                   bass="long", drums="lofi", drums_from=2, texture="tape", reverb=1.8),
    "rainy": dict(bpm=70, root=57, scale=MP, chords=[(0, "m7"), (-4, "M7"), (3, "M7"), (-2, "M")], rhythms=(2, 3),
                  melody="piano", mel_lo=5, mel_hi=11, mel_start=5, chord_mode="piano_arp", pad_bed=True,
                  pad_gain=0.5, bass="long", texture="rain", reverb=2.8),
    "lofi": dict(bpm=78, root=53, scale=MP, chords=[(0, "m7"), (-4, "M7"), (3, "M7"), (-2, "M")], rhythms=(3, 1),
                 melody="piano", mel_lo=5, mel_hi=11, mel_start=5, mel_from=1, chord_mode="piano_arp",
                 bass="long", drums="lofi", drums_from=0, swing=0.28, texture="vinyl", reverb=1.6),
    "sunrise": dict(bpm=72, root=60, scale=MJ, chords=[(0, "M7"), (-3, "m7"), (-7, "M7"), (-5, "M")], rhythms=(2, 0),
                    melody="bell", mel_lo=5, mel_hi=12, mel_start=5, mel_from=1, chord_mode="pad", pad_gain=1.1,
                    bass="long", sparkle=True, reverb=3.2),
    "tonle": dict(bpm=64, root=55, scale=MJ, chords=[(0, "M7"), (-3, "m7"), (5, "M7"), (7, "M")], rhythms=(1, 2),
                  melody="pluck", mel_lo=5, mel_hi=11, mel_start=6, mel_from=1, chord_mode="pad", pad_gain=1.1,
                  bass="long", sparkle=True, texture="water", reverb=3.0, echo=True),
}


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for i, (name, cfg) in enumerate(TRACKS.items()):
        pcm = render(cfg, seed=1000 + i)
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            path = tmp.name
        with wave.open(path, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        dest = os.path.join(OUT_DIR, f"{name}.mp3")
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-codec:a", "libmp3lame", "-b:a", "160k",
             "-map_metadata", "-1", dest],
            check=True,
        )
        os.unlink(path)
        print(f"{name}: {os.path.getsize(dest) // 1024} KB")


if __name__ == "__main__":
    main()
