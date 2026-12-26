# -*- coding: utf-8 -*-
"""
Оригинальные инструментальные темы для v7 игры «WELOVEGAMES: Квартирный вопрос».
Синтез на numpy (без внешних сэмплов), экспорт в mp3 через ffmpeg из imageio-ffmpeg.

Запуск:  python tools/music/gen_music.py [title|stream|retro ...]
Файлы:   public/assets/music/{title,stream,retro}.mp3
"""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

SR = 44100
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.join(ROOT, "public", "assets", "music")


def midi(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def tarr(dur: float) -> np.ndarray:
    return np.arange(max(1, int(round(dur * SR))), dtype=np.float64) / SR


# ---------- Инструменты ----------

def pluck(freq: float, dur: float, decay: float = 0.35, bright: float = 0.5) -> np.ndarray:
    t = tarr(dur)
    env = (1.0 - np.exp(-t / 0.004)) * np.exp(-t / decay)
    w = (
        np.sin(2 * np.pi * freq * t)
        + bright * 0.45 * np.sin(4 * np.pi * freq * t) * np.exp(-t / (decay * 1.1))
        + bright * 0.2 * np.sin(6 * np.pi * freq * t) * np.exp(-t / (decay * 1.8))
    )
    tail = np.clip((dur - t) / 0.035, 0.0, 1.0)
    return w * env * tail


def pad(freq: float, dur: float, attack: float = 0.5, release: float = 0.7) -> np.ndarray:
    t = tarr(dur)
    env = np.clip(t / attack, 0.0, 1.0) * np.clip((dur - t) / release, 0.0, 1.0)
    env = env * env * (3.0 - 2.0 * env)
    w = np.zeros_like(t)
    for det, amp in ((-0.004, 0.5), (0.0, 0.7), (0.004, 0.5)):
        w += amp * np.sin(2 * np.pi * freq * (1.0 + det) * t + det * 900.0)
    w += 0.12 * np.sin(4 * np.pi * freq * t)
    return w * env


def bell(freq: float, dur: float = 1.9, decay: float = 0.75) -> np.ndarray:
    t = tarr(dur)
    parts = ((1.0, 1.0, 1.0), (2.0, 0.32, 0.62), (2.76, 0.26, 0.46), (5.4, 0.12, 0.25), (8.93, 0.05, 0.14))
    w = np.zeros_like(t)
    for ratio, amp, d in parts:
        if freq * ratio > SR * 0.45:
            continue
        w += amp * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-t / (decay * d) * 2.2)
    env = (1.0 - np.exp(-t / 0.002)) * np.clip((dur - t) / 0.05, 0.0, 1.0)
    return w * env


def pulse(freq: float, dur: float, duty: float = 0.25, decay: float | None = None, vib: float = 0.0) -> np.ndarray:
    t = tarr(dur)
    w = np.zeros_like(t)
    k_max = int(min(36, (SR * 0.42) // freq))
    for k in range(1, k_max + 1):
        coeff = np.sin(np.pi * k * duty) / k
        if abs(coeff) < 1e-4:
            continue
        phase = 2 * np.pi * k * freq * t
        if vib and k == 1:
            phase = phase + vib * np.sin(2 * np.pi * 5.4 * t) * np.clip(t / 0.18, 0.0, 1.0)
        w += coeff * np.sin(phase)
    w *= 4.0 / np.pi
    env = (1.0 - np.exp(-t / 0.003))
    if decay is not None:
        env *= np.exp(-t / decay)
    tail = np.clip((dur - t) / 0.012, 0.0, 1.0)
    return w * env * tail


def tri_bass(freq: float, dur: float, decay: float | None = None) -> np.ndarray:
    t = tarr(dur)
    w = (2.0 / np.pi) * np.arcsin(np.sin(2 * np.pi * freq * t))
    w = 0.8 * w + 0.35 * np.sin(2 * np.pi * freq * t)
    env = (1.0 - np.exp(-t / 0.006))
    if decay is not None:
        env *= np.exp(-t / decay)
    tail = np.clip((dur - t) / 0.02, 0.0, 1.0)
    return w * env * tail


def sub(freq: float, dur: float) -> np.ndarray:
    t = tarr(dur)
    env = (1.0 - np.exp(-t / 0.015)) * np.clip((dur - t) / 0.08, 0.0, 1.0)
    return np.sin(2 * np.pi * freq * t) * env


def kick(dur: float = 0.3, punch: float = 1.0) -> np.ndarray:
    t = tarr(dur)
    f = 46.0 + 110.0 * np.exp(-t / 0.028)
    phase = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(phase) * np.exp(-t / 0.14)
    click = np.exp(-t / 0.0035) * np.sin(2 * np.pi * 1100 * t) * 0.18
    return (body + click) * punch * np.clip((dur - t) / 0.03, 0.0, 1.0)


def snare(rng: np.random.Generator, dur: float = 0.22) -> np.ndarray:
    t = tarr(dur)
    n = rng.standard_normal(len(t))
    n = np.diff(n, prepend=0.0) * 0.5 + 0.5 * n
    body = np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.055) * 0.5
    return (n * np.exp(-t / 0.07) * 0.8 + body) * np.clip((dur - t) / 0.02, 0.0, 1.0)


def hat(rng: np.random.Generator, dur: float = 0.08, decay: float = 0.022) -> np.ndarray:
    t = tarr(dur)
    n = rng.standard_normal(len(t))
    n = np.diff(n, prepend=0.0)
    n = np.diff(n, prepend=0.0)
    return n * np.exp(-t / decay) * np.clip((dur - t) / 0.01, 0.0, 1.0)


def sleigh(rng: np.random.Generator, dur: float = 0.14) -> np.ndarray:
    t = tarr(dur)
    n = rng.standard_normal(len(t))
    n = np.diff(n, prepend=0.0)
    tinkle = np.sin(2 * np.pi * 5200 * t) * 0.35 + np.sin(2 * np.pi * 6800 * t) * 0.2
    return (n * 0.6 + tinkle) * np.exp(-t / 0.028) * np.clip((dur - t) / 0.02, 0.0, 1.0)


# ---------- Микс и эффекты ----------

class Mix:
    def __init__(self, seconds: float):
        self.n = int(round(seconds * SR))
        self.L = np.zeros(self.n, dtype=np.float64)
        self.R = np.zeros(self.n, dtype=np.float64)

    def add(self, sig: np.ndarray, start: float, gain: float = 1.0, pan: float = 0.0) -> None:
        if len(sig) == 0 or gain == 0.0:
            return
        angle = (np.clip(pan, -1.0, 1.0) + 1.0) * np.pi / 4.0
        gl, gr = float(np.cos(angle)), float(np.sin(angle))
        i0 = int(round(start * SR)) % self.n
        idx = (i0 + np.arange(len(sig))) % self.n
        self.L[idx] += sig * gain * gl * 1.41421356
        self.R[idx] += sig * gain * gr * 1.41421356

    def add_stereo(self, sl: np.ndarray, sr_: np.ndarray, start: float, gain: float = 1.0) -> None:
        n = min(len(sl), self.n)
        i0 = int(round(start * SR)) % self.n
        idx = (i0 + np.arange(n)) % self.n
        self.L[idx] += sl[:n] * gain
        self.R[idx] += sr_[:n] * gain

    def space(self, taps: list[tuple[float, float, float]], wet: float = 0.32) -> None:
        """Круговые многократные отражения: хвост зацикливается без стыка."""
        src_l, src_r = self.L.copy(), self.R.copy()
        acc_l = np.zeros(self.n)
        acc_r = np.zeros(self.n)
        for delay, gain, pan in taps:
            sh = int(round(delay * SR)) % self.n
            angle = (pan + 1.0) * np.pi / 4.0
            gl, gr = float(np.cos(angle)), float(np.sin(angle))
            acc_l += gain * (np.roll(src_l, sh) * gl + np.roll(src_r, sh) * 0.35)
            acc_r += gain * (np.roll(src_r, sh) * gr + np.roll(src_l, sh) * 0.35)
        self.L += acc_l * wet
        self.R += acc_r * wet

    def periodic_noise(self, seed: int, level: float, tilt: float = 0.0) -> None:
        """Периодический шум (для «воздуха» и шороха кассеты), бесшовный на стыке петли."""
        rng = np.random.default_rng(seed)
        freqs = np.fft.rfftfreq(self.n, 1.0 / SR)
        spec = rng.standard_normal(len(freqs)) + 1j * rng.standard_normal(len(freqs))
        spec[freqs < 25] = 0
        if tilt != 0.0:
            spec *= np.power(np.maximum(freqs, 30.0) / 1000.0, tilt)
        sig = np.fft.irfft(spec, n=self.n)
        sig /= max(1e-9, np.sqrt(np.mean(sig * sig)))
        self.L += sig * level
        self.R += np.roll(sig, 137) * level

    def render(self, peak: float = 0.88) -> tuple[np.ndarray, np.ndarray]:
        l = self.L * 0.5
        r = self.R * 0.5
        # мягкая сатурация бережёт от клиппинга и добавляет «ламповости»
        l = np.tanh(l * 1.15) / np.tanh(1.15)
        r = np.tanh(r * 1.15) / np.tanh(1.15)
        m = max(1e-9, float(np.max(np.abs(np.concatenate([l, r])))))
        l *= peak / m
        r *= peak / m
        return l, r


def write_mp3(l: np.ndarray, r: np.ndarray, name: str, title: str) -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    stereo = np.empty(len(l) * 2, dtype=np.int16)
    stereo[0::2] = np.clip(l * 32767.0, -32768, 32767).astype(np.int16)
    stereo[1::2] = np.clip(r * 32767.0, -32768, 32767).astype(np.int16)
    fd, wav_path = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    try:
        with wave.open(wav_path, "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(stereo.tobytes())
        try:
            import imageio_ffmpeg

            ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
        except Exception:
            ffmpeg = "ffmpeg"
        out_path = os.path.join(OUT_DIR, f"{name}.mp3")
        cmd = [
            ffmpeg,
            "-y",
            "-loglevel",
            "error",
            "-i",
            wav_path,
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "160k",
            "-ar",
            str(SR),
            "-metadata",
            f"title={title}",
            "-metadata",
            "artist=Original soundtrack for WLG Quest (not a channel track)",
            out_path,
        ]
        subprocess.run(cmd, check=True)
        size_kb = os.path.getsize(out_path) / 1024
        print(f"{name}.mp3: {len(l) / SR:.1f} s, {size_kb:.0f} KB")
    finally:
        try:
            os.remove(wav_path)
        except OSError:
            pass


# ---------- Трек 1: титульная тема «Квартирный вопрос» ----------

def track_title() -> tuple[np.ndarray, np.ndarray]:
    bpm = 84.0
    beat = 60.0 / bpm
    bars = 16
    total = bars * 4 * beat
    mix = Mix(total)

    chords = [
        (57, 60, 64, 69),  # Am
        (53, 57, 60, 65),  # F
        (48, 52, 55, 60),  # C
        (55, 59, 62, 67),  # G
    ]
    basses = [45, 41, 36, 43]
    # тёплые пэды и арпеджио по восьмым
    arp_order = [0, 1, 2, 3, 2, 1, 2, 3]
    for bar in range(bars):
        ch = chords[(bar // 4) % 4]
        root = basses[(bar // 4) % 4]
        t0 = bar * 4 * beat
        for i, m in enumerate(ch):
            sig = pad(midi(m), 4 * beat + 0.35, attack=0.55, release=0.9)
            mix.add(sig, t0, gain=0.052 if i < 3 else 0.036, pan=(-0.45 + i * 0.3))
        # бас: половинные ноты
        for half in range(2):
            f = midi(root if half == 0 else root + 7)
            mix.add(sub(f, 2 * beat * 0.96), t0 + half * 2 * beat, gain=0.16)
            mix.add(tri_bass(f, 2 * beat * 0.92, decay=1.1), t0 + half * 2 * beat, gain=0.075)
        # арпеджио
        for k in range(8):
            m = ch[arp_order[k]] + 12
            sig = pluck(midi(m), beat * 0.9, decay=0.28, bright=0.4)
            mix.add(sig, t0 + k * beat * 0.5, gain=0.085, pan=0.32 if k % 2 else -0.32)
        # редкая мягкая бочка на сильную долю
        mix.add(kick(0.32, punch=0.8), t0, gain=0.085)
        # лёгкий «вдох» шейкера на 4-й доле
        mix.add(hat(np.random.default_rng(100 + bar), 0.09, 0.03), t0 + 3.5 * beat, gain=0.018, pan=0.3)

    # мелодия: 4 фразы по 4 такта
    phrases = [
        # Am
        [(0, 76, 1.5), (1.5, 74, 0.5), (2, 72, 1), (3, 69, 1), (4, 72, 1), (5, 74, 1), (6, 76, 2),
         (8, 79, 1.5), (9.5, 76, 0.5), (10, 74, 1), (11, 72, 1), (12, 69, 2), (14, 71, 1), (15, 72, 1)],
        # F
        [(0, 72, 1), (1, 76, 1), (2, 81, 2), (4, 79, 1.5), (5.5, 77, 0.5), (6, 76, 1), (7, 72, 1),
         (8, 74, 1), (9, 77, 1), (10, 81, 1), (11, 79, 1), (12, 77, 2), (14, 76, 1), (15, 72, 1)],
        # C
        [(0, 76, 1), (1, 79, 1), (2, 84, 2), (4, 83, 1), (5, 79, 1), (6, 76, 1), (7, 79, 1),
         (8, 81, 1.5), (9.5, 79, 0.5), (10, 76, 1), (11, 74, 1), (12, 72, 2), (14, 74, 1), (15, 76, 1)],
        # G
        [(0, 74, 1), (1, 79, 1), (2, 83, 2), (4, 81, 1.5), (5.5, 79, 0.5), (6, 74, 1), (7, 71, 1),
         (8, 74, 1), (9, 76, 1), (10, 79, 1), (11, 83, 1), (12, 81, 1), (13, 79, 1), (14, 76, 1), (15, 74, 1)],
    ]
    for pi, events in enumerate(phrases):
        for start, m, dur in events:
            t0 = (pi * 16 + start) * beat
            mix.add(pluck(midi(m), dur * beat * 1.02, decay=0.55 + dur * 0.25, bright=0.75), t0, gain=0.15, pan=-0.08)
            mix.add(bell(midi(m + 12), dur * beat * 1.6 + 0.8, decay=0.5), t0, gain=0.022, pan=0.2)

    mix.space(
        [
            (0.037, 0.36, -0.5),
            (0.053, 0.28, 0.55),
            (0.079, 0.22, -0.3),
            (0.113, 0.16, 0.35),
            (0.173, 0.11, -0.2),
            (0.251, 0.07, 0.25),
        ],
        wet=0.42,
    )
    mix.periodic_noise(11, 0.0035, tilt=-0.25)
    return mix.render()


# ---------- Трек 2: «Гирлянда на проводе» (Новогодняя стримхата) ----------

def track_stream() -> tuple[np.ndarray, np.ndarray]:
    bpm = 96.0
    beat = 60.0 / bpm
    bars = 16
    total = bars * 4 * beat
    mix = Mix(total)
    rng = np.random.default_rng(2025)

    chords = [
        (48, 52, 55, 60, 64),  # C
        (45, 48, 52, 57, 60),  # Am
        (41, 45, 48, 53, 57),  # F
        (43, 47, 50, 55, 59),  # G
    ]
    basses = [36, 33, 29, 31]
    phrases_lead = [
        [(0, 76, 1), (1, 79, 1), (2, 84, 2), (4, 83, 1), (5, 81, 1), (6, 79, 1), (7, 76, 1),
         (8, 74, 1), (9, 76, 1), (10, 79, 2), (12, 76, 1), (13, 74, 1), (14, 72, 2), (16, 76, 1), (17, 79, 1), (18, 84, 2), (20, 83, 1), (21, 79, 1), (22, 76, 2), (24, 74, 1), (25, 76, 1), (26, 79, 1), (27, 81, 1), (28, 79, 2), (30, 76, 1), (31, 74, 1)],
        # Am
        [(0, 72, 1), (1, 76, 1), (2, 81, 2), (4, 79, 1), (5, 76, 1), (6, 72, 2), (8, 74, 1), (9, 76, 1), (10, 81, 1), (11, 79, 1), (12, 76, 2), (14, 72, 2), (16, 76, 1), (17, 81, 1), (18, 84, 2), (20, 83, 1), (21, 81, 1), (22, 79, 1), (23, 76, 1), (24, 72, 2), (26, 74, 1), (27, 76, 1), (28, 79, 1), (29, 81, 1), (30, 76, 2)],
        # F
        [(0, 77, 1), (1, 81, 1), (2, 84, 2), (4, 81, 1), (5, 79, 1), (6, 77, 2), (8, 76, 1), (9, 77, 1), (10, 81, 1), (11, 84, 1), (12, 81, 2), (14, 77, 2), (16, 77, 1), (17, 81, 1), (18, 84, 1), (19, 86, 1), (20, 84, 1), (21, 81, 1), (22, 79, 1), (23, 77, 1), (24, 76, 1), (25, 77, 1), (26, 81, 2), (28, 79, 1), (29, 77, 1), (30, 76, 2)],
        # G
        [(0, 79, 1), (1, 83, 1), (2, 86, 2), (4, 84, 1), (5, 83, 1), (6, 79, 2), (8, 74, 1), (9, 79, 1), (10, 83, 1), (11, 86, 1), (12, 84, 2), (14, 79, 2), (16, 79, 1), (17, 83, 1), (18, 86, 1), (19, 88, 1), (20, 86, 1), (21, 84, 1), (22, 83, 1), (23, 79, 1), (24, 74, 1), (25, 76, 1), (26, 79, 1), (27, 83, 1), (28, 81, 2), (30, 79, 1), (31, 74, 1)],
    ]

    for bar in range(bars):
        phrase = (bar // 4) % 4
        ch = chords[phrase]
        root = basses[phrase]
        t0 = bar * 4 * beat
        for i, m in enumerate(ch):
            mix.add(pad(midi(m), 4 * beat + 0.3, attack=0.35, release=0.65), t0, gain=0.045 if i < 2 else 0.034, pan=(-0.4 + i * 0.2))
        # бас: бодрый вальс-бас (сильная доля + слабая)
        for b, m in ((0, root), (1, root + 7), (2, root), (3, root + 7)):
            mix.add(tri_bass(midi(m), beat * 0.9, decay=0.65), t0 + b * beat, gain=0.1)
            mix.add(sub(midi(m), beat * 0.85), t0 + b * beat, gain=0.09)
        # бубенцы на слабые доли и «и-раз-и-два»
        for k in range(8):
            if k % 2 == 1 or k in (2, 6):
                mix.add(sleigh(rng), t0 + k * beat * 0.5, gain=0.045 if k % 2 else 0.03, pan=0.38 if k % 4 == 1 else -0.38)
        # колокольчиковое арпеджио
        for k in range(8):
            m = ch[(k * 2) % len(ch)] + 24
            mix.add(bell(midi(m), beat * 1.3 + 0.3, decay=0.42), t0 + k * beat * 0.5, gain=0.034, pan=-0.3 if k % 2 else 0.3)
        # мягкая ритм-секция
        mix.add(kick(0.26, punch=0.7), t0, gain=0.075)
        mix.add(kick(0.22, punch=0.5), t0 + 2 * beat, gain=0.045)
        mix.add(hat(rng, 0.07, 0.02), t0 + beat, gain=0.018, pan=0.25)
        mix.add(hat(rng, 0.07, 0.02), t0 + 3 * beat, gain=0.018, pan=-0.25)

    for pi, events in enumerate(phrases_lead):
        for start, m, beatdur in events:
            t0 = (pi * 16 + start) * beat
            sig = bell(midi(m), beatdur * beat * 1.15 + 0.7, decay=0.55)
            mix.add(sig, t0, gain=0.125, pan=0.06)
            mix.add(pluck(midi(m), beatdur * beat * 0.95, decay=0.3, bright=0.3), t0, gain=0.07, pan=-0.06)

    mix.space(
        [
            (0.031, 0.34, 0.5),
            (0.047, 0.26, -0.55),
            (0.071, 0.2, 0.3),
            (0.101, 0.14, -0.4),
            (0.149, 0.1, 0.2),
            (0.227, 0.06, -0.2),
        ],
        wet=0.36,
    )
    mix.periodic_noise(22, 0.003, tilt=-0.2)
    return mix.render()


# ---------- Трек 3: «Кассета в перемотке» (ретро-министримхата) ----------

def track_retro() -> tuple[np.ndarray, np.ndarray]:
    bpm = 118.0
    beat = 60.0 / bpm
    bars = 16
    total = bars * 4 * beat
    mix = Mix(total)
    rng = np.random.default_rng(1996)

    # Am | F | C | G — по такту, два прохода
    roots = [45, 41, 48, 43]
    chord_tones = [
        (57, 60, 64),  # Am
        (53, 57, 60),  # F
        (48, 52, 55),  # C
        (55, 59, 62),  # G
    ]
    # A-секция (такты 1–8) и B-секция (такты 9–16), по 8 восьмых на такт
    melody_a = [
        [76, 69, 72, 76, 74, 72, 71, 72],
        [77, 81, 79, 77, 76, 72, 69, 72],
        [76, 79, 84, 83, 79, 76, 74, 76],
        [74, 79, 83, 81, 79, 78, 74, 71],
        [76, 69, 72, 76, 74, 72, 71, 72],
        [77, 81, 79, 77, 76, 72, 69, 72],
        [76, 79, 84, 88, 86, 84, 83, 84],
        [86, 83, 79, 74, 79, 83, 86, 83],
    ]
    melody_b = [
        [81, 84, 88, 84, 81, 84, 88, 84],
        [77, 81, 84, 89, 88, 84, 81, 84],
        [76, 79, 84, 88, 86, 84, 79, 76],
        [74, 79, 83, 86, 84, 83, 79, 74],
        [81, 88, 84, 81, 88, 84, 81, 85],
        [89, 88, 84, 81, 77, 81, 84, 89],
        [88, 86, 84, 79, 76, 79, 84, 88],
        [86, 83, 79, 74, 71, 74, 79, 83],
    ]
    melody = melody_a + melody_b

    for bar in range(bars):
        t0 = bar * 4 * beat
        ci = bar % 4
        root = roots[ci]
        tones = chord_tones[ci]
        # бас: триольный/восьмой «треугольник» с октавой
        for k in range(8):
            m = root + (12 if k in (3, 7) else 0)
            mix.add(tri_bass(midi(m), beat * 0.44, decay=0.28), t0 + k * beat * 0.5, gain=0.16)
        # арпеджио 16-ми (тихий pulse 12.5%)
        for k in range(16):
            m = tones[k % 3] + 12 + (12 if k % 8 in (2, 6) else 0)
            if k % 4 == 3:
                continue
            mix.add(pulse(midi(m), beat * 0.23, duty=0.125, decay=0.11), t0 + k * beat * 0.25, gain=0.034, pan=0.25 if k % 2 else -0.25)
        # ударные
        mix.add(kick(0.2, punch=0.95), t0, gain=0.16)
        mix.add(kick(0.18, punch=0.75), t0 + 2 * beat, gain=0.12)
        if bar % 2 == 1:
            mix.add(kick(0.16, punch=0.6), t0 + 3.5 * beat, gain=0.08)
        mix.add(snare(rng, 0.19), t0 + beat, gain=0.1, pan=-0.05)
        mix.add(snare(rng, 0.19), t0 + 3 * beat, gain=0.1, pan=-0.05)
        for k in range(8):
            mix.add(hat(rng, 0.045, 0.014), t0 + k * beat * 0.5, gain=0.04 if k % 2 else 0.025, pan=0.18)
        # аккордовая подложка (мягкий square)
        for m in tones:
            mix.add(pulse(midi(m), 4 * beat * 0.98, duty=0.5, decay=1.8), t0, gain=0.018, pan=-0.15)

    # лид: pulse 25% с лёгким вибрато
    for bar in range(bars):
        t0 = bar * 4 * beat
        notes = melody[bar]
        for k, m in enumerate(notes):
            dur = beat * 0.5 * (0.97 if k < len(notes) - 1 else 1.9)
            sig = pulse(midi(m), dur, duty=0.25, decay=0.42 if k < len(notes) - 1 else 0.7, vib=0.11)
            mix.add(sig, t0 + k * beat * 0.5, gain=0.072, pan=0.04)
            # тихая октавная поддержка на сильных долях
            if k % 4 == 0:
                mix.add(pulse(midi(m - 12), dur * 0.9, duty=0.5, decay=0.3), t0 + k * beat * 0.5, gain=0.026, pan=-0.08)

    mix.space(
        [
            (0.023, 0.32, -0.5),
            (0.037, 0.24, 0.6),
            (0.059, 0.18, 0.25),
            (0.089, 0.12, -0.35),
            (0.131, 0.07, 0.3),
        ],
        wet=0.24,
    )
    mix.periodic_noise(33, 0.006, tilt=-0.05)
    return mix.render()


TRACKS = {
    "title": (track_title, "Квартирный вопрос (оригинальная тема для игры)"),
    "stream": (track_stream, "Гирлянда на проводе (оригинальная тема для игры)"),
    "retro": (track_retro, "Кассета в перемотке (оригинальная тема для игры)"),
}


def main(argv: list[str]) -> None:
    names = argv or list(TRACKS.keys())
    for name in names:
        fn, title = TRACKS[name]
        l, r = fn()
        write_mp3(l, r, name, title)


if __name__ == "__main__":
    main(sys.argv[1:])
