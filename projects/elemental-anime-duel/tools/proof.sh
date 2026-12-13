#!/bin/bash
# Assemble a short review section with the concert recording.
set -euo pipefail
from=${1:-0}
frames=${2:-633}
dest=${3:-build/opening.mp4}
width=${4:-1536}
height=$((width / 2))
scale=${5:-1}
samples=${6:-2}
rate=${7:-24}
length=$(awk -v n="$frames" -v r="$rate" 'BEGIN{printf "%.10f",n/r}')
./build/solstice --check -w "$width" --scale "$scale" --spp "$samples" -t "$from" --fps "$rate" -n "$frames" -o - |
ffmpeg -v error -y -f rawvideo -pixel_format rgba -video_size "${width}x${height}" -framerate "$rate" -i pipe:0 -ss "$from" -t "$length" -i build/mix.wav \
  -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -c:v libx264 -preset fast -crf 14 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 288k -af 'volume=1dB' -movflags +faststart "$dest"
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration -of compact "$dest"
