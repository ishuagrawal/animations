"""Linear EXR + depth -> display PNG.  grade.py FRAMEDIR OUTDIR [frame ...]      (also imported by the final comp)"""
import sys, os, glob, numpy as np
A=np.array([[0.842479062253094,0.0784335999999992,0.0792237451477643],[0.0423282422610123,0.878468636469772,0.0791661274605434],[0.0423756549057051,0.0784336,0.879142973793104]]); AI=np.linalg.inv(A)
def agx(x,ev=0.,power=1.22,sat=1.28,slope=1.): # AgX display transform, linear Rec.709 in, display-encoded out
    x=np.maximum(x*2.**ev,1e-10)@A.T; x=np.clip((np.log2(np.maximum(x,1e-10))+12.47393)/16.5,0,1); x2=x*x; x4=x2*x2; x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232; l=(x@[.2126,.7152,.0722])[...,None]; x=np.maximum(x*slope,0)**power; l=(x@[.2126,.7152,.0722])[...,None]; x=l+sat*(x-l); return np.clip(x@AI.T,0,1)
def read(p):
    import OpenEXR; f=OpenEXR.File(p,separate_channels=False); return np.asarray(f.channels()['RGB'].pixels,np.float32)
def blur(x,s):
    from scipy.ndimage import gaussian_filter; return np.stack([gaussian_filter(x[...,i],s,mode='nearest') for i in range(3)],-1)
def bloom(x,amt=.05): # wide, energy-conserving lens glow
    import scipy.ndimage as nd; h=x.shape[0]; k=max(1,h//270); s=x[:h//k*k,:x.shape[1]//k*k].reshape(h//k,k,-1,k,3).mean((1,3)); s=np.minimum(s,60.); b=sum(w*blur(s,r*270/270) for w,r in ((.5,2.),(.3,6.),(.2,18.))); b=np.stack([nd.zoom(b[...,i],(x.shape[0]/b.shape[0],x.shape[1]/b.shape[1]),order=1) for i in range(3)],-1); return x*(1-amt)+b*amt
def simple(x,ev=0.): return agx(bloom(x),ev)
if __name__=='__main__':
    from PIL import Image; d,o=sys.argv[1:3]; os.makedirs(o,exist_ok=True); L=[int(x) for x in sys.argv[3:]] or [int(os.path.basename(p)[1:6]) for p in sorted(glob.glob(d+'/f*.exr'))]
    for f in L: ev=float(np.load(f'{d}/f{f:05d}.npz')['ev']); Image.fromarray((simple(read(f'{d}/f{f:05d}.exr'),ev)*255+.5).astype(np.uint8)).save(f'{o}/f{f:05d}.png')
