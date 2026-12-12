#!/usr/bin/env bash
# Make a copy of the film with the subtitles drawn into the picture, so they show in any player.
# Needs build/subs.ass (python tools/make_ass.py). Each 60-second chunk is re-encoded at CRF 20,
# four at a time; finished chunks are kept, so a stopped run carries on where it left off.
# usage: bash render/subtitled.sh [OUT.mp4]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-The_Count_of_Monte_Cristo_subtitled.mp4}"
export CHUNK_SEC=60   # must match the --chunk used by render/render.js
mkdir -p build/chunks_subs
ls build/chunks/chunk_*.mp4 | sort | xargs -P 4 -I{} bash -c '
  f="{}"; n=$(basename "$f" .mp4); n=${n#chunk_}; o="build/chunks_subs/chunk_$n.mp4"
  [ -f "$o" ] && exit 0
  off=$((10#$n * CHUNK_SEC))
  # shift the clock to the chunk position in the film, draw the subtitles, then start from zero again
  ffmpeg -y -loglevel error -i "$f" \
    -vf "setpts=PTS+$off/TB,subtitles=filename=build/subs.ass:fontsdir=assets/fonts,setpts=PTS-STARTPTS" \
    -c:v libx264 -preset medium -crf 20 -tune animation -threads 1 \
    -x264-params keyint=120:min-keyint=30 -pix_fmt yuv420p \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -f mp4 "$o.part" && mv "$o.part" "$o"
  echo "done $(basename "$f")"'
ls build/chunks_subs/chunk_*.mp4 | sort | sed "s#^build/chunks_subs/#file '#; s#\$#'#" > build/chunks_subs/list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i build/chunks_subs/list.txt -i build/final_audio.wav \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k \
  -metadata title="The Count of Monte Cristo" -metadata:s:a:0 language=eng -movflags +faststart "$OUT"
ffprobe -v error -show_entries stream=index,codec_type,codec_name,duration -show_entries format=duration,size -of compact "$OUT"
