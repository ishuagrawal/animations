"""The sewer's ride without Blender: clock, pose and camera read from its bake. Shared by takes/trunk.py and by the drain, whose lens eases onto this path."""
import os, math, numpy as np, layouts.trunk as T
BK=os.environ.get('BAKE',T.C+'/bake'); Q=np.load(BK+'/cam.npz') if os.path.exists(BK+'/cam.npz') else None; Q={k:Q[k] for k in Q.files} if Q is not None else None
def tm(f): return float(np.interp(f,np.arange(len(Q['T'])),Q['T'])) if f>=0 else float(f*Q['RT'][0]/24)
def at(k,f): t=tm(f); a=Q[k]; return np.array([np.interp(t,Q['t'],a[:,i]) for i in range(a.shape[1])]) if a.ndim>1 else float(np.interp(t,Q['t'],a))
def pose(f):
    y,p,r=[math.radians(at(k,f)) for k in ('yaw','pit','rol')]; d=np.array([math.cos(y)*math.cos(p),math.sin(y)*math.cos(p),math.sin(p)]); x=np.cross(d,[0,0,1.]); x/=np.linalg.norm(x); u=np.cross(x,d); e=at('e',f); e=e+(T.PT*T.V0*tm(f) if f<0 else 0); return e,d,u*math.cos(r)+x*math.sin(r)
def camera(f): e,d,u=pose(f); return dict(pos=T.W(e),dir=T.V(d),up=T.V(u),fov=at('fov',f),clip=.006)
import layouts.pipes as _P
_c,_t,_,_=[np.asarray(x) for x in _P.path.frame(_P.LEN)]
def along(f): return _P.LEN+float((np.asarray(camera(f)['pos'])-_c)@_t)        # where on the drain's own scale the lens is
def frame_at(s): g=np.arange(-60,15.,.25); return float(np.interp(s,[along(x) for x in g],g))
