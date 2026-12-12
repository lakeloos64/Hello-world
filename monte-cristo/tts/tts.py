# -*- coding: utf-8 -*-
"""Generate every spoken line of the film with Kokoro TTS.

Names are spliced in as hand-written IPA so that French and Italian names are
pronounced properly; years are spelled out the way a narrator would say them.

Usage: /opt/mcv/bin/python tts/tts.py            (from monte-cristo/)
Writes build/voice/<hash>.wav (24 kHz mono) and build/voice/index.json.
"""
import hashlib
import json
import os
import re
import sys
import time

import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "script"))
import film  # noqa: E402

OUT = os.path.join(ROOT, "build", "voice")
VERSION = "v3"

# Spoken forms for numbers / abbreviations (applied to TTS text only).
SAY = [
    (r"\b1815\b", "eighteen fifteen"),
    (r"\b1844\b", "eighteen forty-four"),
    (r"\b1846\b", "eighteen forty-six"),
    (r"\b1498\b", "fourteen ninety-eight"),
    (r"\b1807\b", "eighteen oh seven"),
    (r"\b1829\b", "eighteen twenty-nine"),
    (r"\b1838\b", "eighteen thirty-eight"),
]

# Name -> IPA (American-style; converted for British voices below).
NAMES = {
    "Château d'If": "ʃætˈoʊ dˈiːf",
    "Rue Coq-Héron": "ɹˈuː kˈɔːk eɪɹˈɔːn",
    "La Réserve": "lɑː ɹeɪzˈɛɹv",
    "Pont du Gard": "pˈɔn duː ɡˈɑːɹ",
    "Ali Tebelin": "ˈɑːli tˈɛbəlɪn",
    "Ali Pasha": "ˈɑːli pˈɑːʃə",
    "Luigi Vampa": "luːˈiːdʒi vˈɑːmpə",
    "Andrea Cavalcanti": "ɑːndɹˈeɪə kævəlkˈɑːnti",
    "Monte Cristo": "mˈɑːnteɪ kɹˈɪstoʊ",
    "Notre-Dame": "nˈoʊtɹə dˈɑːm",
    "Napoleon Bonaparte": "nəpˈoʊliən bˈoʊnəpɑːɹt",
    "Mercédès's": "mɛɹsˈeɪdɛsɪz",
    "Mercédès": "mɛɹsˈeɪdɛs",
    "Villefort's": "viːlfˈɔːɹz",
    "Villefort": "viːlfˈɔːɹ",
    "Faria's": "fˈɑːɹiəz",
    "Faria": "fˈɑːɹiə",
    "Dantès": "dɑːntˈɛs",
    "Fernand": "fɛɹnˈɑːn",
    "Mondego": "mɔndˈeɪɡoʊ",
    "Danglars": "dɑːŋɡlˈɑːɹ",
    "Caderousse": "kædəɹˈuːs",
    "Noirtier": "nwɑːɹtjˈeɪ",
    "Morcerf": "mɔːɹsˈɛɹf",
    "Morrel": "mɔːɹˈɛl",
    "Haydée": "aɪdˈeɪ",
    "Albert": "ælbˈɛɹ",
    "Maximilien": "mæksiːmiːljˈɛn",
    "Valentine": "vælɑːntˈiːn",
    "Benedetto": "bˌɛnədˈɛtoʊ",
    "Bertuccio": "bɛɹtˈuːtʃoʊ",
    "Auteuil": "oʊtˈɔɪ",
    "Héloïse": "eɪloʊˈiːz",
    "Édouard": "eɪdwˈɑːɹ",
    "Busoni": "buːzˈoʊni",
    "Abbé": "æbˈeɪ",
    "Spadas": "spˈɑːdəz",
    "Spada": "spˈɑːdə",
    "Janina": "jɑːnˈiːnə",
    "Jacopo": "jˈɑːkoʊpoʊ",
    "Dumas": "duːmˈɑː",
    "Alexandre": "ælɛɡzˈɑːndɹə",
    "Maquet": "mækˈeɪ",
    "Picaud": "piːkˈoʊ",
    "François": "fɹɑːnswˈɑː",
    "Auguste": "oʊɡˈuːst",
    "Gérard": "ʒeɪɹˈɑːɹ",
    "Pharaon": "fɑːɹɑːˈoʊn",
    "Monsieur": "məsjˈɜː",
    "Catalan": "kˈætəlæn",
    "Marseille": "mɑːɹsˈeɪ",
    "Elba": "ˈɛlbə",
    "Edmond": "ˈɛdmənd",
    "Louis": "lˈuːi",
}
VOWELS = set("aeiouɑɐɒæəɘɚɛɜɝɞɪɨʊʉʌɔœøɤɯyʏː")


def to_british(ipa):
    """Rough rhotic -> non-rhotic conversion for en-gb voices."""
    s = ipa.replace("oʊ", "əʊ")
    out = []
    for i, ch in enumerate(s):
        if ch == "ɹ":
            nxt = s[i + 1] if i + 1 < len(s) else " "
            if nxt not in VOWELS and nxt not in "ˈˌ":
                prev = out[-1] if out else ""
                if prev == "ɛ":
                    out.append("ə")
                continue
        out.append(ch)
    return "".join(out)


NAME_RE = re.compile("|".join(re.escape(n) for n in sorted(NAMES, key=len, reverse=True)))


def spoken_text(text):
    t = text
    for pat, rep in SAY:
        t = re.sub(pat, rep, t)
    t = t.replace("—", ", ").replace("–", ", ")
    return t


BOB = re.compile(r"b[ˈˌ]?(?:ɑː|ɒ|ɑ)b")


def to_phonemes(kok, text, lang):
    """Phonemize the whole sentence with each name replaced by a placeholder
    word ('Bob'), then swap the placeholder phonemes for the name's IPA.
    Keeps espeak's sentence context (so 'a' before a name stays unstressed)."""
    text = spoken_text(text)
    found = []

    def rep(m):
        found.append(m.group(0))
        return "Bob"

    t2 = NAME_RE.sub(rep, text)
    ph = kok.tokenizer.phonemize(t2, lang)
    hits = list(BOB.finditer(ph))
    if len(hits) != len(found):
        raise RuntimeError(f"placeholder mismatch in: {text!r} -> {ph!r}")
    out, pos = "", 0
    for m, name in zip(hits, found):
        ipa = NAMES[name]
        if lang == "en-gb":
            ipa = to_british(ipa)
        out += ph[pos:m.start()] + ipa
        pos = m.end()
    out += ph[pos:]
    return re.sub(r"\s+", " ", out).strip()


def line_key(who, text, voice, speed, lang):
    h = hashlib.sha1(f"{VERSION}|{who}|{text}|{voice}|{speed}|{lang}".encode()).hexdigest()[:16]
    return h


def main():
    from kokoro_onnx import Kokoro
    os.makedirs(OUT, exist_ok=True)
    kok = Kokoro("/opt/models/kokoro-v1.0.onnx", "/opt/models/voices-v1.0.bin")
    idx_path = os.path.join(OUT, "index.json")
    index = json.load(open(idx_path)) if os.path.exists(idx_path) else {}
    jobs = []
    for sh in film.SHOTS:
        for i, ln in enumerate(sh["lines"]):
            jobs.append((sh["id"], i, ln))
    t0 = time.time()
    new_index = {}
    total = 0.0
    for sid, i, ln in jobs:
        whos = ln["who"].split("+")
        clips = []
        keyparts = []
        for who in whos:
            voice, speed = film.VOICES[who]
            if ln.get("speed"):
                speed = ln["speed"]
            lang = "en-gb" if voice.startswith("b") else "en-us"
            keyparts.append(line_key(who, ln["text"], voice, speed, lang))
        key = "_".join(keyparts)
        wav = os.path.join(OUT, key + ".wav")
        if not os.path.exists(wav):
            for who in whos:
                voice, speed = film.VOICES[who]
                if ln.get("speed"):
                    speed = ln["speed"]
                lang = "en-gb" if voice.startswith("b") else "en-us"
                ph = to_phonemes(kok, ln["text"], lang)
                narr = who == "N"
                audio, sr = kok.create(ph, voice=voice, speed=speed, lang=lang, is_phonemes=True,
                                       sentence_pause=0.42 if narr else 0.3,
                                       clause_pause=0.12 if narr else 0.08)
                clips.append(audio.astype(np.float32))
            n = max(len(c) for c in clips)
            mix = np.zeros(n, np.float32)
            for c in clips:
                mix[:len(c)] += c / (1.0 if len(clips) == 1 else 1.4)
            # gentle fades to avoid clicks
            f = min(240, n // 4)
            mix[:f] *= np.linspace(0, 1, f)
            mix[-f:] *= np.linspace(1, 0, f)
            sf.write(wav, mix, 24000, subtype="FLOAT")
            print(f"  [{sid}:{i}] {ln['who']:10s} {len(mix)/24000:6.2f}s  {ln['text'][:70]}", flush=True)
        dur = sf.info(wav).duration
        total += dur
        new_index[f"{sid}:{i}"] = dict(file=os.path.relpath(wav, ROOT), dur=dur, who=ln["who"])
    json.dump(new_index, open(idx_path, "w"), indent=1)
    print(f"lines={len(jobs)} speech={total/60:.1f} min  elapsed={time.time()-t0:.0f}s")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "ph":
        from kokoro_onnx import Kokoro
        kok = Kokoro("/opt/models/kokoro-v1.0.onnx", "/opt/models/voices-v1.0.bin")
        for lang in ("en-us", "en-gb"):
            print(lang, to_phonemes(kok, " ".join(sys.argv[2:]), lang))
    else:
        main()
