#!/usr/bin/env python3
"""
Procedural sound effects for the Count of Monte Cristo film.

Every sound is synthesised here from noise, oscillators, filters, envelopes and
synthetic impulse responses. No recorded audio is used.

API
    render(name, dur=None, seed=0) -> float32 ndarray, shape (N, 2), 48 kHz stereo
    NAMES: dict  name -> (kind 'amb' | 'shot', default_dur_seconds, description)

    Ambiences ('amb'): `dur` sets the exact length; 0.5 s fade in/out;
        RMS about -24 dBFS, peaks kept below -6 dBFS.
    One-shots ('shot'): natural length when dur is None, otherwise padded or
        trimmed (with a fade) to exactly `dur`; peak-normalised to -3 dBFS.
        pen_scratch, digging_shovel and clock_chime use `dur` to extend.

CLI (run from the monte-cristo folder)
    /opt/mcv/bin/python audio/sfx.py preview   # build/sfx_preview/<name>.wav + table
    /opt/mcv/bin/python audio/sfx.py check     # determinism, lengths, clicks, loops
"""
from __future__ import annotations

import os
import sys
import time
import zlib

import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d, minimum_filter1d

SR = 48000
TWO_PI = 2.0 * np.pi


# ============================================================================
# basics
# ============================================================================
def N(sec):
    return max(0, int(round(float(sec) * SR)))


def tvec(n):
    return np.arange(n) / SR


def db2a(db):
    return 10.0 ** (db / 20.0)


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)))) if x.size else 0.0


def norm_rms(x, target=1.0):
    r = rms(x)
    return x * (target / r) if r > 1e-12 else x


def norm_peak(x, target=1.0):
    p = float(np.max(np.abs(x))) if x.size else 0.0
    return x * (target / p) if p > 1e-12 else x


def _rng(name, seed):
    return np.random.default_rng([int(seed) & 0xFFFFFFFF, zlib.crc32(name.encode())])


# ---------------------------------------------------------------- noise
def white(rng, n):
    return rng.standard_normal(n)


def colored(rng, n, exponent, f_floor=20.0):
    """Noise with power spectrum ~ 1/f**exponent (flat below f_floor)."""
    if n < 8:
        return np.zeros(n)
    X = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1.0 / SR)
    X *= np.maximum(f, f_floor) ** (-exponent / 2.0)
    X[0] = 0.0
    y = np.fft.irfft(X, n)
    return y / (np.std(y) + 1e-12)


def pink(rng, n):
    return colored(rng, n, 1.0)


def brown(rng, n):
    return colored(rng, n, 2.0)


# ---------------------------------------------------------------- filters
def _cf(f):
    return float(min(max(f, 10.0), SR * 0.49))


def lp(x, fc, order=2):
    return signal.sosfilt(signal.butter(order, _cf(fc), "low", fs=SR, output="sos"), x, axis=0)


def hp(x, fc, order=2):
    return signal.sosfilt(signal.butter(order, _cf(fc), "high", fs=SR, output="sos"), x, axis=0)


def bp(x, lo, hi, order=2):
    lo, hi = _cf(lo), _cf(hi)
    hi = max(hi, lo * 1.05)
    return signal.sosfilt(signal.butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x, axis=0)


def reson(x, f, q):
    """Constant 0 dB peak band-pass resonator (RBJ)."""
    w0 = TWO_PI * _cf(f) / SR
    al = np.sin(w0) / (2.0 * q)
    b = np.array([al, 0.0, -al])
    a = np.array([1.0 + al, -2.0 * np.cos(w0), 1.0 - al])
    return signal.lfilter(b / a[0], a / a[0], x, axis=0)


def peq(x, f, q, gain_db):
    A = 10 ** (gain_db / 40.0)
    w0 = TWO_PI * _cf(f) / SR
    al = np.sin(w0) / (2.0 * q)
    c = np.cos(w0)
    b = np.array([1 + al * A, -2 * c, 1 - al * A])
    a = np.array([1 + al / A, -2 * c, 1 - al / A])
    return signal.lfilter(b / a[0], a / a[0], x, axis=0)


# ---------------------------------------------------------------- envelopes
def env_exp(n, tau, attack=0.001):
    e = np.exp(-tvec(n) / max(tau, 1e-5))
    na = min(N(attack), n)
    if na > 1:
        e[:na] *= np.sin(0.5 * np.pi * np.arange(na) / na) ** 2
    return e


def env_ar(n, attack, release):
    e = np.ones(n)
    a = min(N(attack), n)
    r = min(N(release), n)
    if a > 1:
        e[:a] = np.sin(0.5 * np.pi * np.arange(a) / a) ** 2
    if r > 1:
        e[n - r:] *= np.cos(0.5 * np.pi * np.arange(r) / r) ** 2
    return e


def bump(t, center, width):
    return np.exp(-0.5 * ((t - center) / width) ** 2)


class SRand:
    """Smooth random control signal: cosine-interpolated random points."""

    def __init__(self, rng, dur, rate, lo=0.0, hi=1.0):
        self.rate = float(rate)
        self.pts = rng.uniform(lo, hi, int(max(dur, 0.0) * rate) + 4)

    def __call__(self, t):
        pos = np.clip(np.asarray(t, dtype=float) * self.rate, 0.0, len(self.pts) - 2.0001)
        i = np.floor(pos).astype(int)
        w = 0.5 - 0.5 * np.cos(np.pi * (pos - i))
        return self.pts[i] * (1.0 - w) + self.pts[i + 1] * w


def _apply(y, w):
    return y * (w[:, None] if y.ndim == 2 else w)


def fade(y, fin=0.0, fout=0.0):
    n = len(y)
    a, b = min(N(fin), n), min(N(fout), n)
    if a > 1:
        w = np.ones(n)
        w[:a] = np.sin(0.5 * np.pi * np.arange(a) / a) ** 2
        y = _apply(y, w)
    if b > 1:
        w = np.ones(n)
        w[n - b:] = np.cos(0.5 * np.pi * np.arange(b) / b) ** 2
        y = _apply(y, w)
    return y


# ---------------------------------------------------------------- stereo / mixing
def pan2(m, pan=0.0):
    a = (np.clip(pan, -1.0, 1.0) + 1.0) * np.pi / 4.0
    return np.stack([m * np.cos(a), m * np.sin(a)], axis=1)


def st(m):
    return np.stack([m, m], axis=1) * 0.70710678


def to_stereo(y):
    return st(y) if y.ndim == 1 else y


def add(out, x, t0, gain=1.0, pan=None):
    """Mix mono/stereo x into stereo buffer `out` starting at t0 seconds."""
    i = N(t0) if t0 >= 0 else -N(-t0)
    if x.ndim == 1:
        x = pan2(x, 0.0 if pan is None else pan)
    elif pan is not None:
        a = (np.clip(pan, -1.0, 1.0) + 1.0) * np.pi / 4.0
        x = x * (np.array([np.cos(a), np.sin(a)]) * np.sqrt(2.0))
    if i < 0:
        x = x[-i:]
        i = 0
    m = min(len(x), len(out) - i)
    if m > 0:
        out[i:i + m] += gain * x[:m]
    return out


def addm(out, x, t0, gain=1.0):
    """Mix mono x into mono buffer `out` at t0 seconds."""
    i = N(t0)
    m = min(len(x), len(out) - i)
    if m > 0:
        out[i:i + m] += gain * x[:m]
    return out


# ---------------------------------------------------------------- spectral shaping
def shaped_noise(rng, n, gain_fn, nfft=2048, hop=512, chunk_s=30.0):
    """White noise whose short-time magnitude spectrum follows gain_fn(f[F,1], t[1,T]) -> (F,T).
    t is absolute time in seconds. Long signals are built in chunks joined by
    equal-power crossfades (independent noise, so level stays constant)."""
    out = np.zeros(n)
    if n == 0:
        return out
    ov = N(0.5)
    chunk = N(chunk_s)
    m = max(1, int(round(n / chunk)))
    bounds = [int(round(i * n / m)) for i in range(m + 1)]
    for i in range(m):
        s = bounds[i]
        e = n if i == m - 1 else min(n, bounds[i + 1] + ov)
        L = e - s
        x = rng.standard_normal(L)
        f, tt, Z = signal.stft(x, fs=SR, window="hann", nperseg=nfft, noverlap=nfft - hop)
        G = gain_fn(f[:, None], (s / SR + tt)[None, :])
        _, y = signal.istft(Z * G, fs=SR, window="hann", nperseg=nfft, noverlap=nfft - hop)
        y = y[:L]
        if len(y) < L:
            y = np.pad(y, (0, L - len(y)))
        w = np.ones(L)
        if i > 0:
            k = min(ov, L)
            w[:k] = np.sin(0.5 * np.pi * np.arange(k) / k)
        if i < m - 1:
            k = min(ov, L)
            w[L - k:] *= np.cos(0.5 * np.pi * np.arange(k) / k)
        out[s:e] += y * w
    return out


def _gauss_band(f, fc, oct_width):
    return np.exp(-0.5 * (np.log2(np.maximum(f, 20.0) / fc) / oct_width) ** 2)


def _tilt(f, f0=500.0, slope=0.5):
    """Spectral tilt for shaped white noise: slope 0.5 ~ pink above f0."""
    return (np.maximum(f, f0) / f0) ** (-slope)


def _lp2(f, fc):
    """Second-order (12 dB/oct) low-pass magnitude."""
    return 1.0 / np.sqrt(1.0 + (f / fc) ** 4)


# ---------------------------------------------------------------- reverb
_IR_CACHE = {}


def make_ir(rt60, seed=1, length=None, predelay=0.008, damp=0.5, er=8, er_span=0.05,
            er_gain=0.6, color_lp=9000.0, low_mult=1.15, width=1.0):
    """Synthetic stereo impulse response: band-wise exponentially decaying noise
    (highs decay faster), diffuse build-up, a few discrete early reflections."""
    key = (rt60, seed, length, predelay, damp, er, er_span, er_gain, color_lp, low_mult, width)
    if key in _IR_CACHE:
        return _IR_CACHE[key]
    rng = np.random.default_rng(1000 + seed)
    L = length if length else min(max(rt60 * 1.15, 0.3), 7.0)
    n = N(L)
    t = tvec(n)
    chans = []
    for _ in range(2):
        nz = rng.standard_normal(n)
        bands = [lp(nz, 300), bp(nz, 300, 2500), bp(nz, 2500, 7000), hp(nz, 7000)]
        rts = [rt60 * low_mult, rt60, rt60 * (1 - 0.45 * damp), rt60 * (1 - 0.75 * damp)]
        y = sum(b * np.exp(-6.9078 * t / max(r, 0.05)) for b, r in zip(bands, rts))
        y *= 1.0 - np.exp(-t / 0.012)
        for _k in range(er):
            d = rng.uniform(0.002, er_span)
            j = N(d)
            if j < n:
                y[j] += rng.choice([-1.0, 1.0]) * er_gain * np.exp(-d / er_span) * 25.0
        y = lp(y, color_lp)
        pd = N(predelay)
        y = np.concatenate([np.zeros(pd), y])[:n]
        chans.append(y)
    ir = np.stack(chans, 1)
    if width < 1.0:
        mid = ir.mean(1, keepdims=True)
        ir = mid + (ir - mid) * width
    ir /= np.sqrt(np.mean(np.sum(ir ** 2, axis=0)))
    _IR_CACHE[key] = ir
    return ir


def reverb(x, ir, wet=0.3, dry=1.0, tail=False):
    x = to_stereo(x)
    n = len(x)
    nout = n + len(ir) - 1 if tail else n
    out = np.zeros((nout, 2))
    out[:n] += dry * x
    for c in range(2):
        w = signal.oaconvolve(x[:, c], ir[:, c])[:nout]
        out[:len(w), c] += wet * w
    return out


# ---------------------------------------------------------------- dynamics
def limiter(y, thr_db=-6.5, max_gr_db=4.0):
    thr = db2a(thr_db)
    a = np.max(np.abs(y), axis=1)
    pk = float(a.max()) if a.size else 0.0
    if pk <= thr:
        return y
    need = 20 * np.log10(pk / thr)
    if need > max_gr_db:
        pre = db2a(-(need - max_gr_db))
        y = y * pre
        a = a * pre
    w = N(0.003)
    env = maximum_filter1d(a, size=2 * w + 1)
    g = np.minimum(1.0, thr / np.maximum(env, 1e-12))
    g = minimum_filter1d(g, size=2 * N(0.01) + 1)
    sos = signal.butter(1, 25.0, "low", fs=SR, output="sos")
    g = np.minimum(signal.sosfiltfilt(sos, g), 1.0)
    y = y * g[:, None]
    m = float(np.max(np.abs(y)))
    if m > thr:
        y = y * (thr / m)
    return y


# ============================================================================
# building blocks
# ============================================================================
def thump(dur, f_start, f_end, tau, glide=0.03, attack=0.001):
    n = N(dur)
    t = tvec(n)
    f = f_end + (f_start - f_end) * np.exp(-t / glide)
    return np.sin(TWO_PI * np.cumsum(f) / SR) * env_exp(n, tau, attack)


def modal(dur, freqs, taus, amps, rng=None, attack=0.0005, fmax=15000.0):
    n = N(dur)
    t = tvec(n)
    y = np.zeros(n)
    for f, ta, a in zip(freqs, taus, amps):
        if f >= fmax or f <= 0:
            continue
        ph = rng.uniform(0, TWO_PI) if rng is not None else 0.0
        y += a * np.exp(-t / ta) * np.sin(TWO_PI * f * t + ph)
    na = min(N(attack), n)
    if na > 1:
        y[:na] *= np.linspace(0.0, 1.0, na)
    return y


def burst(rng, dur, lo, hi, tau, attack=0.0003, order=2):
    n = N(dur)
    x = white(rng, n)
    if lo and hi:
        x = bp(x, lo, hi, order)
    elif hi:
        x = lp(x, hi, order)
    elif lo:
        x = hp(x, lo, order)
    return x * env_exp(n, tau, attack)


def metal(rng, f0, dur, ratios=(1, 2.756, 5.404, 8.933, 13.34), tau0=0.5, decay_pow=0.8,
          amp_pow=0.7, jitter=0.01, doublet=0.0):
    freqs, taus, amps = [], [], []
    for k, r in enumerate(ratios):
        f = f0 * r * (1 + rng.uniform(-jitter, jitter))
        ta = tau0 / (1 + k) ** decay_pow
        a = 1.0 / (1 + k) ** amp_pow
        freqs.append(f)
        taus.append(ta)
        amps.append(a)
        if doublet:
            freqs.append(f + doublet * rng.uniform(0.5, 1.5))
            taus.append(ta)
            amps.append(a * 0.6)
    return modal(dur, freqs, taus, amps, rng)


def impulses(rng, n, rate, dist="exp"):
    """Poisson impulse train (rate: events/s, scalar or per-sample array)."""
    p = np.asarray(rate, dtype=float) / SR
    hits = rng.random(n) < p
    k = int(hits.sum())
    x = np.zeros(n)
    if k:
        if dist == "pareto":
            a = np.minimum(rng.pareto(2.5, k) + 0.2, 8.0)
        else:
            a = rng.exponential(1.0, k)
        x[hits] = a * rng.choice([-1.0, 1.0], k)
    return x


def grains(rng, n, rate, kernel, dist="exp"):
    return signal.oaconvolve(impulses(rng, n, rate, dist), kernel)[:n]


def event_times(rng, dur, rate_fn, start=0.0):
    """Poisson event times with time-varying rate (events/s); thinning method."""
    out = []
    grid = np.arange(start, dur, 0.01)
    if grid.size == 0:
        return out
    rates = np.asarray(rate_fn(grid), dtype=float)
    rmax = float(rates.max()) if rates.size else 0.0
    if rmax <= 0:
        return out
    t = start
    while True:
        t += rng.exponential(1.0 / rmax)
        if t >= dur:
            break
        if rng.random() < float(np.interp(t, grid, rates)) / rmax:
            out.append(t)
    return out


def bubble(rng, f0, tau, rise=1.6, dur=None, amp=1.0):
    d = dur if dur else min(0.25, tau * 7.0)
    n = N(d)
    t = tvec(n)
    f = f0 * (1.0 + (rise - 1.0) * (1.0 - np.exp(-t / (tau * 1.2))))
    return amp * np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t / tau) * (1.0 - np.exp(-t / 0.0006))


def drop(rng, f0=None):
    f0 = f0 or rng.uniform(950, 1700)
    b = bubble(rng, f0, rng.uniform(0.018, 0.03), rise=rng.uniform(1.8, 2.5), dur=0.15)
    return b + burst(rng, 0.15, 1500, 9000, 0.0012) * 0.25


def creak(rng, dur, rate, res, jitter=0.05, kernel_ms=0.6, sign_bias=0.8):
    """Stick-slip friction: impulse train at `rate` Hz (scalar or per-sample array)
    exciting a bank of resonances [(f, q, gain), ...]."""
    n = N(dur)
    r = np.broadcast_to(np.asarray(rate, dtype=float), (n,)).copy()
    r *= 1.0 + jitter * (SRand(rng, dur + 0.1, 30.0, -1, 1)(tvec(n)))
    ph = np.cumsum(np.maximum(r, 1.0)) / SR
    idx = np.nonzero(np.diff(np.floor(ph)) > 0)[0]
    x = np.zeros(n)
    sign = np.where(rng.random(len(idx)) < sign_bias, 1.0, -1.0)
    x[idx] = rng.uniform(0.5, 1.0, len(idx)) * sign
    kl = max(8, N(kernel_ms / 1000.0))
    k = bp(white(rng, kl + 16), 300, 7000)[16:] * np.hanning(kl)
    x = signal.oaconvolve(x, k)[:n]
    return sum(g * reson(x, f, q) for f, q, g in res)


def friction(rng, dur, lo, hi, grain_rate=500, grain_mix=0.7):
    n = N(dur)
    base = norm_rms(bp(white(rng, n), lo, hi), 1.0)
    k = bp(white(rng, 64), lo, hi) * np.hanning(64)
    g = norm_rms(grains(rng, n, grain_rate, k), 1.0)
    return base * (1 - grain_mix) + g * grain_mix


def sparkle(rng, f, tau):
    d = min(1.4, tau * 6.0)
    n = N(d)
    t = tvec(n)
    y = (np.sin(TWO_PI * f * t)
         + 0.25 * np.sin(TWO_PI * f * 2.01 * t) * np.exp(-t / (tau * 0.4))
         + 0.08 * np.sin(TWO_PI * f * 3.02 * t) * np.exp(-t / (tau * 0.25)))
    return y * env_exp(n, tau, attack=0.002)


BELL = [(0.5, .45, 1.6), (1.0, .55, 1.0), (1.2, .7, .8), (1.5, .3, .6), (2.0, 1.0, .65),
        (2.66, .25, .35), (3.0, .35, .3), (3.25, .15, .25), (4.0, .25, .22), (5.33, .1, .15)]


def bell(rng, f_prime, tau_scale, dur, doublet=0.8, partials=BELL, strike=0.25):
    freqs, taus, amps = [], [], []
    for r, a, tr in partials:
        f = f_prime * r * (1 + rng.uniform(-0.003, 0.003))
        d = rng.uniform(0.3, 1.0) * doublet
        freqs += [f - d / 2, f + d / 2]
        taus += [tau_scale * tr] * 2
        amps += [a * 0.6, a * 0.4]
    y = modal(dur, freqs, taus, amps, rng, attack=0.0008)
    s = burst(rng, 0.03, 1500, 6000, 0.004) * strike
    y[:len(s)] += s
    return y


def coin_ring(rng, f0, tau0, d):
    ratios = (1.0, 1.72, 2.41, 3.21, 3.95)
    freqs = [f0 * r * rng.uniform(0.99, 1.01) for r in ratios]
    taus = [tau0, tau0 * 0.65, tau0 * 0.45, tau0 * 0.3, tau0 * 0.22]
    amps = [1.0, 0.7, 0.5, 0.32, 0.2]
    return modal(d, freqs, taus, amps, rng, attack=0.0003, fmax=13000.0)


def glass(rng, base, d=1.1):
    ratios = (1.0, 1.51, 2.37, 3.44)
    taus = (0.65, 0.4, 0.22, 0.12)
    amps = (1.0, 0.55, 0.35, 0.2)
    return modal(d, [base * r * rng.uniform(0.995, 1.005) for r in ratios], taus, amps, rng, attack=0.0004)


def clink(rng, d=1.1):
    y = glass(rng, rng.uniform(1550, 1750), d) + glass(rng, rng.uniform(1780, 1950), d) * 0.8
    y += burst(rng, d, 3500, 12000, 0.0012) * 0.4
    return y


def hoof(rng, bright=1.0):
    d = 0.14
    y = modal(d, np.array([310, 640, 1150, 2050]) * rng.uniform(0.92, 1.08),
              [0.045, 0.03, 0.022, 0.014], [1, .7, .5, .35 * bright], rng)
    y += burst(rng, d, 1500, 9000, 0.0025) * 0.6 * bright
    y += thump(d, 180, 110, 0.02) * 0.5
    return y


def knock(rng, s):
    d = 0.4
    fr = np.array([82, 128, 196, 300, 455, 680, 960]) * rng.uniform(0.96, 1.04)
    ta = [0.13, 0.1, 0.075, 0.055, 0.04, 0.028, 0.02]
    am = [1.0, 0.85, 0.7, 0.5, 0.35, 0.22, 0.12]
    y = modal(d, fr, ta, am, rng)
    y += burst(rng, d, None, 3500, 0.005) * 0.9
    y += thump(d, 130, 65, 0.05) * 1.0
    return y * s


def wood_hit(rng, freqs=(620, 1350, 2400, 3700), taus=(0.05, 0.03, 0.02, 0.012), low=180):
    d = 0.3
    y = modal(d, np.array(freqs) * rng.uniform(0.97, 1.03), taus, [1, .6, .35, .2], rng)
    y += burst(rng, d, 2000, 10000, 0.0015) * 0.6
    y += thump(d, low, low * 0.75, 0.03) * 0.5
    return y


def step_stone(rng, weight=1.0):
    d = 0.35
    heel = burst(rng, d, None, 1500, 0.02, attack=0.001) * 0.9 + thump(d, 180, 115, 0.03) * 0.6
    heel += modal(d, np.array([150, 380, 720]) * rng.uniform(0.9, 1.1), [0.04, 0.025, 0.015], [.5, .3, .2], rng)
    y = heel * weight
    toe = burst(rng, 0.12, 800, 4000, 0.03, attack=0.004) * 0.35 * weight
    addm(y, toe, rng.uniform(0.055, 0.09))
    return y


def boot(rng):
    d = 0.3
    y = thump(d, 150, 75, 0.045) * 1.0 + burst(rng, d, None, 1800, 0.02, attack=0.001) * 0.7
    y += burst(rng, d, 600, 3500, 0.015) * 0.3
    return y


def jingle(rng):
    out = np.zeros(N(0.25))
    for _ in range(int(rng.integers(2, 4))):
        p = metal(rng, rng.uniform(2500, 4500), 0.2, ratios=(1, 1.6, 2.3), tau0=rng.uniform(0.03, 0.06))
        addm(out, p * rng.uniform(0.4, 1.0), rng.uniform(0, 0.03))
    return out


def scrape(rng, d):
    m = N(d)
    tm = tvec(m)
    e = np.sin(np.pi * np.arange(m) / m) ** 0.7
    pressure = 0.6 + 0.4 * SRand(rng, d + 0.1, 12, 0, 1)(tm)
    return friction(rng, d, 500, 3000, rng.uniform(300, 700), 0.6) * e * pressure


def gull_call(rng, dur, f_lo, f_hi, f_end):
    n = N(dur)
    t = tvec(n)
    u = t / dur
    f0 = np.where(u < 0.25, f_lo + (f_hi - f_lo) * np.sin(0.5 * np.pi * np.clip(u / 0.25, 0, 1)),
                  f_hi + (f_end - f_hi) * np.clip((u - 0.25) / 0.75, 0, 1) ** 0.8)
    f0 = f0 * (1 + 0.012 * np.sin(TWO_PI * 23 * t))
    ph = TWO_PI * np.cumsum(f0) / SR
    y = np.zeros(n)
    for k in range(1, 11):
        if f_hi * k > 15000:
            break
        y += (1.0 / k ** 0.75) * np.sin(k * ph + rng.uniform(0, TWO_PI))
    y *= 1 + 0.35 * np.sin(TWO_PI * rng.uniform(55, 75) * t + rng.uniform(0, TWO_PI))
    y = 0.5 * y + reson(y, 2300, 2.5) * 1.2 + reson(y, 3400, 3.0) * 0.6
    y += bp(white(rng, n), 1500, 4500) * 0.12
    return y * env_ar(n, 0.015, 0.07)


def gull(rng):
    out = np.zeros(N(3.2))
    t = 0.08
    for i in range(int(rng.integers(2, 4))):
        d = rng.uniform(0.26, 0.36)
        c = gull_call(rng, d, rng.uniform(850, 1000), rng.uniform(1400, 1650), rng.uniform(850, 1000))
        addm(out, norm_peak(c) * (1.0 - 0.15 * i), t)
        t += d + rng.uniform(0.1, 0.2)
    if rng.random() < 0.7 and t < 2.2:
        d = rng.uniform(0.45, 0.6)
        c = gull_call(rng, d, 900, rng.uniform(1300, 1500), 800)
        addm(out, norm_peak(c) * 0.7, t + rng.uniform(0.25, 0.45))
    return lp(out, 6000)


# ---------------------------------------------------------------- voices (crowds)
VOWELS = [(730, 1090, 2440), (530, 1840, 2480), (270, 2290, 3010), (570, 840, 2410),
          (300, 870, 2240), (500, 1500, 2500), (660, 1720, 2410), (440, 1020, 2240)]


def _glottal(fr):
    return np.where(fr < 0.4, 0.5 * (1 - np.cos(np.pi * fr / 0.4)),
                    np.where(fr < 0.6, np.cos(0.5 * np.pi * (fr - 0.4) / 0.2), 0.0))


def syllable(rng, dur, f0a, f0b, vowel, fscale=1.0, breath=0.1, cons=True, voiced=1.0):
    n = N(dur)
    if n < 64:
        return np.zeros(n)
    t = tvec(n)
    f0 = np.linspace(f0a, f0b, n) * (1 + 0.012 * np.sin(TWO_PI * rng.uniform(4, 7) * t))
    g = _glottal((np.cumsum(f0) / SR) % 1.0)
    v = np.diff(g, prepend=g[0])
    v = v / (rms(v) + 1e-12)
    src = v * voiced + white(rng, n) * breath
    F = np.array(vowel, dtype=float) * fscale * rng.uniform(0.93, 1.07, 3)
    y = (reson(src, F[0], F[0] / 90.0) * 1.0 + reson(src, F[1], F[1] / 110.0) * 0.55
         + reson(src, F[2], F[2] / 170.0) * 0.25)
    y *= env_ar(n, 0.025, 0.05)
    if cons and rng.random() < 0.55:
        cn = min(N(rng.uniform(0.03, 0.07)), n)
        kind = rng.random()
        if kind < 0.5:
            c = bp(white(rng, cn), 2500, 7500) * np.hanning(cn)
        elif kind < 0.8:
            c = bp(white(rng, cn), 1200, 4000) * np.hanning(cn)
        else:
            c = white(rng, cn) * env_exp(cn, 0.006)
        y[:cn] += c * 0.3 * (rms(y) / (rms(c) + 1e-12))
    return y


def voice_stream(rng, n, f0_base, fscale, talk=0.75, breath=0.08):
    y = np.zeros(n)
    dur = n / SR
    t = rng.uniform(0, 1.5)
    while t < dur:
        plen = rng.uniform(0.6, 2.8)
        pf0 = f0_base * rng.uniform(0.9, 1.15)
        pt = 0.0
        while pt < plen and t + pt < dur:
            sd = rng.uniform(0.11, 0.26)
            f0a = pf0 * (1.05 - 0.18 * pt / plen) * rng.uniform(0.95, 1.08)
            s = syllable(rng, sd * 1.15, f0a, f0a * rng.uniform(0.9, 1.06),
                         VOWELS[int(rng.integers(len(VOWELS)))], fscale, breath)
            addm(y, s * rng.uniform(0.55, 1.0), t + pt)
            pt += sd
        t += pt + rng.uniform(0.25, 1.4) * (1.6 - talk)
    return y


def babble(rng, n, voices=12, female=0.45, lp_lo=1600, lp_hi=4200, spread=0.9, talk=0.75):
    out = np.zeros((n, 2))
    for _ in range(voices):
        fem = rng.random() < female
        f0 = rng.uniform(175, 245) if fem else rng.uniform(92, 145)
        s = voice_stream(rng, n, f0, 1.16 if fem else 1.0, talk=talk)
        if rms(s) < 1e-9:
            continue
        g = rng.uniform(0.3, 1.0)
        s = lp(norm_rms(s), lp_lo + (lp_hi - lp_lo) * g) * g
        out += pan2(s, rng.uniform(-spread, spread))
    return norm_rms(out, 1.0)


def laugh(rng):
    fem = rng.random() < 0.5
    f0 = rng.uniform(260, 340) if fem else rng.uniform(150, 200)
    k = int(rng.integers(4, 8))
    out = np.zeros(N(0.21 * k + 0.4))
    t = 0.0
    for i in range(k):
        sd = rng.uniform(0.08, 0.12)
        f = f0 * (1 - 0.04 * i)
        s = syllable(rng, sd, f, f * 0.92, VOWELS[0], 1.16 if fem else 1.0, breath=0.5, cons=False)
        h = bp(white(rng, N(0.04)), 1000, 4000) * np.hanning(N(0.04)) * 0.3 * rms(s) / 0.1
        addm(out, h, t)
        addm(out, s * (1 - 0.1 * i), t + 0.03)
        t += rng.uniform(0.16, 0.21)
    return out


def cough(rng):
    out = np.zeros(N(0.6))
    for t0 in (0.0, rng.uniform(0.18, 0.26)):
        n = N(0.16)
        x = white(rng, n)
        x = reson(x, 500, 2) * 1.0 + reson(x, 1400, 3) * 0.6 + reson(x, 2500, 4) * 0.3
        addm(out, x * env_exp(n, 0.045, attack=0.004), t0)
    return out


def cheer(rng, voices=16):
    d = rng.uniform(1.6, 2.6)
    out = np.zeros(N(d + 0.8))
    for _ in range(voices):
        fem = rng.random() < 0.45
        f0 = rng.uniform(230, 330) if fem else rng.uniform(150, 220)
        sd = rng.uniform(0.7, d)
        s = syllable(rng, sd, f0, f0 * rng.uniform(0.8, 0.95), VOWELS[int(rng.choice([0, 1, 6]))],
                     1.16 if fem else 1.0, breath=0.15, cons=False)
        s *= env_ar(len(s), 0.2, 0.3)
        addm(out, norm_rms(s) * rng.uniform(0.4, 1.0), rng.uniform(0, 0.35))
    return out


# ---------------------------------------------------------------- textures
def sea(rng, dur, period=(6.0, 10.0), intensity=1.0, dark=0.0, fizz=1.0, laps=1.0,
        spread=0.7, base=1.0, gap=(0.45, 0.85)):
    """Breaking-wave texture. Returns stereo, RMS ~0.1."""
    n = N(dur)
    CR = 100.0
    tc = np.arange(int(dur * CR) + 3) / CR
    env = {k: np.zeros((2, tc.size)) for k in ("sw", "cr", "fz")}
    t = -rng.uniform(3, 12)
    while t < dur + 1.0:
        P = rng.uniform(*period)
        A = rng.uniform(0.5, 1.0) * intensity
        pan = rng.uniform(-spread, spread)
        g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * np.sqrt(2)
        tau = tc - t
        rise = 0.4 * P
        x = np.maximum(tau - rise, 0.0)
        sw = np.where(tau < 0, 0.0, np.where(tau < rise, np.sin(0.5 * np.pi * np.clip(tau / rise, 0, 1)) ** 2,
                                             np.exp(-x / (0.2 * P))))
        cr = np.where(tau < rise, 0.0, (1 - np.exp(-x / 0.07)) * np.exp(-x / (0.35 + 0.05 * P)))
        y = np.maximum(tau - rise - 0.15, 0.0)
        fz = np.where(tau < rise + 0.15, 0.0, (1 - np.exp(-y / 0.5)) * np.exp(-y / (0.28 * P)))
        env["sw"] += g[:, None] * (sw * A)[None, :]
        env["cr"] += g[:, None] * (cr * A ** 1.5)[None, :]
        env["fz"] += g[:, None] * (fz * A)[None, :]
        t += P * rng.uniform(*gap)
    fd = 9000.0 * (1 - dark) + 2200.0 * dark

    def gfn(c):
        def g(f, tt):
            tt = tt.ravel()
            sw = np.interp(tt, tc, env["sw"][c])[None, :]
            cr = np.interp(tt, tc, env["cr"][c])[None, :]
            fz = np.interp(tt, tc, env["fz"][c])[None, :]
            base_s = base * (1 / np.sqrt(1 + (f / 170.0) ** 4)) * (0.30 + 0.2 * sw)
            cw = 450 + 1700 * np.minimum(sw, 1.5)
            wash = (1 / np.sqrt(1 + (f / cw) ** 4)) * (f / (f + 90.0)) * (np.maximum(f, 200) / 200.0) ** -0.5
            crash = (np.maximum(f, 300) / 300.0) ** -0.62 * (f / (f + 120.0))
            fzz = _gauss_band(f, 3400.0, 0.8) * _tilt(f, 2000.0, 0.5)
            G = base_s + wash * sw * 0.9 + crash * cr * 1.25 + fzz * fz * 0.28 * fizz
            return G / np.sqrt(1 + (f / fd) ** 4)
        return g

    out = np.zeros((n, 2))
    for c in range(2):
        out[:, c] = shaped_noise(rng, n, gfn(c))
    out = norm_rms(out, 0.1)
    ts = tvec(n)
    if fizz > 0:
        k = bp(white(rng, 160), 2000, 7000) * np.exp(-np.arange(160) / 48.0)
        for c in range(2):
            fe = np.interp(ts, tc, env["fz"][c])
            gr = grains(rng, n, 2500.0 * np.minimum(fe, 2.0), k)
            gr = lp(gr, fd)
            out[:, c] += norm_rms(lp(gr, 6000), 0.1) * 0.14 * fizz * (rms(fe) > 0)
    if laps > 0:
        for tl in event_times(rng, dur, lambda x: np.full_like(x, 0.6 * laps)):
            d = rng.uniform(0.08, 0.2)
            b = burst(rng, d + 0.15, 180, 900, rng.uniform(0.04, 0.08), attack=0.005)
            b = b * 0.6 + reson(b, rng.uniform(300, 600), 3.0) * 1.2
            for _ in range(int(rng.integers(0, 3))):
                addm(b, bubble(rng, rng.uniform(300, 800), rng.uniform(0.01, 0.02), 1.5) * 0.3,
                     rng.uniform(0.02, 0.12))
            add(out, lp(norm_peak(b), fd) * rng.uniform(0.04, 0.16), tl, pan=rng.uniform(-0.8, 0.8))
    return out


def wind(rng, dur, strength=1.0, gust_rate=0.15, whistle=1.0, base_fc=600.0, gust_lo=0.15):
    n = N(dur)
    gust = SRand(rng, dur + 2, gust_rate, gust_lo, 1.0)
    flutter = SRand(rng, dur + 2, 2.0, 0.75, 1.0)
    w1 = SRand(rng, dur + 2, 0.25, 0, 1)
    w2 = SRand(rng, dur + 2, 0.3, 0, 1)

    def g(f, tt):
        tt = tt.ravel()
        gs = gust(tt) ** 1.5 * flutter(tt)
        fc = base_fc * (0.6 + 0.9 * gs)[None, :]
        G = _lp2(f, fc) * (f / (f + 60.0)) * (np.maximum(f, 100) / 100.0) ** -0.3 * gs[None, :]
        f1 = (380 + 450 * gs + 120 * w1(tt))[None, :]
        f2 = (1050 + 800 * gs + 200 * w2(tt))[None, :]
        G += whistle * 0.9 * (gs ** 2)[None, :] * np.exp(-0.5 * ((f - f1) / 22.0) ** 2)
        G += whistle * 0.45 * (gs ** 2)[None, :] * np.exp(-0.5 * ((f - f2) / 35.0) ** 2)
        return G * strength

    out = np.stack([shaped_noise(rng, n, g, nfft=4096, hop=1024),
                    shaped_noise(rng, n, g, nfft=4096, hop=1024)], 1)
    return norm_rms(out, 0.1)


def rain(rng, dur, density=1.0):
    n = N(dur)
    out = np.zeros((n, 2))
    var = SRand(rng, dur + 1, 0.1, 0.8, 1.0)(tvec(n))
    for c in range(2):
        bed = norm_rms(lp(hp(pink(rng, n), 600), 9000), 1.0)
        pat = np.zeros(n)
        for fc, rate in ((2600, 700), (4300, 600), (6500, 400)):
            k = bp(white(rng, 160), fc * 0.7, fc * 1.4) * np.exp(-np.arange(160) / rng.uniform(25, 45))
            pat += grains(rng, n, rate * density, k)
        pl = np.zeros(n)
        for tp in event_times(rng, dur, lambda x: np.full_like(x, 14.0 * density)):
            addm(pl, bubble(rng, rng.uniform(2000, 4500), rng.uniform(0.004, 0.01), 1.4) * rng.uniform(0.3, 1.0), tp)
        y = bed * 0.8 + norm_rms(pat, 1.0) * 0.6 + norm_rms(pl, 1.0) * 0.25
        out[:, c] = lp(y, 11000) * var
    return norm_rms(out, 0.1)


def fire(rng, dur, intensity=1.0):
    n = N(dur)
    t = tvec(n)
    fl = SRand(rng, dur + 1, 5.0, 0.55, 1.0)(t) * SRand(rng, dur + 1, 0.4, 0.7, 1.0)(t)
    roar = norm_rms(lp(brown(rng, n), 350) * fl, 1.0)
    breath = norm_rms(bp(pink(rng, n), 300, 1500) * fl, 1.0)
    hiss = norm_rms(lp(hp(white(rng, n), 3000), 8000) * SRand(rng, dur + 1, 0.6, 0, 1)(t) ** 4, 1.0)
    act = SRand(rng, dur + 1, 1.2, 0, 1)(t) ** 3
    rate = (8 + 60 * act) * intensity
    ks = bp(white(rng, 96), 1500, 6000) * np.exp(-np.arange(96) / 12.0)
    km = bp(white(rng, 400), 600, 4000) * np.exp(-np.arange(400) / 60.0)
    out = np.zeros((n, 2))
    for c in range(2):
        cr = norm_peak(grains(rng, n, rate, ks)) + norm_peak(grains(rng, n, rate * 0.15, km)) * 0.8
        # crackle peaks ~2.2x the roar RMS: audible but the bed keeps the RMS up
        out[:, c] = roar * 0.8 + breath * 0.25 + norm_peak(cr) * 2.2 + hiss * 0.05
    for ts in event_times(rng, dur, lambda x: np.full_like(x, 0.25 * intensity)):
        b = burst(rng, 0.2, 800, 5000, 0.01) + reson(burst(rng, 0.2, 500, 3000, 0.02), rng.uniform(900, 2000), 4) * 0.8
        add(out, norm_peak(b) * rng.uniform(1.6, 2.6), ts, pan=rng.uniform(-0.3, 0.3))
    return norm_rms(out, 0.1)


def crickets(rng, n, count=5):
    dur = n / SR
    out = np.zeros((n, 2))
    for _ in range(count):
        fc = rng.uniform(4100, 5100)
        pl_ = rng.uniform(0.011, 0.017)
        pr = rng.uniform(26, 38)
        npulse = int(rng.integers(2, 5))
        cp = rng.uniform(0.4, 0.95)
        g = rng.uniform(0.25, 1.0)
        pan = rng.uniform(-0.9, 0.9)
        m = N(npulse / pr + pl_ + 0.01)
        chirp = np.zeros(m)
        L = N(pl_)
        seg = np.sin(TWO_PI * fc * (1 - 0.02 * np.arange(L) / L) * tvec(L)) * np.sin(np.pi * np.arange(L) / L) ** 2
        for j in range(npulse):
            addm(chirp, seg, j / pr)
        t = rng.uniform(0, 1.0)
        while t < dur:
            te = t + rng.uniform(4, 15)
            while t < min(te, dur):
                add(out, chirp * g * rng.uniform(0.85, 1.0), t, pan=pan)
                t += cp * (1 + rng.normal(0, 0.03))
            t += rng.uniform(0.8, 4.0)
    return lp(out, 8000)


def cicadas(rng, n, count=3):
    dur = n / SR
    t = tvec(n)
    out = np.zeros((n, 2))
    for _ in range(count):
        fc = rng.uniform(4200, 6000)
        pr = rng.uniform(170, 260)
        carrier = bp(white(rng, n), fc * 0.75, fc * 1.3)
        am = (0.5 + 0.5 * np.sin(TWO_PI * pr * t + rng.uniform(0, TWO_PI))) ** 3
        env = np.zeros(n)
        tt = rng.uniform(0, 4)
        while tt < dur:
            L = rng.uniform(4, 9)
            i0, i1 = N(tt), min(n, N(tt + L))
            if i1 > i0:
                ts = tvec(i1 - i0)
                shape = np.minimum(1, ts / rng.uniform(1.5, 2.5)) * np.clip((L - ts) / rng.uniform(1.0, 2.0), 0, 1)
                if rng.random() < 0.5:
                    shape = shape * (1 - 0.35 * (0.5 + 0.5 * np.sin(TWO_PI * rng.uniform(3, 6) * ts)))
                env[i0:i1] = np.maximum(env[i0:i1], shape)
            tt += L + rng.uniform(1.5, 6)
        out += pan2(carrier * am * env * rng.uniform(0.5, 1.0), rng.uniform(-0.8, 0.8))
    return lp(out, 9000)


def heartbeat_track(rng, n, bpm, jitter=0.02, end_pad=0.0):
    """end_pad: no beat starts within this many seconds of the end (keeps the last beat whole)."""
    out = np.zeros(n)
    period = 60.0 / bpm
    dub = 0.28 if bpm < 80 else 0.19
    t = 0.12
    while t < n / SR - end_pad:
        lub = thump(0.35, 58, 40, 0.075, glide=0.02) + lp(burst(rng, 0.35, None, 200, 0.05), 150) * 0.5
        lub += burst(rng, 0.35, 120, 500, 0.022, attack=0.002) * 0.35
        db = thump(0.3, 72, 50, 0.055, glide=0.02) * 0.75 + lp(burst(rng, 0.3, None, 250, 0.035), 180) * 0.35
        db += burst(rng, 0.3, 150, 600, 0.018, attack=0.002) * 0.25
        addm(out, lub, t)
        addm(out, db, t + dub)
        t += period * (1 + rng.normal(0, jitter))
    out = np.tanh(3.0 * norm_peak(out))
    return lp(out, 650)


def horse_pass(rng, dur=6.0, center=3.1, direction=1.0, wheels=True):
    n = N(dur)
    mono = np.zeros(n)
    t = rng.uniform(0.05, 0.15)
    k = 0
    beat = rng.uniform(0.26, 0.3)
    while t < dur - 0.2:
        h = hoof(rng, 1.0 if k % 2 == 0 else 0.8) * (1.0 if k % 2 == 0 else 0.85)
        addm(mono, h, t)
        addm(mono, hoof(rng, 0.9) * 0.7, t + rng.uniform(0.018, 0.035))
        if rng.random() < 0.3:
            addm(mono, jingle(rng) * 0.25, t + 0.02)
        t += beat * (1 + rng.normal(0, 0.03))
        k += 1
    if wheels:
        kk = lp(white(rng, 600), 500) * np.exp(-np.arange(600) / 120.0)
        rumble = norm_rms(lp(brown(rng, n), 400)) * 0.6 + norm_rms(grains(rng, n, 18.0, kk)) * 0.8
        grind = norm_rms(bp(white(rng, n), 1000, 3000)) * 0.08
        mono += norm_rms(rumble + grind) * 0.5 * rms(mono)
    tt = tvec(n)
    dist = np.sqrt(((tt - center) * 4.0) ** 2 + 3.0 ** 2)
    gain = 3.0 / dist
    near = lp(mono, 7000)
    far = lp(mono, 1500)
    mix = far + (near - far) * np.clip((gain - 0.3) / 0.7, 0, 1)
    pan = np.clip((tt - center) / 2.4, -0.95, 0.95) * direction
    return pan2(mix * gain, pan)


# ============================================================================
# registry
# ============================================================================
_GEN = {}
NAMES = {}


def _reg(name, kind, default_dur, desc, uses_dur=False):
    def deco(fn):
        _GEN[name] = (fn, kind, float(default_dur), uses_dur)
        NAMES[name] = (kind, float(default_dur), desc)
        return fn
    return deco


def _fit(y, n, fade_s=0.05):
    if len(y) >= n:
        y = y[:n]
        if len(y) > 0:
            y = fade(y, 0, min(fade_s, n / SR / 4))
        return y
    pad = np.zeros((n - len(y),) + y.shape[1:])
    return np.concatenate([y, pad], 0)


def render(name: str, dur: float | None = None, seed: int = 0) -> np.ndarray:
    """Render sound `name`. Returns float32 (N, 2) at 48 kHz."""
    if name not in _GEN:
        raise KeyError(f"unknown sfx {name!r}; known: {', '.join(NAMES)}")
    fn, kind, dd, uses_dur = _GEN[name]
    rng = _rng(name, seed)
    if kind == "amb":
        d = dd if dur is None else float(dur)
        n = N(d)
        if n == 0:
            return np.zeros((0, 2), np.float32)
        y = to_stereo(np.asarray(fn(rng, d), dtype=float))
        y = _fit(y, n)
        y = hp(y, 20.0)
        y -= y.mean(0)
        r = rms(y)
        if r > 1e-12:
            y *= db2a(-24.0) / r
        y = limiter(y, -6.5, 6.0)
        y = fade(y, min(0.5, d / 4), min(0.5, d / 4))
    else:
        y = to_stereo(np.asarray(fn(rng, dur if uses_dur else None), dtype=float))
        y = hp(y, 20.0)
        y = fade(y, 0.001, 0.03)
        y = norm_peak(y, db2a(-3.0))
        if dur is not None:
            y = _fit(y, N(dur))
    return np.ascontiguousarray(y, dtype=np.float32)


# ============================================================================
# AMBIENCES
# ============================================================================
@_reg("amb_sea_calm", "amb", 30, "gentle Mediterranean waves lapping on rocks, daytime")
def _amb_sea_calm(rng, dur):
    return sea(rng, dur, period=(6.0, 10.0), intensity=1.0, dark=0.15, fizz=1.0, laps=1.0)


@_reg("amb_sea_night", "amb", 30, "deeper slower swells at night, distant surf, darker")
def _amb_sea_night(rng, dur):
    y = sea(rng, dur, period=(9.0, 14.0), intensity=0.9, dark=0.75, fizz=0.4, laps=0.3, base=1.6)
    return reverb(y, make_ir(1.6, seed=3, color_lp=3000, damp=0.8), wet=0.3)


@_reg("amb_harbor", "amb", 30, "harbour: lapping on hulls, wooden creaks, rigging, distant gulls and bell")
def _amb_harbor(rng, dur):
    y = sea(rng, dur, period=(3.5, 6.5), intensity=0.55, dark=0.4, fizz=0.3, laps=2.4, spread=0.9)
    for tl in event_times(rng, dur, lambda x: np.full_like(x, 0.7)):
        b = burst(rng, 0.35, 90, 700, rng.uniform(0.03, 0.07), attack=0.004)
        b = b * 0.5 + reson(b, rng.uniform(140, 260), 4.0) * 1.2
        add(y, norm_peak(b) * rng.uniform(0.06, 0.16), tl, pan=rng.uniform(-0.8, 0.8))
    for tc in event_times(rng, dur, lambda x: np.full_like(x, 0.18)):
        d = rng.uniform(0.6, 1.6)
        n = N(d)
        tm = tvec(n)
        r = rng.uniform(40, 90) * (1 + 0.5 * np.sin(np.pi * tm / d))
        c = creak(rng, d, r, [(140, 4, 1.0), (260, 5, 0.8), (530, 6, 0.5), (980, 7, 0.3)], jitter=0.08)
        c *= np.sin(np.pi * tm / d) ** 1.5
        add(y, lp(norm_peak(c), 3500) * rng.uniform(0.05, 0.12), tc, pan=rng.uniform(-0.7, 0.7))
    for tr in event_times(rng, dur, lambda x: np.full_like(x, 0.35)):
        tick = np.zeros(N(0.5))
        for j in range(int(rng.integers(1, 4))):
            addm(tick, modal(0.15, np.array([950, 1580, 2400]) * rng.uniform(0.85, 1.2), [0.03, 0.02, 0.012],
                             [1, .5, .3], rng), j * rng.uniform(0.08, 0.15))
        add(y, tick * rng.uniform(0.02, 0.05), tr, pan=rng.uniform(-0.9, 0.9))
    for tg in event_times(rng, dur, lambda x: np.full_like(x, 1 / 14.0), start=1.0):
        g = reverb(lp(gull(rng), 4500), make_ir(1.2, seed=5, color_lp=4000), wet=0.4)
        add(y, norm_peak(g) * rng.uniform(0.04, 0.08), tg, pan=rng.uniform(-0.9, 0.9))
    for tb in event_times(rng, dur, lambda x: np.full_like(x, 1 / 45.0), start=3.0):
        b = np.zeros(N(4.0))
        addm(b, bell(rng, rng.uniform(820, 950), 1.4, 3.5), 0.0)
        addm(b, bell(rng, rng.uniform(820, 950), 1.4, 3.0), 0.5)
        b = reverb(lp(b, 3000), make_ir(1.8, seed=6, color_lp=3000), wet=0.5)
        add(y, norm_peak(b) * 0.05, tb, pan=rng.uniform(-0.6, 0.6))
    return y


@_reg("amb_storm_sea", "amb", 30, "violent storm at sea: gusting wind, crashing waves, rain, distant thunder")
def _amb_storm_sea(rng, dur):
    w = wind(rng, dur, strength=1.0, gust_rate=0.35, whistle=0.6, base_fc=900.0, gust_lo=0.35)
    s = sea(rng, dur, period=(4.0, 7.0), intensity=1.5, dark=0.05, fizz=1.6, laps=0.0, gap=(0.35, 0.7))
    r = rain(rng, dur, density=1.4)
    y = w * 1.0 + s * 1.15 + r * 0.45
    for tt in event_times(rng, dur, lambda x: np.full_like(x, 1 / 14.0), start=2.0):
        th = _thunder(rng, far=True)
        add(y, norm_peak(th) * rng.uniform(0.25, 0.4), tt, pan=rng.uniform(-0.5, 0.5))
    return y


@_reg("amb_wind", "amb", 30, "cold wind howling around stone walls, whistling resonances")
def _amb_wind(rng, dur):
    return wind(rng, dur, strength=1.0, gust_rate=0.15, whistle=1.0, base_fc=600.0)


@_reg("amb_dungeon", "amb", 30, "stone cell: low room tone, sparse echoing drips, rare distant clank")
def _amb_dungeon(rng, dur):
    n = N(dur)
    tone = norm_rms(lp(brown(rng, n), 120), 1.0) * 0.02 + norm_rms(lp(pink(rng, n), 450), 1.0) * 0.006
    y = st(tone)
    moan = wind(rng, dur, strength=1.0, gust_rate=0.08, whistle=1.4, base_fc=300.0, gust_lo=0.0)
    y += lp(moan, 1500) * 0.07
    dry = np.zeros((n, 2))
    t = rng.uniform(0.5, 3.0)
    pitches = rng.uniform(900, 1700, 3)
    while t < dur:
        add(dry, drop(rng, pitches[int(rng.integers(3))] * rng.uniform(0.97, 1.03)) * rng.uniform(0.25, 0.5), t,
            pan=rng.uniform(-0.6, 0.6))
        t += rng.uniform(3.0, 9.0)
    for tc in event_times(rng, dur, lambda x: np.full_like(x, 1 / 28.0), start=4.0):
        c = metal(rng, rng.uniform(300, 600), 1.5, ratios=(1, 2.4, 3.9, 5.7), tau0=0.5)
        add(dry, lp(c, 1500) * 0.12, tc, pan=rng.uniform(-0.8, 0.8))
    ir = make_ir(2.4, seed=7, predelay=0.02, color_lp=6000, er=10, er_span=0.06, damp=0.5)
    return y + reverb(dry, ir, wet=0.65, dry=0.6)


@_reg("amb_rain", "amb", 30, "steady rain on stone and sea")
def _amb_rain(rng, dur):
    return rain(rng, dur, density=1.0)


@_reg("amb_fire", "amb", 30, "fireplace crackle and soft roar")
def _amb_fire(rng, dur):
    y = fire(rng, dur, 1.0)
    return reverb(y, make_ir(0.6, seed=8, color_lp=7000), wet=0.15)


@_reg("amb_tavern", "amb", 30, "indoor festive murmur, glass clinks, bursts of laughter")
def _amb_tavern(rng, dur):
    n = N(dur)
    y = babble(rng, n, voices=14, lp_lo=1800, lp_hi=4500) * 0.1
    for tl in event_times(rng, dur, lambda x: np.full_like(x, 1 / 8.0), start=1.0):
        add(y, norm_rms(laugh(rng), 1.0) * rng.uniform(0.06, 0.12), tl, pan=rng.uniform(-0.8, 0.8))
    for tc in event_times(rng, dur, lambda x: np.full_like(x, 0.15)):
        add(y, norm_peak(clink(rng)) * rng.uniform(0.04, 0.08), tc, pan=rng.uniform(-0.8, 0.8))
    for tk in event_times(rng, dur, lambda x: np.full_like(x, 0.1)):
        add(y, norm_peak(wood_hit(rng, (240, 520, 900, 1500), low=110)) * rng.uniform(0.03, 0.06), tk,
            pan=rng.uniform(-0.8, 0.8))
    return reverb(y, make_ir(0.9, seed=11, color_lp=6000, er=10, er_span=0.03), wet=0.35)


@_reg("amb_crowd_outdoor", "amb", 30, "big outdoor carnival crowd, distant cheers")
def _amb_crowd_outdoor(rng, dur):
    n = N(dur)
    y = babble(rng, n, voices=26, lp_lo=1400, lp_hi=3600, spread=1.0, talk=0.85) * 0.1
    bed = np.stack([norm_rms(bp(pink(rng, n), 200, 2000)), norm_rms(bp(pink(rng, n), 200, 2000))], 1)
    y += bed * 0.025
    for tc in event_times(rng, dur, lambda x: np.full_like(x, 1 / 9.0), start=0.5):
        c = lp(cheer(rng, int(rng.integers(12, 20))), 3500)
        add(y, norm_rms(c) * rng.uniform(0.06, 0.12), tc, pan=rng.uniform(-0.7, 0.7))
    return reverb(y, make_ir(1.4, seed=12, color_lp=4000, er=6, er_span=0.08), wet=0.3)


@_reg("amb_city_paris", "amb", 30, "1830s street: distant carriages on cobbles, hooves, murmur")
def _amb_city_paris(rng, dur):
    n = N(dur)
    y = babble(rng, n, voices=8, lp_lo=1200, lp_hi=2200) * 0.035
    y += st(norm_rms(lp(pink(rng, n), 900), 1.0)) * 0.012
    for tc in event_times(rng, dur, lambda x: np.full_like(x, 1 / 12.0), start=0.0):
        d = rng.uniform(7, 11)
        hp_ = horse_pass(rng, d, center=d / 2, direction=rng.choice([-1.0, 1.0]))
        add(y, lp(norm_peak(hp_), 5000) * rng.uniform(0.08, 0.14), tc - 1.0)
    return reverb(y, make_ir(1.2, seed=13, color_lp=4500, er=8, er_span=0.06), wet=0.25)


@_reg("amb_underwater", "amb", 30, "muffled deep rumble, pressure, occasional bubble streams")
def _amb_underwater(rng, dur):
    n = N(dur)
    t = tvec(n)
    out = np.zeros((n, 2))
    sw = SRand(rng, dur + 1, 0.25, 0.5, 1.0)(t)
    for c in range(2):
        r = norm_rms(lp(brown(rng, n), 180, 3), 1.0) * sw
        mv = norm_rms(bp(pink(rng, n), 100, 600), 1.0) * SRand(rng, dur + 1, 0.4, 0.2, 1.0)(t)
        out[:, c] = r * 0.9 + mv * 0.25
    out = norm_rms(out, 0.1)
    for ts in event_times(rng, dur, lambda x: np.full_like(x, 1 / 5.0), start=0.5):
        m = int(rng.integers(10, 30))
        L = rng.uniform(0.5, 1.5)
        b = np.zeros((N(L + 0.3), 2))
        p = rng.uniform(-0.6, 0.6)
        for _ in range(m):
            add(b, bubble(rng, rng.uniform(200, 900), rng.uniform(0.008, 0.025), rng.uniform(1.2, 1.7)),
                rng.uniform(0, L), gain=rng.uniform(0.3, 1.0), pan=p + rng.uniform(-0.2, 0.2))
        add(out, lp(norm_peak(b), 1200) * rng.uniform(0.06, 0.14), ts)
    return lp(out, 1500)


@_reg("amb_cave", "amb", 30, "hollow cave tone with sparse resonant drips")
def _amb_cave(rng, dur):
    n = N(dur)
    br = brown(rng, n)
    hol = sum(g * reson(br, f, q) for f, q, g in ((70, 8, 1.0), (140, 9, 0.7), (212, 10, 0.5), (290, 10, 0.35)))
    y = st(norm_rms(hol, 1.0) * 0.02 + norm_rms(lp(pink(rng, n), 600), 1.0) * 0.006)
    dry = np.zeros((n, 2))
    t = rng.uniform(0.3, 2.0)
    while t < dur:
        add(dry, drop(rng) * rng.uniform(0.25, 0.6), t, pan=rng.uniform(-0.7, 0.7))
        t += rng.uniform(2.0, 7.0)
    for tp in event_times(rng, dur, lambda x: np.full_like(x, 1 / 25.0), start=3.0):
        pb = np.zeros(N(0.6))
        for j in range(int(rng.integers(3, 8))):
            addm(pb, burst(rng, 0.05, 2000, 7000, 0.003) * rng.uniform(0.2, 1.0), rng.uniform(0, 0.5))
        add(dry, pb * 0.15, tp, pan=rng.uniform(-0.8, 0.8))
    ir = make_ir(3.5, seed=14, predelay=0.04, color_lp=5000, er=14, er_span=0.12, er_gain=0.8, damp=0.4)
    return y + reverb(dry, ir, wet=0.75, dry=0.5)


@_reg("amb_night_island", "amb", 30, "Mediterranean night: crickets, soft distant surf")
def _amb_night_island(rng, dur):
    n = N(dur)
    surf = sea(rng, dur, period=(9.0, 13.0), intensity=0.7, dark=0.85, fizz=0.2, laps=0.2, base=1.4)
    cr = crickets(rng, n, int(rng.integers(4, 7)))
    return surf * 0.7 + norm_rms(cr, 0.1) * 0.45


@_reg("amb_cicadas", "amb", 30, "hot day on an island: cicada drone pulses and distant surf")
def _amb_cicadas(rng, dur):
    n = N(dur)
    surf = sea(rng, dur, period=(7.0, 11.0), intensity=0.6, dark=0.7, fizz=0.3, laps=0.3)
    ci = cicadas(rng, n, 3)
    return surf * 0.6 + norm_rms(ci, 0.1) * 0.5


@_reg("amb_court", "amb", 30, "large hall: murmuring audience, occasional coughs, reverberant")
def _amb_court(rng, dur):
    n = N(dur)
    y = babble(rng, n, voices=20, lp_lo=1200, lp_hi=2800, talk=0.6) * 0.07
    for tc in event_times(rng, dur, lambda x: np.full_like(x, 1 / 10.0), start=1.0):
        add(y, norm_peak(lp(cough(rng), 4000)) * rng.uniform(0.08, 0.16), tc, pan=rng.uniform(-0.8, 0.8))
    for ts in event_times(rng, dur, lambda x: np.full_like(x, 1 / 6.0)):
        d = rng.uniform(0.3, 0.8)
        s = bp(white(rng, N(d)), 200, 1500) * np.sin(np.pi * np.arange(N(d)) / N(d)) ** 2
        add(y, norm_peak(s) * rng.uniform(0.02, 0.05), ts, pan=rng.uniform(-0.9, 0.9))
    return reverb(y, make_ir(2.4, seed=15, predelay=0.025, color_lp=5000, er=12, er_span=0.08), wet=0.6)


@_reg("amb_clock_room", "amb", 30, "quiet room with a slow pendulum clock ticking")
def _amb_clock_room(rng, dur):
    n = N(dur)
    y = st(norm_rms(lp(pink(rng, n), 300), 1.0) * 0.004)
    dry = np.zeros((n, 2))
    t = 0.3
    k = 0
    tick = modal(0.12, [2300, 3600, 5100], [0.02, 0.012, 0.008], [1, .6, .3], rng) + burst(rng, 0.12, 2500, 9000, 0.0015) * 0.5
    tock = modal(0.12, [1700, 2800, 4300], [0.025, 0.015, 0.01], [1, .6, .3], rng) + burst(rng, 0.12, 2000, 8000, 0.0015) * 0.5
    esc = burst(rng, 0.05, 1500, 6000, 0.002) * 0.25
    while t < dur:
        add(dry, (tick if k % 2 == 0 else tock) * 0.12, t, pan=-0.1)
        add(dry, esc * 0.12, t + 0.03, pan=-0.1)
        t += 1.0 * (1 + rng.normal(0, 0.002))
        k += 1
    return y + reverb(dry, make_ir(0.6, seed=16, color_lp=6000, er=8, er_span=0.03), wet=0.3)


@_reg("amb_heartbeat", "amb", 30, "slow deep heartbeat loop (~60 bpm) for tension beds")
def _amb_heartbeat(rng, dur):
    n = N(dur)
    h = heartbeat_track(rng, n, 60.0)
    bed = norm_rms(lp(brown(rng, n), 80), 1.0) * 0.02
    return st(h * 0.3 + bed)


# ============================================================================
# ONE-SHOTS
# ============================================================================
@_reg("door_knock_heavy", "shot", 2.0, "3 loud fist knocks on a heavy wooden door")
def _door_knock_heavy(rng, dur):
    out = np.zeros(N(2.0))
    for t0, s in ((0.06, 0.85), (0.52, 0.93), (0.98, 1.0)):
        addm(out, knock(rng, s), t0)
    return reverb(out, make_ir(0.7, seed=21, color_lp=5000, er=10, er_span=0.03), wet=0.22)


@_reg("door_slam_iron", "shot", 4.0, "heavy iron prison door slam with long stone reverb")
def _door_slam_iron(rng, dur):
    out = np.zeros(N(4.2))
    t0 = 0.03
    thud = thump(1.5, 95, 42, 0.28, glide=0.05) * 1.1 + burst(rng, 1.5, None, 600, 0.09, attack=0.002) * 0.8
    clang = metal(rng, 112, 3.0, ratios=(1, 2.756, 3.62, 5.404, 6.9, 8.933, 13.34), tau0=1.4,
                  decay_pow=0.7, amp_pow=0.6, doublet=1.2)
    latch = metal(rng, 880, 0.6, ratios=(1, 1.83, 2.61, 3.74, 5.1), tau0=0.18, amp_pow=0.5)
    latch += burst(rng, 0.6, 1500, 8000, 0.006) * 0.5
    addm(out, np.tanh(1.6 * thud) * 0.9, t0)
    addm(out, lp(clang, 4000) * 0.55, t0 + 0.004)
    addm(out, latch * 0.45, t0 + 0.085)
    ir = make_ir(2.8, seed=22, predelay=0.018, damp=0.6, er=12, er_span=0.07, color_lp=6000, length=3.6)
    return reverb(out, ir, wet=0.55)


@_reg("key_lock", "shot", 1.5, "big key turning in a lock, bolt sliding")
def _key_lock(rng, dur):
    out = np.zeros(N(1.8))
    d = 0.2
    addm(out, bp(white(rng, N(d)), 2000, 6500) * np.hanning(N(d)) * 0.25, 0.02)
    for t0 in (0.3, 0.42, 0.53):
        c = metal(rng, rng.uniform(1900, 2600), 0.12, ratios=(1, 1.7, 2.9), tau0=0.035)
        addm(out, (c + burst(rng, 0.12, 2500, 9000, 0.002) * 0.6) * 0.5, t0)
    clunk = (modal(0.4, [300, 520, 860, 1330], [0.12, 0.09, 0.06, 0.04], [1, .7, .5, .3], rng)
             + thump(0.4, 160, 95, 0.05) + burst(rng, 0.4, None, 3000, 0.006) * 0.6)
    addm(out, clunk * 0.9, 0.68)
    d = 0.42
    sl = friction(rng, d, 700, 3200, 500, 0.6) * env_ar(N(d), 0.05, 0.03)
    addm(out, sl * 0.12, 0.82)
    end = (modal(0.35, [240, 420, 780, 1400], [0.1, 0.07, 0.05, 0.03], [1, .6, .4, .25], rng)
           + thump(0.35, 140, 85, 0.05) * 0.8)
    addm(out, end * 0.8, 1.24)
    return reverb(out, make_ir(1.3, seed=23, color_lp=6000, er=8, er_span=0.04), wet=0.3)


@_reg("footsteps_stone", "shot", 5.2, "6 slow footsteps on stone with echo")
def _footsteps_stone(rng, dur):
    out = np.zeros(N(5.4))
    t = 0.05
    for i in range(6):
        addm(out, step_stone(rng, rng.uniform(0.85, 1.0) * (1.0 if i % 2 == 0 else 0.9)), t)
        t += rng.uniform(0.68, 0.76)
    ir = make_ir(1.6, seed=24, predelay=0.015, color_lp=6000, er=12, er_span=0.06, er_gain=0.8)
    return reverb(out, ir, wet=0.4)


@_reg("march_soldiers", "shot", 4.4, "several men's boots marching in step")
def _march_soldiers(rng, dur):
    out = np.zeros((N(4.4), 2))
    pans = rng.uniform(-0.6, 0.6, 6)
    gains = rng.uniform(0.6, 1.0, 6)
    for s in range(6):
        t = 0.05 + rng.uniform(0, 0.02)
        k = 0
        while t < 3.9:
            g = gains[s] * (0.55 + 0.45 * t / 3.9) * (1.0 if k % 2 == 0 else 0.85)
            add(out, boot(rng) * g, t + rng.normal(0, 0.012), pan=pans[s])
            if rng.random() < 0.35:
                add(out, jingle(rng) * 0.15 * g, t + 0.02, pan=pans[s])
            t += 0.52
            k += 1
    return reverb(out, make_ir(1.1, seed=25, color_lp=6000, er=8, er_span=0.05), wet=0.25)


@_reg("chains_rattle", "shot", 2.3, "iron chains rattling")
def _chains_rattle(rng, dur):
    n = N(2.3)
    t = tvec(n)
    shake = bump(t, 0.45, 0.22) + 0.85 * bump(t, 1.25, 0.25)
    out = np.zeros((n, 2))
    for tt in event_times(rng, 2.0, lambda x: 140.0 * (bump(x, 0.45, 0.22) + 0.85 * bump(x, 1.25, 0.25))):
        p = metal(rng, rng.uniform(1800, 4200), 0.08, ratios=(1, 1.47, 2.09, 2.83), tau0=rng.uniform(0.015, 0.05), amp_pow=0.5)
        p += burst(rng, 0.08, 3000, 10000, 0.0015) * 0.5
        add(out, p * rng.uniform(0.2, 1.0), tt, pan=rng.uniform(-0.35, 0.35))
    for tt in event_times(rng, 2.0, lambda x: 10.0 * (bump(x, 0.45, 0.22) + 0.85 * bump(x, 1.25, 0.25))):
        p = metal(rng, rng.uniform(700, 1300), 0.25, ratios=(1, 1.9, 2.7, 3.8), tau0=rng.uniform(0.06, 0.12), amp_pow=0.5)
        add(out, p * rng.uniform(0.5, 1.0), tt, pan=rng.uniform(-0.3, 0.3))
    del shake
    return reverb(out, make_ir(0.8, seed=26, color_lp=7000), wet=0.2)


@_reg("scratch_stone", "shot", 4.2, "muffled rhythmic scratching on stone behind a wall")
def _scratch_stone(rng, dur):
    out = np.zeros(N(4.2))
    t = 0.1
    while t < 3.7:
        for _ in range(int(rng.integers(3, 5))):
            sd = rng.uniform(0.22, 0.38)
            addm(out, scrape(rng, sd) * rng.uniform(0.6, 1.0), t)
            if rng.random() < 0.5:
                addm(out, thump(0.1, 240, 150, 0.015) * 0.3 + burst(rng, 0.1, None, 1500, 0.01) * 0.2, t)
            t += sd + rng.uniform(0.08, 0.18)
            if t > 3.7:
                break
        t += rng.uniform(0.35, 0.7)
    y = lp(out, 1100)
    y = y + reson(y, 320, 2.5) * 0.5
    return reverb(y, make_ir(0.7, seed=27, color_lp=2500), wet=0.25)


@_reg("stone_slide", "shot", 2.6, "heavy stone slab dragged")
def _stone_slide(rng, dur):
    out = np.zeros(N(2.9))
    d = 2.1
    m = N(d)
    tm = tvec(m)
    rate = 35 + 20 * SRand(rng, d + 0.5, 3, 0, 1)(tm)
    cr = creak(rng, d, rate, [(85, 3, 1.0), (165, 4, 0.8), (260, 5, 0.6), (420, 5, 0.4), (700, 6, 0.25)], jitter=0.15)
    grind = bp(brown(rng, m), 60, 900) * (0.7 + 0.3 * SRand(rng, d + 0.5, 8, 0, 1)(tm))
    env = np.minimum(1, tm / 0.25) * np.clip((d - tm) / 0.08, 0, 1)
    addm(out, (norm_rms(cr) * 0.7 + norm_rms(grind) * 0.8) * env * 0.5, 0.05)
    stop = thump(0.6, 90, 48, 0.12) + burst(rng, 0.6, None, 700, 0.05) * 0.7
    addm(out, stop, 0.05 + d - 0.03)
    return reverb(out, make_ir(1.2, seed=28, color_lp=5000), wet=0.3)


@_reg("drip", "shot", 2.6, "single water drop with echo")
def _drip(rng, dur):
    out = np.zeros(N(2.6))
    addm(out, drop(rng), 0.02)
    ir = make_ir(2.4, seed=29, predelay=0.02, color_lp=7000, er=10, er_span=0.06, damp=0.4)
    return reverb(out, ir, wet=0.55)


@_reg("splash_big", "shot", 2.8, "body hitting the sea from a height")
def _splash_big(rng, dur):
    n = N(2.8)
    out = np.zeros((n, 2))
    t0 = 0.02
    add(out, lp(burst(rng, 0.5, 250, None, 0.012), 7000) * 1.0 + thump(0.5, 95, 40, 0.14) * 1.1, t0)

    def g(f, tt):
        x = tt.ravel() - t0
        xp = np.maximum(x, 0)
        e = np.where(x < 0, 0.0, (1 - np.exp(-xp / 0.015)) * np.exp(-xp / 0.42))
        fc = 2600 * np.exp(-xp / 0.3) + 480
        return _gauss_band(f, fc[None, :], 1.15) * _tilt(f, 400.0, 0.5) * e[None, :]

    for c in range(2):
        out[:, c] += norm_peak(shaped_noise(rng, n, g, nfft=1024, hop=256)) * 0.9
    m = N(1.8)
    for c in range(2):
        spray = lp(hp(white(rng, m), 2500), 8000) * env_exp(m, 0.5, attack=0.06)
        out[N(t0):N(t0) + m, c] += norm_peak(spray) * 0.12
    for _ in range(int(rng.integers(70, 120))):
        tt = 0.2 + rng.exponential(0.5)
        if tt > 2.5:
            continue
        a = rng.uniform(0.05, 0.25) * np.exp(-(tt - 0.2) / 0.9)
        add(out, bubble(rng, rng.uniform(1000, 3200), rng.uniform(0.004, 0.012), rng.uniform(1.3, 2.0)), tt,
            gain=a, pan=rng.uniform(-0.7, 0.7))
    w = lp(brown(rng, N(1.0)), 130) * env_exp(N(1.0), 0.3, attack=0.03)
    add(out, norm_peak(w) * 0.45, t0 + 0.01)
    return reverb(out, make_ir(0.7, seed=30, color_lp=8000), wet=0.1)


@_reg("plunge_underwater", "shot", 3.2, "whoosh into water then muffled underwater roar")
def _plunge_underwater(rng, dur):
    T = 3.2
    n = N(T)
    out = np.zeros((n, 2))
    t0 = 0.02
    add(out, lp(burst(rng, 0.6, 300, None, 0.01), 5000) * 0.8 + thump(0.6, 80, 38, 0.2) * 1.0, t0)
    turb = SRand(rng, T + 1, 6.0, 0.7, 1.0)

    def g(f, tt):
        x = tt.ravel() - t0
        xp = np.maximum(x, 0)
        fc = (5000 * np.exp(-xp / 0.09) + 380)[None, :]
        amp = np.where(x < 0, 0.0, (1 - np.exp(-xp / 0.01)) * (0.35 + 0.65 * np.exp(-xp / 0.25)))
        amp = amp * np.clip((T - 0.1 - x) / 0.9, 0, 1) * turb(xp)
        return (1 / np.sqrt(1 + (f / fc) ** 4)) * (np.maximum(f, 40) / 100.0) ** -0.55 * amp[None, :]

    for c in range(2):
        out[:, c] += norm_peak(shaped_noise(rng, n, g, nfft=1024, hop=256)) * 0.8
    t = tvec(n)
    rumble = lp(brown(rng, n), 160) * np.clip(t / 0.15, 0, 1) * np.clip((T - t) / 0.8, 0, 1)
    out += st(norm_peak(rumble) * 0.5)
    bub = np.zeros((n, 2))
    for _ in range(int(rng.integers(40, 80))):
        tt = 0.15 + rng.exponential(0.6)
        if tt > 2.4:
            continue
        add(bub, bubble(rng, rng.uniform(250, 1100), rng.uniform(0.008, 0.025), rng.uniform(1.3, 1.8)), tt,
            gain=rng.uniform(0.3, 1.0) * np.exp(-(tt - 0.15) / 1.2), pan=rng.uniform(-0.6, 0.6))
    out += lp(norm_peak(bub), 1500) * 0.35
    return out


@_reg("bubbles", "shot", 2.2, "stream of bubbles")
def _bubbles(rng, dur):
    out = np.zeros((N(2.2), 2))
    for _ in range(int(rng.integers(55, 85))):
        tt = rng.beta(2, 3) * 1.9
        f0 = np.exp(rng.uniform(np.log(300), np.log(1500)))
        add(out, bubble(rng, f0, rng.uniform(0.006, 0.02), rng.uniform(1.3, 1.9)), tt,
            gain=rng.uniform(0.3, 1.0) * (400 / f0) ** 0.3, pan=rng.uniform(-0.4, 0.4))
    return reverb(lp(out, 5000), make_ir(0.4, seed=31), wet=0.12)


@_reg("knife_rip", "shot", 1.3, "blade stabbing and ripping a canvas sack")
def _knife_rip(rng, dur):
    out = np.zeros(N(1.3))
    addm(out, burst(rng, 0.15, 400, 3500, 0.006) * 0.5 + thump(0.15, 220, 110, 0.02) * 0.35, 0.02)
    d = 0.82
    m = N(d)
    tm = tvec(m)
    rate = 600 + 1800 * (tm / d) ** 1.3
    env = np.minimum(1, tm / 0.05) * np.clip((d - tm) / 0.1, 0, 1) * (0.6 + 0.4 * SRand(rng, d + 0.2, 14, 0, 1)(tm))
    rip = grains(rng, m, rate, bp(white(rng, 64), 1200, 7000) * np.hanning(64))
    tear = bp(white(rng, m), 900, 4500)
    fwip = bp(white(rng, m), 150, 650)
    rip = lp(rip, 7000)
    body = (norm_rms(rip) * 0.9 + norm_rms(tear) * 0.5 + norm_rms(fwip) * 0.3) * env
    addm(out, norm_peak(body) * 0.9, 0.12)
    addm(out, burst(rng, 0.1, 800, 6000, 0.004) * 0.5, 0.12 + d - 0.02)
    return reverb(out, make_ir(0.45, seed=32, color_lp=6000), wet=0.1)


@_reg("surface_splash", "shot", 1.6, "breaking the water surface, churning")
def _surface_splash(rng, dur):
    n = N(1.6)
    out = np.zeros((n, 2))

    def g(f, tt):
        x = tt.ravel() - 0.02
        xp = np.maximum(x, 0)
        fc = 400 * (2500 / 400) ** np.clip(xp / 0.15, 0, 1)
        e = np.where(x < 0, 0.0, (1 - np.exp(-xp / 0.03)) * np.exp(-xp / 0.3))
        return _gauss_band(f, fc[None, :], 1.0) * _tilt(f, 400.0, 0.5) * e[None, :]

    for c in range(2):
        out[:, c] += norm_peak(shaped_noise(rng, n, g, nfft=1024, hop=256)) * 0.8
    for _ in range(int(rng.integers(6, 11))):
        d = rng.uniform(0.04, 0.1)
        b = burst(rng, d + 0.1, 200, 1500, d / 2, attack=0.004)
        b += reson(b, rng.uniform(180, 350), 5) * 0.8
        add(out, norm_peak(b) * rng.uniform(0.2, 0.6), rng.uniform(0.1, 1.2), pan=rng.uniform(-0.6, 0.6))
    for _ in range(int(rng.integers(30, 50))):
        tt = rng.uniform(0.15, 1.4)
        add(out, bubble(rng, rng.uniform(1000, 3000), rng.uniform(0.004, 0.012), 1.6), tt,
            gain=rng.uniform(0.04, 0.15), pan=rng.uniform(-0.7, 0.7))
    m = N(1.2)
    add(out, lp(hp(white(rng, m), 2500), 7000) * env_exp(m, 0.4, attack=0.02) * 0.05, 0.03)
    return out


def _thunder(rng, far=False):
    T = 5.5 if far else 6.5
    n = N(T)
    t = tvec(n)
    out = np.zeros((n, 2))
    if not far:
        m = N(0.35)
        tm = tvec(m)
        for c in range(2):
            cr = grains(rng, m, 4000 * np.exp(-tm / 0.07), hp(white(rng, 64), 1200) * np.exp(-np.arange(64) / 10.0))
            crack = (norm_peak(lp(cr, 12000)) * 0.8 + burst(rng, 0.35, 300, 12000, 0.006)
                     + burst(rng, 0.35, 300, 3000, 0.08) * 0.4)
            out[:m, c] += crack
    centers = np.sort(rng.uniform(0.15 if not far else 0.4, 4.0 if not far else 3.6, 6))
    rolls = sum(rng.uniform(0.4, 1.0) * np.exp(-c0 / 2.5) * bump(t, c0, rng.uniform(0.2, 0.6)) for c0 in centers)
    if far:
        decay = np.exp(-t / 1.6) * np.clip(t / 0.4, 0, 1)
        fc = 140
    else:
        decay = np.exp(-t / 2.2) * np.minimum(1, t / 0.05)
        fc = 170
    for c in range(2):
        r = lp(brown(rng, n), fc, 4) * (rolls * 0.8 + decay * 0.6)
        mid = bp(white(rng, n), 120, 700 if not far else 400) * (rolls * 0.8 + decay * 0.3)
        out[:, c] += norm_peak(r) * 0.9 + norm_peak(mid) * (0.18 if not far else 0.1)
    if not far:
        out += st(thump(T, 62, 28, 1.0, glide=0.3) * 0.8)
    else:
        out += st(lp(burst(rng, T, 200, 800, 0.15, attack=0.05), 800) * 0.15)
    out = np.tanh(1.4 * out) / np.tanh(1.4)
    return fade(out, 0, 0.6)


@_reg("thunder_close", "shot", 6.5, "sharp thunder crack then heavy rolling rumble")
def _thunder_close(rng, dur):
    return _thunder(rng, far=False)


@_reg("thunder_far", "shot", 5.5, "distant rolling thunder")
def _thunder_far(rng, dur):
    return _thunder(rng, far=True)


def _boom(rng, d=1.6):
    return (thump(d, 70, 34, 0.38, glide=0.06) + burst(rng, d, None, 420, 0.22, attack=0.003) * 1.1
            + burst(rng, d, 250, 1300, 0.03) * 0.5)


@_reg("cannon_far", "shot", 4.4, "distant cannon boom with echoes across water")
def _cannon_far(rng, dur):
    out = np.zeros((N(4.4), 2))
    b = lp(_boom(rng), 1500)
    add(out, b, 0.03)
    for dl, g, fc, p in ((0.42, 0.36, 700, -0.5), (0.95, 0.24, 520, 0.6), (1.62, 0.13, 380, -0.3), (2.3, 0.07, 300, 0.4)):
        add(out, lp(b, fc), 0.03 + dl, gain=g, pan=p)
    ir = make_ir(3.0, seed=33, color_lp=1500, damp=0.8, predelay=0.05)
    return reverb(out, ir, wet=0.3)


@_reg("whoosh", "shot", 1.1, "fast transition swoosh")
def _whoosh(rng, dur):
    T = 1.1
    n = N(T)
    t = tvec(n)
    pk = 0.48

    def env_at(x):
        return np.where(x < pk, np.clip(x / pk, 0, 1) ** 2.2, np.exp(-(x - pk) / 0.18))

    def g(f, tt):
        x = tt.ravel()
        fc = np.where(x < pk, 450 * (3200 / 450) ** np.clip(x / pk, 0, 1),
                      3200 * (1100 / 3200) ** np.clip((x - pk) / (T - pk), 0, 1))
        return _gauss_band(f, fc[None, :], 0.9) * _tilt(f, 400.0, 0.5) * env_at(x)[None, :]

    m = norm_peak(shaped_noise(rng, n, g, nfft=1024, hop=256))
    body = norm_peak(bp(white(rng, n), 150, 600) * env_at(t)) * 0.3
    return pan2(m + body, np.clip((t - pk) / 0.5, -0.9, 0.9))


@_reg("whoosh_deep", "shot", 2.2, "slow cinematic low whoosh")
def _whoosh_deep(rng, dur):
    T = 2.2
    n = N(T)
    t = tvec(n)
    pk = 1.15

    def env_at(x):
        return np.where(x < pk, np.clip(x / pk, 0, 1) ** 2.0, np.exp(-(x - pk) / 0.35))

    def g(f, tt):
        x = tt.ravel()
        fc = np.where(x < pk, 200 * (1200 / 200) ** np.clip(x / pk, 0, 1),
                      1200 * (250 / 1200) ** np.clip((x - pk) / (T - pk), 0, 1))[None, :]
        return (1 / np.sqrt(1 + (f / fc) ** 4)) * (f / (f + 40.0)) * env_at(x)[None, :]

    out = np.stack([shaped_noise(rng, n, g, 2048, 512), shaped_noise(rng, n, g, 2048, 512)], 1)
    out = norm_peak(out)
    sub = np.sin(TWO_PI * 45 * t) * env_at(t)
    out += st(sub * 0.4)
    pan = 0.3 * np.sin(np.pi * t / T)
    a = (pan + 1) * np.pi / 4
    return out * np.stack([np.cos(a), np.sin(a)], 1) * np.sqrt(2)


@_reg("impact_boom", "shot", 4.0, "cinematic sub-bass hit with tail")
def _impact_boom(rng, dur):
    T = 4.0
    n = N(T)
    t = tvec(n)
    f = 40 + 50 * np.exp(-t / 0.08)
    sub = np.sin(TWO_PI * np.cumsum(f) / SR) * env_exp(n, 1.1, attack=0.002)
    sub = 0.7 * sub + 0.3 * np.tanh(2.5 * sub) / np.tanh(2.5)
    y = sub + burst(rng, T, None, 4000, 0.012) * 0.7 + burst(rng, T, 200, 1500, 0.05) * 0.5
    return reverb(y, make_ir(2.8, seed=34, color_lp=2500, damp=0.7), wet=0.45)


@_reg("riser", "shot", 4.0, "tension riser ending abruptly")
def _riser(rng, dur):
    T = 4.0
    n = N(T)
    t = tvec(n)
    u = t / T

    def g(f, tt):
        x = np.clip(tt.ravel() / T, 0, 1)
        fc = 200 * 30 ** x
        return _gauss_band(f, fc[None, :], 1.0) * _tilt(f, 500.0, 0.3) * (x ** 2.2)[None, :]

    out = np.stack([shaped_noise(rng, n, g, 1024, 256), shaped_noise(rng, n, g, 1024, 256)], 1)
    out = norm_peak(out) * 0.8
    fr = 110 * 8 ** u
    trem = 1 - 0.3 * (0.5 + 0.5 * np.sin(TWO_PI * np.cumsum(4 + 12 * u) / SR))
    for c, det in ((0, 0.997), (1, 1.003)):
        ph = TWO_PI * np.cumsum(fr * det) / SR
        tone = sum(np.sin(k * ph) / k for k in range(1, 7))
        out[:, c] += norm_peak(tone) * 0.35 * u ** 2 * trem
    out = lp(out, 9000)
    return fade(out, 0, 0.008)


@_reg("paper_rustle", "shot", 1.1, "paper handled and rustled")
def _paper_rustle(rng, dur):
    n = N(1.1)
    t = tvec(n)
    env = bump(t, 0.2, 0.09) + 0.8 * bump(t, 0.62, 0.13)
    kern = bp(white(rng, 64), 1500, 8000) * np.exp(-np.arange(64) / 8.0)
    out = np.zeros((n, 2))
    for c in range(2):
        cr = lp(grains(rng, n, 900 * env, kern), 8000)
        sw = bp(white(rng, n), 700, 5000) * env
        out[:, c] = norm_peak(cr) * 0.8 + norm_peak(sw) * 0.5
    return reverb(out, make_ir(0.4, seed=35, color_lp=7000), wet=0.08)


@_reg("pen_scratch", "shot", 3.0, "quill scratching on paper (dur extends)", uses_dur=True)
def _pen_scratch(rng, dur):
    T = 3.0 if dur is None else max(0.5, float(dur))
    n = N(T)
    out = np.zeros(n)
    t = 0.05
    while t < T - 0.25:
        for _ in range(int(rng.integers(3, 7))):
            sd = rng.uniform(0.08, 0.35)
            if t + sd > T - 0.05:
                break
            m = N(sd)
            tm = tvec(m)
            s = lp(hp(white(rng, m), 1500), 6000)
            rough = np.abs(lp(white(rng, m), 600))
            s *= 0.4 + 0.6 * rough / (rough.max() + 1e-9)
            s *= env_ar(m, 0.015, 0.03) * (0.6 + 0.4 * SRand(rng, sd + 0.1, 15, 0, 1)(tm))
            s += bp(white(rng, m), 300, 1200) * env_ar(m, 0.015, 0.03) * 0.25
            addm(out, s * rng.uniform(0.6, 1.0), t)
            t += sd + rng.uniform(0.03, 0.12)
        if rng.random() < 0.3 and t < T - 0.1:
            addm(out, burst(rng, 0.05, 2000, 8000, 0.004) * 0.5, t)
        t += rng.uniform(0.15, 0.35)
    return reverb(out, make_ir(0.35, seed=36, color_lp=8000), wet=0.08)


@_reg("fire_ignite", "shot", 2.5, "paper catching fire: soft whoomp then crackling flames")
def _fire_ignite(rng, dur):
    T = 2.5
    n = N(T)
    t = tvec(n)
    out = np.zeros((n, 2))
    add(out, burst(rng, 0.8, None, 700, 0.25, attack=0.04) + thump(0.8, 110, 60, 0.12) * 0.4, 0.1)
    f = fire(rng, T, intensity=1.6)
    ramp_ = np.clip((t - 0.15) / 0.65, 0, 1) ** 1.5
    out += f * ramp_[:, None] * 3.0
    return fade(out, 0, 0.3)


@_reg("coins_cascade", "shot", 3.0, "a stream of gold coins pouring")
def _coins_cascade(rng, dur):
    n = N(3.0)
    out = np.zeros((n, 2))

    def dens(x):
        return np.clip(x / 0.12, 0, 1) * np.clip((2.8 - x) / 0.8, 0, 1)

    for tt in event_times(rng, 2.8, lambda x: 120.0 * dens(x)):
        f0 = np.exp(rng.uniform(np.log(2400), np.log(5200)))
        c = coin_ring(rng, f0, rng.uniform(0.04, 0.18), 0.5) + burst(rng, 0.5, 3000, 12000, 0.0006) * 0.4
        add(out, c * rng.uniform(0.2, 1.0), tt, pan=rng.uniform(-0.6, 0.6))
    for tt in event_times(rng, 2.8, lambda x: 30.0 * dens(x)):
        c = coin_ring(rng, rng.uniform(1200, 2000), rng.uniform(0.03, 0.08), 0.3)
        add(out, c * rng.uniform(0.2, 0.6), tt, pan=rng.uniform(-0.5, 0.5))
    for _ in range(int(rng.integers(6, 11))):
        add(out, thump(0.2, 200, 120, 0.03) * 0.3 + burst(rng, 0.2, None, 1500, 0.02) * 0.2, rng.uniform(0.2, 2.6),
            pan=rng.uniform(-0.4, 0.4))
    return reverb(lp(out, 11000), make_ir(1.0, seed=37, color_lp=8000), wet=0.2)


@_reg("coin_drop", "shot", 2.3, "single coin dropped on stone, bouncing and spinning to rest")
def _coin_drop(rng, dur):
    out = np.zeros(N(2.3))
    f0 = rng.uniform(3600, 4300)
    t = 0.04
    for gap, amp in ((0.17, 1.0), (0.115, 0.55), (0.08, 0.36), (0.055, 0.24)):
        hit = coin_ring(rng, f0, 0.5 * amp + 0.15, 1.2) * amp + burst(rng, 1.2, 2000, 10000, 0.0015) * 0.6 * amp
        addm(out, hit, t)
        t += gap
    gap, amp = 0.045, 0.22
    while gap > 0.004 and t < 1.9:
        addm(out, coin_ring(rng, f0 * rng.uniform(0.995, 1.005), 0.12, 0.4) * amp
             + burst(rng, 0.4, 3000, 10000, 0.0008) * 0.3 * amp, t)
        t += gap
        gap *= 0.93
        amp *= 0.97
    return reverb(out, make_ir(0.8, seed=38, color_lp=9000), wet=0.15)


@_reg("gems_sparkle", "shot", 3.0, "magical glittering shimmer of jewels")
def _gems_sparkle(rng, dur):
    n = N(3.2)
    out = np.zeros((n, 2))
    notes = [2349.3, 2637.0, 2960.0, 3520.0, 3951.1, 4698.6, 5274.0, 5919.9]
    times = event_times(rng, 2.6, lambda x: 22.0 * bump(x, 1.0, 0.55))
    for i, tt in enumerate(times):
        s = sparkle(rng, notes[int(rng.integers(len(notes)))] * rng.uniform(0.998, 1.002), rng.uniform(0.12, 0.5))
        add(out, s * rng.uniform(0.3, 1.0), tt, pan=rng.uniform(-0.8, 0.8))
        add(out, s * 0.3, tt + 0.11, pan=(-1) ** i * 0.8)
    t = tvec(n)
    sh = hp(white(rng, n), 5000) * bump(t, 1.0, 0.6)
    out += st(norm_peak(sh) * 0.05)
    out = lp(out, 12000)
    return reverb(out, make_ir(2.0, seed=39, color_lp=9000), wet=0.35)


@_reg("chest_creak_open", "shot", 2.0, "old wooden chest lid creaking open")
def _chest_creak_open(rng, dur):
    out = np.zeros(N(2.1))
    addm(out, modal(0.1, [1400, 2300, 3600], [0.03, 0.02, 0.012], [1, .6, .3], rng) * 0.5
         + thump(0.1, 220, 150, 0.015) * 0.4, 0.04)
    d = 1.45
    m = N(d)
    tm = tvec(m)
    rate = np.interp(tm, [0, 0.5, 1.1, d], [60, 180, 130, 90])
    c = creak(rng, d, rate, [(220, 5, 1.0), (480, 6, 0.8), (910, 7, 0.5), (1650, 8, 0.3)], jitter=0.06)
    c *= np.minimum(1, tm / 0.1) * np.clip((d - tm) / 0.15, 0, 1) * (0.7 + 0.3 * SRand(rng, d + 0.1, 6, 0, 1)(tm))
    addm(out, norm_peak(c) * 0.6, 0.15)
    d2 = 0.4
    m2 = N(d2)
    sq = creak(rng, d2, np.linspace(320, 480, m2), [(900, 9, 1.0), (1500, 9, 0.5)], jitter=0.05)
    addm(out, norm_peak(sq * np.sin(np.pi * np.arange(m2) / m2)) * 0.25, 0.9)
    addm(out, thump(0.3, 140, 90, 0.05) * 0.6 + modal(0.3, [180, 410, 760], [0.06, 0.04, 0.03], [1, .6, .3], rng) * 0.6, 1.65)
    return reverb(out, make_ir(1.2, seed=40, color_lp=5000), wet=0.25)


@_reg("pickaxe_stone", "shot", 3.0, "three pick strikes on rock")
def _pickaxe_stone(rng, dur):
    out = np.zeros(N(3.0))
    for t0 in (0.05, 1.0, 1.95):
        y = metal(rng, rng.uniform(1600, 1800), 0.6, ratios=(1, 2.3, 3.9, 5.1), tau0=0.22, amp_pow=0.6)
        y += burst(rng, 0.6, 500, 5000, 0.015) * 0.8 + thump(0.6, 160, 100, 0.04) * 0.7
        addm(out, y, t0)
        for _ in range(int(rng.integers(8, 20))):
            dt = rng.uniform(0.05, 0.5)
            addm(out, burst(rng, 0.04, 2000, 6000, rng.uniform(0.001, 0.003)) * rng.uniform(0.05, 0.25) * np.exp(-dt / 0.25),
                 t0 + dt)
    return reverb(out, make_ir(1.1, seed=41, color_lp=6000), wet=0.25)


@_reg("rock_explosion", "shot", 4.0, "gunpowder blast inside rock, muffled, debris falling")
def _rock_explosion(rng, dur):
    T = 4.0
    n = N(T)
    out = np.zeros((n, 2))
    blast = thump(1.8, 55, 28, 0.7) + burst(rng, 1.8, None, 500, 0.5, attack=0.004) * 1.0 + burst(rng, 1.8, 300, 1500, 0.04) * 0.5
    add(out, np.tanh(2.0 * blast) / np.tanh(2.0), 0.03)
    for tt in event_times(rng, 3.3, lambda x: 25.0 * np.exp(-(x - 0.3) / 0.9) * (x > 0.3)):
        sz = rng.uniform(0.2, 1.0)
        r = thump(0.25, 120 + 150 * (1 - sz), 70, 0.04) * sz + burst(rng, 0.25, 500, 4000, 0.01) * 0.6
        add(out, r * rng.uniform(0.1, 0.35), tt, pan=rng.uniform(-0.7, 0.7))
    t = tvec(n)
    for c in range(2):
        g = lp(grains(rng, n, 400 * np.exp(-t / 1.2), bp(white(rng, 64), 1000, 5000) * np.hanning(64)), 6000)
        out[:, c] += norm_peak(g) * 0.1
        out[:, c] += norm_peak(hp(white(rng, n), 1500) * env_exp(n, 1.2, attack=0.05)) * 0.04
    return reverb(out, make_ir(2.0, seed=42, color_lp=5000), wet=0.35)


@_reg("rock_roll", "shot", 3.2, "big boulder tumbling down a slope")
def _rock_roll(rng, dur):
    T = 3.2
    n = N(T)
    t = tvec(n)
    out = np.zeros((n, 2))
    tt = 0.1
    while tt < 2.4:
        f0 = rng.uniform(90, 140)
        r = thump(0.4, f0, f0 * 0.55, rng.uniform(0.08, 0.15)) + burst(rng, 0.4, 300, 3000, 0.03) * 0.6
        add(out, r * rng.uniform(0.5, 0.9) * min(1.0, 0.5 + tt / 2.0), tt, pan=-0.5 + tt / 2.4)
        tt += rng.uniform(0.18, 0.45)
    add(out, thump(0.8, 110, 45, 0.25) * 1.2 + burst(rng, 0.8, 200, 2500, 0.05) * 0.8, 2.5, pan=0.5)
    rumble = lp(brown(rng, n), 250) * np.clip(t / 0.2, 0, 1) * np.clip((2.55 - t) / 0.2, 0, 1) * SRand(rng, T + 1, 8, 0.5, 1)(t)
    out += pan2(norm_peak(rumble) * 0.3, np.clip(-0.5 + t / 2.4, -0.6, 0.6))
    for _ in range(int(rng.integers(10, 20))):
        dt = 2.5 + rng.exponential(0.2)
        add(out, burst(rng, 0.05, 1500, 6000, 0.003) * rng.uniform(0.05, 0.2), dt, pan=rng.uniform(0.2, 0.8))
    return reverb(out, make_ir(1.0, seed=43, color_lp=6000), wet=0.2)


@_reg("sail_flap", "shot", 2.0, "sail snapping and fluttering in wind")
def _sail_flap(rng, dur):
    T = 2.0
    n = N(T)
    out = np.zeros((n, 2))
    w = wind(rng, T, strength=1.0, gust_rate=1.0, whistle=0.0, base_fc=700.0, gust_lo=0.4)
    out += w * 0.6
    for t0 in (0.15 + rng.uniform(0, 0.05), 0.75 + rng.uniform(0, 0.1), 1.25 + rng.uniform(0, 0.1)):
        d = rng.uniform(0.3, 0.6)
        m = N(d)
        tm = tvec(m)
        snap = lp(hp(white(rng, m), 300), 6000) * env_exp(m, 0.006)
        flut = bp(white(rng, m), 150, 1800) * (1 + 0.8 * np.sin(TWO_PI * rng.uniform(12, 18) * tm)) * env_exp(m, 0.18, 0.01)
        add(out, norm_peak(snap) * 1.0 + norm_peak(flut) * 0.6, t0, pan=rng.uniform(-0.3, 0.3))
    return out


@_reg("ship_creak", "shot", 2.5, "wooden hull creak")
def _ship_creak(rng, dur):
    out = np.zeros(N(2.6))
    d = 1.9
    m = N(d)
    tm = tvec(m)
    r = np.interp(tm, [0, 0.9, d], [45, 70, 40])
    c = creak(rng, d, r, [(140, 4, 1.0), (260, 5, 0.8), (530, 6, 0.5), (980, 7, 0.3)], jitter=0.08)
    addm(out, norm_peak(c * np.sin(np.pi * tm / d) ** 1.2), 0.15)
    d2 = 0.6
    m2 = N(d2)
    c2 = creak(rng, d2, np.linspace(150, 220, m2), [(400, 6, 1.0), (850, 7, 0.6)], jitter=0.06)
    addm(out, norm_peak(c2 * np.sin(np.pi * np.arange(m2) / m2)) * 0.4, 0.95)
    return reverb(out, make_ir(0.6, seed=44, color_lp=5000), wet=0.2)


@_reg("ship_bell", "shot", 4.0, "ship's bell rung twice")
def _ship_bell(rng, dur):
    out = np.zeros(N(4.0))
    f = rng.uniform(700, 780)
    addm(out, bell(rng, f, 1.6, 4.0, strike=0.35), 0.05)
    addm(out, bell(rng, f, 1.6, 3.5, strike=0.35) * 0.95, 0.55)
    out = reverb(out, make_ir(0.8, seed=45, color_lp=7000), wet=0.15)
    return fade(out, 0, 0.5)


@_reg("church_bells", "shot", 8.0, "bronze church bells pealing")
def _church_bells(rng, dur):
    out = np.zeros(N(8.0))
    primes = (392.0, 329.6, 261.6)
    t = 0.05
    for rnd in range(3):
        for i, f in enumerate(primes):
            addm(out, bell(rng, f * rng.uniform(0.998, 1.002), 4.5, 8.0 - t, doublet=1.0) * (1.0 - 0.1 * i), t)
            t += 0.75 + rng.normal(0, 0.03)
        t += 0.15
    out = lp(out, 6000)
    out = reverb(out, make_ir(2.2, seed=46, color_lp=4500), wet=0.35)
    return fade(out, 0, 1.0)


@_reg("gull", "shot", 3.0, "2-3 seagull calls")
def _gull(rng, dur):
    return reverb(gull(rng)[:N(3.0)], make_ir(1.2, seed=47, color_lp=5000), wet=0.25)


@_reg("horse_carriage", "shot", 6.0, "horse trotting with carriage wheels passing left to right")
def _horse_carriage(rng, dur):
    y = horse_pass(rng, 6.0, center=3.1, direction=1.0)
    return reverb(y, make_ir(1.0, seed=48, color_lp=6000), wet=0.2)


@_reg("glass_clink", "shot", 1.0, "two glasses touching in a toast")
def _glass_clink(rng, dur):
    out = np.zeros(N(1.1))
    addm(out, clink(rng, 1.05), 0.02)
    out = reverb(out, make_ir(0.6, seed=49, color_lp=9000), wet=0.15)
    return fade(out, 0, 0.15)


@_reg("glove_slap", "shot", 0.6, "a glove slapped across a face")
def _glove_slap(rng, dur):
    out = np.zeros(N(0.7))
    s = lp(white(rng, N(0.3)), 5500) * env_exp(N(0.3), 0.006, attack=0.0003)
    b = burst(rng, 0.3, 200, 2000, 0.02)
    s += reson(b, 380, 2) * 0.8 + reson(b, 900, 3) * 0.5 + thump(0.3, 200, 140, 0.015) * 0.4
    addm(out, s, 0.02)
    return reverb(out, make_ir(1.2, seed=50, color_lp=6000), wet=0.2)


def _bang(rng):
    d = 0.8
    y = lp(hp(white(rng, N(d)), 150), 8000) * env_exp(N(d), 0.012, attack=0.0002)
    y += lp(white(rng, N(d)), 2000) * env_exp(N(d), 0.05, attack=0.0005) * 0.8
    y += thump(d, 120, 55, 0.12) * 1.0
    return lp(np.tanh(3.0 * y) / np.tanh(3.0), 9000)


@_reg("gunshot_pistol", "shot", 3.0, "flintlock pistol shot indoors with reverb")
def _gunshot_pistol(rng, dur):
    out = np.zeros(N(3.0))
    addm(out, modal(0.1, [2100, 3400, 5200], [0.015, 0.01, 0.008], [1, .6, .4], rng) * 0.25
         + burst(rng, 0.1, 2000, 9000, 0.002) * 0.15, 0.0)
    m = N(0.09)
    addm(out, bp(white(rng, m), 800, 6000) * env_exp(m, 0.03, attack=0.005) * 0.2, 0.035)
    addm(out, _bang(rng), 0.11)
    ir = make_ir(1.4, seed=51, predelay=0.01, color_lp=7000, er=12, er_span=0.05, er_gain=0.8)
    return reverb(out, ir, wet=0.5)


@_reg("gunshot_far", "shot", 3.0, "pistol shot heard from another room, muffled")
def _gunshot_far(rng, dur):
    out = np.zeros(N(3.0))
    addm(out, lp(_bang(rng), 1000, 4), 0.05)
    addm(out, lp(burst(rng, 0.4, None, 150, 0.1), 150) * 0.5, 0.06)
    ir = make_ir(1.0, seed=52, color_lp=2000, damp=0.8)
    return reverb(out, ir, wet=0.7)


@_reg("telegraph_clack", "shot", 3.0, "wooden semaphore arms creaking and clunking into position")
def _telegraph_clack(rng, dur):
    out = np.zeros(N(3.0))
    for ms, me, cl in ((0.05, 0.6, 0.62), (0.85, 1.35, 1.38), (1.6, 2.2, 2.25)):
        d = me - ms
        m = N(d)
        tm = tvec(m)
        c = creak(rng, d, np.linspace(80, 140, m), [(260, 5, 1.0), (600, 6, 0.7), (1300, 7, 0.4)], jitter=0.07)
        c *= np.sin(np.pi * tm / d) ** 0.8
        addm(out, norm_peak(c) * 0.35, ms)
        sq = creak(rng, min(0.25, d), np.linspace(500, 700, N(min(0.25, d))), [(1800, 12, 1.0)], jitter=0.04)
        addm(out, norm_peak(sq * np.hanning(len(sq))) * 0.12, ms + 0.1)
        k = modal(0.3, np.array([170, 390, 720, 1250]) * rng.uniform(0.95, 1.05), [0.09, 0.06, 0.04, 0.03], [1, .7, .45, .25], rng)
        k += burst(rng, 0.3, 1000, 6000, 0.003) * 0.5
        addm(out, k, cl)
    return reverb(out, make_ir(0.9, seed=53, color_lp=6000), wet=0.2)


@_reg("gavel", "shot", 2.2, "three gavel knocks in a big hall")
def _gavel(rng, dur):
    out = np.zeros(N(2.4))
    for t0, s in ((0.05, 0.9), (0.42, 0.95), (0.79, 1.0)):
        addm(out, wood_hit(rng) * s, t0)
    return reverb(out, make_ir(2.2, seed=54, predelay=0.02, color_lp=6000, er=10, er_span=0.08), wet=0.5)


@_reg("crowd_gasp", "shot", 3.0, "crowd gasps then murmur rises")
def _crowd_gasp(rng, dur):
    T = 3.0
    n = N(T)
    out = np.zeros((n, 2))
    for _ in range(int(rng.integers(20, 28))):
        d = rng.uniform(0.3, 0.5)
        m = N(d)
        x = white(rng, m)
        v = VOWELS[int(rng.choice([0, 3, 5]))]
        fs = 1.16 if rng.random() < 0.5 else 1.0
        x = reson(x, v[0] * fs, 3) + reson(x, v[1] * fs, 5) * 0.6 + reson(x, v[2] * fs, 8) * 0.3 + hp(x, 3000) * 0.1
        e = np.minimum(1, tvec(m) / rng.uniform(0.04, 0.08)) * np.exp(-tvec(m) / rng.uniform(0.15, 0.3))
        add(out, norm_rms(x * e) * rng.uniform(0.3, 1.0), 0.08 + rng.uniform(0, 0.15), pan=rng.uniform(-0.8, 0.8))
    mur = babble(rng, n, voices=12, lp_lo=1500, lp_hi=3500)
    t = tvec(n)
    out += mur * (np.clip((t - 0.6) / 2.2, 0, 1) ** 1.2)[:, None] * 1.2
    return reverb(lp(out, 5000), make_ir(1.8, seed=55, color_lp=5000), wet=0.4)


@_reg("clock_chime", "shot", 4.0, "clock striking: one rich chime (dur repeats every 1.6 s)", uses_dur=True)
def _clock_chime(rng, dur):
    T = 4.0 if dur is None else max(1.0, float(dur))
    out = np.zeros(N(T))
    times = [0.02]
    if dur is not None:
        while times[-1] + 1.6 <= T - 2.0:
            times.append(times[-1] + 1.6)
    for tc in times:
        ring = modal(T - tc, np.array([220, 444.4, 607.2, 877.8, 1188, 1452]) * rng.uniform(0.999, 1.001),
                     [3.2, 2.4, 1.7, 1.2, 0.8, 0.5], [1.0, 0.45, 0.6, 0.3, 0.2, 0.1], rng, attack=0.001)
        hit = burst(rng, 0.1, 800, 5000, 0.004) * 0.2
        ring[:len(hit)] += hit[:len(ring)]
        addm(out, ring, tc)
    out = reverb(out, make_ir(1.0, seed=56, color_lp=6000), wet=0.2)
    return fade(out, 0, 0.5)


@_reg("body_fall", "shot", 1.0, "body falling to the floor")
def _body_fall(rng, dur):
    out = np.zeros(N(1.1))
    main = thump(0.6, 95, 45, 0.09) + burst(rng, 0.6, None, 600, 0.07, attack=0.003) + burst(rng, 0.6, 300, 2500, 0.08, attack=0.01) * 0.3
    addm(out, main, 0.03)
    addm(out, thump(0.4, 140, 80, 0.04) * 0.4 + burst(rng, 0.4, None, 900, 0.03) * 0.3, 0.17)
    return reverb(out, make_ir(0.7, seed=57, color_lp=5000), wet=0.2)


@_reg("digging_shovel", "shot", 4.0, "spade digging into earth, rhythmic (dur extends)", uses_dur=True)
def _digging_shovel(rng, dur):
    T = 4.0 if dur is None else max(1.2, float(dur))
    out = np.zeros(N(T))
    t = 0.05
    while t < T - 0.9:
        m = N(0.12)
        addm(out, bp(white(rng, m), 1200, 4500) * env_exp(m, 0.05, 0.005) * 0.6, t)
        m = N(0.18)
        cr = lp(grains(rng, m, 900, lp(white(rng, 48), 2500) * np.hanning(48)), 3000)
        addm(out, norm_peak(cr * env_exp(m, 0.08, 0.005)) * 0.5, t + 0.02)
        addm(out, lp(burst(rng, 0.2, None, 300, 0.06), 300) * 0.5, t + 0.02)
        m = N(0.3)
        sc = grains(rng, m, 600, bp(white(rng, 48), 500, 3000) * np.hanning(48))
        addm(out, norm_peak(sc * np.sin(np.pi * np.arange(m) / m)) * 0.4, t + 0.6)
        addm(out, lp(burst(rng, 0.25, None, 400, 0.1, attack=0.01), 400) * 0.3, t + 0.75)
        t += 1.05 * rng.uniform(0.9, 1.1)
    return reverb(out, make_ir(0.5, seed=58, color_lp=5000), wet=0.08)


@_reg("wind_gust", "shot", 3.0, "single gust of wind")
def _wind_gust(rng, dur):
    T = 3.0
    n = N(T)
    t = tvec(n)
    env_t = lambda x: np.where(x < 1.1, np.clip(x / 1.1, 0, 1) ** 1.5, np.exp(-(x - 1.1) / 0.6))

    def g(f, tt):
        x = tt.ravel()
        e = env_t(x)
        fc = (500 + 900 * e)[None, :]
        G = _lp2(f, fc) * (f / (f + 80.0)) * (np.maximum(f, 100) / 100.0) ** -0.3 * e[None, :]
        f1 = (500 + 400 * e)[None, :]
        G += 0.5 * (e ** 2)[None, :] * np.exp(-0.5 * ((f - f1) / 25.0) ** 2)
        f2 = (1300 + 400 * e)[None, :]
        G += 0.25 * (e ** 2)[None, :] * np.exp(-0.5 * ((f - f2) / 35.0) ** 2)
        return G

    out = np.stack([shaped_noise(rng, n, g, 4096, 1024), shaped_noise(rng, n, g, 4096, 1024)], 1)
    pan = -0.4 + 0.8 * t / T
    a = (pan + 1) * np.pi / 4
    return out * np.stack([np.cos(a), np.sin(a)], 1) * np.sqrt(2)


@_reg("candle_blow", "shot", 1.0, "breath blowing out a candle")
def _candle_blow(rng, dur):
    out = np.zeros(N(1.0))
    m = N(0.4)
    x = white(rng, m)
    br = reson(x, 1200, 1.5) + reson(x, 2600, 2.0) * 0.5 + lp(hp(x, 300), 4500) * 0.2
    addm(out, br * env_ar(m, 0.05, 0.15), 0.02)
    addm(out, lp(white(rng, N(0.2)), 300) * env_exp(N(0.2), 0.05) * 1.5, 0.33)
    return reverb(out, make_ir(0.4, seed=59, color_lp=6000), wet=0.08)


@_reg("book_close", "shot", 1.0, "heavy book closing")
def _book_close(rng, dur):
    out = np.zeros(N(1.0))
    m = N(0.06)
    addm(out, bp(white(rng, m), 200, 2000) * np.exp(np.linspace(-3, 0, m)) * 0.4, 0.0)
    y = lp(white(rng, N(0.4)), 5000) * env_exp(N(0.4), 0.004) * 0.8
    y += modal(0.4, [140, 260, 470, 820], [0.06, 0.045, 0.03, 0.02], [1, .7, .45, .25], rng)
    y += thump(0.4, 160, 100, 0.03)
    addm(out, y, 0.06)
    return reverb(out, make_ir(0.8, seed=60, color_lp=6000), wet=0.2)


@_reg("page_turn", "shot", 0.8, "page of a book turning")
def _page_turn(rng, dur):
    n = N(0.8)
    t = tvec(n)
    kern = bp(white(rng, 64), 1500, 8000) * np.exp(-np.arange(64) / 8.0)
    cr = lp(grains(rng, n, 700 * bump(t, 0.08, 0.05) + 200 * bump(t, 0.52, 0.04), kern), 8000)
    sw = bp(white(rng, n), 1000, 6000) * bump(t, 0.3, 0.12)
    y = norm_peak(cr) * 0.5 + norm_peak(sw) * 0.6
    addm(y, lp(white(rng, N(0.1)), 800) * env_exp(N(0.1), 0.02) * 0.3, 0.5)
    return reverb(y, make_ir(0.4, seed=61, color_lp=7000), wet=0.08)


@_reg("magic_shimmer", "shot", 3.0, "soft magical shimmer swell")
def _magic_shimmer(rng, dur):
    T = 3.2
    n = N(T)
    t = tvec(n)
    sw = np.clip(t / 1.2, 0, 1) ** 1.5 * np.clip((T - 0.1 - t) / 1.4, 0, 1)
    trem = 1 - 0.15 * (0.5 + 0.5 * np.sin(TWO_PI * 5 * t))
    out = np.zeros((n, 2))
    for f in (587.33, 739.99, 880.0, 1174.66):
        for c, d in ((0, -1.5), (1, 1.5)):
            out[:, c] += np.sin(TWO_PI * (f + d) * t + rng.uniform(0, TWO_PI)) * sw * trem * 0.25
    for i, tt in enumerate(event_times(rng, 2.6, lambda x: 16.0 * bump(x, 1.5, 0.6))):
        s = sparkle(rng, rng.choice([2349.3, 2960.0, 3520.0, 4698.6, 5919.9]), rng.uniform(0.15, 0.5))
        add(out, s * rng.uniform(0.15, 0.4), tt, pan=(-1) ** i * rng.uniform(0.3, 0.8))
    out += st(norm_peak(hp(white(rng, n), 4000) * sw) * 0.03)
    return reverb(out, make_ir(2.5, seed=62, color_lp=9000), wet=0.45)


@_reg("low_drone_hit", "shot", 6.0, "deep dramatic sub drone hit with reverb")
def _low_drone_hit(rng, dur):
    T = 6.0
    n = N(T)
    t = tvec(n)
    f = 41.2 + 19 * np.exp(-t / 0.05)
    ph = TWO_PI * np.cumsum(f) / SR
    e = env_exp(n, 2.0, attack=0.005)
    y = (np.sin(ph) + 0.4 * np.sin(2 * ph)) * e
    y = 0.6 * y + 0.4 * np.tanh(2.0 * y)
    y += lp(brown(rng, n), 200) * env_exp(n, 1.5, attack=0.02) * 0.4
    y += norm_peak(bp(brown(rng, n), 80, 400)) * env_exp(n, 1.2, attack=0.03) * 0.25
    y += lp(white(rng, n), 1500) * env_exp(n, 0.02) * 0.4
    out = reverb(y, make_ir(4.0, seed=63, color_lp=1200, damp=0.8, length=4.5), wet=0.5)
    return fade(out, 0, 0.8)


@_reg("sack_drag", "shot", 3.0, "heavy body in a canvas sack dragged on stone")
def _sack_drag(rng, dur):
    out = np.zeros(N(3.1))
    for t0 in (0.1, 1.1, 2.0):
        d = rng.uniform(0.55, 0.7)
        m = N(d)
        addm(out, lp(burst(rng, 0.3, None, 250, 0.05), 250) * 0.5, t0)
        dr = friction(rng, d, 300, 2500, rng.uniform(300, 600), 0.5)
        dr = dr + reson(dr, 450, 2) * 0.5
        addm(out, dr * env_ar(m, 0.05, 0.12) * 0.12, t0 + 0.02)
    return reverb(out, make_ir(1.2, seed=64, color_lp=5000), wet=0.3)


@_reg("heartbeat_fast", "shot", 4.0, "fast heartbeat (~110 bpm)")
def _heartbeat_fast(rng, dur):
    return heartbeat_track(rng, N(4.0), 110.0, jitter=0.01, end_pad=0.5)


# ============================================================================
# CLI
# ============================================================================
def analyze(y):
    m = y.mean(1)
    pk = 20 * np.log10(max(float(np.max(np.abs(y))), 1e-12))
    r = 20 * np.log10(max(rms(y), 1e-12))
    f, P = signal.welch(m, fs=SR, nperseg=4096)
    mag = np.sqrt(P)
    cen = float(np.sum(f * mag) / max(np.sum(mag), 1e-12))
    return pk, r, cen, float(np.sum(f * P) / max(np.sum(P), 1e-20))


def _preview():
    import soundfile as sf
    outdir = os.path.join("build", "sfx_preview")
    os.makedirs(outdir, exist_ok=True)
    t_all = time.time()
    print(f"{'name':20s} {'kind':4s} {'len s':>6s} {'peak':>6s} {'rms':>6s} {'centroid':>9s} {'pow-cent':>9s} {'secs':>5s}")
    for name, (kind, dd, _desc) in NAMES.items():
        t0 = time.time()
        y = render(name)
        sf.write(os.path.join(outdir, name + ".wav"), y, SR, subtype="PCM_16")
        pk, r, cen, pcen = analyze(y)
        print(f"{name:20s} {kind:4s} {len(y) / SR:6.2f} {pk:6.1f} {r:6.1f} {cen:8.0f}Hz {pcen:8.0f}Hz {time.time() - t0:5.1f}")
    print(f"total {time.time() - t_all:.1f} s")


def _check():
    problems = []
    for name, (kind, dd, _desc) in NAMES.items():
        y = render(name, seed=3)
        y2 = render(name, seed=3)
        if not np.array_equal(y, y2):
            problems.append(f"{name}: not deterministic")
        if not np.all(np.isfinite(y)):
            problems.append(f"{name}: non-finite samples")
        if y.dtype != np.float32 or y.ndim != 2 or y.shape[1] != 2:
            problems.append(f"{name}: bad shape/dtype {y.shape} {y.dtype}")
        pk, r, cen, _pc = analyze(y)
        dc = float(np.abs(y.mean(0)).max())
        if dc > 1e-3:
            problems.append(f"{name}: DC {dc:.4f}")
        if pk > -0.5:
            problems.append(f"{name}: peak {pk:.1f}")
        if kind == "amb":
            if pk > -5.9:
                problems.append(f"{name}: amb peak {pk:.1f} dBFS")
            y3 = render(name, dur=17.3, seed=1)
            if len(y3) != N(17.3):
                problems.append(f"{name}: dur 17.3 -> {len(y3)} samples")
            # envelope periodicity (lags 1-12 s)
            fr = N(0.05)
            e = np.sqrt(np.mean(y[: len(y) // fr * fr].mean(1).reshape(-1, fr) ** 2, axis=1))
            e = e - e.mean()
            ac = np.correlate(e, e, "full")[len(e) - 1:]
            ac = ac / (ac[0] + 1e-12)
            # periodicity: highest local maximum after the first zero crossing (lags < 12 s)
            zc = np.nonzero(ac[1:240] <= 0)[0]
            seg = ac[zc[0] + 1:240] if zc.size else ac[240:240]
            pk_idx = [i for i in range(1, len(seg) - 1) if seg[i] >= seg[i - 1] and seg[i] >= seg[i + 1]]
            per = float(max(seg[i] for i in pk_idx)) if pk_idx else 0.0
            # clicks: largest sample step relative to local RMS
            d = np.abs(np.diff(y.mean(1)))
            step = float(d.max() / (rms(y) + 1e-12))
            print(f"{name:20s} rms {r:6.1f} peak {pk:6.1f}  env-periodicity {per:4.2f}  max-step/rms {step:5.1f}")
        else:
            y3 = render(name, dur=0.75, seed=1)
            if len(y3) != N(0.75):
                problems.append(f"{name}: dur 0.75 -> {len(y3)} samples")
            if abs(pk + 3.0) > 0.05:
                problems.append(f"{name}: shot peak {pk:.2f}")
            # riser is meant to end on its peak (it cuts into a hit), so its tail is exempt
            tail = float(np.max(np.abs(y[-N(0.01):]))) if len(y) > N(0.01) else 0.0
            if tail > 0.05 and name != "riser":
                problems.append(f"{name}: tail not faded ({tail:.3f})")
    for nm in ("pen_scratch", "digging_shovel", "clock_chime"):
        y = render(nm, dur=7.0)
        if len(y) != N(7.0):
            problems.append(f"{nm}: dur 7.0 -> {len(y)}")
    print("PROBLEMS:" if problems else "all checks passed")
    for p in problems:
        print("  ", p)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "preview"
    if cmd == "preview":
        _preview()
    elif cmd == "check":
        _check()
    else:
        print(__doc__)
