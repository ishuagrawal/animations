"""Centre line of the ride as plumbing: straights and arcs, integrated with a rotation-minimising (Bishop) frame.
Works in Blender's python and in the venv. World units: metres, Z up."""
import numpy as np
DS=.001
def unit(v): v=np.asarray(v,float); return v/np.linalg.norm(v)
def heading(az,slope): # azimuth in degrees (0 = +X, 90 = +Y), slope = fall per unit of run
    a=np.radians(az); return unit([np.cos(a),np.sin(a),-slope])
class Path:
    """segs: ('go',length) | ('turn',target heading vector,radius) ; ease = length over which curvature ramps"""
    def __init__(s,p0,t0,segs,ease=.03,n0=None):
        t=unit(t0); up=np.array([0,0,1.]) if n0 is None else unit(n0)
        n=unit(up-t*(up@t)); b=np.cross(t,n); L=[]; s.marks=[0.]; T,N,B=t.copy(),n.copy(),b.copy()
        for g in segs:
            if g[0]=='go': L.append(np.zeros((max(1,int(round(g[1]/DS))),2)))
            else:
                h=unit(g[1]); r=g[2]; ang=np.arccos(np.clip(T@h,-1,1)); d=h-T*(T@h); d=unit(d) if np.linalg.norm(d)>1e-9 else N; m=max(1,int(round(ang*r/DS))); k=ang/(m*DS)
                L.append(np.tile([k*(d@N),k*(d@B)],(m,1))); ax=np.cross(T,d); R=lambda v,a:v*np.cos(a)+np.cross(ax,v)*np.sin(a)+ax*(ax@v)*(1-np.cos(a)); T,N,B=R(T,ang),R(N,ang),R(B,ang)
            s.marks.append(s.marks[-1]+len(L[-1])*DS)
        K=np.concatenate(L); w=max(1,int(ease/DS)); ker=np.hanning(w+2)[1:-1]; ker/=ker.sum(); K=np.stack([np.convolve(np.pad(K[:,i],w,'edge'),ker,'same')[w:-w] for i in (0,1)],1)
        n_=len(K); s.K=K; s.C=np.zeros((n_+1,3)); s.T=np.zeros((n_+1,3)); s.N=np.zeros((n_+1,3)); s.B=np.zeros((n_+1,3)); s.C[0]=p0; s.T[0],s.N[0],s.B[0]=t,n,b
        for i in range(n_):
            ky,kz=K[i]; T,N,B=s.T[i],s.N[i],s.B[i]; T2=unit(T+DS*(ky*N+kz*B)); Tm=unit(T+T2); s.C[i+1]=s.C[i]+DS*Tm; N2=N-T2*(N@T2); N2/=np.linalg.norm(N2); s.T[i+1]=T2; s.N[i+1]=N2; s.B[i+1]=np.cross(T2,N2)
        s.K=np.vstack([K,K[-1:]]); s.L=n_*DS
    def _at(s,A,x):
        x=np.asarray(x,float); f=np.clip(x/DS,0,len(A)-1.0001); i=f.astype(int); w=(f-i)[...,None]; return A[i]*(1-w)+A[i+1]*w
    def frame(s,x):
        T=s._at(s.T,x); N=s._at(s.N,x); B=s._at(s.B,x); x=np.asarray(x,float); c=s._at(s.C,x)+T*(np.minimum(x,0)+np.maximum(x-s.L,0))[...,None]; return c,T,N,B
    def curv(s,x): x=np.asarray(x,float); k=s._at(s.K,x); return k*((x>=0)&(x<=s.L))[...,None]
    def world(s,q): # q = (s, y, z) -> xyz
        c,T,N,B=s.frame(q[:,0]); return c+N*q[:,1:2]+B*q[:,2:3]
    def vec(s,q,v):
        c,T,N,B=s.frame(q[:,0]); return T*v[:,0:1]+N*v[:,1:2]+B*v[:,2:3]
    def local(s,P,lo=0,hi=None): # nearest-point inverse, coarse then refined
        P=np.atleast_2d(P); hi=s.L if hi is None else hi; g=np.arange(lo,hi,.01); C=s.frame(g)[0]; out=[]
        for p in P:
            i=np.argmin(((C-p)**2).sum(1)); f=np.linspace(g[max(0,i-1)],g[min(len(g)-1,i+1)],41); c,T,N,B=s.frame(f); j=np.argmin(((c-p)**2).sum(1)); d=p-c[j]; out.append([f[j]+d@T[j],d@N[j],d@B[j]])
        return np.array(out)
