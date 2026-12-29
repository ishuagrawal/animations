#!/bin/zsh
# tools/stretches.sh SCALE SPP ROOT [SCALE of the opening and the works]   every take into ROOT/NAME. Finished frames are kept, so it can be stopped and run again.
# SIDE=above|below renders the frames around a surface crossing with the lens held on one side of the water; the edit sweeps the water line between the two.
cd ${0:A:h:h}; s=$1; n=$2; R=$3; B=${4:-$1}; r(){ tools/final.sh $2 $4 $n $3 $R/$1 | grep -E "rror|ALLDONE|Trace|stalled"; }
tools/final.sh pipes $((s*.889)) $((n/2)) 0:651 $R/pipes | grep -E "rror|ALLDONE|Trace|stalled"
.venv/bin/python -m sets.plant $R/plant $B $((n*3/2)) -24:300 | tail -1; SIDE=below .venv/bin/python -m sets.plant $R/plant_u $B $((n*3/2)) 299:311 | tail -1
r trunk trunk -12:83 $s; SIDE=above r trunk trunk 83:91 $s; r trunk trunk 91:108 $s; SIDE=above r trunk trunk 108:120 $s; r trunk trunk 120:305 $s; r wz trunk 305:328 $s; SIDE=below r trunk_b trunk 82:120 $s
.venv/bin/python tools/froth.py river $R/trunk_b $R/trunk_u; .venv/bin/python tools/froth.py weir $R/wz $R/trunk
SIDE=above r dawn dawn -24:-13 $s; r dawn dawn -13:91 $s; SIDE=above r dawn dawn 91:101 $s; r dawn dawn 101:130 $s; SIDE=above r dawn dawn 130:144 $s; r dawn dawn 144:336 $s; SIDE=below r dawn_u dawn 90:102 $s; SIDE=below r dawn_u dawn 129:145 $s
r bowl bowl 0:59 $B; SIDE=above r bowl bowl 59:67 $B; r bowl bowl 67:384 $s; DAYLIGHT=1 r bowl_p bowl 33:40 $B; SIDE=below r bowl_u bowl 57:68 $B
.venv/bin/python tools/assemble.py $R; echo STRETCHES DONE
