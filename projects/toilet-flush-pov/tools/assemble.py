"""assemble.py ROOT   puts the two views from below the surface that the sunrise take needs (out of the works' last channel, and its own) under one name, ROOT/dawn_w, as the edit expects."""
import os,sys,glob
D=sys.argv[1]; D=D if os.path.isabs(D) else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),D); W=f'{D}/dawn_w'; os.makedirs(W,exist_ok=True); n=lambda d,f: f'{d}/f{f:05d}'
def link(a,b):
    for e in ('.exr','.npz'):
        if os.path.lexists(b+e): os.remove(b+e)
        os.symlink(os.path.relpath(a+e,W),b+e)
for f in range(299,311): link(n(f'{D}/plant_u',f),n(W,f-324))
for q in glob.glob(f'{D}/dawn_u/*.exr'): f=int(os.path.basename(q)[1:6]); link(n(f'{D}/dawn_u',f),n(W,f))
