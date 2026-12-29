"""Ride water for the picture: keeps crests under the eye line right in front of the lens (0-35 cm) in the plastic drain, leaves banked water on the walls alone, removes drops that would sit on the lens. cache/pipes2 -> cache/pipes2_c"""
import sys,os,numpy as np; R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0]=[R]; os.chdir(R)
import layouts.pipes as L, takes.pipes as T
from concurrent.futures import ProcessPoolExecutor
OUT='cache/pipes2_c'
def sst(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def one(f):
    z=dict(np.load(f'cache/pipes2/f{f:05d}.npz')); q=T.cam(f); s=q['s']; e=np.array(q['pos']); U=np.array(q['up']); c,Tn,N,B=L.path.frame(s); on=float(sst(s,.80,1.0)*(1-sst(s,7.95,8.15)))
    if on>0:
        v=z['v'].astype(float); i=np.linalg.norm(v-e,axis=1)<.50; p=v[i]; c=L.path.C; g=np.arange(max(0,int((s-.12)*1000)),min(len(c)-1,int((s+.55)*1000)),4); from scipy.spatial import cKDTree; k=g[cKDTree(c[g]).query(p)[1]]; a=k*.001-s; Cn,T_,N_,B_=L.path.frame(k*.001)   # follow the pipe round its bends
        ub=U-T_*(T_@U)[:,None]; ub/=np.linalg.norm(ub,axis=1)[:,None]; eo=(e-L.path.frame(s)[0])@U; r=p-Cn; h=(r*ub).sum(1)-eo; X=np.cross(T_,ub); y=np.abs((r*X).sum(1)-(e-L.path.frame(s)[0])@np.cross(Tn,U)*np.exp(-np.maximum(a,0)/.1)); 
        lo=float(sst(s,2.3,2.6)*(1-sst(s,3.75,4.0))); lim=-.019-.006*lo+.012*sst(a,.05,.22)+.06*sst(a,.22,.42)+(.05-.022*lo)*sst(y,.020,.042); kk=.005; hn=lim-kk*np.logaddexp(0,(lim-h)/kk); v[i]=p+ub*((hn-h)*on)[:,None]; z['v']=v.astype(np.float32)
        for key in ('d','b'):
            if len(z[key]):
                P=z[key][:,:3]; dd=P-e; keep=np.linalg.norm(dd,axis=1)>.028; z[key]=z[key][keep]; kv={'d':('dv','dn'),'b':('bv',)}[key]
                for n in kv: z[n]=z[n][keep]
    np.savez(f'{OUT}/f{f:05d}.npz',**z); return f
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); F=[f for f in range(T.NF) if T.cam.FS[f]<8.3]
    with ProcessPoolExecutor(5) as ex: n=sum(1 for _ in ex.map(one,F,chunksize=4))
    print(n,'frames')
