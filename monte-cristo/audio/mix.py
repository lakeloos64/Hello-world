#!/usr/bin/env python3
"""Mix the film soundtrack: narration and dialogue, music (ducked under speech),
sound effects and ambiences.

Reads  build/timeline.json, build/sfx.json, build/music.wav, build/voice/*.wav
Writes build/final_audio.wav  (48 kHz stereo float) and prints a level report.

Run from the monte-cristo folder:
    /opt/mcv/bin/python audio/mix.py
"""
import json
import os
import sys
import time
import zlib

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy import signal

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "audio"))
import sfx as SFX  # noqa: E402

SR = 48000
NARR_LUFS = -16.0        # narrator line loudness
DIALOGUE_LUFS = -16.5    # character line loudness
MUSIC_LUFS = -23.0       # music bed loudness before ducking
MUSIC_DUCK_DB = -9.0     # music under speech
AMB_DUCK_DB = -3.5       # ambiences under speech
SFX_BUS_DB = -2.0        # overall trim for effects and ambiences
MASTER_LUFS = -16.0
CEILING_DB = -1.0

# dialogue room sound per scene (rt60 seconds, wet level); narrator stays dry
ROOMS = {
    "cave": (1.5, 0.22), "hall": (1.9, 0.16), "room": (0.6, 0.10), "open": (0.35, 0.04),
}
SCENE_ROOM = {
    "dungeon": "cave", "catacombs": "cave", "danglarsCell": "cave", "treasure": "cave",
    "chamber": "hall", "court": "hall", "opera": "hall",
    "boatNight": "open", "duel": "open", "finale": "open", "islandNight": "open", "harbor": "open",
}
ESCAPE_ROOM = {"swap": "cave", "dark": "cave", "carry": "open", "throw": "open"}


def db2a(db):
    return 10.0 ** (db / 20.0)


def load_mono(path):
    x, sr = sf.read(os.path.join(ROOT, path), dtype="float64", always_2d=True)
    x = x.mean(1)
    if sr != SR:
        g = np.gcd(sr, SR)
        x = signal.resample_poly(x, SR // g, sr // g)
    return x


def loudness(meter, x):
    """Integrated loudness, falling back to RMS for very short clips."""
    try:
        v = meter.integrated_loudness(x)
        if np.isfinite(v):
            return v
    except ValueError:
        pass
    r = np.sqrt(np.mean(np.square(x))) + 1e-12
    return 20 * np.log10(r) - 0.7


def place(bus, x, t0, gain=1.0):
    i = int(round(t0 * SR))
    if i >= len(bus):
        return
    if i < 0:
        x = x[-i:]
        i = 0
    n = min(len(x), len(bus) - i)
    if x.ndim == 1:
        bus[i:i + n] += (x[:n] * gain)[:, None].astype(np.float32)
    else:
        bus[i:i + n] += (x[:n] * gain).astype(np.float32)


def speech_curve(tl, total_n, depth_db, attack=0.25, release=0.9, pre=0.25, post=0.45):
    """Gain curve (linear, per sample) that dips by depth_db while anyone speaks."""
    rate = 200  # control rate, Hz
    n = int(total_n / SR * rate) + 2
    active = np.zeros(n, bool)
    for sh in tl["shots"]:
        for ln in sh["lines"]:
            a = sh["start"] + ln["start"] - pre
            b = sh["start"] + ln["end"] + post
            active[max(0, int(a * rate)):min(n, int(b * rate) + 1)] = True
    target = np.where(active, depth_db, 0.0)
    g = np.zeros(n)
    cur = 0.0
    ka, kr = 1 - np.exp(-1 / (attack * rate)), 1 - np.exp(-1 / (release * rate))
    for i in range(n):
        k = ka if target[i] < cur else kr
        cur += (target[i] - cur) * k
        g[i] = cur
    t_ctl = np.arange(n) / rate
    t_aud = np.arange(total_n) / SR
    return db2a(np.interp(t_aud, t_ctl, g)).astype(np.float32)


def main():
    t_start = time.time()
    tl = json.load(open(os.path.join(ROOT, "build", "timeline.json")))
    sfx_ev = json.load(open(os.path.join(ROOT, "build", "sfx.json")))["events"]
    total = tl["duration"]
    total_n = int(round(total * SR))
    meter = pyln.Meter(SR)

    # ---------------------------------------------------------------- voices
    voice = np.zeros((total_n, 2), np.float32)
    hp_sos = signal.butter(2, 75.0, "high", fs=SR, output="sos")
    presence = None
    irs = {k: SFX.make_ir(rt, seed=7 + i) for i, (k, (rt, _)) in enumerate(ROOMS.items())}
    nlines = 0
    for sh in tl["shots"]:
        room = SCENE_ROOM.get(sh["scene"], "room")
        if sh["scene"] == "escape":
            room = ESCAPE_ROOM.get(sh["params"].get("phase"), "open")
        for ln in sh["lines"]:
            x = load_mono(ln["file"])
            x = signal.sosfilt(hp_sos, x)
            narr = ln["who"] == "N"
            target = NARR_LUFS if narr else DIALOGUE_LUFS
            g = db2a(target - loudness(meter, x) + (ln.get("vol") or 0.0))
            x = x * g
            if narr:
                y = np.stack([x, x], 1)
            else:
                rt, wet = ROOMS[room]
                y = SFX.reverb(x, irs[room], wet=wet, dry=1.0, tail=True)
            place(voice, y, sh["start"] + ln["start"])
            nlines += 1
    print(f"voices: {nlines} lines placed")

    # ---------------------------------------------------------------- music
    music, msr = sf.read(os.path.join(ROOT, "build", "music.wav"), dtype="float32", always_2d=True)
    assert msr == SR, msr
    if len(music) < total_n:
        music = np.concatenate([music, np.zeros((total_n - len(music), 2), np.float32)])
    music = music[:total_n]
    m_l = loudness(meter, music.astype(np.float64))
    music *= db2a(MUSIC_LUFS - m_l)
    duck = speech_curve(tl, total_n, MUSIC_DUCK_DB)
    music *= duck[:, None]
    print(f"music: measured {m_l:.1f} LUFS, set to {MUSIC_LUFS} LUFS, ducked {MUSIC_DUCK_DB} dB under speech")

    # ---------------------------------------------------------------- effects
    fx = np.zeros((total_n, 2), np.float32)
    amb = np.zeros((total_n, 2), np.float32)
    counts = {}
    for i, ev in enumerate(sfx_ev):
        name = ev["name"]
        seed = zlib.crc32(f"{ev['shot']}:{name}:{i}".encode()) & 0xFFFF
        dur = ev.get("dur")
        y = SFX.render(name, dur, seed=seed).astype(np.float64)
        gain = db2a(ev["gain"] + SFX_BUS_DB)
        place(amb if ev["amb"] else fx, y, ev["start"], gain)
        counts[name] = counts.get(name, 0) + 1
    amb *= speech_curve(tl, total_n, AMB_DUCK_DB, attack=0.4, release=1.2)[:, None]
    print(f"effects: {len(sfx_ev)} events, {len(counts)} distinct sounds")

    # ---------------------------------------------------------------- master
    mix = voice + music + fx + amb
    del music, fx, amb
    mix64 = mix.astype(np.float64)
    del mix
    pre_l = loudness(meter, mix64)
    mix64 *= db2a(MASTER_LUFS - pre_l)
    mix64 = SFX.limiter(mix64, thr_db=CEILING_DB, max_gr_db=14.0)
    # fade the very start and end
    fi, fo = int(0.05 * SR), int(2.0 * SR)
    mix64[:fi] *= np.linspace(0, 1, fi)[:, None]
    mix64[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
    post_l = loudness(meter, mix64)
    peak = 20 * np.log10(np.max(np.abs(mix64)) + 1e-12)
    out = os.path.join(ROOT, "build", "final_audio.wav")
    sf.write(out, mix64.astype(np.float32), SR, subtype="FLOAT")
    # speech-only loudness check
    v_l = loudness(meter, voice.astype(np.float64) * db2a(MASTER_LUFS - pre_l))
    print(f"master: {pre_l:.1f} -> {post_l:.1f} LUFS integrated, peak {peak:.2f} dBFS, speech bus {v_l:.1f} LUFS")
    print(f"wrote {out}  ({total:.1f} s)  in {time.time() - t_start:.0f} s")


if __name__ == "__main__":
    main()
