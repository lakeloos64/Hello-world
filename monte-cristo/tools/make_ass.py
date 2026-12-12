"""Turn build/subs.srt into build/subs.ass: styled subtitles to burn into the picture.

Usage (cwd = monte-cristo/):
    python tools/make_ass.py [--font NAME] [--size PX] [--out build/subs.ass]

The text is centered low in the frame, inside the bottom letterbox bar when there
is one, with a soft dark halo behind it so it stays readable over bright paper.
Speaker names such as [Faria] are shown in gold. Lines that the picture already
writes out (the quotation cards, Danglars's letter and the Count's last letter)
are left out, so the words do not appear twice.
"""
import argparse
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CREAM, GOLD = "#f4ead2", "#f2d98f"
# spoken lines that the scene writes out on paper while they are read
ON_PAGE = {"tavernLetter": ("read",), "finale": ("l1", "l2")}


def read_srt(path):
    cues = []
    text = open(path, encoding="utf-8").read().replace("\r\n", "\n").strip()
    for block in text.split("\n\n"):
        lines = block.split("\n")
        a, b = lines[1].split(" --> ")
        cues.append((secs(a), secs(b), lines[2:]))
    return cues


def secs(stamp):
    h, m, s = stamp.strip().split(":")
    return int(h) * 3600 + int(m) * 60 + float(s.replace(",", "."))


def stamp(t):
    cs = int(round(t * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def ass_colour(hex_rgb, alpha=0):
    r, g, b = (int(hex_rgb[i:i + 2], 16) for i in (1, 3, 5))
    return f"&H{alpha:02X}{b:02X}{g:02X}{r:02X}"


def tag_colour(hex_rgb):
    r, g, b = (int(hex_rgb[i:i + 2], 16) for i in (1, 3, 5))
    return rf"\c&H{b:02X}{g:02X}{r:02X}&"


def words(s):
    s = re.sub(r"^\[[^\]]*\]", "", s.strip())
    return re.findall(r"[a-zà-ÿ]+", s.lower().replace("'", "").replace("’", ""))


def on_screen_texts(tl):
    out = []
    for s in tl["shots"]:
        t0, t1 = s["start"], s["start"] + s["dur"]
        if s["scene"] == "quoteCard":
            out.append((t0, t1, s["params"]["quote"]))
        ids = ON_PAGE.get(s["scene"], ())
        out += [(t0, t1, l["text"]) for l in s.get("lines", []) if l.get("id") in ids]
    return out


def on_screen_already(t0, t1, lines, cards):
    """True if the cue repeats text that the picture shows at that moment."""
    w = words(" ".join(lines))
    for c0, c1, quote in cards:
        if t0 < c1 and t1 > c0 and w:
            q = set(words(quote))
            if sum(x in q for x in w) / len(w) >= 0.75:
                return True
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--font", default="Cormorant Garamond SemiBold")
    ap.add_argument("--size", type=float, default=62)
    ap.add_argument("--outline", type=float, default=2.6)
    ap.add_argument("--shadow", type=float, default=1.4)
    ap.add_argument("--margin", type=int, default=20, help="distance from the bottom edge, px")
    ap.add_argument("--srt", default=os.path.join(ROOT, "build", "subs.srt"))
    ap.add_argument("--out", default=os.path.join(ROOT, "build", "subs.ass"))
    a = ap.parse_args()

    tl = json.load(open(os.path.join(ROOT, "build", "timeline.json")))
    cards = on_screen_texts(tl)
    cues, dropped = [], []
    for c in read_srt(a.srt):
        (dropped if on_screen_already(*c, cards) else cues).append(c)

    cream = ass_colour(CREAM)
    out = [
        "[Script Info]",
        "; made by tools/make_ass.py from build/subs.srt",
        "ScriptType: v4.00+",
        "PlayResX: 1920",
        "PlayResY: 1080",
        "WrapStyle: 2",
        "ScaledBorderAndShadow: yes",
        "YCbCr Matrix: TV.709",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, "
        "Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: Default,{a.font},{a.size:g},{cream},{cream},&H00000000,&H90000000,"
        f"0,0,0,0,100,100,0,0,1,{a.outline:g},{a.shadow:g},2,160,160,{a.margin},1",
        f"Style: Halo,{a.font},{a.size:g},&H80000000,&H80000000,&H80000000,&HFF000000,"
        f"0,0,0,0,100,100,0,0,1,10,0,2,160,160,{a.margin},1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]
    for i, (t0, t1, lines) in enumerate(cues):
        prev_gap = t0 - cues[i - 1][1] if i else 99
        next_gap = cues[i + 1][0] - t1 if i + 1 < len(cues) else 99
        # fade only where a run of subtitles starts or ends; back-to-back lines just change
        fade_in = 150 if prev_gap > 0.3 else 0
        fade_out = 150 if next_gap > 0.3 else 0
        plain = r"\N".join(lines)
        body = re.sub(r"^\[([^\]]+)\]\s*",
                      lambda m: "{" + tag_colour(GOLD) + "}[" + m.group(1) + "]{" + tag_colour(CREAM) + "} ", plain)
        plain = re.sub(r"^\[([^\]]+)\]\s*", r"[\1] ", plain)
        fad = rf"\fad({fade_in},{fade_out})" if fade_in or fade_out else ""
        out.append(f"Dialogue: 0,{stamp(t0)},{stamp(t1)},Halo,,0,0,0,,{{\\blur12{fad}}}{plain}")
        out.append(f"Dialogue: 1,{stamp(t0)},{stamp(t1)},Default,,0,0,0,,{{\\blur1.2{fad}}}{body}")
    open(a.out, "w", encoding="utf-8").write("\n".join(out) + "\n")
    print(f"{len(cues)} subtitles -> {a.out}")
    for t0, t1, lines in dropped:
        print(f"  left out at {t0:7.2f}s (already on screen): {' / '.join(lines)}")


if __name__ == "__main__":
    main()
