#!/bin/zsh
# tools/final.sh TAKE SCALE SPP RANGE [DIR]   final frames of a take; restarts itself until every frame exists. A watchdog ends a Blender of ours that has made no frame for STALL seconds (it can hang when several jobs share the GPU)
cd ${0:A:h:h}; t=$1; d=${5:-out/frames/$t}; mkdir -p $d; for k in 1 2 3 4 5 6 7 8; do
  m=$(mktemp -t flush); CYCLES_METAL_WORKING_SET_PERCENT=15 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P blender/film.py -- $t $d $2 $3 $4 > $m 2>&1 & p=$!
  while kill -0 $p 2>/dev/null; do sleep 2; n=$(stat -f %m $m); [ $(( $(date +%s) - n )) -gt ${STALL:-240} ] && { echo "stalled, ending $p"; kill -9 $p; }; done; wait $p; r=$?
  grep -E "FRAME|rror|frames to do|Trace" $m; rm -f $m; [ $r -eq 0 ] && break; echo "restart $k"; sleep 4; done; echo ALLDONE $t
