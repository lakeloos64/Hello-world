# -*- coding: utf-8 -*-
"""Compute the film timeline from script/film.py + recorded voice durations.

Writes:
  build/timeline.json   shots with absolute start/dur and line timings (engine + mixer)
  build/cues.json       music cue sheet (audio/music.py)
  build/sfx.json        resolved sound-effect events (audio/mix.py)
  build/subs.srt        subtitles
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "script"))
import film  # noqa: E402

FPS = 30
MIN_LINE_GAP = 0.45  # minimum silence between consecutive lines across shots


def default_gap(prev_who, who):
    if prev_who is None:
        return 0.0
    if prev_who == who:
        return 0.45 if who == "N" else 0.35
    return 0.6


def build():
    vidx = json.load(open(os.path.join(ROOT, "build", "voice", "index.json")))
    shots = []
    t = 0.0
    last_line_end = -10.0
    for si, sh in enumerate(film.SHOTS):
        lines = []
        cur = sh["pre"]
        prev_who = None
        for i, ln in enumerate(sh["lines"]):
            v = vidx[f"{sh['id']}:{i}"]
            if ln["at"] is not None:
                st = ln["at"]
            else:
                g = ln["gap"] if ln["gap"] is not None else default_gap(prev_who, ln["who"])
                st = (sh["pre"] + g) if i == 0 else cur + g
            en = st + v["dur"]
            lines.append(dict(id=ln["id"] or str(i), idx=i, who=ln["who"], text=ln["text"],
                              start=round(st, 3), end=round(en, 3), dur=round(v["dur"], 3),
                              file=v["file"], vol=ln["vol"], sub=ln["sub"]))
            cur = en
            prev_who = ln["who"]
        dur = max(cur + sh["post"], sh["min_dur"])
        xin = 0.0 if (si == 0 or sh["trans"] == "cut") else sh["xin"]
        start = t - xin if si > 0 else 0.0
        # never let narration overlap across shots
        if lines:
            first_abs = start + lines[0]["start"]
            if first_abs < last_line_end + MIN_LINE_GAP:
                shift = last_line_end + MIN_LINE_GAP - first_abs
                start += shift
        start = round(start * FPS) / FPS
        dur = round(dur * FPS) / FPS
        rec = dict(id=sh["id"], scene=sh["scene"], start=round(start, 4), dur=round(dur, 4), xin=xin,
                   trans=sh["trans"], lb=sh["lb"], params=sh["params"], lines=lines, sfx=sh["sfx"])
        shots.append(rec)
        t = start + dur
        if lines:
            last_line_end = start + lines[-1]["end"]
    total = round(t * FPS) / FPS
    return shots, total


def find_shot(shots, sid):
    for s in shots:
        if s["id"] == sid:
            return s
    raise KeyError(sid)


def resolve_at(sh, spec):
    """Resolve a time spec relative to a shot -> absolute seconds."""
    if isinstance(spec, (int, float)):
        return sh["start"] + spec
    spec = str(spec)
    if spec == "*":
        return sh["start"]
    m = re.match(r"^end([+-][\d.]+)?$", spec)
    if m:
        return sh["start"] + sh["dur"] + float(m.group(1) or 0)
    m = re.match(r"^line:([\w]+)([+-][\d.]+)?$", spec)
    if m:
        key, off = m.group(1), float(m.group(2) or 0)
        for ln in sh["lines"]:
            if ln["id"] == key or str(ln["idx"]) == key:
                return sh["start"] + ln["start"] + off
        raise KeyError(f"{sh['id']}: no line {key}")
    raise ValueError(spec)


def sfx_events(shots):
    ev = []
    for sh in shots:
        for item in sh["sfx"]:
            name, at, gain = item[0], item[1], item[2]
            extra = item[3] if len(item) > 3 else None
            if at == "*":
                st, du = sh["start"], sh["dur"]
                ev.append(dict(name=name, start=round(st, 3), dur=round(du, 3), gain=gain, amb=True, shot=sh["id"]))
            else:
                st = resolve_at(sh, at)
                d = dict(name=name, start=round(st, 3), gain=gain, amb=name.startswith("amb_"), shot=sh["id"])
                if extra is not None:
                    d["dur"] = extra
                elif d["amb"]:
                    d["dur"] = round(sh["start"] + sh["dur"] - st, 3)
                ev.append(d)
    return ev


def music_cues(shots, total):
    cues = []
    for i, (mood, a, b, inten, end, extra) in enumerate(film.MUSIC):
        sa, sb = find_shot(shots, a), find_shot(shots, b)
        st = sa["start"]
        en = sb["start"] + sb["dur"]
        fade_in = extra.get("fade_in", 1.2 if i else 2.5)
        fade_out = 0.15 if end == "cut" else (0.3 if end == "hit" else extra.get("fade_out", 2.2))
        if end in ("fade", "resolve"):
            en += 1.0  # ring over the next shot's start a little
        en = min(en, total)
        accents = []
        for sid, spec in extra.get("accents_at", []):
            accents.append(round(resolve_at(find_shot(shots, sid), spec) - st, 3))
        cues.append(dict(id=f"c{i:02d}_{mood}", mood=mood, start=round(st, 3), dur=round(en - st, 3),
                         intensity=inten, fade_in=fade_in, fade_out=fade_out, accents=accents, end=end))
    return cues


def srt_time(x):
    h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
    return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)) % 1000:03d}"


def split_sub(text, maxlen=84):
    if len(text) <= maxlen:
        return [text]
    parts = re.split(r"(?<=[.!?;:])\s+", text)
    out = []
    for p in parts:
        if len(p) <= maxlen:
            out.append(p)
        else:
            sub = re.split(r"(?<=,)\s+", p)
            buf = ""
            for s in sub:
                if len(buf) + len(s) + 1 > maxlen and buf:
                    out.append(buf)
                    buf = s
                else:
                    buf = (buf + " " + s).strip()
            if buf:
                out.append(buf)
    merged = []
    for p in out:
        if merged and len(merged[-1]) + len(p) + 1 <= maxlen and len(p) < 30:
            merged[-1] += " " + p
        else:
            merged.append(p)
    return merged


def subtitles(shots):
    entries = []
    for sh in shots:
        for ln in sh["lines"]:
            text = ln["sub"] or ln["text"]
            label = film.SPEAKER_LABEL.get(ln["who"])
            chunks = split_sub(text)
            total_chars = sum(len(c) for c in chunks)
            t0 = sh["start"] + ln["start"]
            d = ln["dur"]
            for j, c in enumerate(chunks):
                cd = d * len(c) / total_chars
                txt = c if (label is None or j > 0) else f"{label}: {c}" if ln["who"] != "N" else c
                if label and ln["who"] != "N" and j == 0:
                    txt = f"[{label}] {c}"
                entries.append((t0, t0 + cd, txt))
                t0 += cd
    out = []
    for i, (a, b, txt) in enumerate(entries, 1):
        # hold each cue a little after the voice stops, but never past the start of the next one
        end = b + 0.15
        if i < len(entries):
            end = min(end, entries[i][0] - 0.04)
        out.append(f"{i}\n{srt_time(a)} --> {srt_time(max(end, a + 0.5))}\n{two_lines(txt)}\n")
    return "\n".join(out)


def two_lines(txt, width=42):
    # break a long cue into two lines of similar length, at the space nearest the middle
    if len(txt) <= width:
        return txt
    mid = len(txt) // 2
    spaces = [i for i, ch in enumerate(txt) if ch == " "]
    if not spaces:
        return txt
    cut = min(spaces, key=lambda i: abs(i - mid))
    return txt[:cut] + "\n" + txt[cut + 1:]


def main():
    shots, total = build()
    tl = dict(fps=FPS, W=1920, H=1080, duration=total, shots=shots)
    bdir = os.path.join(ROOT, "build")
    json.dump(tl, open(os.path.join(bdir, "timeline.json"), "w"), indent=1, ensure_ascii=False)
    json.dump(dict(total=total, cues=music_cues(shots, total)), open(os.path.join(bdir, "cues.json"), "w"), indent=1)
    json.dump(dict(total=total, events=sfx_events(shots)), open(os.path.join(bdir, "sfx.json"), "w"), indent=1)
    open(os.path.join(bdir, "subs.srt"), "w").write(subtitles(shots))
    print(f"shots={len(shots)} total={total:.1f}s ({total/60:.1f} min)")
    # per-part summary
    for sh in shots:
        if sh["scene"] in ("partTitle", "titleCard", "endCredits"):
            print(f"  {sh['start']/60:6.2f} min  {sh['id']}")


if __name__ == "__main__":
    main()
