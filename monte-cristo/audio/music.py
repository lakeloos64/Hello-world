#!/usr/bin/env python3
"""
music.py - orchestral score engine for "The Count of Monte Cristo".

Usage (cwd = monte-cristo/):
    /opt/mcv/bin/python audio/music.py CUES.json OUT.wav

CUES.json
    {"total": 1500.0,
     "cues": [{"id": "c01", "mood": "main_theme", "start": 0.0, "dur": 42.5,
               "intensity": 0.8, "fade_in": 2.0, "fade_out": 3.0,
               "accents": [12.3], "end": "resolve"}, ...]}

    end:  "fade"    music runs to the end, the cue's fade_out shapes it (min 50 ms)
          "resolve" the last bar(s) are a held tonic chord that dies away into the end
          "hit"     the music drives into a short orchestral hit whose attack lands
                    HIT_TAIL (0.8 s) before the cue end; its ring fills the last 0.8 s
          "cut"     music runs to the boundary and stops (15 ms anti-click only)
    accents: seconds relative to cue start; an orchestral emphasis (timpani + cymbal +
             brass/strings stab, or harp glissando + cymbal for gentle moods) lands there.

Each cue is composed as MIDI (mido), rendered by the fluidsynth CLI with FluidR3_GM at
48 kHz, post-processed (pedalboard EQ, hall reverb, compression, limiter), levelled per
mood, trimmed to exactly `dur`, faded, and mixed at `start`.  Output: stereo float32 WAV,
48 kHz, length `total`, peak -1 dBFS.  Stems: build/music_work/stems/<id>.wav.
Deterministic: every random choice is seeded from the cue id, mood and duration.
"""
from __future__ import annotations

import itertools
import json
import math
import os
import struct
import subprocess
import sys
import time
import zlib
from dataclasses import dataclass, field
from multiprocessing import Pool

import mido
import numpy as np
import soundfile as sf

SR = 48000
SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
WORK = os.path.join(ROOT, 'build', 'music_work')
PPQ = 960
TPS = 1920            # MIDI ticks per second (file tempo fixed at 120 bpm)
HIT_TAIL = 0.8        # 'hit' endings: hit attack lands this long before the cue end
REVCYM_PEAK = 1.374   # FluidR3 reverse cymbal peaks this long after note-on
RENDER_TAIL = 3.0     # seconds rendered past the cue end (reverb), then trimmed

# --------------------------------------------------------------------------- pitch / chords
PC = {'C': 0, 'B#': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'Fb': 4,
      'E#': 5, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10,
      'Bb': 10, 'B': 11, 'Cb': 11}


def P(name: str) -> int:
    """'D4' -> 62, 'Bb3' -> 58, 'C#5' -> 73."""
    i = 2 if len(name) > 2 and name[1] in '#b' else 1
    return PC[name[:i]] + 12 * (int(name[i:]) + 1)


QUAL = {
    '': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10),
    'maj7': (0, 4, 7, 11), 'dim': (0, 3, 6), 'dim7': (0, 3, 6, 9), 'aug': (0, 4, 8),
    'sus4': (0, 5, 7), 'sus2': (0, 2, 7), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9),
    'm7b5': (0, 3, 6, 10), '7b9': (0, 4, 7, 10, 13), 'add9': (0, 4, 7, 14),
    '9': (0, 4, 7, 10, 14), 'm9': (0, 3, 7, 10, 14), 'mmaj7': (0, 3, 7, 11),
    '7sus4': (0, 5, 7, 10), 'maj9': (0, 4, 7, 11, 14), '5': (0, 7),
    'aug7': (0, 4, 8, 10), 'madd9': (0, 3, 7, 14), 'maj7#11': (0, 4, 7, 11, 18),
    '7#5': (0, 4, 8, 10),
}


@dataclass(frozen=True)
class Chord:
    root: int
    ivs: tuple
    bass: int
    sym: str

    @property
    def pcs(self):
        return sorted({(self.root + i) % 12 for i in self.ivs})

    @property
    def third(self):
        for i in self.ivs[1:]:
            if i in (3, 4):
                return (self.root + i) % 12
        return None

    @property
    def fifth(self):
        for i in self.ivs[1:]:
            if i in (6, 7, 8):
                return (self.root + i) % 12
        return (self.root + 7) % 12

    def t(self, n: int) -> 'Chord':
        return Chord((self.root + n) % 12, self.ivs, (self.bass + n) % 12, self.sym + f'{n:+d}')


def CH(sym: str) -> Chord:
    s, bass = sym, None
    if '/' in s:
        s, b = s.split('/')
        bass = PC[b]
    i = 2 if len(s) > 1 and s[1] in '#b' else 1
    root = PC[s[:i]]
    q = s[i:]
    if q not in QUAL:
        raise ValueError(f'unknown chord quality in {sym!r}')
    return Chord(root, QUAL[q], root if bass is None else bass, sym)


def nearest(pc: int, target: float, lo: int, hi: int) -> int:
    cands = [p for p in range(lo, hi + 1) if p % 12 == pc]
    if not cands:
        cands = [p for p in range(lo - 12, hi + 13) if p % 12 == pc]
    return min(cands, key=lambda p: (abs(p - target), p))


def voicing(ch: Chord, lo: int, hi: int, n: int, prev=None):
    """Choose n chord tones in [lo, hi]: complete chord, good spacing, smooth voice-leading."""
    pcs = ch.pcs
    tones = [p for p in range(lo, hi + 1) if p % 12 in pcs]
    if len(tones) < n:
        tones = [p for p in range(lo - 12, hi + 13) if p % 12 in pcs]
    third = ch.third
    ext = [(ch.root + i) % 12 for i in ch.ivs[3:]]
    best, bestc = None, 1e9
    center = (lo + hi) / 2
    for combo in itertools.combinations(tones, n):
        s = [p % 12 for p in combo]
        c = 0.0
        if n >= 2 and ch.root % 12 not in s:
            c += 5
        if third is not None and n >= 2 and third not in s:
            c += 8
        for x in ext:
            if x not in s:
                c += 1.5
        if third is not None and s.count(third) > 1:
            c += 3
        for a, b in zip(combo, combo[1:]):
            d = b - a
            if d <= 2:
                c += 2.0 if d == 2 else 5.0
            if d > 12:
                c += (d - 12) * 0.7
        if prev is not None and len(prev) == n:
            c += 0.32 * sum(abs(a - b) for a, b in zip(combo, prev))
        else:
            c += 0.12 * abs(sum(combo) / n - center)
        if c < bestc:
            best, bestc = combo, c
    return list(best)


def mel(*bars):
    out = []
    for b in bars:
        notes, off = [], 0.0
        for tok in b.split():
            nme, d = tok.split(':')
            d = float(d)
            notes.append((None if nme == 'r' else P(nme), off, d))
            off += d
        out.append(notes)
    return out


def prog(*bars):
    out = []
    for b in bars:
        cs, off = [], 0.0
        for tok in b.split():
            s, d = tok.rsplit(':', 1)
            d = float(d)
            cs.append((CH(s), off, d))
            off += d
        out.append(cs)
    return out


# --------------------------------------------------------------------------- themes
THEMES = {
    # "Monte Cristo" - noble, tragic.  Rising D-A-D leap, then stepwise fall; lament bass.
    'MAIN_MINOR': dict(meter=4, mel=mel(
        "D4:1.5 A4:.5 D5:2", "C5:1 Bb4:1 A4:1 G4:1", "F4:1.5 G4:.5 A4:1 Bb4:1", "A4:3 E4:1",
        "D4:1.5 A4:.5 D5:2", "F5:1.5 E5:.5 D5:1 Bb4:1", "A4:1 D5:1 C#5:1 E5:1", "D5:4"),
        prog=prog("Dm:4", "Dm7/C:4", "Bbmaj7:4", "A:2 A7:2",
                  "Dm:2 Dm/C:2", "Bb:2 Gm:2", "Dm/A:2 A7:2", "Dm:4")),
    # heroic major variant
    'MAIN_MAJOR': dict(meter=4, mel=mel(
        "D4:1.5 A4:.5 D5:2", "C#5:1 B4:1 A4:1 G4:1", "F#4:1.5 G4:.5 A4:1 B4:1", "A4:3 E4:1",
        "D4:1.5 A4:.5 D5:2", "F#5:1.5 E5:.5 D5:1 B4:1", "A4:1 D5:1 C#5:1 E5:1", "D5:4"),
        prog=prog("D:4", "A7/C#:4", "Bm7:4", "Asus4:2 A:2",
                  "D:2 D7/C:2", "Bm:2 G:2", "D/A:2 A7:2", "D:4")),
    # "Mercedes" - tender, lyrical
    'LOVE_MAJOR': dict(meter=4, mel=mel(
        "A4:1.5 C5:.5 F5:2", "E5:1.5 D5:.5 C5:2", "D5:1 C5:.5 Bb4:.5 A4:1 Bb4:1", "C5:3 A4:.5 Bb4:.5",
        "A4:1.5 C5:.5 F5:2", "A5:1.5 G5:.5 F5:1 D5:1", "F5:1 D5:1 C5:1 E5:1", "F5:4"),
        prog=prog("F:4", "Am7:4", "Bbmaj7:4", "Csus4:2 C7:2",
                  "F:4", "Dm7:4", "Gm7:2 C7:2", "F:4")),
    'LOVE_MINOR': dict(meter=4, mel=mel(
        "A4:1.5 C5:.5 F5:2", "E5:1.5 D5:.5 C5:2", "D5:1 C5:.5 Bb4:.5 A4:1 Bb4:1", "C#5:3 A4:.5 Bb4:.5",
        "A4:1.5 C5:.5 F5:2", "A5:1.5 G5:.5 F5:1 D5:1", "F5:1 D5:1 C#5:1 E5:1", "D5:4"),
        prog=prog("Dm:4", "Am:4", "Bbmaj7:2 Gm:2", "A7:4",
                  "Dm:2 Dm/C:2", "Bbmaj7:4", "Gm:2 A7:2", "Dm:4")),
    # Faria / hope - the main theme's leap, turned upward and warm
    'HOPE': dict(meter=4, mel=mel(
        "Eb4:1.5 Bb4:.5 Eb5:2", "D5:1 Eb5:.5 F5:.5 G5:2", "C5:1.5 D5:.5 Eb5:1 F5:1", "G5:2 F5:2",
        "Eb4:1.5 Bb4:.5 Eb5:2", "D5:1 Eb5:.5 F5:.5 G5:2", "Ab5:1.5 G5:.5 F5:1 D5:1", "Eb5:4"),
        prog=prog("Eb:4", "Bb/D:2 Cm:2", "Ab:2 Bb:2", "Cm:2 Bb:2",
                  "Eb:2 Eb/G:2", "Bb/D:2 Cm:2", "Ab:2 Bb7:2", "Eb:4")),
    # Marseille sea tune, 6/8 written in eighth-note beats; opens with the D-A-D leap
    'SEA': dict(meter=6, mel=mel(
        "D5:2 A4:1 D5:2 E5:1", "F#5:2 E5:1 D5:2 A4:1", "B4:2 D5:1 G5:2 F#5:1", "E5:3 A4:3",
        "D5:2 A4:1 D5:2 E5:1", "F#5:2 G5:1 A5:2 F#5:1", "G5:2 E5:1 C#5:2 E5:1", "D5:6"),
        prog=prog("D:6", "D:3 G:3", "G:6", "A:3 A7:3", "D:6", "Bm:3 D:3", "G:3 A7:3", "D:6")),
    # Catalan wedding dance, 2/4
    'FEAST': dict(meter=2, mel=mel(
        "G4:.5 B4:.5 D5:.5 B4:.5", "C5:.5 E5:.5 D5:.5 B4:.5", "A4:.5 C5:.5 B4:.5 G4:.5",
        "A4:.5 B4:.25 A4:.25 F#4:.5 D4:.5", "G4:.5 B4:.5 D5:.5 G5:.5", "E5:.5 G5:.5 D5:.5 B4:.5",
        "C5:.5 A4:.5 D5:.5 F#4:.5", "G4:1 r:1",
        "D5:.5 D5:.25 E5:.25 F#5:.5 D5:.5", "G5:.5 F#5:.5 E5:.5 D5:.5", "C#5:.5 A4:.5 E5:.5 C#5:.5",
        "D5:1 A4:1", "B4:.5 D5:.5 G5:.5 D5:.5", "C5:.5 E5:.5 A5:.5 E5:.5", "D5:.5 B4:.5 A4:.5 F#4:.5",
        "G4:1 G5:1"),
        prog=prog("G:2", "C:1 G:1", "D7:1 G:1", "D7:2", "G:2", "C:1 G:1", "Am:1 D7:1", "G:2",
                  "D:2", "Em:1 A7:1", "A7:2", "D:2", "G:2", "Am:2", "D7:2", "G:2")),
    # Rome carnival tarantella, 6/8 in eighths
    'TARANTELLA': dict(meter=6, mel=mel(
        "A4:1 E5:1 E5:1 E5:1 D5:1 C5:1", "B4:1 E5:1 E5:1 E5:1 D5:1 B4:1",
        "C5:1 A4:1 C5:1 E5:1 A5:1 E5:1", "G#5:1 F5:1 E5:1 D5:1 C5:1 B4:1",
        "A4:1 C5:1 E5:1 A5:1 G5:1 F5:1", "E5:1 D5:1 C5:1 D5:1 F5:1 A5:1",
        "G#5:1 A5:1 B5:1 E5:1 D5:1 B4:1", "A4:2 E4:1 A4:3"),
        prog=prog("Am:6", "E7:6", "Am:6", "E7:6", "Am:3 F:3", "Dm:6", "E7:6", "Am:6")),
    # Janina - A phrygian dominant
    'EASTERN': dict(meter=4, mel=mel(
        "A4:1.5 Bb4:.5 C#5:2", "D5:.5 C#5:.5 Bb4:1 A4:2", "E5:1 F5:.5 E5:.5 D5:1 C#5:1",
        "C#5:1 Bb4:.5 A4:.5 A4:2", "G4:.5 A4:.5 Bb4:1 D5:2", "C#5:1.5 D5:.5 E5:2",
        "F5:1 E5:.5 D5:.5 C#5:.5 Bb4:.5 A4:1", "A4:4"),
        prog=prog("A:4", "A:4", "Dm/A:4", "A:4", "Gm/A:4", "A:4", "Bb/A:4", "A:4")),
    # Paris waltz, 3/4, two 8-bar phrases
    'WALTZ': dict(meter=3, mel=mel(
        "D5:3", "F5:1.5 Eb5:.5 D5:1", "C5:3", "Eb5:1.5 D5:.5 C5:1",
        "Bb4:2 D5:1", "G5:2 F5:1", "Eb5:1 D5:1 C5:1", "C5:3",
        "D5:3", "F5:1.5 Eb5:.5 D5:1", "C5:3", "A5:1.5 G5:.5 F5:1",
        "Bb5:2 F5:1", "Eb5:2 C5:1", "D5:1 C5:1 A4:1", "Bb4:3"),
        prog=prog("Bb:3", "Bb:3", "F7:3", "F7:3", "Gm:3", "Eb:3", "Cm7:2 F7:1", "F:3",
                  "Bb:3", "Bb:3", "F7:3", "F7:3", "Gm7:3", "Cm7:3", "Bb/F:2 F7:1", "Bb:3")),
    # Danglars - bassoon, 2/4
    'COMIC': dict(meter=2, mel=mel(
        "G3:.5 D3:.5 G3:.25 A3:.25 Bb3:.5", "A3:.5 F#3:.5 D3:1", "G3:.5 D3:.5 Bb3:.25 C4:.25 D4:.5",
        "Eb4:.5 D4:.25 C4:.25 Bb3:.5 A3:.5", "G3:.5 Bb3:.5 D4:.5 G4:.5", "F#4:.5 A3:.5 C4:.5 Eb4:.5",
        "D4:.5 C4:.25 Bb3:.25 A3:.5 F#3:.5", "G3:.5 D3:.5 G2:1"),
        prog=prog("Gm:2", "D7:2", "Gm:2", "Cm:1 D7:1", "Gm:2", "D7b9:2", "D7:2", "Gm:2")),
    # cello lament built on the main theme's falling line
    'DESPAIR': dict(meter=4, mel=mel(
        "A3:2 D4:2", "C4:1 Bb3:1 A3:1 G3:1", "F3:1.5 E3:.5 F3:1 A3:1", "E3:3 r:1",
        "D4:1.5 C4:.5 Bb3:2", "G3:1 A3:1 Bb3:1 D4:1", "C#4:1.5 D4:.5 E4:1 C#4:1", "D4:4"),
        prog=prog("Dm:4", "Gm:2 Dm/F:2", "Dm/F:2 Dm:2", "A7:4", "Bb:4", "Gm:4", "A7:4", "Dm:4")),
    'SORROW': dict(meter=4, mel=mel(
        "D5:1.5 C5:.5 Bb4:2", "Eb5:1.5 D5:.5 C5:2", "A4:1 Bb4:1 C5:1 D5:1", "D5:3 r:1",
        "D5:1.5 C5:.5 Bb4:2", "G5:1.5 F5:.5 Eb5:2", "D5:1 C5:1 Bb4:1 A4:1", "G4:4"),
        prog=prog("Gm:4", "Cm:4", "F:2 Bb:2", "D:4", "Gm:4", "Eb:4", "Gm/D:2 D7:2", "Gm:4")),
    'ELEGY': dict(meter=4, mel=mel(
        "F4:2 Bb4:2", "Ab4:1 Gb4:1 F4:2", "Eb4:1.5 F4:.5 Gb4:1 Ab4:1", "F4:3 r:1",
        "F4:2 Bb4:2", "Db5:1.5 C5:.5 Bb4:2", "Ab4:1 Bb4:1 C5:1 A4:1", "Bb4:4"),
        prog=prog("Bbm:4", "Gb:2 Bbm/F:2", "Ebm:2 Ebm/Gb:2", "F:4", "Bbm:4", "Gb:4", "Ebm6:2 F7:2", "Bbm:4")),
    'TRAGEDY': dict(meter=4, mel=mel(
        "B4:3 A4:1", "G4:4", "E5:2 D5:1 C5:1", "B4:2 A4:2", "G4:3 F#4:1", "E4:4", "C5:2 A4:2", "B4:4"),
        prog=prog("Emadd9:4", "Cmaj7:4", "Am9:4", "B7b9:4", "Em:4", "Cmaj7#11:4", "Am:2 F#m7b5:2", "B7:4")),
    # harmony-only progressions
    'CONSP': dict(meter=4, mel=None, prog=prog("Dm:4", "Dm:4", "Bb7:4", "A7:4", "Dm:4", "Gm:4", "Eb/G:4", "A7:4")),
    'VILLEFORT': dict(meter=4, mel=None, prog=prog("Em:4", "Em/D#:4", "Em/D:4", "C#m7b5:4",
                                                   "Cmaj7:4", "Am/C:4", "B7:4", "Em:4")),
    'PRISON': dict(meter=4, mel=None, prog=prog("Cm:4", "Cm:4", "Ab:4", "Ab:4", "Fm:4", "Fm:4", "G:4", "G7:4")),
    'MYSTERY': dict(meter=4, mel=None, prog=prog("Dmmaj7:4", "Bbaug:4", "Gm6:4", "A7sus4:2 A7:2")),
    'TENSION': dict(meter=4, mel=None, prog=prog("Dm:4", "Dm:4", "Eb/D:4", "Dm:4", "Dm:4", "Bbm/D:4", "A/C#:4", "Dm:4")),
    'CLIMAX': dict(meter=4, mel=None, prog=prog("Dm:4", "Bb:4", "C:4", "A7:4", "Dm:4", "Bb:4", "Gm:4", "A7:4")),
    'UNDERWATER': dict(meter=4, mel=None, prog=prog("Dm:4", "Dm:4", "Bbmaj7:4", "Bbmaj7:4", "Gm:4", "Gm:4", "A7sus4:4", "A:4")),
    'CATACOMBS': dict(meter=4, mel=None, prog=prog("Dm:4", "Eb/D:4", "Dm:4", "C#dim7:4")),
    'INTRIGUE': dict(meter=4, mel=None, prog=prog("Dm:4", "Dm:4", "Bb:4", "A:4", "Dm:4", "Dm:4", "Gm:2 Eb:2", "A7:4")),
    'COURT': dict(meter=4, mel=None, prog=prog("Dm:4", "Bb/D:4", "Edim/D:4", "A7/C#:4")),
    'REVEL': dict(meter=4, mel=None, prog=prog("Dm:4", "Dm:4", "Bbaug:4", "Dmmaj7:4")),
}

# betrayal motif: 4-note chromatic twist (semitones from the chord root, offsets, durations)
BETRAYAL = ([0, 1, -1, 0], [0, .5, 1, 1.5], [.5, .5, .5, .5])
HEAD = ([0, 7, 12], [0, 1.5, 2], [1.5, .5, 2])   # main-theme head (rising leap)

# --------------------------------------------------------------------------- instruments
# prog, pan, reverb send, sustained?, mix offset (dB, relative), calibration (measured dB/note)
INSTR = {
    'violins':     dict(prog=48, pan=36, rev=72, sus=True, mix=0, cal=-28.0),
    'violins_hi':  dict(prog=49, pan=44, rev=80, sus=True, mix=-3, cal=-24.4),
    'violas':      dict(prog=48, pan=56, rev=72, sus=True, mix=-4, cal=-28.0),
    'celli':       dict(prog=48, pan=82, rev=68, sus=True, mix=-2, cal=-28.0),
    'basses':      dict(prog=43, pan=96, rev=60, sus=True, mix=-3, cal=-25.4),
    'cello_solo':  dict(prog=42, pan=70, rev=74, sus=True, mix=1, cal=-26.7),
    'violin_solo': dict(prog=40, pan=52, rev=76, sus=True, mix=0, cal=-25.1),
    'tremolo':     dict(prog=44, pan=48, rev=78, sus=True, mix=-6, cal=-26.0),
    'pizz':        dict(prog=45, pan=70, rev=60, sus=False, mix=-2, cal=-28.6),
    'harp':        dict(prog=46, pan=26, rev=76, sus=False, mix=-1, cal=-31.6),
    'timpani':     dict(prog=47, pan=64, rev=62, sus=False, mix=1, cal=-33.4),
    'choir':       dict(prog=52, pan=64, rev=92, sus=True, mix=-3, cal=-28.4),
    'oohs':        dict(prog=53, pan=64, rev=92, sus=True, mix=-4, cal=-27.3),
    'horns':       dict(prog=60, pan=46, rev=76, sus=True, mix=0, cal=-24.3),
    'trumpets':    dict(prog=56, pan=74, rev=70, sus=True, mix=-2, cal=-27.3),
    'trombones':   dict(prog=57, pan=84, rev=68, sus=True, mix=-4, cal=-22.8),
    'tuba':        dict(prog=58, pan=90, rev=62, sus=True, mix=-5, cal=-24.9),
    'brass':       dict(prog=61, pan=64, rev=72, sus=True, mix=-2, cal=-26.9),
    'flute':       dict(prog=73, pan=56, rev=78, sus=True, mix=-1, cal=-24.8),
    'oboe':        dict(prog=68, pan=60, rev=76, sus=True, mix=-1, cal=-21.8),
    'clarinet':    dict(prog=71, pan=68, rev=72, sus=True, mix=-2, cal=-22.8),
    'bassoon':     dict(prog=70, pan=76, rev=66, sus=True, mix=-1, cal=-24.6),
    'piano':       dict(prog=0, pan=64, rev=72, sus=False, mix=0, cal=-33.8),
    'celesta':     dict(prog=8, pan=92, rev=84, sus=False, mix=-2, cal=-33.2),
    'glock':       dict(prog=9, pan=90, rev=82, sus=False, mix=-6, cal=-38.0),
    'harpsichord': dict(prog=6, pan=40, rev=62, sus=False, mix=-4, cal=-32.3),
    'guitar':      dict(prog=24, pan=42, rev=60, sus=False, mix=-1, cal=-29.3),
    'guitar2':     dict(prog=24, pan=84, rev=60, sus=False, mix=-3, cal=-29.3),
    'accordion':   dict(prog=21, pan=80, rev=62, sus=True, mix=-5, cal=-30.3),
    'sitar':       dict(prog=104, pan=58, rev=72, sus=False, mix=-1, cal=-38.0),
    'bells':       dict(prog=14, pan=70, rev=88, sus=False, mix=-4, cal=-31.6),
    'orchhit':     dict(prog=55, pan=64, rev=62, sus=False, mix=-6, cal=-32.2),
    'revcym':      dict(prog=119, pan=64, rev=50, sus=False, mix=-2, cal=-30.9),
    'drums':       dict(prog=48, pan=64, rev=64, sus=False, mix=0, cal=-28.0, drum=True),
}
PERCUSSIVE = {'pizz', 'harp', 'timpani', 'piano', 'celesta', 'glock', 'harpsichord', 'guitar',
              'guitar2', 'sitar', 'bells', 'orchhit', 'revcym', 'drums'}
# orchestra-kit drum notes
BD, CYM, CYM2, SUS, TAMB, TRI, CAST, WB, DUM, TEK, SNARE = 35, 57, 49, 59, 54, 81, 85, 76, 64, 63, 38


# --------------------------------------------------------------------------- score
class Score:
    def __init__(self, dur: float, seed: int):
        self.dur = dur
        self.rng = np.random.default_rng(seed)
        self.notes = []      # [ch, on, off, pitch, vel]
        self.ccs = []        # (t, ch, cc, val)
        self.chan = {}       # inst -> channel
        self.state = {}
        self.sec = lambda b: b * 0.5
        self.arc = lambda p: 0.8
        self.phrase_sec = 8.0
        self.release_at = None   # notes are released by this time (resolve endings)
        self.cut_at = None       # notes end by this time (hit endings)
        self.final_from = None   # time the final (resolve) section starts
        self.dropped = 0

    # channel allocation ---------------------------------------------------
    def ch(self, inst: str):
        if inst in self.chan:
            return self.chan[inst]
        if INSTR[inst].get('drum'):
            c = 9
        else:
            used = set(self.chan.values())
            free = [c for c in range(16) if c != 9 and c not in used]
            if not free:
                # share a channel already playing the same program
                for other, oc in self.chan.items():
                    if oc != 9 and INSTR[other]['prog'] == INSTR[inst]['prog']:
                        self.chan[inst] = oc
                        return oc
                return None
            c = free[0]
        self.chan[inst] = c
        return c

    # notes ------------------------------------------------------------------
    def can(self, inst):
        if inst in self.chan or INSTR[inst].get('drum'):
            return True
        return len([c for c in range(16) if c != 9 and c not in set(self.chan.values())]) > 0

    def note(self, inst, t, d, pitch, vel, jitter=0.008):
        if pitch is None or d <= 0:
            return None
        c = self.ch(inst)
        if c is None:
            self.dropped += 1
            return None
        if jitter:
            t += float(np.clip(self.rng.normal(0, jitter / 2), -jitter, jitter))
        t = max(0.0, t)
        if t >= self.dur + 0.05:
            return None
        if self.release_at is not None and t > self.release_at - 0.1:
            return None
        arcv = self.arc(min(1.0, t / max(self.dur, 1e-6)))
        v = vel * (0.8 + 0.28 * arcv) + self.rng.normal(0, 2.5)
        v = int(np.clip(round(v), 1, 127))
        off = t + max(0.03, d)
        if self.cut_at is not None and t < self.cut_at - 0.01:
            off = min(off, self.cut_at + 0.04)
        if self.release_at is not None and t < self.release_at:
            off = min(off, self.release_at)
        n = [c, t, max(off, t + 0.03), int(pitch), v]
        self.notes.append(n)
        return n

    def bnote(self, inst, b, db, pitch, vel, legato=1.0, jitter=0.008, min_dur=0.03):
        t0 = self.sec(b)
        t1 = self.sec(b + db * legato)
        return self.note(inst, t0, max(min_dur, t1 - t0), pitch, vel, jitter)

    def cc(self, inst, t, cc, val):
        c = self.ch(inst)
        if c is not None:
            self.ccs.append((max(0.0, t), c, cc, int(np.clip(val, 0, 127))))

    # midi ---------------------------------------------------------------------
    def to_midi(self, path: str):
        end = self.dur + RENDER_TAIL
        msgs = []   # (time, order, msg)
        # channel volume from calibration + mix offset
        gains = {}
        for inst, c in self.chan.items():
            spec = INSTR[inst]
            corr = -26.0 - spec['cal']
            if inst in PERCUSSIVE:
                corr *= 0.5
            g = spec['mix'] + float(np.clip(corr, -8, 10))
            gains[inst] = g
        gmax = max(gains.values()) if gains else 0.0
        seen = set()
        for inst, c in self.chan.items():
            if c in seen:
                continue
            seen.add(c)
            spec = INSTR[inst]
            vol = int(np.clip(round(127 * 10 ** ((gains[inst] - gmax) / 40.0)), 18, 127))
            if spec.get('drum'):
                msgs.append((0.0, 0, mido.Message('program_change', channel=c, program=spec['prog'])))
            else:
                msgs.append((0.0, 0, mido.Message('control_change', channel=c, control=0, value=0)))
                msgs.append((0.0, 0, mido.Message('program_change', channel=c, program=spec['prog'])))
            msgs.append((0.0, 0, mido.Message('control_change', channel=c, control=7, value=vol)))
            msgs.append((0.0, 0, mido.Message('control_change', channel=c, control=10, value=spec['pan'])))
            msgs.append((0.0, 0, mido.Message('control_change', channel=c, control=91, value=spec['rev'])))
            msgs.append((0.0, 0, mido.Message('control_change', channel=c, control=93, value=0)))
            msgs.append((0.0, 0, mido.Message('control_change', channel=c, control=11, value=110)))
            # expression curves for sustained instruments
            if spec['sus']:
                last = None
                for t in np.arange(0.0, self.dur + 0.5, 0.05):
                    p = min(1.0, t / max(self.dur, 1e-6))
                    base = 0.5 + 0.5 * self.arc(p)
                    sw = 0.07 * math.sin(2 * math.pi * t / self.phrase_sec - math.pi / 2)
                    v = base + sw
                    if self.final_from is not None and t > self.final_from:
                        u = (t - self.final_from) / max(0.5, self.dur - self.final_from)
                        v *= 1.0 - 0.45 * min(1.0, u)
                    val = int(np.clip(round(127 * min(1.0, max(0.25, v))), 0, 127))
                    if val != last:
                        msgs.append((float(t), 1, mido.Message('control_change', channel=c, control=11, value=val)))
                        last = val
        for (t, c, ccn, val) in self.ccs:
            msgs.append((t, 1, mido.Message('control_change', channel=c, control=ccn, value=val)))
        # fix overlapping notes of the same pitch on the same channel
        by = {}
        for n in self.notes:
            by.setdefault((n[0], n[3]), []).append(n)
        for key, lst in by.items():
            lst.sort(key=lambda n: (n[1], -n[4]))
            keep = []
            for n in lst:
                if keep and abs(n[1] - keep[-1][1]) < 0.012:
                    keep[-1][2] = max(keep[-1][2], n[2])
                    continue
                if keep and n[1] < keep[-1][2]:
                    keep[-1][2] = max(keep[-1][1] + 0.02, n[1] - 0.004)
                keep.append(n)
            for n in keep:
                msgs.append((n[1], 3, mido.Message('note_on', channel=n[0], note=n[3], velocity=n[4])))
                msgs.append((min(n[2], end - 0.01), 2, mido.Message('note_off', channel=n[0], note=n[3], velocity=0)))
        msgs.sort(key=lambda m: (m[0], m[1]))
        mid = mido.MidiFile(ticks_per_beat=PPQ, type=0)
        tr = mido.MidiTrack()
        mid.tracks.append(tr)
        tr.append(mido.MetaMessage('set_tempo', tempo=500000, time=0))
        last = 0
        for t, _, m in msgs:
            tk = int(round(t * TPS))
            m.time = max(0, tk - last)
            last = max(last, tk)
            tr.append(m)
        tr.append(mido.MetaMessage('end_of_track', time=max(0, int(end * TPS) - last)))
        mid.save(path)


# --------------------------------------------------------------------------- form
@dataclass
class Bar:
    i: int
    t0: float            # start beat
    beats: float
    chords: list         # [(Chord, abs_beat, beats)]
    role: str            # intro | theme | half | final
    stmt: int
    tbar: int
    melody: list         # [(pitch, abs_beat, beats)]
    prog: float = 0.0
    sec0: float = 0.0
    sec1: float = 0.0


@dataclass
class Form:
    bars: list
    bpm: float
    meter: int
    nstmt: int
    last_pitch: int | None
    themes: list
    chord_spans: list = field(default_factory=list)   # (sec0, sec1, Chord)

    def chord_at(self, t):
        for s0, s1, c in self.chord_spans:
            if s0 - 1e-6 <= t < s1:
                return c
        return self.chord_spans[-1][2] if self.chord_spans else CH('D')


def make_tempo(total_beats, body, bpm_nom, accel=0.0, shape=1.5):
    """beat->sec map. accel>0: tempo rises by that fraction across the cue (ends exactly at body)."""
    if accel <= 0:
        bpm = total_beats * 60.0 / body if body > 0 else bpm_nom
        return (lambda b, bpm=bpm: b * 60.0 / bpm), bpm
    xs = np.linspace(0, total_beats, 2001)
    inv = 1.0 / (1.0 + accel * (xs / total_beats) ** shape)
    cum = np.concatenate([[0.0], np.cumsum((inv[1:] + inv[:-1]) / 2 * np.diff(xs))])
    k = cum[-1]
    bpm0 = 60.0 * k / body
    secs = cum * 60.0 / bpm0
    end_rate = 60.0 / (bpm0 * (1 + accel))

    def f(b):
        if b <= total_beats:
            return float(np.interp(b, xs, secs))
        return float(secs[-1] + (b - total_beats) * end_rate)
    return f, bpm0


def build_form(S: Score, spec: dict, cue: dict, I: float) -> Form:
    names = spec['themes']
    th0 = THEMES[names[0]]
    meter = th0['meter']
    L = len(th0['prog'])
    tr = spec.get('transpose', 0)
    dur, end = cue['dur'], cue['end']
    body = max(0.3, dur - HIT_TAIL) if end == 'hit' else dur
    bpm0 = spec['bpm'] * (1 + spec.get('ibpm', 0.0) * (I - 0.5))
    bar_sec = meter * 60.0 / bpm0
    if body < 0.6 * bar_sec:
        nb = 1
        tmap, bpm = (lambda b, bpm=bpm0: b * 60.0 / bpm), bpm0
    else:
        nb = max(1, int(round(body / bar_sec)))
        tmap, bpm = make_tempo(nb * meter, body, bpm0, spec.get('accel', 0.0) * (0.5 + I))
    S.sec = tmap
    bar_eff = meter * 60.0 / bpm
    S.phrase_sec = 2 * bar_eff
    # ---- layout
    final_n = 0
    if end == 'resolve' and nb >= 2:
        final_n = int(min(max(1, math.ceil(2.6 / bar_eff)), max(1, nb // 3)))
    avail = nb - final_n
    has_mel = th0['mel'] is not None
    intro_pref = spec.get('intro', 1)
    intro = full = half = frag = part = 0
    if has_mel:
        if avail >= L // 2:
            intro = min(intro_pref, max(0, avail - (L // 2 if L >= 8 else L)))
            rest = avail - intro
            full = rest // L
            rem = rest - full * L
            if rem >= L // 2 and L >= 8:
                half = 1
                rem -= L // 2
            intro += rem
        elif avail >= 2:
            frag = avail
        else:
            intro = avail
    else:
        intro = min(intro_pref, avail)
        rest = avail - intro
        full = rest // L
        part = rest - full * L
    roles = (['intro'] * intro + [('theme', s, k) for s in range(full) for k in range(L)]
             + [('half', full, L // 2 + k) for k in range(L // 2 * half)]
             + [('frag', 0, k) for k in range(frag)]
             + [('part', full, k) for k in range(part)] + ['final'] * final_n)
    vamp = prog(*spec['vamp']) if spec.get('vamp') else None
    nstmt = full + half + (1 if frag or part else 0)
    bars = []
    last_pitch = None
    for i, r in enumerate(roles):
        t0 = i * meter
        do_tr = False
        if r == 'intro':
            cs = (vamp[i % len(vamp)] if vamp else th0['prog'][i % L])
            do_tr = vamp is None
            role, stmt, tb, melo = 'intro', -1, -1, []
        elif r == 'final':
            cs = [(CH(spec['final']), 0.0, float(meter))]
            role, stmt, tb, melo = 'final', nstmt, -1, []
        else:
            kind, stmt, tb = r
            th = THEMES[names[min(stmt, len(names) - 1)]]
            cs = th['prog'][tb]
            melo = th['mel'][tb] if th['mel'] else []
            role = 'half' if kind == 'half' else 'theme'
            do_tr = True
        chords = [((c.t(tr) if (tr and do_tr) else c), t0 + o, d) for (c, o, d) in cs]
        mm = [(None if p is None else p + tr, t0 + o, d) for (p, o, d) in melo]
        for p, _, _ in mm:
            if p is not None:
                last_pitch = p
        b = Bar(i, t0, meter, chords, role, stmt, tb, mm)
        b.prog = (i + 0.5) / max(1, len(roles))
        b.sec0, b.sec1 = tmap(t0), tmap(t0 + meter)
        bars.append(b)
    if has_mel:
        lt = THEMES[names[-1]]['mel'][-1]
        last_pitch = [p for p, _, _ in lt if p is not None][-1] + tr
    F = Form(bars, bpm, meter, nstmt, last_pitch, names)
    for b in bars:
        for c, ab, d in b.chords:
            F.chord_spans.append((tmap(ab), tmap(ab + d), c))
    if final_n:
        S.final_from = tmap((len(roles) - final_n) * meter)
    return F


# --------------------------------------------------------------------------- layers
ALL = {'intro', 'theme', 'half', 'final'}
BODY = {'intro', 'theme', 'half'}
TH = {'theme', 'half'}
THF = {'theme', 'half', 'final'}


def Lr(kind, inst=None, **kw):
    d = dict(kind=kind, inst=inst)
    d.update(kw)
    return d


def active(ly, bar: Bar, F: Form, I: float) -> bool:
    w = ly.get('when', ALL)
    if isinstance(w, str):
        w = {w}
    if bar.role not in w:
        return False
    if 'stmts' in ly and bar.role in ('theme', 'half'):
        a, b = ly['stmts']
        if not (a <= bar.stmt <= b):
            return False
    if 'stmts' in ly and bar.role == 'final' and ly.get('final_stmt_check', False):
        a, b = ly['stmts']
        if not (a <= bar.stmt <= b):
            return False
    if I < ly.get('min_I', -1) or I > ly.get('max_I', 2):
        return False
    if bar.prog < ly.get('min_prog', -1) or bar.prog > ly.get('max_prog', 2):
        return False
    if 'every' in ly:
        n, k = ly['every']
        if bar.i % n != k:
            return False
    if 'tbars' in ly and bar.role in ('theme', 'half') and bar.tbar not in ly['tbars']:
        return False
    if 'cond' in ly and not ly['cond'](bar, F, I):
        return False
    return True


def velo(ly, I):
    lo, hi = ly.get('vel', (60, 90))
    return lo + (hi - lo) * I


def L_pad(S, bar, ly, v):
    inst, lo, hi, n = ly['inst'], ly['lo'], ly['hi'], ly['n']
    key = ly.get('key', inst + str(lo))
    leg = ly.get('legato', 1.0)
    for ch, b0, bl in bar.chords:
        prev = S.state.get(('pv', key))
        vv = voicing(ch, lo, hi, n, prev)
        S.state[('pv', key)] = vv
        held = S.state.get(('pn', key), {})
        t_on, t_off = S.sec(b0), S.sec(b0 + bl * leg) + 0.06
        newheld = {}
        for p in vv:
            h = held.get(p)
            if h is not None and abs(h[2] - (t_on + 0.06)) < 0.2 and ly.get('tie', True):
                h[2] = t_off
                newheld[p] = h
            else:
                nn = S.note(inst, t_on, t_off - t_on, p, v, jitter=0.012)
                if nn is not None:
                    newheld[p] = nn
        S.state[('pn', key)] = newheld


def L_bass(S, bar, ly, v):
    inst, lo, hi = ly['inst'], ly['lo'], ly['hi']
    rh = ly.get('rhythm')
    leg = ly.get('legato', 1.0)
    for ch, b0, bl in bar.chords:
        prev = S.state.get(('bp', inst + str(lo)), (lo + hi) / 2)
        p = nearest(ch.bass, prev, lo, hi)
        S.state[('bp', inst + str(lo))] = p
        if rh is None:
            S.bnote(inst, b0, bl, p, v, legato=leg + 0.03)
            if ly.get('octave'):
                S.bnote(inst, b0, bl, p + 12, v * 0.8, legato=leg + 0.03)
        else:
            period, items = rh
            k = 0
            off = 0.0
            while off < bl - 1e-6:
                for (o, d, vm) in items:
                    if off + o < bl - 1e-6:
                        pp = p
                        if ly.get('alt5') and (k % 2 == 1):
                            pp = nearest(ch.fifth, p - 5, lo, hi)
                        S.bnote(inst, b0 + off + o, min(d, bl - off - o), pp, v * vm, legato=leg)
                        k += 1
                off += period


def arp_seq(ch, lo, hi, pattern, S, key):
    tones = [p for p in range(lo, hi + 1) if p % 12 in ch.pcs]
    if not tones:
        tones = [nearest(ch.root, (lo + hi) / 2, lo, hi)]
    if pattern == 'up':
        return tones
    if pattern == 'down':
        return tones[::-1]
    if pattern == 'updown':
        return tones + tones[-2:0:-1] if len(tones) > 2 else tones
    if pattern in ('alberti', 'six8', 'broken'):
        prev = S.state.get(('av', key))
        v = voicing(ch, lo, hi, 4, prev)
        S.state[('av', key)] = v
        bass = nearest(ch.bass, v[0], lo - 12, v[0])
        if pattern == 'alberti':
            return [v[0], v[2], v[1], v[2]]
        if pattern == 'six8':
            return [bass, v[1], v[2], v[3], v[2], v[1]]
        return [bass, v[1], v[2], v[3]]
    return tones


def L_arp(S, bar, ly, v):
    inst, lo, hi, step = ly['inst'], ly['lo'], ly['hi'], ly['step']
    pat = ly.get('pattern', 'up')
    leg = ly.get('legato', 2.0)
    key = inst + str(lo)
    for ch, b0, bl in bar.chords:
        seq = arp_seq(ch, lo, hi, pat, S, key)
        if ly.get('pedal'):
            S.cc(inst, S.sec(b0) - 0.02, 64, 0)
            S.cc(inst, S.sec(b0) + 0.03, 64, 127)
        k = 0
        b = b0
        start_idx = S.state.get(('ai', key), 0) if ly.get('continue') else 0
        while b < b0 + bl - 1e-6:
            p = seq[(k + start_idx) % len(seq)]
            vm = 1.12 if k == 0 else (0.92 if k % 2 else 1.0)
            S.bnote(inst, b, step, p, v * vm, legato=leg)
            b += step
            k += 1
        S.state[('ai', key)] = k + start_idx


def L_melody(S, bar, F, ly, v):
    inst = ly['inst']
    oc = 12 * ly.get('octave', 0)
    leg = ly.get('legato', 1.03)
    if bar.role == 'final':
        if F.last_pitch is not None and ly.get('hold', True):
            S.bnote(inst, bar.t0, bar.beats, F.last_pitch + oc, v * 0.9, legato=1.0)
        return
    for (p, b, d) in bar.melody:
        if p is None:
            continue
        pv = v + (p - 69) * 0.35 + (4 if d >= 2 else 0)
        if ly.get('trem') and d >= ly['trem']:
            # mandolin-style tremolo on long notes
            k = 0
            bb = b
            while bb < b + d - 1e-6:
                S.bnote(inst, bb, ly.get('trem_step', 0.25), p + oc, pv * (0.95 if k % 2 else 1.0), legato=0.9,
                        jitter=0.004)
                bb += ly.get('trem_step', 0.25)
                k += 1
        else:
            S.bnote(inst, b, d, p + oc, pv, legato=ly.get('stacc', leg))


def L_counter(S, bar, ly, v):
    inst, lo, hi = ly['inst'], ly['lo'], ly['hi']
    step = ly.get('step', 2.0)
    key = ('ct', inst + str(lo))
    for ch, b0, bl in bar.chords:
        b = b0
        while b < b0 + bl - 1e-6:
            d = min(step, b0 + bl - b)
            prev = S.state.get(key, (lo + hi) / 2)
            cands = [p for p in range(lo, hi + 1) if p % 12 in ch.pcs]

            def cost(p, prev=prev, ch=ch):
                c = abs(p - prev)
                if p % 12 == ch.root % 12:
                    c += 2.0
                if p == prev:
                    c += 1.5
                if ch.third is not None and p % 12 == ch.third:
                    c -= 0.8
                return c
            p = min(cands, key=cost) if cands else int(prev)
            S.state[key] = p
            S.bnote(inst, b, d, p, v, legato=1.03)
            b += d


def deg(ch, item):
    if isinstance(item, tuple):
        return item[1]
    if item == 'o':
        return 12
    ivs = list(ch.ivs)
    if item >= len(ivs):
        return ivs[item % len(ivs)] + 12
    return ivs[item]


def L_ost(S, bar, ly, v):
    inst, lo, hi, step, pat = ly['inst'], ly['lo'], ly['hi'], ly['step'], ly['pattern']
    leg = ly.get('legato', 0.5)
    key = ('ob', inst + str(lo))
    for ch, b0, bl in bar.chords:
        base = nearest(ch.root if not ly.get('use_bass') else ch.bass, S.state.get(key, (lo + hi) / 2), lo, hi)
        S.state[key] = base
        k = 0
        b = b0
        while b < b0 + bl - 1e-6:
            item = pat[k % len(pat)]
            if item is not None:
                p = base + deg(ch, item)
                beatpos = (b - bar.t0) % 1.0
                vm = 1.15 if abs(beatpos) < 1e-6 else 0.9
                S.bnote(inst, b, step, p, v * vm, legato=leg, jitter=0.004)
            b += step
            k += 1


def L_chords(S, bar, ly, v):
    """rhythmic chords (oom-pah, accordion, guitar strums)."""
    inst, lo, hi, n = ly['inst'], ly['lo'], ly['hi'], ly['n']
    period, items = ly['rhythm']
    strum = ly.get('strum', 0.0)
    key = inst + 'ch' + str(lo)
    for ch, b0, bl in bar.chords:
        vv = voicing(ch, lo, hi, n, S.state.get(('cv', key)))
        S.state[('cv', key)] = vv
        off = 0.0
        while off < bl - 1e-6:
            for (o, d, vm) in items:
                if off + o < bl - 1e-6:
                    t = S.sec(b0 + off + o)
                    dd = S.sec(b0 + off + o + d) - t
                    for j, p in enumerate(vv):
                        S.note(inst, t + j * strum, dd, p, v * vm, jitter=0.005)
            off += period


def L_perc(S, bar, ly, v):
    note = ly['note']
    period, items = ly['pattern']
    off = 0.0
    while off < bar.beats - 1e-6:
        for (o, vm) in items:
            if off + o < bar.beats - 1e-6:
                S.note('drums', S.sec(bar.t0 + off + o), 0.3, note, v * vm, jitter=0.004)
        off += period


def timp_pitch(ch, prefer=45):
    return nearest(ch.root, prefer, 38, 55)


def timp_roll(S, t0, t1, pitch, v0, v1, rate=15.0):
    if t1 - t0 < 0.1:
        return
    n = max(3, int((t1 - t0) * rate))
    for i in range(n):
        t = t0 + i * (t1 - t0) / n
        vv = v0 + (v1 - v0) * i / (n - 1) + (3 if i % 2 else -3)
        S.note('timpani', t, 0.15, pitch, vv, jitter=0.002)


def cym_swell(S, t_peak, vel=105):
    t_on = t_peak - REVCYM_PEAK
    if t_on >= 0:
        S.note('revcym', t_on, REVCYM_PEAK + 0.35, 60, vel, jitter=0)
    else:
        n = max(3, int((t_peak) * 14))
        for i in range(n):
            t = t_peak * i / n
            S.note('drums', t, 0.2, SUS, 25 + 60 * i / n, jitter=0)


def harp_gliss(S, t_end, ch, lo=55, hi=91, dur=0.5, vel=80, up=True, inst='harp'):
    pcs = sorted(set(ch.pcs) | {(ch.root + 2) % 12})
    notes = [p for p in range(lo, hi + 1) if p % 12 in pcs]
    if not up:
        notes = notes[::-1]
    n = len(notes)
    for i, p in enumerate(notes):
        t = t_end - dur + dur * (i / max(1, n - 1)) ** 0.9
        S.note(inst, t, 1.2, p, vel * (0.7 + 0.3 * i / max(1, n - 1)), jitter=0)


def L_timp(S, bar, F, ly, v):
    mode = ly.get('mode', 'cadence')
    ch0 = bar.chords[0][0]
    if mode == 'cadence':
        if bar.role in ('theme', 'half') and bar.tbar in ly.get('tbars_hit', (0, 3, 7)):
            S.note('timpani', bar.sec0, 0.8, timp_pitch(ch0), v, jitter=0.002)
    elif mode == 'beats':
        period = ly.get('period', 1.0)
        k = 0
        for ch, b0, bl in bar.chords:
            off = 0.0
            while off < bl - 1e-6:
                p = timp_pitch(ch) if (k % 2 == 0 or not ly.get('alt')) else nearest(ch.fifth, timp_pitch(ch) - 5, 38, 55)
                S.note('timpani', S.sec(b0 + off), 0.4, p, v * (1.0 if k % 2 == 0 else 0.85), jitter=0.002)
                off += period
                k += 1
    elif mode == 'heart':
        period = ly.get('period', 1.0)
        off = 0.0
        while off < bar.beats - 1e-6:
            t = S.sec(bar.t0 + off)
            note = ly.get('note')
            if note:
                S.note('drums', t, 0.3, note, v, jitter=0.002)
                S.note('drums', t + 0.27, 0.3, note, v * 0.72, jitter=0.002)
            else:
                p = timp_pitch(ch0, 40)
                S.note('timpani', t, 0.3, p, v, jitter=0.002)
                S.note('timpani', t + 0.27, 0.3, p, v * 0.72, jitter=0.002)
            off += period
    elif mode == 'roll':
        timp_roll(S, bar.sec0, bar.sec1 - 0.05, timp_pitch(ch0), v * 0.4, v)


def L_motif(S, bar, ly, v):
    inst, lo, hi = ly['inst'], ly['lo'], ly['hi']
    ivs, offs, durs = ly['motif']
    ch = bar.chords[0][0]
    base = nearest(ch.root, (lo + hi) / 2, lo, hi)
    for iv, o, d in zip(ivs, offs, durs):
        if o < bar.beats:
            S.bnote(inst, bar.t0 + o, d, base + iv, v, legato=ly.get('legato', 0.9))
            if ly.get('double'):
                S.bnote(ly['double'], bar.t0 + o, d, base + iv + ly.get('double_oct', 0), v * 0.9,
                        legato=ly.get('legato', 0.9))


def L_line(S, bar, ly, v):
    p = ly['pitches'].get(bar.tbar)
    if p is not None:
        S.bnote(ly['inst'], bar.t0, bar.beats, p, v, legato=1.02)


def L_sparse(S, bar, ly, v):
    inst, lo, hi = ly['inst'], ly['lo'], ly['hi']
    if S.rng.random() > ly.get('prob', 0.6):
        return
    ch = bar.chords[0][0]
    cands = [p for p in range(lo, hi + 1) if p % 12 in ch.pcs] if not ly.get('fixed') else list(range(lo, hi + 1))
    if not cands:
        cands = [nearest(ch.root, (lo + hi) / 2, lo - 6, hi + 6)]
    p = cands[int(S.rng.integers(len(cands)))]
    o = float(S.rng.choice(ly.get('offs', [0, 1, 1.5, 2, 3])))
    if o < bar.beats:
        if ly.get('pedal'):
            S.cc(inst, S.sec(bar.t0 + o) - 0.02, 64, 0)
            S.cc(inst, S.sec(bar.t0 + o) + 0.02, 64, 127)
        S.bnote(inst, bar.t0 + o, ly.get('dur', 3.0), p, v * (0.85 + 0.3 * S.rng.random()))


def L_creep(S, bar, ly, v):
    k = min(bar.i // ly.get('per', 2), ly.get('max_k', 9))
    base = ly['base'] + k
    for j in range(ly.get('n', 2)):
        S.bnote(ly['inst'], bar.t0, bar.beats, base + j * ly.get('gap', 1), v, legato=1.02)


def L_drone(S, bar, ly, v):
    for p in ly['pitches']:
        S.bnote(ly['inst'], bar.t0, bar.beats, p, v, legato=1.03)


def L_gliss(S, bar, ly, v):
    ch = bar.chords[0][0]
    harp_gliss(S, bar.sec0 + 0.02, ch, ly.get('lo', 55), ly.get('hi', 91), dur=ly.get('dur', 0.6), vel=v,
               inst=ly.get('inst') or 'harp')


def L_wtrun(S, bar, ly, v):
    ch = bar.chords[0][0]
    if ch.ivs not in (QUAL['aug'], QUAL['aug7'], QUAL['7#5']):
        return
    root = ch.root
    pcs = [(root + 2 * k) % 12 for k in range(6)]
    notes = [p for p in range(ly['lo'], ly['hi'] + 1) if p % 12 in pcs]
    step = bar.beats / len(notes)
    for i, p in enumerate(notes):
        S.bnote(ly['inst'], bar.t0 + i * step, step * 2.5, p, v * (0.8 + 0.3 * i / len(notes)))


def L_stab(S, bar, ly, v):
    inst, lo, hi, n = ly['inst'], ly['lo'], ly['hi'], ly['n']
    for o in ly['offs']:
        if o >= bar.beats:
            continue
        b = bar.t0 + o
        ch = None
        for c, b0, bl in bar.chords:
            if b0 - 1e-6 <= b < b0 + bl:
                ch = c
        ch = ch or bar.chords[0][0]
        vv = voicing(ch, lo, hi, n, S.state.get(('sv', inst)))
        S.state[('sv', inst)] = vv
        for p in vv:
            S.bnote(inst, b, ly.get('dur', 0.4), p, v * (1.1 if o == 0 else 1.0), legato=1.0, jitter=0.004)


def L_cym(S, bar, ly, v):
    S.note('drums', bar.sec0, 2.0, ly.get('note', CYM), v, jitter=0.002)
    if ly.get('bd'):
        S.note('drums', bar.sec0, 1.0, BD, v, jitter=0.002)


def L_swell(S, bar, ly, v):
    """reverse cymbal peaking on this bar's downbeat."""
    cym_swell(S, bar.sec0, v)


LAYER_FN = {
    'pad': lambda S, b, F, ly, v: L_pad(S, b, ly, v),
    'bass': lambda S, b, F, ly, v: L_bass(S, b, ly, v),
    'arp': lambda S, b, F, ly, v: L_arp(S, b, ly, v),
    'melody': lambda S, b, F, ly, v: L_melody(S, b, F, ly, v),
    'counter': lambda S, b, F, ly, v: L_counter(S, b, ly, v),
    'ost': lambda S, b, F, ly, v: L_ost(S, b, ly, v),
    'chords': lambda S, b, F, ly, v: L_chords(S, b, ly, v),
    'perc': lambda S, b, F, ly, v: L_perc(S, b, ly, v),
    'timp': lambda S, b, F, ly, v: L_timp(S, b, F, ly, v),
    'motif': lambda S, b, F, ly, v: L_motif(S, b, ly, v),
    'line': lambda S, b, F, ly, v: L_line(S, b, ly, v),
    'sparse': lambda S, b, F, ly, v: L_sparse(S, b, ly, v),
    'creep': lambda S, b, F, ly, v: L_creep(S, b, ly, v),
    'drone': lambda S, b, F, ly, v: L_drone(S, b, ly, v),
    'gliss': lambda S, b, F, ly, v: L_gliss(S, b, ly, v),
    'wtrun': lambda S, b, F, ly, v: L_wtrun(S, b, ly, v),
    'stab': lambda S, b, F, ly, v: L_stab(S, b, ly, v),
    'cym': lambda S, b, F, ly, v: L_cym(S, b, ly, v),
    'swell': lambda S, b, F, ly, v: L_swell(S, b, ly, v),
}


# --------------------------------------------------------------------------- extras (per mood)
def first_bar(F, role):
    for b in F.bars:
        if b.role == role:
            return b
    return None


def x_intro_call(S, F, I, spec):
    """horn call on the theme head in the last intro bar, timpani roll + swell into the theme."""
    intro = [b for b in F.bars if b.role == 'intro']
    if not intro:
        return
    lb = intro[-1]
    ch = lb.chords[0][0]
    if len(intro) >= 2:
        base = nearest(ch.root, 62, 55, 66)
        for iv, o, d in zip(*HEAD):
            S.bnote('horns', lb.t0 + o, d, base + iv, 80 + 25 * I, legato=1.0)
    nxt = first_bar(F, 'theme') or first_bar(F, 'half')
    if nxt is not None:
        timp_roll(S, max(lb.sec0, nxt.sec0 - 1.6), nxt.sec0 - 0.03, timp_pitch(ch), 35, 70 + 35 * I)
        cym_swell(S, nxt.sec0, int(70 + 40 * I))


def x_statement_swells(S, F, I, spec):
    for b in F.bars:
        if b.role in ('theme', 'half') and b.tbar in (0, 4) and (b.stmt >= 1 or b.role == 'half') and b.i > 0:
            cym_swell(S, b.sec0, int(70 + 40 * I))
            S.note('drums', b.sec0, 2.0, CYM, 70 + 40 * I, jitter=0)


def x_revelation(S, F, I, spec):
    t = 0.02
    ch = CH('Dm')
    S.note('timpani', t, 1.0, 38, 127, jitter=0)
    S.note('timpani', t + 0.002, 1.0, 50, 112, jitter=0)
    S.note('drums', t, 2.5, BD, 127, jitter=0)
    S.note('drums', t, 3.0, CYM, 125, jitter=0)
    S.note('drums', t, 3.0, CYM2, 118, jitter=0)
    for p in voicing(ch, 50, 77, 5):
        S.note('brass', t, 1.6, p, 124, jitter=0)
    for p in (38, 45, 50):
        S.note('trombones', t, 1.6, p, 122, jitter=0)
    S.note('tuba', t, 1.6, 38, 120, jitter=0)
    for p in voicing(ch, 62, 86, 4):
        S.note('violins', t, 1.2, p, 120, jitter=0)
    for p in (38, 50):
        S.note('celli', t, 1.4, p, 120, jitter=0)
    S.note('orchhit', t, 0.5, 62, 100, jitter=0)
    # the main-theme head, fortissimo, right after the hit
    sp = 60.0 / F.bpm
    for iv, o, d in zip(*HEAD):
        tt = t + (1.0 + o) * sp
        if tt < S.dur - 0.3:
            S.note('horns', tt, d * sp * 1.02, 62 + iv, 118, jitter=0)
            S.note('trumpets', tt, d * sp * 1.02, 62 + iv, 110, jitter=0)
    # long timpani roll under the tension chord
    if S.dur > 4:
        timp_roll(S, 3.6 * sp, min(S.dur - 0.5, 3.6 * sp + 6), 38, 70, 35)


def x_finale(S, F, I, spec):
    """crash + bass drum at the start of the climactic statement."""
    for b in F.bars:
        if b.role == 'theme' and b.stmt == 1 and b.tbar == 0:
            cym_swell(S, b.sec0, 118)
            S.note('drums', b.sec0, 2.5, CYM, 115, jitter=0)
            S.note('drums', b.sec0, 1.5, BD, 115, jitter=0)
            timp_roll(S, max(0, b.sec0 - 1.5), b.sec0 - 0.03, 38, 40, 110)
        if b.role == 'theme' and b.stmt == 1 and b.tbar == 7:
            S.note('drums', b.sec0, 2.5, CYM2, 105, jitter=0)


def x_treasure(S, F, I, spec):
    """harp glissandi rising through the cue, swell into the choir entry."""
    t1 = first_bar(F, 'theme')
    if t1 is not None and t1.i > 0:
        cym_swell(S, t1.sec0, int(75 + 35 * I))
        S.note('drums', t1.sec0, 2.0, SUS, 80 + 30 * I, jitter=0)


def x_climax(S, F, I, spec):
    for b in F.bars:
        if b.i % 4 == 0 and b.i > 0:
            S.note('drums', b.sec0, 2.0, CYM, 95 + 25 * I, jitter=0)


def x_tension(S, F, I, spec):
    for b in F.bars:
        if b.i % 4 == 0 and b.i > 0 and I > 0.35:
            cym_swell(S, b.sec0, int(60 + 50 * I * b.prog + 20))


EXTRAS = {'intro_call': x_intro_call, 'swells': x_statement_swells, 'revelation': x_revelation,
          'finale': x_finale, 'treasure': x_treasure, 'climax': x_climax, 'tension': x_tension}


# --------------------------------------------------------------------------- accents & endings
GENTLE = {'love', 'hope', 'montage', 'marseille', 'mystery', 'treasure', 'waltz', 'plea', 'sorrow',
          'despair', 'elegy', 'credits', 'underwater', 'prison', 'catacombs', 'tragedy'}


def carve(S, a, gap):
    """Open a short breath before an accent: sustained notes stop `gap` s before `a` and re-attack on it."""
    inv = {}
    for inst, c in S.chan.items():
        inv.setdefault(c, inst)
    keep_ch = {S.chan.get(k) for k in ('revcym', 'timpani', 'drums') if k in S.chan}
    out, extra = [], []
    t_gap = a - gap
    for n in S.notes:
        c, on, off = n[0], n[1], n[2]
        if c in keep_ch:
            out.append(n)
            continue
        sus = INSTR[inv.get(c, 'violins')]['sus']
        if on < t_gap and off > t_gap:
            n[2] = t_gap + 0.01
            if sus and off > a + 0.12:
                extra.append([c, a, off, n[3], int(min(127, n[4] * 1.06))])
            out.append(n)
        elif t_gap <= on < a:
            if sus and off > a + 0.12:
                n[1] = a
                out.append(n)
        else:
            out.append(n)
    S.notes = out + extra


def accent(S, F, t, I, gentle):
    ch = F.chord_at(t)
    tp = timp_pitch(ch)
    if gentle:
        harp_gliss(S, t, ch, 55, 91, dur=0.55, vel=72 + 30 * I)
        if t > 1.5:
            cym_swell(S, t, int(60 + 35 * I))
        S.note('drums', t, 1.5, SUS, 70 + 30 * I, jitter=0)
        S.note('timpani', t, 0.6, tp, 80 + 30 * I, jitter=0)
        for p in voicing(ch, 62, 81, 3):
            S.note('violins_hi', t, 1.4, p, 80 + 25 * I, jitter=0)
    else:
        cym_swell(S, t, int(85 + 40 * I))
        if t > 0.7:
            timp_roll(S, t - 0.6, t - 0.03, tp, 40, 85 + 30 * I)
        S.note('timpani', t, 0.7, tp, 115 + 12 * I, jitter=0)
        S.note('drums', t, 2.0, CYM, 100 + 25 * I, jitter=0)
        S.note('drums', t, 1.0, BD, 105 + 20 * I, jitter=0)
        for p in voicing(ch, 50, 74, 4):
            S.note('brass', t, 0.45, p, 105 + 20 * I, jitter=0)
        r = nearest(ch.root, 43, 36, 50)
        S.note('celli', t, 0.5, r, 112, jitter=0)
        S.note('celli', t, 0.5, r + 12, 105, jitter=0)


def final_hit(S, F, t, I, tonic):
    tp = timp_pitch(tonic)
    cym_swell(S, t, 115)
    timp_roll(S, max(0.0, t - 1.2), t - 0.03, tp, 40, 115)
    S.note('timpani', t, 0.6, tp, 127, jitter=0)
    S.note('drums', t, 1.5, BD, 127, jitter=0)
    S.note('drums', t, 2.0, CYM, 122, jitter=0)
    S.note('drums', t, 2.0, CYM2, 110, jitter=0)
    for p in voicing(tonic, 50, 76, 5):
        S.note('brass', t, 0.55, p, 122, jitter=0)
    r = nearest(tonic.root, 40, 33, 45)
    low = 'trombones' if S.can('trombones') else 'brass'
    S.note(low, t, 0.55, r + 12, 120, jitter=0)
    S.note('tuba' if S.can('tuba') else low, t, 0.55, r, 118, jitter=0)
    if S.can('orchhit'):
        S.note('orchhit', t, 0.4, nearest(tonic.root, 62, 55, 67), 92, jitter=0)
    for p in voicing(tonic, 62, 86, 4):
        S.note('violins', t, 0.45, p, 118, jitter=0)
    S.note('celli', t, 0.5, r + 12, 118, jitter=0)



# --------------------------------------------------------------------------- moods
# vel tuples map intensity 0..1 -> velocity
MOODS = {
    'main_theme': dict(themes=['MAIN_MINOR'], bpm=76, vamp=['Dm:4'], final='Dm', intro=2, arc='build',
                       level=-17, extras=['intro_call', 'swells'], layers=[
        Lr('bass', 'basses', lo=26, hi=43, vel=(70, 100)),
        Lr('pad', 'celli', lo=38, hi=57, n=2, vel=(58, 90), when={'intro', 'final'}),
        Lr('pad', 'violins_hi', lo=62, hi=81, n=3, vel=(42, 70), when={'intro'}),
        Lr('melody', 'horns', vel=(85, 112), when=THF, stmts=(0, 0)),
        Lr('melody', 'horns', vel=(88, 112), when=THF, stmts=(1, 9), min_I=0.4),
        Lr('melody', 'violins', vel=(78, 108), when=THF, stmts=(1, 9)),
        Lr('melody', 'violins_hi', vel=(66, 98), when=TH, stmts=(1, 9), octave=1, min_I=0.55),
        Lr('melody', 'trumpets', vel=(66, 96), when=TH, stmts=(2, 9), min_I=0.7),
        Lr('pad', 'violas', lo=52, hi=69, n=3, vel=(52, 86), when=THF),
        Lr('pad', 'celli', lo=40, hi=57, n=2, vel=(56, 86), when=TH, stmts=(0, 0)),
        Lr('counter', 'celli', lo=43, hi=62, vel=(60, 92), step=2, when=TH, stmts=(1, 9)),
        Lr('arp', 'harp', lo=50, hi=86, step=0.5, pattern='updown', vel=(52, 80), when=TH),
        Lr('pad', 'trombones', lo=43, hi=62, n=3, vel=(50, 86), when=THF, stmts=(1, 9), min_I=0.5),
        Lr('bass', 'tuba', lo=29, hi=43, vel=(50, 80), when=TH, stmts=(1, 9), min_I=0.65),
        Lr('timp', mode='cadence', vel=(70, 110), when=TH),
    ]),
    'marseille': dict(themes=['SEA'], bpm=174, ibpm=0.1, vamp=['D:6', 'A7:6'], final='D', intro=2, arc='arch',
                      level=-20, layers=[
        Lr('arp', 'guitar', lo=50, hi=76, step=1.0, pattern='six8', vel=(55, 82), legato=1.6),
        Lr('bass', 'pizz', lo=38, hi=52, vel=(60, 88), rhythm=(3, [(0, 2.5, 1.0)]), alt5=True, when=BODY),
        Lr('bass', 'pizz', lo=38, hi=52, vel=(60, 80), when={'final'}),
        Lr('melody', 'flute', vel=(70, 100), when=THF, stmts=(0, 0)),
        Lr('melody', 'guitar2', vel=(55, 80), when=TH, stmts=(0, 0), trem=2, trem_step=0.25, min_I=0.35),
        Lr('melody', 'violins', vel=(68, 96), when=THF, stmts=(1, 9)),
        Lr('melody', 'flute', vel=(64, 92), when=TH, stmts=(1, 9), octave=1, min_I=0.55),
        Lr('melody', 'oboe', vel=(60, 86), when=TH, stmts=(1, 9), octave=-1, min_I=0.8),
        Lr('pad', 'violas', lo=55, hi=72, n=3, vel=(40, 70), when=THF, min_I=0.25),
        Lr('pad', 'celli', lo=43, hi=57, n=2, vel=(40, 66), when=THF, min_I=0.45),
        Lr('perc', note=TAMB, pattern=(3, [(0, 1.0), (2, 0.55)]), vel=(40, 78), when=BODY, min_I=0.35),
        Lr('perc', note=TRI, pattern=(48, [(0, 1.0)]), vel=(50, 76), when=TH, tbars=(0, 4)),
    ]),
    'love': dict(themes=['LOVE_MAJOR'], bpm=66, vamp=['F:4', 'Bbmaj7:4'], final='F', intro=1, arc='arch',
                 level=-21, layers=[
        Lr('arp', 'harp', lo=53, hi=84, step=0.5, pattern='updown', vel=(48, 76), legato=3.0),
        Lr('pad', 'violas', lo=53, hi=69, n=3, vel=(42, 72)),
        Lr('pad', 'celli', lo=41, hi=55, n=2, vel=(42, 70)),
        Lr('bass', 'basses', lo=29, hi=43, vel=(40, 66)),
        Lr('melody', 'oboe', vel=(66, 94), when=THF, stmts=(0, 0)),
        Lr('melody', 'violins', vel=(66, 98), when=THF, stmts=(1, 9)),
        Lr('melody', 'violins_hi', vel=(56, 86), when=TH, stmts=(1, 9), octave=1, min_I=0.6),
        Lr('counter', 'clarinet', lo=55, hi=67, step=2, vel=(45, 70), when=TH, stmts=(1, 9), min_I=0.45),
        Lr('pad', 'violins_hi', lo=65, hi=81, n=2, vel=(36, 60), when=THF, stmts=(1, 9)),
    ]),
    'conspiracy': dict(themes=['CONSP'], bpm=84, vamp=['Dm:4'], final='Dm', intro=1, arc='flat',
                       level=-22, layers=[
        Lr('motif', 'pizz', lo=38, hi=50, motif=BETRAYAL, vel=(70, 100), double='bassoon', every=(2, 0),
           legato=0.5, when=BODY),
        Lr('motif', 'clarinet', lo=60, hi=72, motif=([7, 6, 5, 3], [0, 1, 2, 3], [1, 1, 1, 1]),
           vel=(48, 74), every=(2, 1), legato=1.0, when=BODY, min_I=0.2),
        Lr('pad', 'celli', lo=41, hi=57, n=2, vel=(38, 62), max_I=0.65),
        Lr('pad', 'tremolo', lo=45, hi=60, n=2, vel=(40, 66), min_I=0.65),
        Lr('bass', 'basses', lo=26, hi=40, vel=(40, 66)),
        Lr('pad', 'violins_hi', lo=70, hi=82, n=1, vel=(30, 52), when=TH, min_I=0.5),
        Lr('timp', mode='cadence', tbars_hit=(3, 7), vel=(50, 80), when=TH),
    ]),
    'feast': dict(themes=['FEAST'], bpm=126, ibpm=0.12, vamp=['G:2', 'D7:2'], final='G', intro=2, arc='build',
                  level=-19, layers=[
        Lr('melody', 'violin_solo', vel=(80, 108), when=THF, stacc=0.85),
        Lr('melody', 'flute', vel=(60, 90), when=TH, stmts=(1, 9), octave=1, stacc=0.8, min_I=0.45),
        Lr('melody', 'accordion', vel=(50, 76), when=TH, octave=-1, stacc=0.8, min_I=0.7),
        Lr('bass', 'pizz', lo=38, hi=52, vel=(70, 98), rhythm=(1, [(0, 0.45, 1.0)]), alt5=True, when=BODY),
        Lr('bass', 'pizz', lo=38, hi=52, vel=(70, 90), when={'final'}),
        Lr('chords', 'accordion', lo=55, hi=72, n=3, rhythm=(1, [(0.5, 0.4, 1.0)]), vel=(50, 80), when=BODY),
        Lr('chords', 'guitar', lo=52, hi=71, n=4, rhythm=(1, [(0, 0.3, 1.0), (0.5, 0.25, 0.7)]), strum=0.014,
           vel=(50, 80), when=BODY, min_I=0.3),
        Lr('chords', 'guitar', lo=52, hi=71, n=4, rhythm=(2, [(0, 1.8, 1.0)]), strum=0.02, vel=(60, 85),
           when={'final'}),
        Lr('perc', note=TAMB, pattern=(1, [(0, 1.0), (0.5, 0.6)]), vel=(50, 92), when=BODY, min_I=0.2),
        Lr('perc', note=CAST, pattern=(1, [(0.25, 0.7), (0.75, 0.8)]), vel=(40, 75), when=TH, min_I=0.6),
    ]),
    'villefort': dict(themes=['VILLEFORT'], bpm=96, vamp=['Em:4'], final='Em', intro=1, arc='flat',
                      level=-22, layers=[
        Lr('ost', 'harpsichord', lo=64, hi=76, step=0.5, pattern=[2], vel=(55, 80), legato=0.4),
        Lr('ost', 'pizz', lo=52, hi=64, step=1.0, pattern=[0], vel=(42, 66), legato=0.5, min_I=0.3),
        Lr('pad', 'violins_hi', lo=76, hi=91, n=2, vel=(40, 66)),
        Lr('pad', 'celli', lo=40, hi=57, n=2, vel=(40, 64)),
        Lr('bass', 'basses', lo=27, hi=40, vel=(45, 70)),
        Lr('counter', 'clarinet', lo=59, hi=72, step=4, vel=(45, 72), when=TH, min_I=0.4),
        Lr('sparse', 'celesta', lo=84, hi=96, prob=0.35, offs=[0, 2], dur=2.0, vel=(40, 62), when=TH, min_I=0.6),
    ]),
    'prison': dict(themes=['PRISON'], bpm=48, vamp=['Cm:4'], final='Cm', intro=1, arc='flat', level=-27,
                   lp=10500, layers=[
        Lr('bass', 'basses', lo=31, hi=43, vel=(40, 62)),
        Lr('pad', 'celli', lo=36, hi=55, n=2, vel=(36, 58)),
        Lr('pad', 'choir', lo=55, hi=72, n=3, vel=(28, 52), when=THF),
        Lr('sparse', 'piano', lo=40, hi=60, prob=0.65, offs=[0, 1, 1.5, 2.5], dur=3.5, vel=(36, 58), pedal=True),
        Lr('pad', 'tremolo', lo=79, hi=86, n=1, vel=(22, 42), every=(4, 2), min_I=0.45),
    ]),
    'despair': dict(themes=['DESPAIR'], bpm=54, vamp=['Dm:4'], final='Dm', intro=1, arc='arch', level=-24,
                    layers=[
        Lr('melody', 'cello_solo', vel=(62, 92), when=THF, legato=1.05),
        Lr('pad', 'violins_hi', lo=64, hi=79, n=3, vel=(28, 50)),
        Lr('pad', 'violas', lo=52, hi=65, n=2, vel=(30, 52)),
        Lr('bass', 'basses', lo=26, hi=40, vel=(32, 54)),
        Lr('sparse', 'piano', lo=57, hi=72, prob=0.4, offs=[0, 2], dur=3.0, vel=(30, 50), min_I=0.5, pedal=True),
    ]),
    'hope': dict(themes=['HOPE'], bpm=66, vamp=['Eb:4', 'Ab:4'], final='Eb', intro=1, arc='build', level=-21,
                 layers=[
        Lr('arp', 'harp', lo=51, hi=82, step=0.5, pattern='updown', vel=(46, 74), legato=3.0),
        Lr('arp', 'celesta', lo=75, hi=94, step=0.5, pattern='up', vel=(36, 60), legato=2.0, when={'intro'}),
        Lr('pad', 'violas', lo=51, hi=68, n=3, vel=(42, 72)),
        Lr('pad', 'celli', lo=39, hi=55, n=2, vel=(42, 70)),
        Lr('bass', 'basses', lo=27, hi=43, vel=(40, 66)),
        Lr('melody', 'violins', vel=(62, 94), when=THF),
        Lr('melody', 'celesta', vel=(44, 70), when=TH, stmts=(0, 0), octave=1, min_I=0.35),
        Lr('melody', 'flute', vel=(56, 86), when=TH, stmts=(1, 9), octave=1),
        Lr('counter', 'horns', lo=51, hi=65, step=2, vel=(45, 74), when=TH, stmts=(1, 9), min_I=0.4),
        Lr('pad', 'violins_hi', lo=67, hi=84, n=2, vel=(34, 58), when=THF, stmts=(1, 9)),
    ]),
    'montage': dict(themes=['HOPE'], transpose=4, bpm=92, vamp=['G:4', 'Em:4'], final='G', intro=1, arc='arch',
                    level=-21, layers=[
        Lr('arp', 'piano', lo=55, hi=79, step=0.25, pattern='alberti', vel=(45, 72), legato=1.5, pedal=True),
        Lr('pad', 'violas', lo=55, hi=71, n=3, vel=(40, 68)),
        Lr('pad', 'celli', lo=43, hi=59, n=2, vel=(40, 66)),
        Lr('bass', 'basses', lo=31, hi=45, vel=(42, 68), rhythm=(2, [(0, 1.9, 1.0)])),
        Lr('melody', 'flute', vel=(62, 90), when=THF, stmts=(0, 0)),
        Lr('melody', 'clarinet', vel=(50, 76), when=TH, stmts=(0, 0), octave=-1, min_I=0.5),
        Lr('melody', 'violins', vel=(62, 94), when=THF, stmts=(1, 9)),
        Lr('pad', 'violins_hi', lo=71, hi=86, n=2, vel=(32, 56), when=TH, min_I=0.5),
        Lr('perc', note=TRI, pattern=(8, [(0, 1.0)]), vel=(40, 66), when=TH, min_I=0.6, every=(2, 0)),
    ]),
    'mystery': dict(themes=['MYSTERY'], bpm=60, vamp=['Dmmaj7:4'], final='Dmmaj7', intro=0, arc='flat',
                    level=-24, layers=[
        Lr('pad', 'tremolo', lo=72, hi=88, n=3, vel=(28, 52)),
        Lr('arp', 'celesta', lo=72, hi=91, step=0.5, pattern='up', vel=(40, 64), legato=2.0,
           cond=lambda b, F, I: b.chords[0][0].ivs not in (QUAL['aug'],)),
        Lr('wtrun', 'celesta', lo=72, hi=96, vel=(42, 66)),
        Lr('arp', 'harp', lo=48, hi=72, step=1.0, pattern='up', vel=(38, 62), legato=3.0),
        Lr('bass', 'basses', lo=26, hi=40, vel=(32, 54)),
        Lr('gliss', 'harp', lo=55, hi=91, dur=0.9, vel=(45, 70), every=(4, 0)),
        Lr('counter', 'clarinet', lo=55, hi=67, step=4, vel=(36, 58), min_I=0.5),
    ]),
    'elegy': dict(themes=['ELEGY'], bpm=52, vamp=['Bbm:4'], final='Bbm', intro=1, arc='arch', level=-22, layers=[
        Lr('melody', 'violins', vel=(60, 94), when=THF),
        Lr('melody', 'violins_hi', vel=(50, 82), when=TH, stmts=(1, 9), octave=1, min_I=0.6),
        Lr('pad', 'violas', lo=50, hi=67, n=3, vel=(40, 68)),
        Lr('pad', 'celli', lo=38, hi=55, n=2, vel=(40, 68), when={'intro', 'final'}),
        Lr('pad', 'celli', lo=38, hi=55, n=2, vel=(40, 68), when=TH, stmts=(0, 0)),
        Lr('counter', 'celli', lo=41, hi=58, step=2, vel=(48, 76), when=TH, stmts=(1, 9)),
        Lr('bass', 'basses', lo=27, hi=41, vel=(38, 64)),
    ]),
    'escape_tension': dict(themes=['TENSION'], bpm=84, accel=0.4, vamp=['Dm:4'], final='Dm', intro=0,
                           arc='build', level=-20, extras=['tension'], layers=[
        Lr('ost', 'celli', lo=38, hi=50, step=0.5, pattern=[0, 0, 'o', 0, 0, ('s', 1), 0, 0], vel=(70, 102),
           legato=0.45),
        Lr('ost', 'basses', lo=26, hi=38, step=1.0, pattern=[0], vel=(62, 92), legato=0.5),
        Lr('timp', mode='heart', period=2.0, vel=(66, 104)),
        Lr('creep', 'tremolo', base=74, n=2, gap=1, per=2, vel=(30, 70)),
        Lr('pad', 'trombones', lo=40, hi=55, n=2, vel=(48, 88), every=(4, 2), min_I=0.5),
        Lr('pad', 'horns', lo=50, hi=65, n=2, vel=(44, 80), every=(4, 3), min_I=0.65),
    ]),
    'escape_climax': dict(themes=['CLIMAX'], bpm=132, ibpm=0.08, vamp=['Dm:4'], final='Dm', intro=0, arc='build',
                          level=-16, extras=['climax'], layers=[
        Lr('ost', 'violins', lo=62, hi=76, step=0.25, pattern=[0, 1, 2, 1], vel=(76, 106), legato=0.6),
        Lr('ost', 'violas', lo=50, hi=64, step=0.25, pattern=[2, 1, 0, 1], vel=(66, 96), legato=0.6, min_I=0.5),
        Lr('ost', 'celli', lo=38, hi=50, step=0.5, pattern=[0, 0, 'o', 0], vel=(78, 108), legato=0.5),
        Lr('bass', 'basses', lo=26, hi=40, vel=(70, 100), rhythm=(1, [(0, 0.5, 1.0)])),
        Lr('stab', 'brass', lo=50, hi=72, n=4, offs=[0, 0.75, 1.5, 3.0], dur=0.35, vel=(82, 116)),
        Lr('motif', 'horns', lo=55, hi=66, motif=HEAD, vel=(90, 118), when=BODY, every=(2, 0),
           double='trumpets', double_oct=12, legato=1.0),
        Lr('timp', mode='beats', period=1.0, alt=True, vel=(76, 110), min_I=0.3),
        Lr('perc', note=BD, pattern=(2, [(0, 1.0)]), vel=(70, 104), min_I=0.4),
        Lr('pad', 'trombones', lo=40, hi=60, n=3, vel=(60, 96), min_I=0.6),
    ]),
    'underwater': dict(themes=['UNDERWATER'], bpm=50, vamp=['Dm:4'], final='Dm', intro=0, arc='flat',
                       level=-26, lp=650, wet=0.32, layers=[
        Lr('bass', 'basses', lo=26, hi=38, vel=(46, 70)),
        Lr('pad', 'celli', lo=36, hi=52, n=2, vel=(44, 68)),
        Lr('pad', 'oohs', lo=50, hi=67, n=3, vel=(36, 60)),
        Lr('sparse', 'celesta', lo=60, hi=79, prob=0.7, offs=[0.5, 1.5, 2.5, 3.25], dur=1.5, vel=(40, 62)),
        Lr('timp', mode='roll', vel=(40, 70), every=(4, 3), min_I=0.4),
    ]),
    'triumph': dict(themes=['MAIN_MAJOR'], bpm=72, vamp=['D:4', 'G/D:4'], final='D', intro=1, arc='build',
                    level=-17, extras=['swells'], layers=[
        Lr('melody', 'horns', vel=(88, 116), when=THF),
        Lr('melody', 'violins', vel=(82, 110), when=THF),
        Lr('melody', 'violins_hi', vel=(70, 100), when=TH, stmts=(1, 9), octave=1),
        Lr('melody', 'trumpets', vel=(70, 100), when=TH, stmts=(1, 9), min_I=0.55),
        Lr('pad', 'violas', lo=52, hi=69, n=3, vel=(56, 88)),
        Lr('pad', 'celli', lo=40, hi=57, n=2, vel=(56, 88), when={'intro', 'final'}),
        Lr('counter', 'celli', lo=43, hi=62, step=2, vel=(62, 94), when=TH),
        Lr('pad', 'trombones', lo=43, hi=62, n=3, vel=(52, 88), when=THF, min_I=0.5),
        Lr('bass', 'basses', lo=26, hi=43, vel=(66, 98)),
        Lr('bass', 'tuba', lo=29, hi=43, vel=(50, 82), when=THF, min_I=0.6),
        Lr('arp', 'harp', lo=50, hi=86, step=0.5, pattern='updown', vel=(54, 82)),
        Lr('timp', mode='cadence', vel=(72, 112), when=TH),
    ]),
    'treasure': dict(themes=['MAIN_MAJOR'], bpm=64, vamp=['D:4', 'E/D:4'], final='D', intro=2, arc='build',
                     level=-19, extras=['treasure'], layers=[
        Lr('pad', 'tremolo', lo=74, hi=91, n=3, vel=(34, 66)),
        Lr('arp', 'celesta', lo=72, hi=96, step=0.25, pattern='updown', vel=(40, 70), legato=2.0),
        Lr('gliss', 'harp', lo=50, hi=91, dur=0.8, vel=(55, 85), every=(2, 0)),
        Lr('arp', 'harp', lo=50, hi=79, step=0.5, pattern='updown', vel=(46, 74), legato=3.0, when=TH),
        Lr('pad', 'choir', lo=55, hi=74, n=4, vel=(40, 78)),
        Lr('melody', 'choir', vel=(66, 100), when=THF, stmts=(0, 0), key='mc'),
        Lr('melody', 'violins', vel=(66, 100), when=THF, stmts=(1, 9)),
        Lr('melody', 'horns', vel=(66, 100), when=TH, stmts=(1, 9), min_I=0.5),
        Lr('melody', 'glock', vel=(50, 80), when=TH, octave=1, min_I=0.6),
        Lr('pad', 'celli', lo=40, hi=57, n=2, vel=(44, 74)),
        Lr('bass', 'basses', lo=26, hi=43, vel=(44, 72)),
        Lr('timp', mode='cadence', vel=(56, 92), when=TH),
    ]),
    'sorrow': dict(themes=['SORROW'], bpm=60, vamp=['Gm:4', 'Eb:4'], final='Gm', intro=1, arc='arch',
                   level=-22, layers=[
        Lr('melody', 'piano', vel=(56, 84), when=THF, octave=0),
        Lr('melody', 'violins', vel=(56, 88), when=THF, stmts=(1, 9)),
        Lr('arp', 'piano', lo=43, hi=60, step=1.0, pattern='up', vel=(38, 60), legato=1.5, pedal=True),
        Lr('pad', 'violas', lo=50, hi=67, n=3, vel=(34, 60)),
        Lr('pad', 'celli', lo=38, hi=55, n=2, vel=(34, 60)),
        Lr('bass', 'basses', lo=26, hi=41, vel=(34, 58)),
    ]),
    'uplift': dict(themes=['HOPE'], transpose=-3, bpm=72, vamp=['C:4', 'F/C:4'], final='C', intro=1, arc='build',
                   level=-18, extras=['swells'], layers=[
        Lr('melody', 'violins', vel=(72, 104), when=THF),
        Lr('melody', 'horns', vel=(70, 102), when=TH, min_I=0.45),
        Lr('melody', 'violins_hi', vel=(62, 94), when=TH, stmts=(1, 9), octave=1),
        Lr('melody', 'trumpets', vel=(56, 86), when=TH, stmts=(1, 9), min_I=0.75),
        Lr('pad', 'violas', lo=52, hi=69, n=3, vel=(52, 84)),
        Lr('counter', 'celli', lo=43, hi=60, step=2, vel=(56, 86), when=TH),
        Lr('pad', 'celli', lo=40, hi=55, n=2, vel=(52, 82), when={'intro', 'final'}),
        Lr('pad', 'trombones', lo=43, hi=62, n=3, vel=(46, 80), when=THF, min_I=0.6),
        Lr('bass', 'basses', lo=28, hi=43, vel=(56, 88)),
        Lr('bass', 'tuba', lo=28, hi=43, vel=(44, 74), when=THF, min_I=0.7),
        Lr('arp', 'harp', lo=48, hi=84, step=0.5, pattern='updown', vel=(52, 80), legato=3.0),
        Lr('timp', mode='cadence', vel=(60, 100), when=TH),
    ]),
    'vengeance': dict(themes=['MAIN_MINOR'], bpm=100, ibpm=0.08, vamp=['Dm:4', 'Bb:2 A:2'], final='Dm', intro=2,
                      arc='build', level=-17, extras=['swells'], layers=[
        Lr('ost', 'celli', lo=38, hi=50, step=0.5, pattern=[0, 0, 'o', 0], vel=(76, 106), legato=0.5),
        Lr('ost', 'basses', lo=26, hi=38, step=0.5, pattern=[0, 0, 0, 0], vel=(66, 96), legato=0.5),
        Lr('melody', 'horns', vel=(88, 116), when=THF),
        Lr('melody', 'trombones', vel=(80, 110), when=THF, octave=-1),
        Lr('melody', 'trumpets', vel=(70, 102), when=TH, stmts=(1, 9), min_I=0.55),
        Lr('pad', 'tremolo', lo=62, hi=79, n=3, vel=(50, 86), min_I=0.35),
        Lr('timp', mode='beats', period=2.0, vel=(76, 110)),
        Lr('perc', note=BD, pattern=(4, [(0, 1.0)]), vel=(66, 100), min_I=0.55),
        Lr('bass', 'tuba', lo=26, hi=41, vel=(56, 86), min_I=0.6),
    ]),
    'carnival': dict(themes=['TARANTELLA'], bpm=360, ibpm=0.08, vamp=['Am:6', 'E7:6'], final='Am', intro=2,
                     arc='build', level=-18, layers=[
        Lr('melody', 'flute', vel=(74, 104), when=THF, stacc=0.85),
        Lr('melody', 'flute', vel=(60, 90), when=TH, stmts=(1, 9), octave=1, stacc=0.85, key='fl2', min_I=0.5),
        Lr('melody', 'accordion', vel=(54, 82), when=TH, octave=-1, stacc=0.8, min_I=0.4),
        Lr('melody', 'guitar2', vel=(50, 78), when=TH, trem=2, trem_step=0.5, stmts=(1, 9)),
        Lr('bass', 'pizz', lo=38, hi=52, vel=(72, 100), rhythm=(3, [(0, 1.0, 1.0)]), alt5=True, when=BODY),
        Lr('bass', 'pizz', lo=38, hi=52, vel=(70, 90), when={'final'}),
        Lr('chords', 'accordion', lo=57, hi=72, n=3,
           rhythm=(3, [(1, 0.8, 1.0), (2, 0.8, 0.85)]), vel=(50, 82), when=BODY),
        Lr('chords', 'guitar', lo=52, hi=71, n=4, rhythm=(3, [(0, 0.9, 1.0)]), strum=0.012, vel=(52, 84), when=BODY),
        Lr('chords', 'guitar', lo=52, hi=71, n=4, rhythm=(6, [(0, 5.5, 1.0)]), strum=0.02, vel=(60, 88),
           when={'final'}),
        Lr('perc', note=TAMB, pattern=(1, [(0, 0.7)]), vel=(50, 90), when=BODY),
        Lr('perc', note=TAMB, pattern=(3, [(0, 1.0)]), vel=(60, 100), when=BODY),
        Lr('perc', note=CAST, pattern=(6, [(0, 1.0), (2, 0.8), (3, 0.9), (5, 0.8)]), vel=(50, 84), when=TH,
           min_I=0.55),
    ]),
    'catacombs': dict(themes=['CATACOMBS'], bpm=54, vamp=['Dm:4'], final='Dm', intro=0, arc='flat', level=-25,
                      layers=[
        Lr('pad', 'choir', lo=48, hi=67, n=3, vel=(34, 64)),
        Lr('drone', 'bassoon', pitches=[38], vel=(40, 62)),
        Lr('bass', 'basses', lo=26, hi=38, vel=(40, 66)),
        Lr('sparse', 'bells', lo=50, hi=50, fixed=True, prob=1.0, offs=[0], dur=4.0, vel=(40, 64), every=(2, 0)),
        Lr('pad', 'tremolo', lo=38, hi=55, n=2, vel=(34, 64), min_I=0.4),
    ]),
    'waltz': dict(themes=['WALTZ'], bpm=160, ibpm=0.06, vamp=['Bb:3', 'F7:3'], final='Bb', intro=2, arc='flat',
                  level=-20, layers=[
        Lr('bass', 'pizz', lo=34, hi=50, vel=(66, 92), rhythm=(3, [(0, 0.9, 1.0)]), when=BODY),
        Lr('bass', 'basses', lo=29, hi=43, vel=(40, 62), rhythm=(3, [(0, 1.0, 1.0)]), when=BODY, min_I=0.5),
        Lr('chords', 'violas', lo=53, hi=69, n=3, rhythm=(3, [(1, 0.5, 1.0), (2, 0.5, 0.85)]), vel=(46, 74),
           when=BODY),
        Lr('chords', 'harp', lo=58, hi=77, n=3, rhythm=(3, [(1, 0.5, 1.0), (2, 0.5, 0.85)]), vel=(40, 66),
           when=BODY, min_I=0.35),
        Lr('pad', 'violas', lo=53, hi=69, n=3, vel=(46, 70), when={'final'}),
        Lr('melody', 'violins', vel=(70, 100), when=THF),
        Lr('melody', 'flute', vel=(56, 86), when=TH, octave=1, min_I=0.5),
        Lr('line', 'clarinet', pitches={8: 70, 9: 69, 10: 68, 11: 67, 12: 66, 13: 65}, vel=(40, 62), when=TH,
           min_I=0.3),
        Lr('perc', note=TRI, pattern=(12, [(0, 1.0)]), vel=(40, 64), when=TH, min_I=0.5, every=(4, 0)),
    ]),
    'intrigue': dict(themes=['INTRIGUE'], bpm=112, ibpm=0.06, vamp=['Dm:4'], final='Dm', intro=1, arc='build',
                     level=-20, extras=['tension'], layers=[
        Lr('ost', 'violins', lo=62, hi=74, step=0.5, pattern=[0, 2, 1, 2], vel=(60, 90), legato=0.4),
        Lr('ost', 'violas', lo=50, hi=62, step=0.5, pattern=[0, 2, 1, 2], vel=(50, 78), legato=0.4, min_I=0.5),
        Lr('bass', 'pizz', lo=38, hi=50, vel=(66, 94), rhythm=(4, [(0, .5, 1.0), (2, .5, .9), (3.5, .4, .8)])),
        Lr('motif', 'bassoon', lo=38, hi=50, motif=BETRAYAL, vel=(60, 88), every=(4, 1), double='clarinet',
           double_oct=24, legato=0.6),
        Lr('pad', 'celli', lo=41, hi=55, n=2, vel=(40, 64)),
        Lr('timp', mode='cadence', tbars_hit=(0, 2, 4, 6), vel=(50, 80), when=TH),
    ]),
    'eastern': dict(themes=['EASTERN'], bpm=70, vamp=['A:4'], final='A', intro=1, arc='flat', level=-21, layers=[
        Lr('drone', 'celli', pitches=[45, 52], vel=(44, 70)),
        Lr('drone', 'bassoon', pitches=[33], vel=(40, 62), min_I=0.4),
        Lr('melody', 'oboe', vel=(66, 96), when=THF, stmts=(0, 0)),
        Lr('melody', 'sitar', vel=(66, 96), when=TH, min_I=0.45),
        Lr('melody', 'flute', vel=(56, 86), when=THF, stmts=(1, 9), octave=1),
        Lr('pad', 'violas', lo=55, hi=69, n=3, vel=(32, 56), when=THF),
        Lr('perc', note=DUM, pattern=(4, [(0, 1.0), (2, 0.85)]), vel=(52, 86)),
        Lr('perc', note=TEK, pattern=(4, [(0.5, 0.7), (1.5, 0.8), (3, 0.75), (3.5, 0.6)]), vel=(42, 74)),
    ]),
    'courtroom': dict(themes=['COURT'], bpm=60, vamp=['Dm:4'], final='Dm', intro=0, arc='build', level=-22,
                      layers=[
        Lr('pad', 'celli', lo=38, hi=57, n=3, vel=(44, 74)),
        Lr('bass', 'basses', lo=26, hi=40, vel=(44, 70)),
        Lr('timp', mode='heart', period=1.0, note=BD, vel=(60, 96)),
        Lr('creep', 'tremolo', base=72, n=2, gap=1, per=2, vel=(28, 64), min_I=0.35),
        Lr('timp', mode='roll', vel=(46, 84), every=(4, 3), min_I=0.5),
    ]),
    'plea': dict(themes=['LOVE_MINOR'], bpm=58, vamp=['Dm:4', 'Bbmaj7:4'], final='Dm', intro=1, arc='arch',
                 level=-21, layers=[
        Lr('melody', 'violin_solo', vel=(70, 100), when=THF, legato=1.05),
        Lr('melody', 'violins', vel=(56, 86), when=TH, stmts=(1, 9)),
        Lr('arp', 'harp', lo=50, hi=81, step=0.5, pattern='updown', vel=(42, 68), legato=3.0),
        Lr('pad', 'violas', lo=52, hi=69, n=3, vel=(40, 68)),
        Lr('pad', 'celli', lo=40, hi=55, n=2, vel=(40, 68)),
        Lr('pad', 'violins_hi', lo=67, hi=81, n=2, vel=(34, 58), when=THF, stmts=(1, 9)),
        Lr('bass', 'basses', lo=26, hi=41, vel=(36, 62)),
    ]),
    'revelation': dict(themes=['REVEL'], bpm=70, vamp=['Dm:4'], final='Dm', intro=0, arc='fade', level=-17,
                       extras=['revelation'], layers=[
        Lr('pad', 'tremolo', lo=62, hi=86, n=4, vel=(56, 86), when=ALL, cond=lambda b, F, I: b.i >= 1),
        Lr('bass', 'basses', lo=26, hi=38, vel=(56, 84), cond=lambda b, F, I: b.i >= 1),
        Lr('pad', 'celli', lo=38, hi=55, n=2, vel=(52, 80), cond=lambda b, F, I: b.i >= 1),
        Lr('pad', 'choir', lo=55, hi=72, n=3, vel=(40, 70), min_I=0.45, cond=lambda b, F, I: b.i >= 1),
        Lr('pad', 'horns', lo=50, hi=65, n=2, vel=(40, 70), cond=lambda b, F, I: b.i >= 2, min_I=0.6),
    ]),
    'tragedy': dict(themes=['TRAGEDY'], bpm=48, vamp=['Em:4'], final='Em', intro=1, arc='arch', level=-22,
                    layers=[
        Lr('melody', 'violins', vel=(58, 92), when=THF),
        Lr('melody', 'violins_hi', vel=(48, 80), when=TH, stmts=(1, 9), octave=1, min_I=0.6),
        Lr('pad', 'violas', lo=52, hi=69, n=3, vel=(40, 70)),
        Lr('pad', 'celli', lo=40, hi=57, n=2, vel=(40, 70), when={'intro', 'final'}),
        Lr('pad', 'celli', lo=40, hi=57, n=2, vel=(40, 70), when=TH, stmts=(0, 0)),
        Lr('counter', 'celli', lo=43, hi=60, step=2, vel=(46, 76), when=TH, stmts=(1, 9)),
        Lr('bass', 'basses', lo=28, hi=43, vel=(38, 64)),
    ]),
    'comic_dark': dict(themes=['COMIC'], bpm=104, ibpm=0.06, vamp=['Gm:2', 'D7:2'], final='Gm', intro=2,
                       arc='flat', level=-20, layers=[
        Lr('melody', 'bassoon', vel=(74, 102), when=THF, stacc=0.45),
        Lr('melody', 'clarinet', vel=(54, 82), when=TH, stmts=(1, 9), octave=1, stacc=0.45, min_I=0.35),
        Lr('bass', 'pizz', lo=36, hi=48, vel=(64, 90), rhythm=(2, [(0, 0.4, 1.0)]), alt5=True, when=BODY),
        Lr('chords', 'pizz', lo=52, hi=64, n=3, rhythm=(2, [(1, 0.3, 0.85)]), vel=(50, 76), when=BODY),
        Lr('bass', 'pizz', lo=36, hi=48, vel=(60, 80), when={'final'}),
        Lr('perc', note=WB, pattern=(2, [(0.5, 0.8), (1.5, 0.7)]), vel=(40, 70), when=BODY, min_I=0.5),
        Lr('timp', mode='cadence', tbars_hit=(1, 3, 5, 7), vel=(50, 80), when=TH),
    ]),
    'finale': dict(themes=['MAIN_MAJOR'], bpm=72, vamp=['D:4', 'Bm:2 G:2'], final='D', intro=2, arc='arch',
                   level=-17, extras=['finale'], layers=[
        Lr('arp', 'harp', lo=50, hi=84, step=0.5, pattern='updown', vel=(48, 78), legato=3.0, when=BODY),
        Lr('pad', 'violas', lo=52, hi=69, n=3, vel=(44, 82), when={'intro', 'theme'}),
        Lr('pad', 'celli', lo=40, hi=57, n=2, vel=(44, 80), when={'intro'}),
        Lr('bass', 'basses', lo=26, hi=43, vel=(50, 92), when={'intro', 'theme'}),
        Lr('melody', 'horns', vel=(78, 108), when={'theme'}, stmts=(0, 0)),
        Lr('melody', 'violins', vel=(70, 104), when={'theme'}),
        Lr('counter', 'celli', lo=43, hi=62, step=2, vel=(56, 90), when={'theme'}),
        Lr('melody', 'violins_hi', vel=(70, 102), when={'theme'}, stmts=(1, 9), octave=1),
        Lr('melody', 'horns', vel=(88, 116), when={'theme'}, stmts=(1, 9)),
        Lr('melody', 'trumpets', vel=(70, 104), when={'theme'}, stmts=(1, 9), min_I=0.4),
        Lr('pad', 'trombones', lo=43, hi=62, n=3, vel=(56, 94), when={'theme'}, stmts=(1, 9)),
        Lr('bass', 'tuba', lo=26, hi=41, vel=(52, 88), when={'theme'}, stmts=(1, 9)),
        Lr('timp', mode='cadence', vel=(70, 112), when={'theme'}),
        # coda: the theme's second half on solo piano, strings very soft
        Lr('melody', 'piano', vel=(52, 72), when={'half', 'final'}, octave=0),
        Lr('arp', 'piano', lo=45, hi=62, step=1.0, pattern='up', vel=(34, 50), legato=1.6, pedal=True,
           when={'half'}),
        Lr('pad', 'violins_hi', lo=62, hi=78, n=3, vel=(26, 44), when={'half', 'final'}),
        Lr('bass', 'basses', lo=26, hi=43, vel=(30, 46), when={'half', 'final'}),
    ]),
    'credits': dict(themes=['MAIN_MINOR', 'MAIN_MAJOR'], bpm=70, vamp=['Dm:4', 'Bbmaj7:4'], final='D', intro=2,
                    arc='arch', level=-21, layers=[
        Lr('melody', 'piano', vel=(56, 80), when=THF, stmts=(0, 0), octave=0),
        Lr('melody', 'violins', vel=(60, 90), when=THF, stmts=(1, 9)),
        Lr('melody', 'piano', vel=(44, 64), when=TH, stmts=(1, 9), octave=1, key='p2'),
        Lr('arp', 'harp', lo=50, hi=81, step=0.5, pattern='updown', vel=(40, 64), legato=3.0),
        Lr('pad', 'violas', lo=52, hi=69, n=3, vel=(38, 64)),
        Lr('pad', 'celli', lo=40, hi=55, n=2, vel=(38, 62)),
        Lr('counter', 'horns', lo=50, hi=65, step=2, vel=(40, 64), when=TH, stmts=(1, 9)),
        Lr('bass', 'basses', lo=26, hi=41, vel=(34, 58)),
    ]),
}

ARCS = {
    'flat': lambda p: 0.75,
    'build': lambda p: 0.45 + 0.55 * p,
    'arch': lambda p: 0.55 + 0.45 * math.sin(math.pi * min(1.0, max(0.0, p))),
    'fade': lambda p: 1.0 - 0.45 * p,
}
MOOD_NAMES = sorted(list(MOODS.keys()) + ['silence'])


# --------------------------------------------------------------------------- compose + render one cue
def seed_of(cue):
    return zlib.crc32(f"{cue['id']}|{cue['mood']}|{cue['dur']:.3f}".encode())


def compose(cue: dict, I: float) -> Score:
    spec = MOODS[cue['mood']]
    S = Score(cue['dur'], seed_of(cue))
    S.arc = ARCS[spec.get('arc', 'flat')]
    F = build_form(S, spec, cue, I)
    end = cue['end']
    if end == 'resolve':
        S.release_at = max(0.5, cue['dur'] - 0.55)
    if end == 'hit':
        S.cut_at = max(0.0, cue['dur'] - HIT_TAIL)
    for bar in F.bars:
        for ly in spec['layers']:
            if not active(ly, bar, F, I):
                continue
            LAYER_FN[ly['kind']](S, bar, F, ly, velo(ly, I))
    for x in spec.get('extras', []):
        EXTRAS[x](S, F, I, spec)
    gentle = cue['mood'] in GENTLE
    for a in sorted(cue.get('accents', []) or []):
        if 0 <= a < cue['dur']:
            carve(S, float(a), 0.07 if gentle else 0.17)
            accent(S, F, float(a), I, gentle)
    if end == 'hit':
        th = max(0.0, cue['dur'] - HIT_TAIL)
        S.notes = [n for n in S.notes if n[1] <= th + 0.02]
        carve(S, th, 0.14)
        S.notes = [n for n in S.notes if n[1] < th - 0.005 or n[0] in {S.chan.get(k) for k in ('revcym', 'timpani', 'drums')}]
        S.cut_at = None
        final_hit(S, F, th, I, CH(spec['final']))
    S.form = F
    return S


def post_process(x: np.ndarray, spec: dict, I: float, dur: float) -> np.ndarray:
    from pedalboard import Pedalboard, HighpassFilter, LowpassFilter, Reverb, Compressor
    board = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=32),
        LowpassFilter(cutoff_frequency_hz=float(spec.get('lp', 13500))),
        Reverb(room_size=spec.get('room', 0.8), damping=0.45, wet_level=spec.get('wet', 0.17), dry_level=0.92,
               width=1.0),
        Compressor(threshold_db=-20, ratio=1.8, attack_ms=30, release_ms=260),
    ])
    y = board(np.ascontiguousarray(x.T, dtype=np.float32), SR)
    if spec.get('lp', 13500) < 2000:      # underwater: a second pole of muffling
        y = Pedalboard([LowpassFilter(cutoff_frequency_hz=float(spec['lp']) * 1.4)])(y, SR)
    y = y.T.astype(np.float64)
    n = int(round(dur * SR))
    if len(y) < n:
        y = np.vstack([y, np.zeros((n - len(y), 2))])
    y = y[:n]
    # level to the mood's target loudness (RMS over the audible 50 ms frames)
    win = int(0.05 * SR)
    m = len(y) // win
    if m >= 1:
        fr = np.sqrt(np.mean(y[: m * win].reshape(m, win, 2) ** 2, axis=(1, 2)))
        loud = fr[fr > max(1e-6, fr.max() * 10 ** (-40 / 20))]
        rms = float(np.sqrt(np.mean(loud ** 2))) if len(loud) else 0.0
    else:
        rms = float(np.sqrt(np.mean(y ** 2)))
    target = spec.get('level', -20) + (I - 0.6) * 8.0
    if rms > 1e-7:
        g = 10 ** ((target - 20 * math.log10(rms)) / 20)
        y *= float(np.clip(g, 10 ** (-30 / 20), 10 ** (36 / 20)))
    return limit(y, -2.0)


def limit(y, thr_db=-2.0, look=0.008):
    """look-ahead peak limiter: gain never lets |y| exceed thr; ~8 ms attack/release smoothing."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    thr = 10 ** (thr_db / 20)
    pk = np.abs(y).max(axis=1)
    need = np.minimum(1.0, thr / np.maximum(pk, 1e-12))
    if need.min() >= 1.0:
        return y
    L = max(1, int(look * SR))
    g = uniform_filter1d(minimum_filter1d(need, size=2 * L + 1), size=L + 1)
    y = y * g[:, None]
    return np.clip(y, -thr, thr)


def fades(y, cue):
    n = len(y)
    fi = max(0.01, float(cue.get('fade_in', 0) or 0))
    fo = float(cue.get('fade_out', 0) or 0)
    end = cue['end']
    if end == 'cut':
        fo = max(fo, 0.015)
    elif end == 'fade':
        fo = max(fo, 0.05)
    elif end == 'resolve':
        fo = max(fo, 0.5)
    elif end == 'hit':
        fo = 0.3
    ki = min(n, int(fi * SR))
    if ki > 1:
        y[:ki] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, ki)))[:, None]
    ko = min(n, int(fo * SR))
    if ko > 1:
        y[n - ko:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, ko)))[:, None]
    return y


def write_wav(path, y):
    """32-bit float WAV with no timestamped chunks (libsndfile adds a dated PEAK chunk), so the same
    audio always gives the same bytes."""
    y = np.ascontiguousarray(np.asarray(y, dtype=np.float64).astype('<f4'))
    nch = y.shape[1]
    data = y.tobytes()
    fmt = struct.pack('<HHIIHHH', 3, nch, SR, SR * 4 * nch, 4 * nch, 32, 0)
    fact = struct.pack('<I', y.shape[0])
    with open(path, 'wb') as f:
        f.write(b'RIFF' + struct.pack('<I', 4 + 8 + len(fmt) + 8 + len(fact) + 8 + len(data)) + b'WAVE')
        f.write(b'fmt ' + struct.pack('<I', len(fmt)) + fmt)
        f.write(b'fact' + struct.pack('<I', len(fact)) + fact)
        f.write(b'data' + struct.pack('<I', len(data)))
        f.write(data)


def onset_check(y, accents):
    """For each accent: (requested s, onset ms, emphasis dB).
    Emphasis: peak level in the 60 ms after the accent minus the median level 150..20 ms before it.
    Onset: the steepest 10 ms rise in level within -60..+80 ms of the accent (of the rises at least 60 %
    as steep as the steepest, the one nearest the accent), so slow swells leading in are not counted."""
    out = []
    if not accents:
        return out
    pk = np.abs(y).max(axis=1)
    hop = int(0.0025 * SR)
    m = len(pk) // hop
    if m < 8:
        return out
    db = 20 * np.log10(pk[: m * hop].reshape(m, hop).max(axis=1) + 1e-9)
    rise = np.full(m, -99.0)
    rise[4:] = db[4:] - db[:-4]
    for a in accents:
        c = int(round(a / 0.0025))
        if c >= m:
            continue
        before = float(np.median(db[max(0, c - 60):max(1, c - 8)]))
        after = float(db[c:min(m, c + 24)].max())
        lo, hi = max(4, c - 24), min(m, c + 32)
        if hi <= lo:
            continue
        r = rise[lo:hi]
        top = float(r.max())
        cand = np.where(r >= top - 0.4 * abs(top))[0] + lo
        j = int(cand[np.argmin(np.abs(cand - c))])
        base, k = db[j - 4], j
        for q in range(j - 3, j + 1):
            if db[q] >= base + 0.5 * (db[j] - base):
                k = q
                break
        out.append((a, round((k * 0.0025 - a) * 1000), round(after - before, 1)))
    return out


def render_cue(args):
    cue, stem_dir, mid_dir = args
    t0 = time.time()
    mood = cue['mood']
    n = int(round(cue['dur'] * SR))
    info = dict(id=cue['id'], mood=mood, dur=cue['dur'])
    if mood == 'silence' or cue['dur'] <= 0.02:
        y = np.zeros((n, 2))
        write_wav(os.path.join(stem_dir, f"{cue['id']}.wav"), y)
        info.update(rms_db=-200.0, peak_db=-200.0, accents=[], secs=time.time() - t0, notes=0, dropped=0)
        return info
    I = float(np.clip(cue.get('intensity', 0.6), 0, 1))
    S = compose(cue, I)
    mid = os.path.join(mid_dir, f"{cue['id']}.mid")
    wav = os.path.join(mid_dir, f"{cue['id']}_raw.wav")
    S.to_midi(mid)
    cmd = ['fluidsynth', '-ni', '-g', '0.6', '-r', str(SR), '-O', 'float', '-T', 'wav', '-F', wav,
           '-o', 'synth.polyphony=1024', '-o', 'synth.reverb.active=1', '-o', 'synth.reverb.room-size=0.62',
           '-o', 'synth.reverb.damp=0.4', '-o', 'synth.reverb.width=0.9', '-o', 'synth.reverb.level=0.55',
           '-o', 'synth.chorus.active=0', SF2, mid]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0 or not os.path.exists(wav):
        raise RuntimeError(f"fluidsynth failed for {cue['id']}: {r.stderr[-400:]}")
    x, sr = sf.read(wav, always_2d=True)
    assert sr == SR
    os.remove(wav)
    y = post_process(x, MOODS[mood], I, cue['dur'])
    y = fades(y, cue)
    write_wav(os.path.join(stem_dir, f"{cue['id']}.wav"), y)
    rms = float(np.sqrt(np.mean(y ** 2)))
    info.update(rms_db=round(20 * math.log10(rms + 1e-12), 1),
                peak_db=round(20 * math.log10(float(np.abs(y).max()) + 1e-12), 1),
                accents=onset_check(y, cue.get('accents') or []),
                secs=round(time.time() - t0, 2), notes=len(S.notes), dropped=S.dropped,
                bars=len(S.form.bars), bpm=round(S.form.bpm, 1),
                channels=len(set(S.chan.values())))
    return info


# --------------------------------------------------------------------------- main
def render_score(cues_path: str, out_path: str, procs: int = 4):
    t_start = time.time()
    with open(cues_path) as f:
        sheet = json.load(f)
    total = float(sheet['total'])
    cues = []
    for c in sheet['cues']:
        c = dict(c)
        c.setdefault('intensity', 0.6)
        c.setdefault('fade_in', 0.0)
        c.setdefault('fade_out', 0.0)
        c.setdefault('accents', [])
        c.setdefault('end', 'fade')
        if c['end'] not in ('fade', 'resolve', 'hit', 'cut'):
            print(f"warning: cue {c['id']}: unknown end {c['end']!r}, using 'fade'")
            c['end'] = 'fade'
        if c['mood'] not in MOODS and c['mood'] != 'silence':
            print(f"warning: cue {c['id']}: unknown mood {c['mood']!r}, falling back to 'mystery'")
            c['mood'] = 'mystery'
        cues.append(c)
    stem_dir = os.path.join(WORK, 'stems')
    mid_dir = os.path.join(WORK, 'midi')
    os.makedirs(stem_dir, exist_ok=True)
    os.makedirs(mid_dir, exist_ok=True)
    jobs = [(c, stem_dir, mid_dir) for c in cues]
    order = sorted(range(len(jobs)), key=lambda i: -cues[i]['dur'])   # longest first
    with Pool(processes=procs) as pool:
        res = pool.map(render_cue, [jobs[i] for i in order], chunksize=1)
    infos = {r['id']: r for r in res}
    n_total = int(round(total * SR))
    out = np.zeros((n_total, 2))
    for c in cues:
        y, _ = sf.read(os.path.join(stem_dir, f"{c['id']}.wav"), always_2d=True)
        s = int(round(c['start'] * SR))
        if s >= n_total:
            continue
        e = min(n_total, s + len(y))
        out[max(0, s):e] += y[max(0, -s):e - s]
    if not np.all(np.isfinite(out)):
        raise RuntimeError('non-finite samples in the mix')
    pk = float(np.abs(out).max())
    if pk > 0:
        out *= 10 ** (-1 / 20) / pk
    write_wav(out_path, out)
    # ---- report
    print(f"\nscore: {len(cues)} cues, {total:.1f} s -> {out_path}")
    print(f"{'id':10s} {'mood':15s} {'dur':>6s} {'bpm':>6s} {'bars':>4s} {'ch':>3s} {'notes':>5s} {'rms':>6s} "
          f"{'peak':>6s}  accents(req s, onset ms, jump dB)")
    problems, notes = [], []
    for c in cues:
        r = infos[c['id']]
        acc = r.get('accents', [])
        print(f"{c['id']:10s} {c['mood']:15s} {c['dur']:6.1f} {r.get('bpm', 0):6.1f} {r.get('bars', 0):4d} "
              f"{r.get('channels', 0):3d} {r.get('notes', 0):5d} {r['rms_db']:6.1f} {r['peak_db']:6.1f}  {acc}")
        if c['mood'] != 'silence' and r['rms_db'] < -55:
            problems.append(f"{c['id']}: stem nearly silent")
        if r.get('dropped'):
            problems.append(f"{c['id']}: {r['dropped']} notes dropped (channel limit)")
        f_out = max(c['fade_out'], 0.3) if c['end'] == 'hit' else c['fade_out']
        for (a, off, st) in acc:
            if a < c['fade_in'] or a > c['dur'] - f_out:
                notes.append(f"{c['id']}: accent at {a}s sits inside a fade, so it is attenuated")
            elif c['end'] == 'hit' and a > c['dur'] - HIT_TAIL - 0.3:
                notes.append(f"{c['id']}: accent at {a}s merges into the final hit")
            elif abs(off) > 50 or st < 2.0:
                problems.append(f"{c['id']}: accent at {a}s weak or off ({off} ms, +{st} dB)")
        y, _ = sf.read(os.path.join(stem_dir, f"{c['id']}.wav"), always_2d=True)
        if len(y) != int(round(c['dur'] * SR)):
            problems.append(f"{c['id']}: stem length {len(y)} != {int(round(c['dur'] * SR))}")
    final_pk = 20 * math.log10(float(np.abs(out).max()) + 1e-12)
    print(f"mix peak {final_pk:.2f} dBFS, length {len(out) / SR:.3f} s, finite={np.all(np.isfinite(out))}")
    for n_ in notes:
        print('note: ' + n_)
    print('problems: ' + ('; '.join(problems) if problems else 'none'))
    print(f"render time {time.time() - t_start:.1f} s")
    return infos, problems


def main(argv):
    if len(argv) != 3:
        print(__doc__)
        print('moods:', ', '.join(MOOD_NAMES))
        return 2
    render_score(argv[1], argv[2], procs=min(4, os.cpu_count() or 4))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
