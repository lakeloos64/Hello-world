# The Count of Monte Cristo: a narrated film

A 25-minute narrated walkthrough of Alexandre Dumas's novel, made entirely in code. The pictures are drawn by a canvas engine running in Chromium. The voices are synthesized with Kokoro TTS, the score is composed as MIDI and played with FluidSynth, and the sound effects are synthesized. Quotations come from the public-domain 1846 English translation.

Six scenes are fully animated: the betrothal feast and the arrest, the escape from the Château d'If, the treasure grotto, Mercédès's plea for her son, Fernand facing the man he betrayed ("Edmond Dantès!"), and the closing letter ("Wait and hope").

## Files

| Path | What it does |
|---|---|
| `script/film.py` | The script: every spoken line, every shot, the sound effects and the music cue sheet |
| `tts/tts.py` | Speaks every line with Kokoro TTS into `build/voice/` |
| `tools/build_timeline.py` | Times each shot from the voice lengths. Writes `build/timeline.json`, `cues.json`, `sfx.json` and `subs.srt` |
| `audio/music.py` | Composes the score as MIDI and renders it with FluidSynth |
| `audio/sfx.py` | Synthesizes the sound effects (called by `mix.py`) |
| `audio/mix.py` | Mixes voices, music and effects into `build/final_audio.wav` |
| `engine/` | The animation engine (`index.html`, `engine.js`, `art.js`, `figures.js`, `scenes/`) |
| `render/render.js` | Renders the frames in headless Chromium and encodes them in chunks with x264 |
| `render/mux.sh` | Joins the chunks and adds the audio and subtitles |
| `render/share.sh` | Makes a smaller copy (CRF 20, under 500 MiB) |
| `tools/make_ass.py` | Turns the subtitles into a styled file for drawing them into the picture |
| `render/subtitled.sh` | Makes a copy with the subtitles drawn into the picture |
| `render/snap.js` | Renders single frames to PNG for checking |
| `The_Count_of_Monte_Cristo.srt` | English subtitles, as a separate file |
| `assets/fonts/` | Google Fonts under the SIL Open Font License (see `FONTS.md`) |
| `assets/geo/med.json` | Mediterranean coastline from Natural Earth (public domain), taken from the world-atlas package |

## Requirements

- Python 3 with numpy, scipy, soundfile, pyloudnorm, pedalboard, mido and kokoro-onnx
- Kokoro model files at `/opt/models/kokoro-v1.0.onnx` and `/opt/models/voices-v1.0.bin`
- The `fluidsynth` command and the FluidR3_GM soundfont at `/usr/share/sounds/sf2/FluidR3_GM.sf2`
- Node 22 with Playwright and Chromium
- ffmpeg with libx264

## Build

Run each step from this folder.

```
python tts/tts.py                                   # voices
python tools/build_timeline.py                      # timing, music cues, effects, subtitles
python audio/music.py build/cues.json build/music.wav
python audio/mix.py                                 # build/final_audio.wav
python3 -m http.server 8765 &                       # the renderer loads engine/index.html from here
node render/render.js --workers 3                   # video chunks in build/chunks/
bash render/mux.sh The_Count_of_Monte_Cristo_full_quality.mp4
bash render/share.sh                                # The_Count_of_Monte_Cristo.mp4
python tools/make_ass.py                            # build/subs.ass
bash render/subtitled.sh                            # The_Count_of_Monte_Cristo_subtitled.mp4
```

`render.js` keeps finished chunks, so a stopped render picks up where it left off. `--from` and `--to` (in seconds) render part of the film.

To check a frame: `node render/snap.js OUTDIR 120.5` writes the frame at 120.5 seconds as a PNG. `node render/snap.js OUTDIR plea@4` writes the frame 4 seconds into the shot `plea`. Shot ids are in `script/film.py`. The local server must be running.
