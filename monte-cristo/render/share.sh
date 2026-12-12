#!/usr/bin/env bash
# Make a smaller 1080p copy for sharing (under 500 MiB): re-encode each chunk at CRF 20,
# four at a time, then join them with the audio and subtitles.
# usage: bash render/share.sh [OUT.mp4]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-The_Count_of_Monte_Cristo.mp4}"
mkdir -p build/chunks_share
ls build/chunks/chunk_*.mp4 | sort | xargs -P 4 -I{} bash -c '
  f="{}"; o="build/chunks_share/$(basename "$f")"
  [ -f "$o" ] && exit 0
  ffmpeg -y -loglevel error -i "$f" -c:v libx264 -preset medium -crf 20 -tune animation -threads 1 \
    -x264-params keyint=120:min-keyint=30 -pix_fmt yuv420p \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -f mp4 "$o.part" && mv "$o.part" "$o"
  echo "done $(basename "$f")"'
ls build/chunks_share/chunk_*.mp4 | sort | sed "s#^build/chunks_share/#file '#; s#\$#'#" > build/chunks_share/list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i build/chunks_share/list.txt -i build/final_audio.wav -i build/subs.srt \
  -map 0:v -map 1:a -map 2:s -c:v copy -c:a aac -b:a 192k -c:s mov_text \
  -metadata title="The Count of Monte Cristo" -metadata:s:a:0 language=eng -metadata:s:s:0 language=eng \
  -disposition:s:0 0 -movflags +faststart "$OUT"
ffprobe -v error -show_entries stream=index,codec_type,codec_name,duration -show_entries format=duration,size -of compact "$OUT"
