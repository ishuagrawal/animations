#!/bin/bash
# Render the complete cut and a frame-by-frame visibility and brightness log.
set -euo pipefail
width=${1:-1536}
name=${2:-Review}
height=$((width/2))
samples=${3:-1}
scale=${4:-1}
dest="film/$name.mp4"
./build/solstice --check --survey "build/$name.csv" -w "$width" --scale "$scale" --spp "$samples" --fps 24 -n 4572 -o - |
ffmpeg -v error -y -f rawvideo -pixel_format rgba -video_size "${width}x${height}" -framerate 24 -i pipe:0 -i build/mix.wav -map 0:v -map 1:a \
 -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -c:v libx264 -preset fast -crf 15 -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
 -c:a aac -b:a 288k -af volume=1dB -movflags +faststart "build/$name-render.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration -of compact "build/$name-render.mp4"
mv "build/$name-render.mp4" "$dest"
python3 -B skills/choreograph-to-music/scripts/check_sync.py audio music/Orchestra.flac "$dest" -o "build/$name-sync.csv"
