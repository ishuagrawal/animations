#!/bin/zsh
# render.sh [preview]   frames, soundtrack and film. preview: a small quick one, to judge motion
set -e; cd ${0:A:h}; export PYTHONPATH=$PWD; p=.venv/bin/python
if [ "$1" = preview ]; then D=out/preview; tools/stretches.sh .3 10 $D; T=out/preview.json; else D=out/frames; tools/stretches.sh .75 28 $D 1; T=post/edit.json; fi
$p post/make_edit.py post/edit.json out/frames; $p tools/track.py; $p audio/cues.py --sync; $p audio/mix.py; $p tools/soundcheck.py audio/film.wav
[ "$1" = preview ] && $p post/make_edit.py $T $D
[ "$1" = preview ] && S=(--scale .5 --out out/preview.mp4) || S=(--out out/toilet-flush-pov.mp4)
$p post/final.py --table $T --audio audio/film.wav --jobs 6 $S
