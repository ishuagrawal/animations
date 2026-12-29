#!/bin/zsh
# simulate.sh   everything the renders read: water simulations, the sky, the shore. Into cache/ (about 20 GB). A finished step leaves a mark and is not run again.
set -e; cd ${0:A:h}; export PYTHONPATH=$PWD; p=.venv/bin/python; mkdir -p cache/done cache/sets out/shots
step(){ local n=$1; shift; [ -e cache/done/$n ] && return; echo "== $n"; "$@"; touch cache/done/$n; }
[ -e sim/libflow.dylib ] || clang++ -O3 -ffast-math -mcpu=native -std=c++17 -shared -o sim/libflow.dylib sim/flow.cpp      # our water solver
step trunk_bake $p layouts/trunk.py bake            # the sewer's waves, foam and ride; the drain's lens eases onto it
step trunk_jet $p layouts/trunk.py jet
step trunk_splash $p layouts/trunk.py splash
step pipes $p sim/run.py pipes cache/pipes2 900     # the whole drain, trap to sewer
step calm $p tools/calm.py
step stack_threads $p takes/try_geode_ff.py cache/sets/geode_ff2 66
step bowl_plop $p layouts/bowl.py plop
step bowl_sheets $p layouts/bowl.py sheets
step bowl_waves $p layouts/bowl.py waves
step dawn_jet $p layouts/dawn.py sim
step dawn_sky $p layouts/dawn.py bake
step dawn_shore $p layouts/dawn.py shore
step works_join $p -m sets.plant join               # the works' ride runs into the outfall's
vista(){ tools/b.sh blender/film.py -- try_roots_vista out/shots/roots_vista.d 1 64 0 force && cp out/shots/roots_vista.d/f00000.exr cache/sets/roots_vista.exr; }
step sewer_view vista                               # what the clay pipe's mouth frames from afar
echo SIMULATED
