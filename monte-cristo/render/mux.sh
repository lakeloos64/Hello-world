#!/usr/bin/env bash
# Join the rendered chunks and add the final audio mix and the subtitles.
# usage: bash render/mux.sh [OUT.mp4]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-The_Count_of_Monte_Cristo.mp4}"
ls build/chunks/chunk_*.mp4 | sort | sed "s#^build/chunks/#file '#; s#\$#'#" > build/chunks/list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i build/chunks/list.txt -i build/final_audio.wav -i build/subs.srt \
  -map 0:v -map 1:a -map 2:s -c:v copy -c:a aac -b:a 192k -c:s mov_text \
  -metadata title="The Count of Monte Cristo" -metadata:s:a:0 language=eng -metadata:s:s:0 language=eng \
  -disposition:s:0 0 -movflags +faststart "$OUT"
ffprobe -v error -show_entries stream=index,codec_type,codec_name,duration -show_entries format=duration,size -of compact "$OUT"
