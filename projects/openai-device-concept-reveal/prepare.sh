#!/bin/zsh
# Simulations and textures into cache/. Finished ones are kept.
set -e; cd "${0:a:h}"; mkdir -p cache out
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; export CYCLES_METAL_WORKING_SET_PERCENT=${CYCLES_METAL_WORKING_SET_PERCENT:-15}
[ -f cache/tee11_2.npz ] || .venv/bin/python sets/sim_shirt.py 2            # the shirt falls on the bench
[ -f cache/tee11s_lift_2.pc2 ] || .venv/bin/python sets/sim_shirt.py lift 2 # and is picked up
one() { $BLENDER -b --factory-startup --python-exit-code 1 -P blender/film.py -- out/prepare .1 1 $1 @ $2 | grep -E "^FRAME|Error"; }
if [ ! -f cache/napkin.done ]; then                                         # the napkin is balled up in one run and dropped in the next: two cloth simulations in one session disturb each other
  one ntable 111; rm -f cache/tb_ballA62_b.npy; one ntable 111; touch cache/napkin.done
fi
