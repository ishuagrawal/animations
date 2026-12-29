"""Read the finished takes and write audio/track.npz (one value per film frame) from cameras and simulated water.
track.py post/edit.json      Values: speed (true m/s), rate, sub (0..1 eye under water), gap (m to nearest wall), lat (sideways m/s2, + right), az (heading turned, rad), s (m down the drain)"""
import sys, os, json, importlib, numpy as np
from concurrent.futures import ProcessPoolExecutor
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0]=[R,R+'/post']; os.chdir(R)
def under(job): # is the eye inside the liquid mesh? nearest vertex and its outward normal decide
    p,e=job
    if not p or not os.path.exists(p): return np.nan
    from scipy.spatial import cKDTree
    z=np.load(p); v,q=z['v'],z['q']
    if len(v)<50: return 0.
    k=np.linalg.norm(v-e,axis=1)<.06 if np.abs(v[:200]).max()<40 else np.ones(len(v),bool)
    if k.sum()<20: k=np.ones(len(v),bool)
    a=v[q[:,0]]; n=np.cross(v[q[:,2]]-a,v[q[:,3]]-v[q[:,1]]); N=np.zeros_like(v); [np.add.at(N,q[:,i],n) for i in range(4)]; i=np.flatnonzero(k); d,j=cKDTree(v[i]).query(e,k=9); j=i[j]; w=(((e-v[j])*N[j]).sum(1)/(np.linalg.norm(N[j],axis=1)+1e-12)).mean(); return float(np.clip(.5-w/.004,0,1))
def main(tab):
    E=json.load(open(tab)); T=E['takes']; tot=0; out={k:[] for k in ('speed','rate','sub','gap','lat','az','s')}; at={}
    for t in T:
        n=t['last']-t['first']+1; ov=t.get('overlap',0); at[t['name']]=tot-ov; nm=t.get('camera') or t['name']; import final as FN; FN.camera_of(nm); m=sys.modules.get('takes.'+nm) or importlib.import_module('takes.'+nm); F=np.arange(t['first'],t['last']+1); C=[m.camera(float(f)) for f in F]; P=np.array([c['pos'] for c in C],float); D=np.array([c['dir'] for c in C],float); U=np.array([c['up'] for c in C],float); rt=np.array([m.cam.RT[min(int(f),len(m.cam.RT)-1)] if hasattr(m,'cam') and hasattr(m.cam,'RT') else (m.rate(f) if hasattr(m,'rate') else 1.) for f in F],float)
        V=np.gradient(P,axis=0)*24/np.maximum(rt,.05)[:,None]; sp=np.linalg.norm(V,axis=1); A=np.gradient(V,axis=0)*24/np.maximum(rt,.05)[:,None]; X=np.cross(D,U); lat=np.convolve((A*X).sum(1),np.ones(5)/5,'same'); az=np.unwrap(np.arctan2(D[:,1],D[:,0])); s=np.array([c.get('s',np.nan) if nm=='pipes' else np.nan for c in C],float)
        if nm not in ('pipes',): sub=np.full(n,np.nan)      # other takes: the sound keeps the dive and surface times it reads from them
        elif hasattr(m,'under'): sub=np.array([m.under(int(f)) for f in F],float)      # a take may answer for itself
        else:
            with ProcessPoolExecutor(6) as ex: sub=np.array(list(ex.map(under,[(m.water(int(f)) if hasattr(m,'water') else None,p) for f,p in zip(F,P)],chunksize=8)))
        gap=np.full(n,np.nan)
        if nm=='pipes' and hasattr(m,'L') and hasattr(m.L,'bore'): c=np.array([m.L.path.frame(x)[0] for x in s]); gap=np.array([float(m.L.bore(x)) for x in s])-np.linalg.norm(P-c,axis=1)
        if nm!='pipes': sp,rt,lat=[np.full(n,np.nan)]*3; az=az-az[0] if nm=='bowl' else np.full(n,np.nan)      # the sound knows the true speeds of the other takes itself
        for k,v in zip(('speed','rate','sub','gap','lat','az','s'),(sp,rt,sub,gap,lat,az,s)):
            old=out[k]; [old.pop() for _ in range(ov)] if ov else None; old.extend(v)
        tot=len(out['s'])
    from scipy.ndimage import gaussian_filter1d as gs                  # in the drain the lens skims the surface: ease the under-water filter, or the sound would flap
    q=np.array(out['sub'],np.float32).astype(float); ok=~np.isnan(q); f=gs(np.where(ok,q,0),4.)/np.maximum(gs(ok.astype(float),4.),1e-3); k=ok&(np.nan_to_num(np.array(out['s'],np.float32))>.75); q[k]=.8*f[k]; out['sub']=q
    np.savez('audio/track.npz',**{k:np.array(v,np.float32) for k,v in out.items()}); print('film frames',tot,'starts',at); return at
if __name__=='__main__': main(sys.argv[1] if len(sys.argv)>1 else 'post/edit.json')
