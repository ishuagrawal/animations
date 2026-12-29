#!/bin/zsh
# tools/shot.sh TAKE SCALE SPP FRAMES [name]   render stills of a take, grade them, make a contact sheet at out/shots/NAME.png
cd ${0:A:h:h}; n=${5:-$1}; D=out/shots/$n.d; rm -rf $D; tools/b.sh blender/film.py -- $1 $D $2 $3 $4 | grep -E "FRAME|rror|Trace|File|line|frames to do"; .venv/bin/python post/grade.py $D $D && .venv/bin/python tools/sheet.py out/shots/$n.png ${COLS:-2} ${W:-960} $D/f*.png && echo out/shots/$n.png
