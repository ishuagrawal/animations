#!/bin/zsh
# render.sh            the whole film at 1920x1080 -> out/openai-device-concept-reveal.mp4
# render.sh preview    a small one to judge cut and motion -> out/preview.mp4
# Frames on disk are kept, so it can be stopped and run again.
set -e -o pipefail; cd "${0:a:h}"; NAME=openai-device-concept-reveal
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; export CYCLES_METAL_WORKING_SET_PERCENT=${CYCLES_METAL_WORKING_SET_PERCENT:-15}
[ -f media/score.wav ] || { echo "The recordings are missing: see README.md"; exit 1; }
if [ "$1" = preview ]; then F=out/preview; SCALE=${SCALE:-.25}; SPP=${SPP:-10}; export STEP=${STEP:-2}; OUT=out/preview.mp4; else F=out/frames; SCALE=1; SPP=18; export STEP=1; OUT=out/$NAME.mp4; fi
./prepare.sh
.venv/bin/python audio/mix.py
for s in open counter milk laundry floor fixed piano dinner ntable nliving nhall nbed end; do
  $BLENDER -b --factory-startup --python-exit-code 1 -P blender/film.py -- $F $SCALE $SPP $s | grep -E "^(BUILT|DONE)|Error"
done
.venv/bin/python post/final.py $F $OUT $STEP
.venv/bin/python post/subs.py > /dev/null
