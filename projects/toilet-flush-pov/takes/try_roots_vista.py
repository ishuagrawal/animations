# bake: what stands beyond the broken mouth, seen from the mouth along the pipe, through the next take's own set (sets/trunk.py).
# tools/b.sh blender/film.py -- try_roots_vista out/shots/roots_vista.d 1 64 0 force && cp out/shots/roots_vista.d/f00000.exr cache/sets/roots_vista.exr
import numpy as np, takes.trunk as TT, layouts.pipes as P
from takes.trunk import *
NF=1; _c,_t,_,_=[np.asarray(x) for x in P.path.frame(P.LEN)]
def camera(f): return dict(pos=_c+_t*.22+np.array([0,0,.05]),dir=_t,up=(0,0,1),fov=110,clip=.004)
def build(K): K.todo=[0,1]; TT.build(K)
def frame(K,f): (TT.frame(K,0) if hasattr(TT,'frame') else None)
def water(f): return ''
def shutter(f): return .01
def exposure(f): return 1.1
