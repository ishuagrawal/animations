"""The house drain as one unbroken run: china trapway -> PVC drain -> cast-iron stack -> clay lateral -> mouth in the trunk sewer.
All sets and the water simulation read positions from here. s = metres along the centre line."""
import numpy as np
from ride.path import Path, heading, unit
D=lambda az,el: np.array([np.cos(np.radians(el))*np.cos(np.radians(az)),np.cos(np.radians(el))*np.sin(np.radians(az)),np.sin(np.radians(el))])
DN=(0,0,-1.)
segs=[ # name, primitive
 ('trap',('go',.03)),('trap',('turn',D(0,48),.062)),('trap',('go',.093)),('trap',('turn',D(0,-78),.066)),('trap',('go',.055)),('trap',('turn',D(180,14),.055)),('trap',('go',.040)),('trap',('turn',DN,.050)),('trap',('go',.10)),
 ('pvc',('go',.10)),('pvc',('turn',heading(90,.03),.12)),('pvc',('go',.95)),('pvc',('turn',heading(0,.03),.15)),('pvc',('go',.75)),('pvc',('turn',heading(0,1.),.13)),('pvc',('go',.60)),('pvc',('turn',heading(0,.03),.16)),('pvc',('go',.45)),
 ('pvc',('turn',heading(-90,.03),.15)),('pvc',('go',.70)),('wye',('go',.50)),('pvc',('go',.35)),('pvc',('turn',heading(0,.03),.15)),('pvc',('go',.55)),('pvc',('turn',heading(75,.9),.13)),('pvc',('go',.50)),('pvc',('turn',heading(75,.03),.16)),('pvc',('go',.70)),
 ('stack',('turn',DN,.10)),('stack',('go',6.2)),('base',('turn',heading(30,.03),.26)),('iron',('go',.80)),
 ('clay',('go',.95)),('clay',('turn',heading(43,.035),.9)),('clay',('go',.9)),('clay',('turn',heading(20,.03),.7)),('clay',('go',.95)),('clay',('turn',heading(0,.04),.8)),('clay',('go',1.5))]
path=Path([0,0,0],D(0,0),[g for _,g in segs],ease=.03)
zone={} # name -> (s0,s1) of each run of equal names, first occurrence; 'pvc' spans the whole plastic part
for (n,_),a,b in zip(segs,path.marks[:-1],path.marks[1:]): zone[n]=(min(zone.get(n,(a,b))[0],a),max(zone.get(n,(a,b))[1],b))
LEN=path.L; WYE=zone['wye'][0]+.18; MOUTH=LEN
_K=[(-1,.027),(zone['trap'][1]-.012,.027),(zone['trap'][1]+.012,.051),(zone['clay'][0]-.01,.051),(zone['clay'][0]+.01,.076),(LEN+9,.076)]
def bore(s): return np.interp(s,[k[0] for k in _K],[k[1] for k in _K])   # inner radius, metres
# ---------------- simulation side ----------------
dx=.0017; R=.076; ahead=1.0; behind=.15; cfl=lambda s: float(np.interp(s,[8.4,9.2,14.4,15.2],[3.,6.,6.,3.5])); dtmax=.004; rub=.25; couple=0.; dragmax=26.
solver=dict(sigma=.072,fric=.002,dens=.15,iters=60); mesh=dict(up=1,rad=2.,rr=.8,smooth=2,relax=4,into=1.2,minn=5); bubble=dict(k=2.5,shear=190,m=26000)
G=np.array([0,0,-9.81])
JOINT_IRON=np.arange(zone['stack'][0]+.20,zone['base'][0]-.1,1.52); JOINT_CLAY=np.arange(zone['clay'][0]+.30,LEN-.05,.61)   # hub joints
_c,_T,_N,_B=path.frame(WYE); _u=np.array([_N[2],_B[2]]); _u/=np.linalg.norm(_u); _sd=np.array([-_u[1],_u[0]])
if (_N*_sd[0]+_B*_sd[1])@np.array([1,0,0.])<0: _sd=-_sd                     # the shower comes in from the +X side
BR=.0255; _l=unit(_sd*.86+_u*.51); BDIR=np.array([-.7071,_l[0]*.7071,_l[1]*.7071])   # branch axis in (s,y,z), pointing out of the main pipe
def solid(s,Y,Z):
    r=np.hypot(Y,Z); b=float(bore(s)); f=b-r
    if s>zone['clay'][0]:
        d=np.abs(JOINT_CLAY-s).min(); f=f-.004*np.exp(-(d/.006)**2)*(1+.5*np.cos(np.arctan2(Z,Y)*3+s*7))
    if abs(s-WYE)<.2:
        P=np.stack([np.full_like(Y,s-WYE,dtype=float),Y,Z],-1); t=P@BDIR; e=np.sqrt(np.maximum((P**2).sum(-1)-t*t,0)); f=np.maximum(f,np.where(t>0,BR-e,-1.))
    return f
def _depth(s): return np.interp(s,[0,.69,.72,2.2,2.6,3.8,4.2,8.2,8.3,14.6,15.0,15.7,15.9,21],[.031,.031,.027,.026,.021,.021,.026,.027,.0,.0,.030,.030,.034,.034])
def wet(q):
    s=q[:,0]; c,T,N,B=path.frame(s); up=np.stack([N[:,2],B[:,2]],1); m=np.linalg.norm(up,axis=1); r=np.hypot(q[:,1],q[:,2]); b=bore(s); h=(up[:,0]*q[:,1]+up[:,1]*q[:,2])/np.maximum(m,1e-6)
    pool=h<-b+_depth(s); film=r>b-.0032; return (r<b-.0004)&np.where(m>.45,pool,film)
def speed(q):
    s=q[:,0]; v=np.interp(s,[0,.69,.8,8.2,8.6,10,14.5,15.2,16,21],[1.35,1.45,1.3,1.35,2.2,3.0,3.2,1.6,1.1,1.1]); return np.stack([v,0*v,0*v],1)
import os; _s=float(os.environ.get('START',0))   # START=7.6 begins a test run further down the pipe
bodies=[dict(q=(.03+_s,0,0),r=.013,hl=.014,rho=930.,kind=0)]   # only the unseen rider: nothing solid is ever shown
def rate(t,s): return np.interp(s,[0,.10,.55,.72,1.00,1.45,2.2,2.62,3.72,4.1,4.7,5.0,8.0,8.35,9.2,14.2,15.0,15.8,16.6,19.0,20.4,21],[.20,.20,.195,.21,.27,.41,.42,.25,.27,.42,.46,.46,.42,.33,.33,.33,.40,.52,.56,.56,.41,.40])   # slow motion through the clear length: the basement view is the postcard
def sources(t,dt,s0,dx,W,rng):
    ny,nz=W.n[1:]; n=4; out=[]; near=W.near(2+n); c=near[:,:3].astype(int); cnt=np.zeros((n+2,ny,nz),int); np.add.at(cnt,(np.clip(c[:,0],0,n+1),c[:,1],c[:,2]),1); I,J,K=np.nonzero(cnt[2:]<6); q=np.stack([I+2+rng.random(len(I)),J+rng.random(len(I)),K+rng.random(len(I))],1); w=np.stack([s0+q[:,0]*dx,(q[:,1]-W.yc)*dx,(q[:,2]-W.zc)*dx],1); ok=wet(w); q,w=q[ok],w[ok]
    if len(q): u=speed(w); out.append(np.concatenate([q,u],1))
    i=(WYE-s0)/dx
    if 6<i<W.n[0]-40: # shower branch, 0.2 L/s
        m=rng.poisson(.16e-3*dt/(dx**3/8)); a=rng.random(m)*6.283; r=BR*.93*np.sqrt(rng.random(m)); e1=np.cross(BDIR,[1,0,0]); e1/=np.linalg.norm(e1); e2=np.cross(BDIR,e1); lo=e1 if (e1[1:]@_u)<0 else -e1
        P=np.outer(r*np.cos(a),e1)+np.outer(r*np.sin(a),e2); P=P[(P@lo)>-.004]; P=P+BDIR*(.082+rng.random((len(P),1))*1.0*dt); X=np.stack([i+P[:,0]/dx,P[:,1]/dx+W.yc,P[:,2]/dx+W.zc],1); ok=(X[:,1]>1)&(X[:,1]<ny-1)&(X[:,2]>1)&(X[:,2]<nz-1); out.append(np.concatenate([X[ok],np.tile(-BDIR*1.05,(ok.sum(),1))],1))
    return out
def inflow(s): return float(np.interp(s,[0,.69,.8,8.2,8.6,10,14.5,15.2,16,21],[1.2,1.3,1.25,1.3,2.2,3.0,3.2,1.6,1.1,1.1]))   # the flush pushing from behind, m/s
def finished(bodies): return bodies[0].q[0]>LEN-.04
