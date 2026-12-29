"""The toilet bowl: one signed-distance function shared by the render mesh and the water, the clock of the take, and the water itself.
World metres, trap inlet at the origin heading +X (tank side), still waterline z=.084, rim top z=.247.
The plop is our particle solver (python -m layouts.bowl cache/bowl/plop 68); after it the pool is a wave solver riding on a Burgers vortex (run_waves, pool), and the sheets on the wall are parcels (sets/bowl.py run_sheets).
  .venv/bin/python -m layouts.bowl plop | waves | sheets"""
import os, numpy as np
from ride.path import Path
WL,ZR,Z0,CX,RB=.084,.247,-.042,-.105,.027; H=ZR-Z0
# ---------------- shape ----------------
_z=np.array([-.042,-.036,-.020,.000,.030,.060,.084,.120,.160,.195,.222,.247,.300])
_af=np.array([0,.030,.050,.062,.082,.109,.135,.166,.191,.207,.215,.220,.232])      # reach toward the front (-X) of the widest line
_ab=np.array([0,.040,.078,.097,.1035,.106,.109,.119,.134,.147,.155,.160,.172])     # reach toward the tank
_b =np.array([0,.026,.036,.043,.055,.069,.084,.101,.118,.129,.1335,.135,.140])     # half width
def _pchip(x,y,X): # monotone cubic, so the profile never ripples
    h=np.diff(x); d=np.diff(y)/h; m=np.zeros_like(y); m[1:-1]=np.where(d[:-1]*d[1:]>0,2*d[:-1]*d[1:]/(d[:-1]+d[1:]+1e-12),0); m[0],m[-1]=d[0],d[-1]; i=np.clip(np.searchsorted(x,X)-1,0,len(h)-1); t=(X-x[i])/h[i]; a=(1+2*t)*(1-t)**2; b=t*(1-t)**2; c=t*t*(3-2*t); e=t*t*(t-1); return a*y[i]+b*h[i]*m[i]+c*y[i+1]+e*h[i]*m[i+1]
_t=np.sqrt((_z-Z0)/H); _T=np.linspace(0,_t[-1],4001); _zt=Z0+H*_T**2
_win=lambda z,a,b,w: .5*(np.tanh((z-a)/w)-np.tanh((z-b)/w))
_ch=.0125*_win(_zt,.1995,.2245,.0022)                                               # channel hidden under the rim
_TA,_TB,_TW=[_pchip(_t,k,_T)+_ch for k in (_af,_ab,_b)]
def prof(z):
    t=np.sqrt(np.clip((z-Z0)/H,1e-6,None)); return np.interp(t,_T,_TA),np.interp(t,_T,_TB),np.interp(t,_T,_TW)
def _egg(x,y,z,p=2.12):
    af,ab,b=prof(z); u=x-CX; w=.5-.5*np.tanh(u/.045); X=u*(w/af+(1-w)/ab); return (np.abs(X)**p+np.abs(y/b)**p+1e-12)**(1/p)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def _norm(f,x,y,z,e=4e-4):
    F=f(x,y,z); g=np.sqrt(((f(x+e,y,z)-f(x-e,y,z))/(2*e))**2+((f(x,y+e,z)-f(x,y-e,z))/(2*e))**2+((f(x,y,z+e)-f(x,y,z-e))/(2*e))**2); return F/np.maximum(g,1.2)
import layouts.pipes as _P
_C=_P.path.frame(np.arange(0,.30,.004))[0][:,[0,2]]; _C=np.vstack([[[-.03,0.]],_C]); TRAPX=.040
def bore_d(x,y,z): # distance inside the trap bore, following the real drain centre line (it lies in the plane y=0)
    A,B=_C[:-1],_C[1:]; best=np.full(np.shape(x),9.)
    for a,b in zip(A,B):
        d=b-a; t=np.clip(((x-a[0])*d[0]+(z-a[1])*d[1])/(d@d),0,1); best=np.minimum(best,(x-a[0]-t*d[0])**2+(z-a[1]-t*d[1])**2)
    return RB-np.sqrt(best+y*y)
JET=np.array([-.150,0,-.010]); JR=.0145                                             # siphon jet port, low in the front of the sump
def bowl_d(x,y,z): return smin(_norm(lambda a,b,c:1-_egg(a,b,c),x,y,z),z-Z0,.004)*1.   # inside of the bowl only (no ports), >0 = open
def _jet(x,y,z): return np.minimum(JR-np.hypot(y,z-JET[2]),np.minimum(x+.235,-.12-x))
def inside(x,y,z,straight=True,jet=True): # >0 where water can be, metres. straight: cylinder for the simulation window, else the bent trapway
    x,y,z=np.broadcast_arrays(*[np.asarray(q,float) for q in (x,y,z)]); d=bowl_d(x,y,z); b=(np.minimum(RB-np.hypot(y,z),x+.03) if straight else bore_d(x,y,z)); d=smax(d,b,.0085); d=smax(d,_jet(x,y,z),.006) if jet else d; return smax(d,z-ZR,.014)
# ---------------- clock ----------------
NF=372; PLOP=31; SURF=60; LEVER=160; RIM=167                                       # film frames: we hit the water, break the surface, the lever clunks, water leaves the two rim outlets
START=np.array([-.120,.016,ZR+.42])                                                # where we are let go
_rk=np.array([(0,.10),(16,.12),(22,.26),(26,.62),(30,.70),(31.5,.42),(33,.20),(43,.20),(48,.30),(60,.42),(70,.46),(84,.52),(150,.50),(162,.42),(176,.42),(200,.50),(300,.54),(330,.44),(350,.32),(362,.25),(371,.22),(999,.22)])
RT=np.interp(np.arange(NF+60),_rk[:,0],_rk[:,1]); TT=np.concatenate([[0],np.cumsum(RT)/24])   # real seconds per film second; real time at each film frame
def T_(f): return float(np.interp(f,np.arange(len(TT)),TT))
# ---------------- the plop: our particle solver in a window that stands still ----------------
dx=float(os.environ.get('DXB',.0014)); X0,ZM,R=-.345,.100,.155-3*float(os.environ.get('DXB',.0014)); path=Path([X0,0,ZM],(1,0,0),[('go',.6)])   # q=(s,Y,Z) = (x-X0, z-ZM, -y)
def q_of(p): p=np.asarray(p,float); return np.stack([p[...,0]-X0,p[...,2]-ZM,-p[...,1]],-1)
def w_of(q): q=np.asarray(q,float); return np.stack([q[...,0]+X0,-q[...,2],q[...,1]+ZM],-1)
solver=dict(sigma=.072,fric=.0015,dens=.0,iters=70); mesh=dict(up=1,rad=2.,rr=.8,smooth=2,relax=4,into=1.2,minn=5); bubble=dict(k=2.2,shear=120,m=26000); XPLUG=.040
def solid(s,Y,Z):
    x=s+X0; d=inside(x,-Z,Y+ZM)
    if x>.012: r=np.hypot(Z,Y+ZM); m=Y+ZM<.034; d=np.where(m,np.minimum(d,RB-r),d); d=np.where(m,np.minimum(d,XPLUG-x),d)
    return d
_e=lambda t,a,b: float(np.clip((t-a)/(b-a),0,1))
def _slug(b,W,rng,v): # a body entering the water arrives as its own mass of liquid with its own momentum: that makes the crater and the crown
    n=int((2*np.pi*b.r**2*b.hl+4.189*b.r**3)*8/dx**3); L=2*(b.hl+b.r); u=[]; m=0
    while m<n:
        p=rng.uniform(-1,1,(4*n,3))*(b.hl+b.r); tt=np.clip(p@b.ax,-b.hl,b.hl); p=p[np.linalg.norm(p-tt[:,None]*b.ax,axis=1)<b.r]; u.append(p); m+=len(p)
    p=np.concatenate(u)[:n]+b.q; X=np.stack([p[:,0]/dx,p[:,1]/dx+W.yc,p[:,2]/dx+W.zc],1); o=W.sample(X); X=X[o[:,3]>-.2]; W.emit(np.concatenate([X,np.tile(v,(len(X),1))],1))
def _puff(b,W,n,rng): # air dragged under behind a plunging body
    p=b.q+rng.normal(size=(n,3))*np.array([.011,.012,.011])+np.array([0,.012,0]); r=np.minimum(.0004*(1-rng.random(n)*.997)**-.45,.0042); X=np.stack([p[:,0]/dx,p[:,1]/dx+W.yc,p[:,2]/dx+W.zc],1); o=W.sample(X); k=o[:,3]<-.3; n=k.sum()
    if n: W.add_bubbles(np.concatenate([X[k],b.v+rng.normal(size=(n,3))*.25,r[k][:,None],np.zeros((n,1)),(.5+1.8*rng.random(n))[:,None],np.zeros((n,1))],1))
_O=np.array([(i,j,k) for i in (0,1) for j in (0,1) for k in (0,1)],float)      # eight particles a cell, one per octant: an even start keeps the still level still
def simulate(out,frames):
    import sys, time, hashlib; r=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0]=[r+'/sim',r]; from flow import Flow; from run import Body; os.makedirs(out,exist_ok=True)
    ny=int(np.ceil(2*(R+3*dx)/dx)); ny+=ny%2; nx=int(.415/dx); W=Flow(nx,ny,ny,dx); W.params(**solver); W.bub(**bubble); yn=(np.arange(ny+1)-W.yc)*dx; Y,Z=np.meshgrid(yn,yn,indexing='ij')
    for i in range(nx+1): W.sol[i]=solid(i*dx,Y,Z)/dx
    W.weights(); W.a[2][:]=0; W.a[0][:]=0; W.a[1][:]=-9.81; [W.a[i].fill(0) for i in (3,4)]; rng=np.random.default_rng(1); jm=int((WL-ZM)/dx+W.yc)+1; c=np.argwhere(np.asarray(W.sol)[:-1,:jm,:-1]>-1.5)
    for a in range(0,len(c),200000):
        u=c[a:a+200000]; q=np.repeat(u,8,0)+.5*(np.tile(_O,(len(u),1))+.1+.8*rng.random((len(u)*8,3))); d=W.probe(q)[:,0]; x=q[:,0]*dx+X0; z=(q[:,1]-W.yc)*dx+ZM; q=q[(d>-.1)&(z<WL)&((x<XPLUG)|(z>.034))]; W.emit(np.concatenate([q,0*q],1))
    b=Body(q=tuple(q_of(START)),r=.013,hl=.014,rho=930.,ax=(.25,.95,.15),kind=0); bw=lambda b: np.stack([b[:,0]*dx,(b[:,1]-W.yc)*dx,(b[:,2]-W.zc)*dx],1); vq=lambda v: np.stack([v[:,0],-v[:,2],v[:,1]],1); print('grid',nx,ny,ny,'particles',W.count,flush=True); log=[]; t=0.; te=None; g=9.81
    for fr in range(frames):
        t0=time.time(); rt=float(RT[fr]); left=rt/24; ns=0
        if fr==PLOP-6: W.params(**{**solver,'visc':0.})
        while left>1e-7:
            vm=max(W.vmax(),.4); dt=min(left,3.*dx/vm,.004); dt=left if left-dt<dt*.3 else dt; dt=left/2 if 0<left-dt<dt else dt
            if te is None and w_of(b.q)[2]-b.r-b.hl*abs(b.ax[1])<WL+.0035: te=t; _slug(b,W,rng,b.v)
            ag=t-te if te is not None else -1
            if .012<ag<.075: _puff(b,W,rng.poisson(dt*5200),rng)
            b.v[1]-=dt*g*(1. if te is None else 0.)
            if te is not None: b.v*=1-min(.6,dt*(12+30*_e(ag,0,.02))); b.v[1]+=dt*6.*(ag>.06)
            b.q=b.q+dt*b.v; k=.6 if 0<=ag<.12 else 0.
            log.append([t,*w_of(b.q)]); W.bodies([[b.q[0]/dx,b.q[1]/dx+W.yc,b.q[2]/dx+W.zc,*b.ax,b.r,b.hl,*b.v,0,0,0,k]]); W.step(dt); t+=dt; left-=dt; ns+=1
        bb=W.bubbles(); v,vv,q,d=W.mesh(**mesh); np.savez(f'{out}/f{fr:05d}.npz',v=w_of(bw(v)).astype(np.float32),vel=(vq(vv)*rt).astype(np.float16),q=q,d=w_of(bw(d)).astype(np.float32),dv=(vq(d[:,3:6])*rt).astype(np.float16),dn=d[:,6].astype(np.uint8),b=np.concatenate([w_of(bw(bb)),bb[:,6:7],bb[:,9:10]],1).astype(np.float32),bv=(vq(bb[:,3:6])*rt).astype(np.float16),t=t,rate=rt); np.savez(f'{out}/ride.npz',log=np.array(log))
        print(f'{fr:4d} np={W.count/1e6:.2f}M vmax={W.vmax():.1f} ns={ns} quads={len(q)//1000}k bub={len(bb)} drops={len(d)} us={(w_of(b.q)*1e3).round()} {time.time()-t0:.1f}s',flush=True)
# ---------------- finishing: from raw particles' skin to a clean liquid surface ----------------
def _gblur(A,sig): # gaussian blur of a 2D map through the FFT, edges padded
    p=int(4*sig)+2; B_=np.pad(A,p); fy=np.fft.fftfreq(B_.shape[0])[:,None]; fx=np.fft.rfftfreq(B_.shape[1])[None]; return np.fft.irfft2(np.fft.rfft2(B_)*np.exp(-2*(np.pi*sig)**2*(fx*fx+fy*fy)),s=B_.shape)[p:-p,p:-p]
def vnormals(v,q):
    n=np.cross(v[q[:,2]]-v[q[:,0]],v[q[:,3]]-v[q[:,1]]); N=np.stack([np.bincount(q.ravel(),np.repeat(n[:,i],4),len(v)) for i in range(3)],1); return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-20)
def finish(z,f): # the solver's surface with the particle grain ironed out, melting into pool() as the splash dies
    z={k:z[k] for k in z.files}; v=z['v'].astype(float); q=z['q']; N=vnormals(v,q); h=.0009; S_=(N[:,2]>.55)&(v[:,2]>.0); sig=float(np.interp(f,[31,45,58,62],[1.0,1.2,1.4,1.45]))
    for it in range(2):
        gx=(v[S_,0]-X0)/h; gy=(v[S_,1]+.16)/h; shp=(int(.42/h)+2,int(.32/h)+2); i,j=gx.astype(int).clip(0,shp[0]-2),gy.astype(int).clip(0,shp[1]-2); u,w=gx-i,gy-j; id_=np.concatenate([(i+a)*shp[1]+j+b for a in (0,1) for b in (0,1)]); wt=np.concatenate([(u if a else 1-u)*(w if b else 1-w) for a in (0,1) for b in (0,1)]); zz=np.tile(v[S_,2],4); A=np.bincount(id_,wt*zz,shp[0]*shp[1]).reshape(shp); C=np.bincount(id_,wt,shp[0]*shp[1]).reshape(shp); s=sig*.0014/h; A,C=_gblur(A,s),_gblur(C,s); M=A/np.maximum(C,1e-6)
        zs=sum(M[i+a,j+b]*(u if a else 1-u)*(w if b else 1-w) for a in (0,1) for b in (0,1)); e=zs-v[S_,2]; v[S_,2]+=e*np.exp(-(e/.0016)**2)
    w=ss(W0,W0+5,f)
    if w>0: v[S_,2]+=w*(pool(v[S_,0],v[S_,1],f)-v[S_,2])
    else: v[S_,2]+=.0021*np.exp(-np.maximum(bowl_d(*v[S_].T),0)/.0024)
    z['v']=v.astype(np.float32); return z
# ---------------- noise ----------------
_G=np.random.default_rng(7).normal(size=(1024,3)); _G=(_G/np.linalg.norm(_G,axis=1)[:,None]).astype(np.float32)
def perlin(p,s=0): # about -.7..+.7, any (...,3)
    p=np.asarray(p,np.float32); i=np.floor(p).astype(np.int64); f=p-i; w=f*f*f*(f*(f*6-15)+10); o=np.zeros(p.shape[:-1],np.float32)
    for c in range(8):
        d=np.array([c&1,c>>1&1,c>>2&1]); h=((i+d)*np.array([374761393,668265263,1440662683])).sum(-1)+s*974634541&0xffffffff; h=((h^(h>>13))*1274126177)&0xffffffff; g=_G[(h^(h>>16))&1023]; k=np.where(d,w,1-w); o+=(g*(f-d)).sum(-1)*k[...,0]*k[...,1]*k[...,2]
    return o
def fbm(p,s=0,oct=4,gain=.5): return sum(gain**k*perlin(np.asarray(p,np.float32)*2.03**k+k*17.3,s+k) for k in range(oct))
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def key(K,f): K=np.array(K,float); return _pchip(K[:,0],K[:,1],np.clip(np.asarray(f,float),K[0,0],K[-1,0]))
# ---------------- the maelstrom: a Burgers-like vortex, its surface from the balance of gravity and spin ----------------
LEVEL=[(0,.084),(176,.084),(196,.0865),(225,.098),(262,.113),(300,.117),(325,.114),(345,.106),(360,.096),(371,.088)]          # water at the walls
DEPTH=[(0,0),(188,0),(212,.003),(238,.013),(262,.034),(284,.064),(305,.100),(325,.138),(345,.162),(358,.178),(371,.186)]       # how far the eye of the vortex is pulled down
CORE=[(0,.060),(212,.060),(238,.052),(262,.044),(284,.037),(305,.032),(325,.0285),(345,.0260),(371,.0235)]                    # radius of fastest flow
EYEX=[(0,-.104),(230,-.104),(300,-.082),(335,-.060),(371,-.056)]                                                              # the vortex wanders toward the inlet
_fr=np.arange(NF+2.); lev,dep,core,eyex=[key(k,_fr) for k in (LEVEL,DEPTH,CORE,EYEX)]; circ=core*np.sqrt(2*9.81*dep)          # v = circ*r/(core^2+r^2) has exactly this depth
_rr=np.concatenate([np.linspace(0,.06,121),np.linspace(.0615,.17,74)]); omega=circ[:,None]/(core[:,None]**2+_rr**2); TURN=np.vstack([np.zeros(len(_rr)),np.cumsum(.5*(omega[1:]*RT[1:NF+2,None]+omega[:-1]*RT[:NF+1,None])/24,0)])  # angle swept so far at each radius
def _at(A,f): i=int(np.clip(np.floor(f),0,NF)); w=np.clip(f-i,0,1); return A[i]*(1-w)+A[i+1]*w
def turned(r,f): return np.interp(r,_rr,_at(TURN,f))
def ell(r): return 1+.38*ss(.032,.105,r)                                            # near the wall the streamlines follow the egg of the bowl, near the core they are round
def polar(x,y,f): # -> r, angle about the eye of the vortex, undoing ell()
    u=x-_at(eyex,f); r=np.hypot(u,y)
    for _ in range(6): r=np.hypot(u/ell(r),y)
    return r,np.arctan2(y,u/ell(r))
def dish(r,f): D,c=_at(dep,f),_at(core,f); return _at(lev,f)-D*c*c/(c*c+r*r)+D*c*c/(c*c+.0081)
def carried(r,a,f,scale,seed,per=16.,sq=.55,oct=3): # noise carried and wound up by the turning water: two copies, each unwound now and then while it is invisible
    o=0; n=0
    for k in (0,1):
        u=f/per+.5*k; i=np.floor(u); w=.5-.5*np.cos(2*np.pi*(u-i)); f0=max((i-.5*k)*per,0); b=a-(turned(r,f)-turned(r,f0)); o=o+w*fbm(np.stack([r*np.cos(b)*scale,r*np.sin(b)*scale,np.full_like(r,i*7.3+k*3.1)],-1),seed,oct,sq); n+=w*w
    return o/np.sqrt(n)
# ---------------- ripples: capillary-gravity waves, each at its own true speed ----------------
_w=np.random.default_rng(3); _lam=np.geomspace(.0085,.070,54)*_w.uniform(.93,1.07,54); _k=2*np.pi/_lam; _om=np.sqrt(9.81*_k+7.2e-5*_k**3); _th=_w.uniform(0,2*np.pi,54); _ph=_w.uniform(0,6.283,54); _am=(_lam/.03)**1.25*np.exp(-(.0095/_lam)**2); _am/=np.sqrt((_am**2).sum()/2)
LAP=[(0,.10),(30,.10),(31,1.4),(62,1.25),(78,.60),(95,.27),(120,.15),(168,.13),(180,.35),(196,1.1),(225,1.5),(262,1.2),(300,.8),(371,.5)]     # rms height of the ripples, mm
EYE=lambda f:(-.07,.02,1.)                                                           # the take tells us where the lens floats: x, y, 0..1 how much it stirs
def waves(x,y,f):
    t=T_(f); a=float(key(LAP,f))*1e-3; o=np.zeros_like(x)
    for k,om,th,ph,am in zip(_k,_om,_th,_ph,_am): o+=am*np.cos(k*(x*np.cos(th)+y*np.sin(th))-om*t+ph)
    o*=a
    if f>60 and f<205: # rings running out from the place where we float
        ex,ey,s=EYE(f); r=np.hypot(x-ex,y-ey); o+=s*.00010*np.exp(-r/.055)*(1-np.exp(-(r/.012)**2))*np.cos(330*r-np.sqrt(9.81*330+7.2e-5*330**3)*t)
    if f<31: # the last drip from the rim has just landed: thin rings running out, so the eye reads water at once
        for cx,cy,t0,A in ((-.165,-.040,.16,.00040),(-.072,.030,.33,.00020)):
            r=np.hypot(x-cx,y-cy); r0=.23*(t0+t); o+=A*np.exp(-((r-r0+.008)/.017)**2)*np.cos(2*np.pi*(r-r0)/(.0105+.05*(r0-r).clip(0,.05)))
    if LEVER<f<LEVER+46: # CLUNK: the whole bowl rings and the skin of the water stands up in a fine lattice for a moment
        n=f-LEVER; A=.00030*ss(0,2.5,n)*np.exp(-n/11.); k=2*np.pi/.0088; o+=A*np.cos(2.35*n)*sum(np.cos(k*(x*np.cos(q)+y*np.sin(q))+1.3*i) for i,q in enumerate(np.arange(5)*np.pi/5+.2))*.55
    return o
# ---------------- waves of the pool, simulated: capillary-gravity waves with their exact dispersion, carried by the turning water, mirrored by the china (python -m layouts.bowl waves) ----------------
WVD=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/cache/bowl/wave/'; GX,GY,GH,GN=-.280,-.1296,.0008,(400,324); W0=62; _wv={}
DRIPS=[(88,-.168,.030,1.),(101,-.186,-.022,.8),(112,-.150,-.052,.9),(125,-.112,.050,1.),(137,-.030,.046,.9),(148,-.165,.012,1.)]                  # film frame, x, y, size: splash water falling back off the seat
def _swirl(x,y,f,dt): # where the water that is now at x,y was dt real seconds ago
    r,a=polar(x,y,f); w=np.interp(r,_rr,_at(omega,f)); b=a-w*dt; return _at(eyex,f)+r*ell(r)*np.cos(b),r*np.sin(b)
def run_waves(f1=NF,seed=5):
    from scipy.ndimage import map_coordinates,gaussian_filter; import time; os.makedirs(WVD,exist_ok=True); g=np.random.default_rng(seed); h=GH; xs,ys=GX+h*np.arange(GN[0]),GY+h*np.arange(GN[1]); X,Y=np.meshgrid(xs,ys,indexing='ij'); ij=np.stack(np.meshgrid(*[np.arange(n) for n in GN],indexing='ij')).astype(float)
    K=np.hypot(np.fft.fftfreq(GN[0],h)[:,None],np.fft.rfftfreq(GN[1],h)[None])*2*np.pi; th=np.tanh(K*.045); A=K*th; om=np.sqrt((9.81*K+7.2e-5*K**3)*th); io=np.where(om>0,1/np.maximum(om,1e-9),0); iA=np.where(A>0,1/np.maximum(A,1e-9),0)
    def height(f): # the plop's own surface, as the solver left it
        z=np.load(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+f'/cache/bowl/plop/f{f:05d}.npz'); v,q=z['v'].astype(float),z['q']; n=vnormals(v,q); k=(n[:,2]>.55)&(v[:,2]>.066)&(v[:,2]<.105); i=((v[k,0]-GX)/h).round().astype(int).clip(0,GN[0]-1); j=((v[k,1]-GY)/h).round().astype(int).clip(0,GN[1]-1); id_=i*GN[1]+j; m=GN[0]*GN[1]; a=np.bincount(id_,v[k,2]-WL,m).reshape(GN); c=np.bincount(id_,minlength=m).reshape(GN).astype(float); s=2.0e-3/h; return (gaussian_filter(a,s)+.02*gaussian_filter(a,6*s))/(gaussian_filter(c,s)+.02*gaussian_filter(c,6*s)+1e-5)
    def shape(lv): d=bowl_d(X,Y,np.full(X.shape,lv)); gx,gy=np.gradient(d,h); n=np.hypot(gx,gy)+1e-9; o=d<0; m=2*np.abs(d)*o; return d,np.stack([ij[0]+m*gx/n/h,ij[1]+m*gy/n/h])[:,o],o,np.exp(-np.maximum(-d-.010,0)/.004)
    H=[height(f) for f in (W0-1,W0,W0+1)]; lv0=-1; dt2=TT[W0+1]-TT[W0-1]; d,M,o,tp=shape(WL); ins=d>.002; e=H[1]-H[1][ins].mean(); et=(H[2]-H[0])/dt2; et-=et[ins].mean(); lv0=WL
    def mirror(q): q=q.copy(); q[o]=map_coordinates(q,M,order=1,mode='nearest'); return q*tp
    e=mirror(.012*np.tanh(e/.012)); p=np.fft.irfft2(np.fft.rfft2(mirror(et))*iA,s=GN); e*=.8; p*=.8; t0=time.time(); nd=[(_fr,)][0]
    for f in range(W0,f1+1):
        np.save(f'{WVD}f{f:05d}.npy',e.astype(np.float32)); m=d>.001
        if f%10==0 or f in (LEVER+3,LEVER+7): gx,gy=np.gradient(e,h); print(f,'rms %.2f mm  max %.2f  slope %.2f  %.0fs'%(e[m].std()*1e3,np.abs(e[m]).max()*1e3,np.hypot(gx,gy)[m].std(),time.time()-t0),flush=True)
        D=(TT[f+1]-TT[f]) if f+1<len(TT) else RT[-1]/24; ns=max(3,int(np.ceil(D/.0035))); dt=D/ns; lv=float(_at(lev,f))
        if abs(lv-lv0)>.0012: d,M,o,tp=shape(lv); lv0=lv
        decay=float(np.interp(f,[62,80,100,150,166,180,230,300,371],[1.5,1.8,1.6,1.4,3.5,5.5,6.5,7.,8.])); C,S=np.cos(om*dt),np.sin(om*dt); Q=np.exp(-(decay+4.5e-6*K**2)*dt); near=np.exp(-(np.maximum(d,0)/.0032)**2)*(d>-.002)
        ex,ey,st=EYE(f); core_=ss(.35,1.2,polar(X,Y,f)[0]/max(float(_at(core,f)),1e-3)) if _at(dep,f)>.004 else 1.; sh=None
        if f>=RIM+5: # the sheets arrive: each clump of falling water is a small blow on the surface beside the wall
            q=float(key([(RIM+5,0),(RIM+14,1.),(255,1.15),(300,.8),(330,.45),(371,.2)],f)); k_=np.argwhere((d>.0005)&(d<.007)); ang=np.arctan2(Y,X-CX)
        lim=float(np.interp(f,[62,90],[.012,.0065]))
        for i in range(ns):
            t=TT[f]+i*dt; P=np.zeros(GN)
            if st>.02: P+=st*.020*np.exp(-((X-ex)**2+(Y-ey)**2)/(2*.007**2))*np.sin(2*np.pi*4.3*t)      # we bob
            for fd,x0,y0,a in DRIPS:
                if f==fd and i==0: r2=(X-x0)**2+(Y-y0)**2; e+=a*.0022*(r2/(2*.0021**2)-1)*np.exp(-r2/(2*.0021**2))
            n=f+i/ns-LEVER
            if 0<=n<16: P+=.55*near*np.sin(2*np.pi*27*(t-TT[LEVER]))*np.exp(-n/6.)*ss(0,1.5,n)*(1+.35*np.cos(3*np.arctan2(Y,X-CX)+1))     # CLUNK: the china shakes the edge of the water
            if f>=RIM+5:
                for _ in range(g.poisson(6*q)):
                    a,b=k_[g.integers(len(k_))]; r=(.0014+.0030*g.random()**2)/h; w=int(3.2*r)+1; sa,sb=slice(max(a-w,0),a+w+1),slice(max(b-w,0),b+w+1); br=.55+.45*np.sin(ang[a,b]*7+t*9)*np.sin(ang[a,b]*3-t*5); P[sa,sb]-=(-8.*q*br*g.random())*np.exp(-((ij[0][sa,sb]-a)**2+(ij[1][sa,sb]-b)**2)/(2*r*r))*.35
            p=p-dt*P
            if _at(dep,f)>2e-4: a,b=_swirl(X,Y,f+i/ns,dt); c=np.stack([(a-GX)/h,(b-GY)/h]); e=map_coordinates(e,c,order=3,mode='nearest'); p=map_coordinates(p,c,order=3,mode='nearest')
            E,F=np.fft.rfft2(e),np.fft.rfft2(p); e,p=np.fft.irfft2((E*C+A*F*S*io)*Q,s=GN),np.fft.irfft2((F*C-E*S*om*iA)*Q,s=GN); e=mirror(e); p=mirror(p); e-=e[m].mean()*np.minimum(tp,1); e=lim*np.tanh(e/lim)
            if np.ndim(core_): e*=1-(1-core_)*min(1,dt*60); p*=1-(1-core_)*min(1,dt*60)
def _wave(f):
    f=int(np.clip(f,W0,NF))
    if f not in _wv:
        if len(_wv)>5: _wv.clear()
        a=np.pad(np.load(f'{WVD}f{f:05d}.npy').astype(float),2,'edge'); _wv[f]=a
    return _wv[f]
def rip(x,y,f): # simulated waves at (x,y): bicubic in space, linear in time
    fi=int(np.floor(f)); w=f-fi; A=_wave(fi) if w<1e-6 else _wave(fi)*(1-w)+_wave(fi+1)*w; gx=np.clip((x-GX)/GH,0,GN[0]-1.001); gy=np.clip((y-GY)/GH,0,GN[1]-1.001); i,j=gx.astype(int),gy.astype(int); u,v=gx-i,gy-j; c=lambda t: ((1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6); cu,cv=c(u),c(v); return sum(cu[a]*sum(cv[b]*A[i+1+a,j+1+b] for b in range(4)) for a in range(4))
def rseam(f): # radius at which the pool hands over to the throat (z=.045)
    D,c=_at(dep,f),_at(core,f); d=_at(lev,f)+D*c*c/(c*c+.0081)-.045; return c*np.sqrt(max(D/max(d,1e-4)-1,0)) if D>d else 0.
def threads(r,a,f): # what a real whirlpool shows when it runs fast: fine glassy threads wound round the core, each living about a second before the flow has wound it out of sight; metres along the normal
    s=np.log(np.maximum(r,.004)/.03); c=lambda q: (.5+.5*np.cos(q))**3-.31; en=ss(262,312,f)*np.exp(-(np.maximum(r-.032,0)/.020)**2); o=0; tn=turned(r,f)
    if en.max()<1e-4: return 0*r
    for k in (0,1):
        u=f/22.+.5*k; i=np.floor(u); w=np.sin(np.pi*(u-i))**2; f0=max((i-.5*k)*22.,0); b=a-.75*(tn-turned(r,f0)); n=perlin(np.stack([np.cos(b)*1.6,np.sin(b)*1.6,s*1.7+i*5.3+k*2.1],-1),51); n2=perlin(np.stack([np.cos(b)*3.7,np.sin(b)*3.7,s*4.+i*3.3+k*7.7],-1),52); dk=.75*np.abs((turned(r+2e-4,f)-tn)-(turned(r+2e-4,f0)-turned(r,f0)))/2e-4; fine=lambda m: np.minimum(1,(2*np.pi/.0085)/(m*(dk+1.15/np.maximum(r,.004))))**1.5; o=o+w*(.6+1.1*n)*(.00105*fine(7)*c(7*b+8.*s+4.5*n2+i*2.1)+.00050*fine(15)*c(15*b+17.5*s+6.*n+i*1.3))
    return en*o
def shiver(x,y,f): # CLUNK: the china is shaken up and down, and the whole skin of the water stands up at once in a fine lattice (Faraday waves); the rings from the wall follow in run_waves()
    n=f-LEVER
    if not 0<n<34: return 0.
    k=2*np.pi/.0088; return .00026*ss(0,2.5,n)*np.exp(-n/9.)*np.cos(1.95*n)*.6*sum(np.cos(k*(x*np.cos(q)+y*np.sin(q))+1.3*i) for i,q in enumerate(np.arange(5)*np.pi/5+.2))
def pool(x,y,f,dw=None):
    """height of the water over (x,y) at film frame f, seconds 0-15.5. dw = distance to the wall if the caller knows it better than the plain bowl"""
    x,y=np.asarray(x,float),np.asarray(y,float); z=np.full(x.shape,float(_at(lev,f))); r,a=polar(x,y,f); D=_at(dep,f); W_=waves(x,y,f) if f<W0 else rip(x,y,f)+shiver(x,y,f)
    if D>1e-4: # the dish and two broad spiral arms wound by the flow; everything finer comes from the wave solver
        z=dish(r,f); g=ss(0,.012,D); s=np.log(np.maximum(r,.004)/.03); tu=turned(np.full_like(r,.055),f); env=g*np.exp(-((r-.050)/.045)**2)*ss(.010,.030,r)*ss(0,.016,r-rseam(f))
        z=z+env*(.0010*np.cos(2*(a-.80*tu)+3.4*s)+.0006*np.cos(3*(a-.93*tu)+5.6*s+1.))+W_*(1+.8*ss(290,320,f))*ss(0,.012,r-rseam(f)+.002)
        if f>262: sl=2*D*_at(core,f)**2*r/(_at(core,f)**2+r*r)**2; z=z+threads(r,a,f)*np.minimum(np.sqrt(1+sl*sl),1.45)
    else: z=z+W_
    d=np.maximum(bowl_d(x,y,z),0) if dw is None else dw; return z+.0021*np.exp(-d/.0024)*(1-.6*ss(RIM+6,RIM+20,f))
def _grid(n,m,wrap=False): i=np.arange(n-1)[:,None]*m+np.arange(m if wrap else m-1); w=(np.arange(m if wrap else m-1)+1)%m; j=np.arange(n-1)[:,None]*m+w; return np.stack([i,j,j+m,i+m],-1).reshape(-1,4)
SKIN=None                                                                            # set by the set: SKIN(x,y,z) = distance to the real wall with its relief
def lagoon(f,h=.0008): # -> v,q of the open water, a plain grid cut to the bowl
    xs=np.arange(-.262,.026,h); ys=np.arange(-.115,.1151,h); X,Y=np.meshgrid(xs,ys,indexing='ij'); d=bowl_d(X,Y,np.full(X.shape,float(_at(lev,f))+.004)); ok=d>-.004; q=_grid(len(xs),len(ys)); q=q[ok.ravel()[q].all(1)]; u=np.zeros(X.size,int); u[q.ravel()]=1; id_=np.cumsum(u)-1; k=np.nonzero(u)[0]; x,y=X.ravel()[k],Y.ravel()[k]; dw=np.maximum(SKIN(x,y,np.full(len(x),float(_at(lev,f)))),0) if SKIN else None
    return np.stack([x,y,pool(x,y,f,dw)],1),id_[q][:,::-1],dw
# the same surface as a funnel: rings around the eye of the vortex, closing down into a throat that bends into the trapway
def _axis(f): # centre line of the throat from the pool down and round into the inlet
    c=_at(eyex,f); a=np.linspace(0,np.pi/2,40); R=.034; zb=.004+R; v=np.stack([np.full(60,c),np.linspace(.13,zb,60)],1); b=np.stack([c+R*(1-np.cos(a)),zb-R*np.sin(a)],1)[1:]; e=np.stack([np.linspace(b[-1,0],.0,30)[1:],np.full(29,.004)],1); g=_C[(_C[:,0]>.004)]+np.array([0,.0]); w=np.vstack([v,b,e,g]); s=np.r_[0,np.cumsum(np.hypot(*np.diff(w,axis=0).T))]; S=np.arange(0,s[-1],.0005); P=np.stack([np.interp(S,s,w[:,i]) for i in (0,1)],1); k=np.hanning(41); k/=k.sum(); P=np.stack([np.convolve(np.pad(P[:,i],20,'edge'),k,'valid') for i in (0,1)],1); return S,P
def funnel(f,na=1100,nr=430):
    c,D,Lz=_at(core,f),_at(dep,f),_at(lev,f); S,P=_axis(f); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; fl=Lz+D*c*c/(c*c+.0081)      # radius of the air core as a function of depth: the inverse of dish()
    drop=np.maximum(fl-P[:,1],1e-6); drop=np.maximum.accumulate(np.where(np.arange(len(S))<60,drop,np.maximum(drop,0))); s_=S-S[0]; dd=np.where(P[:,1]>.04,drop,fl-.04+(s_-s_[np.argmax(P[:,1]<=.04)])*.55); rt=c*np.sqrt(np.maximum(D/dd-1,0)); open_=D>fl-.034
    r0=.155; ra=np.linspace(r0,.0,1500); za=dish(ra,f)      # outer part: height over radius, down to where the throat takes over
    if open_: i=int(np.argmax(za<.045)); k=P[:,1]<.045; sa=S[k]; ri=np.maximum(rt[k],.0135); ri=ri*np.interp(sa-sa[0],[0,.03,.5],[1,1,1]); pr=[np.r_[ra[:i],ri],np.r_[np.full(i,sa[0]),sa]]; zo=np.r_[za[:i],np.zeros(len(sa))]; ins=np.r_[np.zeros(i,bool),np.ones(len(sa),bool)]
    else: pr=[ra,np.zeros(1500)]; zo=za; ins=np.zeros(1500,bool)
    l=np.r_[0,np.cumsum(np.hypot(np.diff(pr[0]),np.diff(np.where(ins,zo[np.argmax(ins)-1]-(pr[1]-pr[1][np.argmax(ins)]) if ins.any() else 0,zo))))]; den=np.interp(pr[0],[0,.03,.09,.155],[1.,1.25,1.,.45]); u=np.r_[0,np.cumsum(np.diff(l)*.5*(den[1:]+den[:-1]))]; L_=np.interp(np.linspace(0,u[-1],nr),u,np.arange(len(l))); g=lambda q: np.interp(L_,np.arange(len(q)),q)
    r,sa,z=g(pr[0]),g(pr[1]),g(zo); j=g(ins.astype(float))>.5; a=np.arange(na)*2*np.pi/na; V=np.zeros((nr,na,3)); o=~j; ro=np.repeat(r[o][:,None],na,1); ao=np.repeat(a[None],o.sum(),0); x=_at(eyex,f)+ro*ell(ro)*np.cos(ao); y=ro*np.sin(ao); V[o]=np.stack([x,y,pool(x.ravel(),y.ravel(),f).reshape(x.shape)],-1)
    if j.any(): # throat: thin ropes of water twisting down the wall of the air core
        ri=r[j]; sj=sa[j]; C=np.stack([np.interp(sj,S,P[:,i]) for i in (0,1)],1); Tj=np.stack([np.interp(sj,S,T[:,i]) for i in (0,1)],1); A=np.repeat(a[None],len(ri),0); Rj=np.repeat(ri[:,None],na,1); Sj=np.repeat((sj-sj[0])[:,None],na,1); tu=turned(np.full(1,.016),f)[0]; q_=A-.9*tu+Sj*150; pz=np.stack([np.cos(q_)*2.6,np.sin(q_)*2.6,Sj*13-T_(f)*7.],-1); p2=np.stack([np.cos(q_)*7.,np.sin(q_)*7.,Sj*26-T_(f)*13.],-1); rel=.0007*np.cos(2*(A-.8*tu)+Sj*110)+.0010*(.3-np.abs(perlin(pz,31)))+.0005*(.3-np.abs(perlin(p2,32))); rel*=ss(0,.030,Sj); rq=np.repeat(np.interp(sj,S,rt)[:,None],na,1).clip(.004); sl=2*D*c*c*rq/(c*c+rq*rq)**2; Rj=Rj+rel-threads(rq,A,f)*np.minimum(np.sqrt(1+sl*sl),1.45)/np.maximum(sl,.4)
        N=np.stack([-Tj[:,1],0*Tj[:,0],Tj[:,0]],1); V[j]=np.stack([C[:,0],0*C[:,0],C[:,1]],1)[:,None]+Rj[...,None]*(np.cos(A)[...,None]*N[:,None]+np.sin(A)[...,None]*np.array([0,1.,0]))
    return V.reshape(-1,3),_grid(nr,na,True)
if __name__=='__main__':
    import sys; from layouts import bowl as M; j=sys.argv[1] if len(sys.argv)>1 else 'plop'
    if j=='plop': M.simulate('cache/bowl/plop',int(sys.argv[2]) if len(sys.argv)>2 else 72)
    if j=='waves': import takes.bowl; M.run_waves()                                  # the take knows where the lens floats
    if j=='sheets': import sets.bowl as S; S.run_sheets()
